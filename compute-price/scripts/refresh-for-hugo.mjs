import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { EXPERIMENT_VERSION, experimentDataSignature } from '../lib/experiments.js';
import { buildGpuResourceDataset, GPU_RESOURCE_MODEL_VERSION, resourceDataSignature } from '../lib/gpu-resource-models.js';
import { displayedGpuResourceModel } from '../lib/gpu-resource-view.js';
import { residualDiagnostics } from '../lib/residuals.js';

const FIT_FILES = [
  'data/model.json',
  'data/experiments.json', 'data/gpu-resource-experiments.json',
  'data/reference-history.json', 'data/residual-diagnostics.json',
  'analysis/model-report.md', 'analysis/experiments-report.md',
  'analysis/gpu-resource-report.md', 'analysis/reference-history-report.md',
  'analysis/residual-report.md', 'output/pdf/compute-price-methodology.pdf',
];
export const PUBLICATION_FILES = ['data/prices.json', 'data/price-catalog.json', ...FIT_FILES];
const root = fileURLToPath(new URL('../', import.meta.url));
const json = async (directory, name) => JSON.parse(await readFile(path.join(directory, name), 'utf8'));
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const positive = value => Number.isFinite(value) && value > 0;

// Math.log and powers can differ in their last bits across Node builds.
// Keep the stored predictions, identities, counts and metadata exact.
function diagnosticsMatch(saved, expected) {
  if (!saved || !Array.isArray(saved.rows) || saved.rows.length !== expected.rows.length) return false;
  const close = (a, b) => Number.isFinite(a) && Number.isFinite(b)
    && Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(b));
  const normalized = { ...saved, rows: saved.rows.map((row, i) =>
    close(row?.residual, expected.rows[i].residual) ? { ...row, residual: expected.rows[i].residual } : row) };
  for (const key of ['mean', 'sigma', 'skewness', 'excessKurtosis', 'rmsle', 'mape']) {
    if (close(saved[key], expected[key])) normalized[key] = expected[key];
  }
  if (saved.gaussian && expected.gaussian) {
    normalized.gaussian = { ...saved.gaussian };
    for (const key of ['mean', 'sigma']) {
      if (close(saved.gaussian[key], expected.gaussian[key])) normalized.gaussian[key] = expected.gaussian[key];
    }
  }
  return isDeepStrictEqual(normalized, expected);
}

