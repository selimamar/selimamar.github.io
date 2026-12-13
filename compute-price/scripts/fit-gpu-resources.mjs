import { writeFile, mkdir } from 'node:fs/promises';
import { fitGpuResourceExperiments, predictGpuResourcePrice } from '../lib/gpu-resource-models.js';
import { MODEL_REFERENCE } from '../lib/reference-machine.js';
import { displayedGpuResourceModel, gpuMemoryCorrelation } from '../lib/gpu-resource-view.js';
import { fitInputs, root, num, pct } from './fit-inputs.mjs';

const { catalog, sources, gpuModels, fp32, bandwidth, options } = await fitInputs();
const report = fitGpuResourceExperiments(catalog, sources, gpuModels, fp32, bandwidth, options);
const displayed = displayedGpuResourceModel(report);
if (!displayed?.fit) throw new Error('Cannot fit the displayed bandwidth model. Previous report preserved.');

const { coverage, rows, singleResourceComparison, baselineComparison } = report;
const models = [...singleResourceComparison.variants, ...report.variants];
const correlation = gpuMemoryCorrelation(rows);
const symbol = { fp32PerGpuTflops: 'F', bandwidthPerGpuGBps: 'B', vramPerGpuGiB: 'V' };

function equation({ fit }) {
  if (!fit) return 'Unavailable';
  const term = fit.kind === 'additive'
    ? fit.resourceKeys.map((key, i) => `${num(fit.rawCoefficients[i], 8)} × ${symbol[key]}`).join(' + ')
    : [num(fit.A), ...fit.resourceKeys.map((key, i) =>
      `(${symbol[key]}/${fit.reference[key]})^${num(fit.slopes[i])}`)].join(' × ');
  return `P = H + n × (${term})`;
}

function comparison(title, key) {
  const lines = [
    `## ${title}`, '',
    '| GPU contribution | Tested | Mean error | Median error | Equal-family error | Log R² |',
    '|---|---:|---:|---:|---:|---:|',
  ];
  for (const model of models) {
    const v = model[key];
    const label = model.label.replace('CPU baseline + ', '');
    lines.push(`| ${label} | ${v.testedCount}/${model.sampleCount} | ${pct(v.mape)} | ${pct(v.medianApe)} | ${pct(v.familyMape)} | ${num(v.logR2, 3)} |`);
  }
  return lines.join('\n');
}

function sensitivity(label, validation) {
  const estimates = validation.foldFits.filter(fold => fold.status === 'fitted')
    .map(fold => predictGpuResourcePrice(fold.fit, MODEL_REFERENCE)).filter(Number.isFinite);
  if (estimates.length !== validation.groups) return `- Incomplete coverage when omitting ${label}.`;
  return `- Omitting ${label} gave totals from $${num(Math.min(...estimates), 3)} to $${num(Math.max(...estimates), 3)} per hour.`;
}

const h100 = displayed.gpuModelValidation.foldFits.find(fold => fold.status === 'fitted' && fold.heldOutGroups.includes('h100'));
const highEnd = h100
  ? `- Omitting the H100 group (${h100.testCount} configurations) gave $${num(predictGpuResourcePrice(h100.fit, MODEL_REFERENCE), 3)} per hour for the same reference.`
  : '';
const localDate = new Date(report.priceUpdatedAt).toLocaleDateString('en-US',
  { timeZone: 'America/Los_Angeles', dateStyle: 'long' });

const markdown = `# GPU price estimates and model comparisons

The displayed equation estimates the hourly price of a whole machine in USD.

**${equation(displayed)}**

H is the [CPU and RAM estimate](experiments-report.md). The GPU contribution scales with the number of full GPUs (n) and memory bandwidth per device (B, in GB/s). The fit minimizes squared log errors in total price, giving each machine family equal weight. It keeps every observation, including the ${displayed.fit.diagnostics.atOrBelowCpuBaselineCount} priced at or below its fitted host cost.

The catalog for ${localDate} (Pacific time) contains ${coverage.catalogGpuCount} eligible whole-GPU candidates before matching. The comparison uses ${rows.length} complete configurations across ${coverage.familyCount} provider-specific families and ${coverage.gpuModelCount} GPU models. All candidates require the same data, including FP32 throughput and VRAM, even when an equation omits them.

## Reading the checks

Each split refits both stages, excluding the test machines' families from the CPU baseline. Errors measure absolute differences as a percentage of the listed price. The mean and median count each configuration once. The equal-family column averages family means. Check test counts before comparing models.

We chose the bandwidth equation after examining alternatives. These results describe how the fixed equations performed on this sample. Independent data would be needed to test the choice itself.

${comparison('Holding out one machine family at a time', 'validation')}

${comparison('Holding out one GPU model across providers', 'gpuModelValidation')}

## Sensitivity of the reference price

Applying each refitted equation to the same reference shows how much the choice of machines matters. The all-data estimate is $${num(predictGpuResourcePrice(displayed.fit, MODEL_REFERENCE), 3)} per hour.

${sensitivity('one machine family at a time', displayed.validation)}
${sensitivity('one GPU hardware model at a time', displayed.gpuModelValidation)}
${highEnd}

These ranges summarize the observed refits. They have no prescribed confidence level and may miss larger errors on hardware outside the sample.

## What changes with other GPU inputs

Per-device bandwidth and VRAM have a correlation of ${num(correlation.raw, 3)} across ${correlation.count} configurations. Many configurations share hardware. Correlation and zero coefficients in a constrained fit cannot establish the market value of an individual component.

F is peak dense FP32 throughput in TFLOPS per GPU. V is nominal memory in GiB per GPU under the catalog's unit conventions. Each equation counts the devices once. The additive coefficients and power-law exponents are constrained to be nonnegative.

| GPU contribution | Fitted equation in USD per hour |
|---|---|
${models.map(m => `| ${m.label} | ${equation(m)} |`).join('\n')}

The earlier joint RAM, CPU score, VRAM and FP32 model tested ${baselineComparison.validation.testedCount}/${baselineComparison.sampleCount} of these machines with a mean error of ${pct(baselineComparison.validation.mape)}. It also changes the fitting objective, so the comparison cannot isolate the effect of bandwidth.

## Inputs and reproduction

Run **node scripts/fit-gpu-resources.mjs** in the project directory. The [full results](../data/gpu-resource-experiments.json) retain every prediction, missing-input count, fold fit and solver diagnostic. See the [bandwidth](../data/gpu-bandwidth.json) and [FP32](../data/gpu-fp32.json) mappings for sources and variants. Hardware peaks describe specifications and may differ from application performance.

Snapshot ${report.priceUpdatedAt} · Computed ${report.generatedAt} · Model ${report.resourceModelVersion} · Input signature ${report.sourceDataSignature}
`;
await mkdir(new URL('analysis/', root), { recursive: true });
await writeFile(new URL('data/gpu-resource-experiments.json', root), JSON.stringify(report, null, 2) + '\n');
await writeFile(new URL('analysis/gpu-resource-report.md', root), markdown);
console.log(`${displayed.id} on ${rows.length} machines, family holdout MAPE ${pct(displayed.validation.mape)}`);
