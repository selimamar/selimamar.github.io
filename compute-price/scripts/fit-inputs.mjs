import { readFile } from 'node:fs/promises';

export const root = new URL('../', import.meta.url);
export const read = async name => JSON.parse(await readFile(new URL(`data/${name}.json`, root), 'utf8'));
export function num(value, digits = 6) {
  if (!Number.isFinite(value)) return 'Unavailable';
  return Math.abs(value) >= 1e6 ? value.toExponential(2) : value.toFixed(digits);
}
export const pct = value => Number.isFinite(value) ? `${num(value * 100, 2)}%` : 'Unavailable';

// All three fits must see the same 36-hour window, even if the files are
// re-analysed months later. Keep the actual computation time separate.
export async function fitInputs() {
  const [catalog, sources, gpuModels, fp32, bandwidth] = await Promise.all([
    read('price-catalog'),
    Promise.all(['benchmarks', 'cpu-benchmarks-expanded', 'gpu-cpu-benchmarks', 'sparecores-benchmarks'].map(read)),
    read('gpu-model-benchmarks'), read('gpu-fp32'), read('gpu-bandwidth'),
  ]);
  const now = Date.parse(catalog.updatedAt);
  if (!Number.isFinite(now) || now > Date.now()) throw new Error('Invalid or future catalog date.');
  return { catalog, sources, gpuModels, fp32, bandwidth, options: { now, generatedAt: new Date().toISOString() } };
}
