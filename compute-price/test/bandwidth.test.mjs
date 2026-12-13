import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { attachBandwidth } from '../lib/bandwidth.js';
import { attachFP32 } from '../lib/fp32.js';

const data = JSON.parse(await readFile(new URL('../data/gpu-bandwidth.json', import.meta.url)));

test('H100 SXM and NVL and RTX PRO 4500 server peaks require a documented VM size', async () => {
  const peaks = JSON.parse(await readFile(new URL('../data/gpu-fp32.json', import.meta.url)));
  for (const [provider, name, gpu, gbps, fp32] of [
    ['aws', 'p5.4xlarge', 'NVIDIA H100', 3350, 67],
    ['azure', 'Standard_NC40ads_H100_v5', 'H100', 3900, 60],
    ['aws', 'g7.4xlarge', 'NVIDIA RTX PRO 4500', 800, 51],
    ['gcp', 'a2-highgpu-1g', 'NVIDIA A100', 1600, 19.5],
    ['gcp', 'a2-ultragpu-4g', 'NVIDIA A100', 1900, 19.5],
    ['gcp', 'a3-megagpu-8g', 'NVIDIA H100', 3350, 67],
  ]) {
    const row = { provider, name, gpu, gpuCount: 1 };
    assert.equal(attachBandwidth(row, data).bandwidthPerGpuGBps, gbps);
    assert.equal(attachFP32(row, peaks).fp32PerGpuTflops, fp32);
    const unknown = { ...row, name: name + '-other' };
    assert.equal(attachBandwidth(unknown, data), null);
    assert.equal(attachFP32(unknown, peaks), null);
  }
});

test('A100 memory capacity and PCIe/SXM bandwidth remain distinct', () => {
  const gpu = {provider:'aws', gpu:'NVIDIA A100', gpuCount:8};
  assert.equal(attachBandwidth({...gpu,name:'p4d.24xlarge'}, data).bandwidthPerGpuGBps, 1555);
  assert.equal(attachBandwidth({...gpu,name:'p4de.24xlarge'}, data).bandwidthPerGpuGBps, 2039);
  assert.equal(attachBandwidth({provider:'azure',name:'Standard_NC24ads_A100_v4',gpu:'NVIDIA A100',gpuCount:1}, data).bandwidthPerGpuGBps, 1935);
  assert.equal(attachBandwidth({provider:'oracle',name:'BM.GPU.A100-v2.8',gpu:'NVIDIA A100 80GB',gpuCount:8}, data), null);
  assert.equal(attachBandwidth({...gpu,name:'unknown'}, data), null);
});

test('per-device bandwidth stays constant while capacity sums are explicitly labeled', () => {
  const result = attachBandwidth({provider:'ibm',gpu:'NVIDIA L40S',gpuCount:4,specSourceUrl:'https://cloud.ibm.com/docs/vpc'}, data);
  assert.equal(result.bandwidthPerGpuGBps,864);
  assert.equal(result.gpuMemoryBandwidthGBps,3456);
  assert.equal(result.bandwidthProvenance.measuredBenchmark,false);
  assert.equal(result.bandwidthProvenance.cloudClockVerified,false);
  assert.match(result.bandwidthProvenance.aggregation,/not a unified memory pool/);
  assert.ok(result.bandwidthSourceUrls.includes('https://cloud.ibm.com/docs/vpc'));
});

test('network/interconnect units and ambiguous or partial GPUs fail closed', () => {
  const instance={provider:'aws',gpu:'NVIDIA T4',gpuCount:1};
  for(const gpuCount of [0,0.5,1.5,-1,undefined,null,NaN,Infinity,'1']) {
    assert.equal(attachBandwidth({...instance,gpuCount},data),null);
  }
  assert.equal(attachBandwidth({...instance,gpuAllocation:'partitioned'},data),null);
  assert.equal(attachBandwidth({...instance,gpuSpecificationsStatus:'unverified-gpu-count'},data),null);
  assert.equal(attachBandwidth(instance,{...data,metric:'NVLink bandwidth'}),null);
  assert.equal(attachBandwidth(instance,{...data,unit:'Gb/s'}),null);
  const record=data.records.find(r=>r.id==='nvidia-t4');
  assert.equal(attachBandwidth(instance,{...data,records:[record,record]}),null);
});

test('primary source records have explicit byte-rate units and no invented VRAM conversion', () => {
  assert.equal(new Set(data.records.map(r=>r.id)).size,data.records.length);
  for(const record of data.records) {
    assert.equal(record.metric,'GPU on-device memory bandwidth');
    assert.equal(record.unit,'GB/s');
    assert.ok(Number.isFinite(record.perGpuGBps)&&record.perGpuGBps>0);
    assert.ok(Number.isFinite(Date.parse(record.retrievedAt)));
    assert.ok(record.sourceUrls.every(url=>url.startsWith('https://')));
  }
  const result=attachBandwidth({provider:'aws',name:'g5.xlarge',gpu:'NVIDIA A10G',gpuCount:1},data);
  assert.equal(result.bandwidthPerGpuGBps,600);
  assert.equal(result.bandwidthProvenance.hardwareMemoryPerGpuGB,24);
  assert.match(result.bandwidthProvenance.hardwareMemoryByteConvention,/not a conversion/);
  assert.equal(result.vramGiB,undefined);
});