/** Check the same signatures the browser checks, before a static deployment. */
export async function validatePublication(directory = root) {
  const names = ['price-catalog', 'benchmarks', 'cpu-benchmarks-expanded', 'gpu-cpu-benchmarks',
    'sparecores-benchmarks', 'gpu-model-benchmarks', 'gpu-fp32', 'gpu-bandwidth',
    'experiments', 'gpu-resource-experiments', 'reference-history', 'residual-diagnostics', 'reference-machine'];
  const [catalog, original, expanded, gpuCpu, spare, gpu, fp32, bandwidth, report, resources, history, residuals, reference] =
    await Promise.all(names.map(name => json(directory, `data/${name}.json`)));
  const sources = [original, expanded, gpuCpu, spare];
  assert(Array.isArray(catalog.instances) && catalog.instances.length > 0, 'The price catalog is empty.');
  assert(report.priceUpdatedAt === catalog.updatedAt && resources.priceUpdatedAt === catalog.updatedAt,
    'Price and model dates differ; refusing to publish a mixed snapshot.');
  assert(report.experimentVersion === EXPERIMENT_VERSION && report.sourceDataSignature === experimentDataSignature(catalog, sources, gpu, fp32),
    'CPU models do not match the current price and benchmark inputs.');
  assert(resources.resourceModelVersion === GPU_RESOURCE_MODEL_VERSION && resources.sourceDataSignature === resourceDataSignature(catalog, sources, gpu, fp32, bandwidth),
    'GPU models do not match the current price and benchmark inputs.');
  const cpu = report.cpu?.displayed;
  const gpuModel = displayedGpuResourceModel(resources);
  const eligible = buildGpuResourceDataset(catalog, sources, gpu, fp32, bandwidth, { now: Date.parse(catalog.updatedAt) });
  for (const [kind, model] of [['cpu', cpu], ['gpu', gpuModel]]) {
    assert(model?.fit && model.sampleCount > 0 && model.validation?.testedCount === model.sampleCount,
      `The displayed ${kind.toUpperCase()} fit or its validation is incomplete.`);
    const rows = kind === 'cpu' ? model.rows : resources.rows;
    const samples = new Map(rows.map(row => [row.id, row]));
    const predictions = new Map(model.validation.predictions.map(row => [row.id, row]));
    const fields = ['name', 'provider', 'modelFamily', 'hourlyUsd', 'ramGiB', 'cpuScore',
      ...(kind === 'cpu' ? ['vcpus'] : ['gpuCount', 'bandwidthPerGpuGBps', 'vramPerGpuGiB', 'fp32PerGpuTflops'])];
    assert([rows.length, samples.size, predictions.size, model.validation.predictions.length, eligible[kind].length]
      .every(count => count === model.sampleCount), `Duplicate or missing ${kind} samples or predictions.`);
    for (const source of eligible[kind]) {
      const row = samples.get(source.id), prediction = predictions.get(source.id);
      assert(row && fields.every(key => row[key] === source[key]), `Fitting inputs differ for ${source.id}.`);
      assert(prediction?.actual === row.hourlyUsd && positive(prediction.predicted)
        && prediction.family === row.modelFamily && prediction.validationGroup === row.modelFamily
        && (kind !== 'cpu' || prediction.predicted === row.heldOutPrice), `Invalid held-out prediction for ${source.id}.`);
    }
    const stats = residualDiagnostics(model.validation);
    assert(Math.abs(stats.mape - model.validation.mape) < 1e-12
      && diagnosticsMatch(residuals.models?.[kind], { model: model.id, priceUpdatedAt: catalog.updatedAt, ...stats }),
      `The ${kind.toUpperCase()} errors or residuals disagree with the predictions.`);
  }
  assert(positive(cpu.fit.A) && ['A', 'logA', 'keys', 'slopes', 'reference'].every(key =>
    isDeepStrictEqual(gpuModel.fit.cpuFit?.[key], cpu.fit[key])),
    'The GPU host baseline differs from the displayed CPU model.');
  for (const key of ['ramGiB', 'cpuScore', 'gpuCount', 'bandwidthPerGpuGBps']) {
    assert(history.reference?.[key] === reference[key], 'Historical and current references differ.');
  }
  assert(history.points?.length > 0, 'The historical reference series is empty.');
  const pdf = await readFile(path.join(directory, 'output/pdf/compute-price-methodology.pdf'));
  assert(pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 1000, 'The methodology PDF is missing or invalid.');
  return { priceUpdatedAt: catalog.updatedAt, catalogCount: catalog.instances.length,
    cpuCount: cpu.sampleCount, gpuCount: gpuModel.sampleCount };
}

async function runStep(directory, script, { python = false, tolerateFailure = false } = {}) {
  const executable = python ? process.env.PYTHON ?? 'python3' : process.execPath;
  return new Promise((resolve, reject) => {
    const child = spawn(executable, [script], { cwd: directory, stdio: ['ignore', 'pipe', 'pipe'] });
    let tail = '';
    const capture = bytes => { tail = (tail + bytes.toString()).slice(-12000); };
    child.stdout.on('data', capture);
    child.stderr.on('data', capture);
    child.on('error', reject);
    child.on('close', code => {
      if (code !== 0 && !tolerateFailure) reject(new Error(`${script} failed (exit ${code}).\n${tail}`));
      else resolve({ code, output: tail });
    });
  });
}

