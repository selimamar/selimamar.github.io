import { writeFile } from 'node:fs/promises';
import { read, root, num, pct } from './fit-inputs.mjs';
import { residualDiagnostics } from '../lib/residuals.js';
import { displayedGpuResourceModel } from '../lib/gpu-resource-view.js';

const [cpuReport, gpuReport] = await Promise.all([read('experiments'), read('gpu-resource-experiments')]);
if (cpuReport.priceUpdatedAt !== gpuReport.priceUpdatedAt) throw new Error('CPU and GPU price snapshots differ.');
const cpuModel = cpuReport.cpu.displayed, gpuModel = displayedGpuResourceModel(gpuReport);
const result = { schemaVersion: 1, generatedAt: new Date().toISOString(), models: {
  cpu: { model: cpuModel.id, priceUpdatedAt: cpuReport.priceUpdatedAt, ...residualDiagnostics(cpuModel.validation) },
  gpu: { model: gpuModel.id, priceUpdatedAt: gpuReport.priceUpdatedAt, ...residualDiagnostics(gpuModel.validation) },
} };
await writeFile(new URL('data/residual-diagnostics.json', root), JSON.stringify(result, null, 2) + '\n');

const providers = { aws: 'AWS', azure: 'Microsoft Azure', gcp: 'Google Cloud', alibaba: 'Alibaba Cloud' };
const summary = [];
const byProvider = [];
for (const [kind, stats] of Object.entries(result.models)) {
  const label = kind.toUpperCase();
  const moments = [stats.mean, stats.sigma, stats.skewness, stats.excessKurtosis].map(v => num(v, 4));
  summary.push(`| ${label} | ${stats.sampleCount} | ${stats.familyCount} | ${moments.join(' | ')} | ${pct(stats.mape)} |`);
  for (const [provider, predictions] of [...Map.groupBy(stats.rows, row => row.provider)].sort(([a], [b]) => a.localeCompare(b))) {
    const group = residualDiagnostics({ predictions });
    byProvider.push(`| ${label} | ${providers[provider] ?? provider} | ${group.sampleCount} | ${group.familyCount} | ${num(group.mean, 4)} | ${pct(group.mape)} |`);
  }
}
const text = `# How far the displayed estimates miss

These checks use the same whole-machine predictions as the price plots for ${cpuReport.priceUpdatedAt}. Each prediction comes from a fit that excluded the machine's family. We count each configuration once and retain every error.

The signed error is **ln(listed price / predicted price)**. Positive values mean the estimate was too low. A mean near zero can hide large misses in opposite directions. The last column measures the average absolute difference as a percentage of the listed price.

| Model | Machines | Families | Mean log error | Std. dev. | Skewness | Excess kurtosis | Mean absolute % error |
|---|---:|---:|---:|---:|---:|---:|---:|
${summary.join('\n')}

## Errors by provider

These are subsets of the same family tests. Other families at the same provider can still appear in training. Small samples can reflect a single hardware family.

| Model | Provider | Machines | Families | Mean log error | Mean absolute % error |
|---|---|---:|---:|---:|---:|
${byProvider.join('\n')}

## Reading the charts

The bell curve uses the observed mean and maximum-likelihood standard deviation (variance divisor n). The histogram uses density so that the bar areas sum to one. Related machine sizes and shared training sets make the errors dependent. The curve describes their shape and cannot supply a calibrated prediction interval. Choosing the GPU equation after inspecting the comparisons can make its reported accuracy optimistic.

The [saved residuals](../data/residual-diagnostics.json) include each listed price, prediction and log error. Run **node scripts/fit-residuals.mjs** to regenerate them. See also the [NIST guide to residual analysis](https://www.itl.nist.gov/div898/handbook/pri/section2/pri24.htm).
`;
await writeFile(new URL('analysis/residual-report.md', root), text);
console.log(summary.join('\n'));
