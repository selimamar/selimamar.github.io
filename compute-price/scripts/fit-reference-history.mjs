import { writeFile, mkdir } from 'node:fs/promises';
import { num, read, root } from './fit-inputs.mjs';
import { buildReferenceHistory } from '../lib/reference-history.js';

const [archive, mapping, catalog, previous] = await Promise.all([
  read('historical-aws-prices'), read('historical-benchmark-mapping'),
  read('price-catalog'), read('reference-history').catch(error => { if (error.code === 'ENOENT') return null; throw error; }),
]);
const report = buildReferenceHistory(archive, mapping, catalog, { previous });

const { points, reference, referenceMachine } = report;
const limit = (rows, key) => rows.length ? Math.max(...rows.map(r => r[key])) : null;
const format = value => value == null ? 'Unavailable' : value.toLocaleString('en-US');
const estimates = [];
const diagnostics = [];
for (const { date, sourceUrl, cpu, gpu, rows, coverage } of points) {
  const price = value => num(value, 4);
  const sizes = part => `${part.sampleCount} / ${part.familyCount}`;
  estimates.push(`| [${date}](${sourceUrl}) | ${price(cpu.hourlyUsd)} | ${price(gpu.hourlyUsd)} | ${price(gpu.gpuHourlyUsd)} | ${sizes(cpu)} | ${sizes(gpu)} |`);
  const hosts = rows.filter(r => r.kind === 'cpu' && r.ramGiB <= reference.ramGiB);
  const maxScore = limit(hosts, 'cpuScore');
  diagnostics.push(`| ${date} | ${format(maxScore)} | ${format(gpu.bandwidthRange?.[1])} | ${num(cpu.fit?.A, 5)} | ${num(cpu.fit?.slopes[0], 4)} | ${num(cpu.fit?.slopes[1], 4)} | ${num(gpu.k, 8)} | ${coverage.rejectedCount} |`);
}

const text = `# Historical estimates for AWS in Northern Virginia

This series asks what a fixed set of resources would cost at each date's Linux on-demand rates. All prices are nominal USD per hour. The headline models pool several providers, so their estimates can differ from this AWS series even on the same date.

The CPU reference has ${reference.ramGiB} GiB of RAM and a Geekbench 6 multi-core score of ${format(reference.cpuScore)}. The GPU reference adds ${format(reference.bandwidthPerGpuGBps)} GB/s of memory bandwidth for one GPU. These inputs describe the ${referenceMachine.name} CPU and an H100 SXM. A point before either device existed is a model estimate for those fixed inputs.

## Prices and sample sizes

Each date links to its price source. The GPU total includes the host. Each sample column gives the number of machines followed by the number of families.

| Date | CPU | GPU total | GPU increment | CPU sample | GPU sample |
|---|---:|---:|---:|---:|---:|
${estimates.join('\n')}

## How to read the series

- The ${archive.snapshots.length} annual archives use publication dates. Subsequent observations use successful AWS checks. Missing dates stay empty.
- A match requires the same instance name, vCPU count and nominal RAM. We use frozen benchmark results, often measured years after the price. Hardware changes and missing benchmarks can bias the comparison.
- Sample composition changes with each catalog. The first GPU point rests on ${points[0].gpu.sampleCount} machines in ${points[0].gpu.familyCount} family. Its accuracy on other families is unknown.
- The table below compares the CPU reference with the fastest machine at or below its RAM limit. This joint check can reveal extrapolation even when both inputs lie within their separate ranges. The bandwidth column is the largest per-device value in each GPU sample.

## Fitted coefficients and coverage

We fit **H = A × (RAM / 16)^a × (score / 5,000)^b** by least squares on logs. The GPU total is **H + n × k × B**. Here n counts GPUs and B is per-device bandwidth in GB/s. We choose a nonnegative k to minimize squared log errors of total price, giving each family equal weight. The historical diagnostics describe the training samples only.

| Date | Max score at ≤ ${reference.ramGiB} GiB | Max GB/s | A | a | b | k | Rejected |
|---|---:|---:|---:|---:|---:|---:|---:|
${diagnostics.join('\n')}

Archived rejection counts include hardware conflicts removed during extraction. Later observations begin with the full regional catalog and also count machines without a matching benchmark. The two rejection counts have different starting populations.

## Reproduction

Run **node scripts/fit-reference-history.mjs** in the project directory. The [price extracts](../data/historical-aws-prices.json) retain archive identifiers and hashes. The [hardware mapping](../data/historical-benchmark-mapping.json) records the benchmark sources. The [full results](../data/reference-history.json) retain individual prices, input ranges, warnings and diagnostics.

Computed ${report.generatedAt} · Model ${report.modelVersion}
`;
await mkdir(new URL('analysis/', root), { recursive: true });
await writeFile(new URL('data/reference-history.json', root), JSON.stringify(report, null, 2) + '\n');
await writeFile(new URL('analysis/reference-history-report.md', root), text);
console.log(`Saved ${points.length} AWS observations through ${points.at(-1).date}`);