/** Offline replay stages only derived files and never records a price check. */
export async function refreshForHugo({ directory = root, execute = runStep, now = () => new Date().toISOString(), log = console.log, offline = false } = {}) {
  const attemptedAt = now();
  const staging = await mkdtemp(path.join(tmpdir(), 'compute-price-daily-'));
  let publishing = false;
  try {
    for (const folder of ['data', 'lib', 'scripts', 'output/pdf']) {
      await mkdir(path.dirname(path.join(staging, folder)), { recursive: true });
      await cp(path.join(directory, folder), path.join(staging, folder), { recursive: true });
    }
    log(offline ? 'Refitting the saved catalog offline…' : 'Checking public cloud prices…');
    const refresh = offline ? null : await execute(staging, 'scripts/update-prices.mjs', { tolerateFailure: true });
    const catalog = await json(staging, 'data/price-catalog.json');
    const fresh = catalog.providers.filter(provider => provider.status === 'fresh'
      && Date.parse(provider.lastSuccessAt) >= Date.parse(attemptedAt));
    if (!offline) assert(fresh.length > 0 && Date.parse(catalog.updatedAt) >= Date.parse(attemptedAt),
      `No provider returned a new verified catalog.\n${refresh.output ?? ''}`);
    const failedProviders = catalog.providers.filter(provider => provider.status !== 'fresh').map(provider => provider.id);
    if (failedProviders.length) log(`Some sources are unavailable (${failedProviders.join(', ')}); retained prices keep their original dates.`);
    for (const [script, message] of [
      ['fit-model.mjs', 'Fitting saved price models…'],
      ['fit-experiments.mjs', 'Fitting the CPU model and saved comparisons…'],
      ['fit-gpu-resources.mjs', 'Fitting the GPU bandwidth model and comparisons…'],
      ['fit-reference-history.mjs', 'Updating the historical reference series…'],
      ['fit-residuals.mjs', 'Updating held-out residual diagnostics…'],
    ]) {
      log(message);
      await execute(staging, `scripts/${script}`);
    }
    log('Regenerating the one-page methodology…');
    await execute(staging, 'scripts/create-methodology-pdf.py', { python: true });
    const validated = await validatePublication(staging);
    const status = offline ? validated : { schemaVersion: 1, status: failedProviders.length ? 'partial' : 'updated',
      attemptedAt, completedAt: now(), ...validated, freshProviders: fresh.map(provider => provider.id), failedProviders };
    if (!offline) await writeFile(path.join(staging, 'data/refresh-status.json'), JSON.stringify(status, null, 2) + '\n');

    // Keep a rollback copy until every prepared file has been promoted.
    const files = offline ? FIT_FILES : [...PUBLICATION_FILES, 'data/refresh-status.json'];
    const backup = path.join(staging, 'previous');
    for (const name of files) {
      const target = path.join(backup, name);
      await mkdir(path.dirname(target), { recursive: true });
      await cp(path.join(directory, name), target).catch(error => { if (error.code !== 'ENOENT') throw error; });
    }
    publishing = true;
    try {
      for (const name of files) {
        const target = path.join(directory, name);
        await mkdir(path.dirname(target), { recursive: true });
        await cp(path.join(staging, name), `${target}.daily-tmp`);
        await rename(`${target}.daily-tmp`, target);
      }
    } catch (error) {
      for (const name of files) {
        await cp(path.join(backup, name), path.join(directory, name)).catch(rollbackError => {
          if (rollbackError.code !== 'ENOENT') throw rollbackError;
        });
      }
      throw error;
    }
    log(`Saved results for ${validated.priceUpdatedAt} with ${validated.cpuCount} CPU and ${validated.gpuCount} GPU fit rows.`);
    return status;
  } catch (error) {
    if (offline) throw error;
    const previous = await json(directory, 'data/price-catalog.json').catch(() => null);
    await mkdir(path.join(directory, 'data'), { recursive: true });
    await writeFile(path.join(directory, 'data/refresh-status.json'), JSON.stringify({
      schemaVersion: 1, status: 'retained', attemptedAt, completedAt: now(),
      priceUpdatedAt: previous?.updatedAt ?? null,
      message: 'The automatic refresh did not complete. The last complete price snapshot has been retained.',
    }, null, 2) + '\n');
    log(`Daily refresh failed${publishing ? ' during promotion' : ''}; retained the previous complete publication.`);
    throw error;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (!args.length) await refreshForHugo();
    else if (args.length === 1 && args[0] === '--validate') console.log(JSON.stringify(await validatePublication(), null, 2));
    else if (args.length === 1 && args[0] === '--refit') await refreshForHugo({ offline: true });
    else throw new Error('Expected --validate, --refit or no arguments for a network refresh.');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
