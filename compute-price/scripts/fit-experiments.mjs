import { writeFile, mkdir } from 'node:fs/promises';
import { fitExperiments } from '../lib/experiments.js';
import { fitInputs, num, pct, read, root } from './fit-inputs.mjs';

const { catalog, sources, gpuModels, fp32, options } = await fitInputs();
const report = fitExperiments(catalog, sources, gpuModels, fp32, options);
if (!report.cpu.displayed.fit || !report.cpu.selected.fit || !report.gpu.selected.fit) throw new Error('No eligible identifiable displayed or saved primary fit; previous experiment report preserved.');
// Historical nested validation is a descriptive comparison only. It does not
// turn a changed training cohort and feature-selection procedure into an ablation.
try {
  const legacy = await read('model');
  if (legacy.priceUpdatedAt === catalog.updatedAt && legacy.gpu.validation?.predictions) {
    const old = legacy.gpu.validation.predictions;
    const current = report.gpu.selected.validation.predictions;
    const currentMap = new Map(current.map(row => [row.id, row]));
    const common = old.filter(row => currentMap.has(row.id));
    const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
    report.gpu.legacyComparison = { sampleCount: common.length,
      legacyMethod: legacy.gpu.fit?.methodLabel, legacyMape: common.length ? mean(common.map(row => Math.abs(row.predicted / row.actual - 1))) : null,
      selectedMape: common.length ? mean(common.map(row => { const next = currentMap.get(row.id); return Math.abs(next.predicted / next.actual - 1); })) : null,
      note: 'Nested-validation predictions on shared test configurations. The new FP32 procedure trains on a larger cohort and selects from different feature sets; this does not isolate FP32’s causal contribution. Use matched-cohort fixed-feature comparisons for feature ablations.' };
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
await mkdir(new URL('analysis/', root), { recursive: true });
await writeFile(new URL('data/experiments.json', root), JSON.stringify(report, null, 2) + '\n');

function equation({ fit }) {
  const factors = fit.keys.map((key, i) => `(${key}/${fit.reference[key]})^${num(fit.slopes[i])}`);
  return `P = ${num(fit.A)} × ${factors.join(' × ')} USD/hour`;
}

function comparisonTable(variants) {
  const lines = [
    '| Inputs | Eligible | Families | Tested | Mean error | Equal-family error | Log R² | Family log MSE |',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
  ];
  for (const model of variants) {
    const v = model.commonValidation ?? model.validation;
    lines.push(`| ${model.label} | ${model.sampleCount} | ${model.familyCount} | ${v.testedCount} | ${pct(v.mape)} | ${pct(v.familyMape)} | ${num(v.logR2, 3)} | ${num(v.familyLogMse, 4)} |`);
  }
  return lines.join('\n');
}

function transferCheck(label, validation, total) {
  return `- ${label} gave ${pct(validation.mape)} mean error across ${validation.testedCount}/${total} machines, with log R² of ${num(validation.logR2, 3)}.`;
}

const cpu = report.cpu.displayed;
const { validation, diagnostics } = cpu;
const sections = [
  '# CPU price estimates and alternative models',
  `The displayed CPU model uses ${cpu.sampleCount} configurations across ${cpu.familyCount} families from ${cpu.providers.length} providers. It estimates the hourly price of a complete machine. The [GPU report](gpu-resource-report.md) uses this same CPU and RAM estimate as the host cost.`,
  `**${equation(cpu)}**`,
  `We fit the natural log of price by ordinary least squares. RAM is measured in GiB. The CPU score is the median of distinct compatible Geekbench 6 multi-core runs for the same machine size. Each configuration has equal weight. The fitted price describes the geometric center of prices at those inputs.`,
  `The fixed CPU equation had **${pct(validation.mape)} mean absolute percentage error** and ${pct(validation.medianApe)} median error across ${validation.testedCount}/${cpu.sampleCount} held-out configurations. The five folds keep related sizes from each provider together. Held-out log R² was ${num(validation.logR2, 3)}, compared with ${num(cpu.fit.logR2, 3)} in training.`,
  transferCheck('Holding out entire providers', diagnostics.providerHoldout, cpu.sampleCount),
  ...cpu.warnings,
  '## Comparing models on the same machines',
  'Every model in a table sees the same training configurations and test boundaries. Errors are absolute differences as a percentage of listed price. The mean counts each configuration once. The equal-family column averages family means. Family log MSE averages within-family mean squared log errors.',
  'The reference uses Geekbench to compare measured performance. The vCPU alternative answers a different question about allocated capacity. Comparisons below evaluate fixed equations. Picking the lowest error from a table would require an independent check.',
];
for (const type of ['cpu', 'gpu']) {
  const section = report[type];
  const selected = section.selected;
  if (type === 'gpu') sections.push('## Alternative GPU models',
    'These experiments compare peak single-precision throughput (FP32), GPU benchmark scores and memory. The displayed GPU estimate uses the separate [linear bandwidth model](gpu-resource-report.md).');
  for (const comparison of section.comparisons) {
    sections.push(`### ${comparison.label}`,
      `All equations predicted ${comparison.commonTestedCount} shared test rows out of ${comparison.sampleCount} eligible configurations.`,
      comparisonTable(comparison.variants));
    for (const { label, validation } of comparison.variants) {
      const miss = validation.largestMiss;
      if (miss?.factor >= 10 && miss.trainingMaxVif > 10) {
        sections.push(`**Unstable fit.** For “${label}”, the largest miss was a factor of ${num(miss.factor, 2)} on ${miss.id}. With ${miss.group} held out, the maximum variance inflation factor was ${num(miss.trainingMaxVif, 1)}. The remaining inputs were so closely related that their separate effects were hard to estimate. The table keeps the extreme errors.`);
      }
    }
  }
  sections.push(`### ${type.toUpperCase()} models with different data requirements`,
    'These samples differ. A lower error can reflect easier machines or different providers as well as a change in inputs.',
    comparisonTable(section.variants),
    `### ${type.toUpperCase()} selection on the broader sample`,
    `**${selected.label}** was selected on ${selected.sampleCount} configurations across ${selected.familyCount} families. The equation below uses all eligible rows.`,
    equation(selected),
    `Within each outer fold, the training families alone determine which inputs minimize equal-family squared log error with complete coverage. The nested procedure achieved ${pct(selected.validation.mape)} mean error on ${selected.validation.testedCount}/${selected.sampleCount} test rows. The equation chosen can vary by fold.`,
  );
  const candidates = selected.selection.candidates.map(candidate => {
    const count = selected.validation.foldSelections.filter(fold => fold.candidateId === candidate.id).length;
    return `| ${candidate.label} | ${num(candidate.selectionLoss)} | ${count} |`;
  });
  sections.push('| Candidate | Full-sample cross-validation loss | Outer folds choosing it |\n|---|---:|---:|\n' + candidates.join('\n'));
  sections.push('Holding the final inputs fixed gives the following transfer checks.',
    transferCheck('Holding out providers', selected.diagnostics.providerHoldout, selected.sampleCount));
  if (selected.diagnostics.gpuModelHoldout) sections.push(
    transferCheck('Holding out GPU hardware models', selected.diagnostics.gpuModelHoldout, selected.sampleCount));
  sections.push(...selected.warnings);
}
const legacy = report.gpu.legacyComparison;
if (legacy?.sampleCount) sections.push('### Earlier GPU procedure',
  `On ${legacy.sampleCount} shared test machines the [earlier procedure](model-report.md) had ${pct(legacy.legacyMape)} mean error and the broader FP32 procedure had ${pct(legacy.selectedMape)}. Their training data and selection rules also differ.`);
sections.push('## Scope and reproduction',
  `Of ${report.catalogCount} catalog rows, ${report.coverage.cpu.baseCount} CPU and ${report.coverage.gpu.baseCount} GPU configurations passed the initial price and hardware filters. Each comparison then requires complete inputs. We exclude failed providers, prices outside the 36-hour window, burstable or shared CPUs and partial or unknown GPU allocations.`,
  'Run **node scripts/fit-experiments.mjs** in the project directory. The [full results](../data/experiments.json) include fitted parameters, validation splits, exclusions and unit conventions. [FP32 mappings](../data/gpu-fp32.json) document peak rates per device.',
  `Snapshot ${report.priceUpdatedAt} · Computed ${report.generatedAt} · Model ${report.experimentVersion} · Input signature ${report.sourceDataSignature}`);
await writeFile(new URL('analysis/experiments-report.md', root), sections.join('\n\n') + '\n');
console.log(`${cpu.id} on ${cpu.sampleCount} machines, family holdout MAPE ${pct(validation.mape)}`);
