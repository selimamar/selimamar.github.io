# Earlier Geekbench price models

This report preserves the single-GPU benchmark comparison and leave-one-family-out CPU check. For the displayed estimates, see the [CPU report](experiments-report.md) and [GPU report](gpu-resource-report.md).

Model version: 4.2.0. Prices observed: 2026-12-13T02:36:14.630Z. Model generated: 2026-12-13T02:36:35.014Z.

4295 public-price configurations; 2540 configurations actually included in the fits. Equal configuration weights during fitting, one selected US region per provider; no region duplication. GPU method selection weights inner validation families equally.

## CPU instances

2484 configurations, 327 provider × machine families; providers: aws, azure, gcp, alibaba.

**Approximate predictive fit.** Ordinary least squares on natural logarithms. Predictions describe the geometric center of prices, not the arithmetic mean.

Reference configuration: ramGiB=16, cpuScore=5000. Its fitted complete-VM price is 0.265536 USD/hour.

`P = 0.265536 × (ramGiB/16)^0.700538 × (cpuScore/5000)^0.469965 USD/hour`

Unnormalized form: P = 0.0006953530021908618 × R^0.700538 × C^0.469965.

| Parameter | Estimate | 95% family-bootstrap interval |
|---|---:|---:|
| A (A) | 0.265536 | 0.252533 to 0.278359 |
| α (ramGiB) | 0.700538 | 0.667766 to 0.730185 |
| β (cpuScore) | 0.469965 | 0.421475 to 0.518942 |

Training log R²: 0.950028. Maximum VIF: 2.563056.

### Family-held-out validation

Leave one entire provider × machine family out; every size in that family is withheld together.

- Tested 2484/2484 configurations across 327/327 families.
- Held-out mean absolute percentage error: **27.48%**.
- Held-out median absolute percentage error: 22.94%.
- Held-out log R²: 0.949423.
- Held-out dollar R²: 0.729538.
- Held-out RMS log error: 0.336450.
- Within ±20%: 43.84%.
- RAM-only baseline mean absolute percentage error (2484 tested predictions): 35.49%.
- Skipped families: None.



Confidence intervals use 400 deterministic resamples of entire families (400 valid fits). They are withheld if fewer than 80% of resamples identify valid fits. They do not cover benchmark measurement error or omitted-variable bias.

## Single-GPU instances

56 configurations, 8 provider × machine families; providers: aws, azure, gcp, alibaba.

**Poor generalization.** Joint multiplicative model with ridge regularization; method and penalty selected inside training-family folds.

Selected method: **Nonnegative ridge · λ 0.1** (joint-ridge-0.1-positive). Ridge penalty: 0.100000; nonnegative exponent constraint: yes.

Selection criterion: Mean squared log-price error, averaged equally over inner held-out machine families. Only candidates with complete inner validation are eligible.

Reference configuration: ramGiB=32, cpuScore=5000, vramGiB=16, gpuScore=100000. Its fitted complete-VM price is 1.779836 USD/hour.

`P = 1.779836 × (ramGiB/32)^0.146011 × (cpuScore/5000)^0.148126 × (vramGiB/16)^0.000000 × (gpuScore/100000)^0.617032 USD/hour`

Unnormalized form: P = 0.000249768568068885 × R^0.146011 × C^0.148126 × V^0.000000 × G^0.617032.

| Parameter | Estimate | 95% family-bootstrap interval |
|---|---:|---:|
| B (Reference USD/hour) | 1.779836 | 1.232428 to 1.976629 |
| α (ramGiB) | 0.146011 | 0.099969 to 0.481042 |
| β (cpuScore) | 0.148126 | 0.000000 to 0.282430 |
| γ (vramGiB) | 0.000000 | 0.000000 to 0.140887 |
| δ (gpuScore) | 0.617032 | 0.195461 to 0.747771 |

Training log R²: 0.724464. Maximum VIF: 4.549190.

### Nested method selection

Nested provider × machine-family holdouts: choose the model form and ridge penalty on inner training-family folds, then predict the untouched outer family. CPU-baseline training excludes both inner and outer withheld families.

- Tested 56/56 configurations across 8/8 families.
- Held-out mean absolute percentage error: **36.04%**.
- Held-out median absolute percentage error: 32.34%.
- Held-out log R²: 0.490582.
- Held-out dollar R²: 0.510293.
- Held-out RMS log error: 0.510791.
- Within ±20%: 35.71%.
- Original joint multiplicative model mean absolute percentage error (56 tested predictions): 44.21%.
- Skipped families: None.

Averaging each family's mean absolute percentage error equally gives 30.36%. The headline error above averages tested configurations equally.

### Fixed-method comparisons

Every candidate uses the same eligible GPU sample and family holdout boundaries; the table reports any unavailable predictions. These comparisons explain method choice. Selecting a candidate after inspecting this table does not make its error an independent estimate of the selection procedure. The nested result above remains the headline validation.

| Fixed method | Tested / sample | Families tested | Mean price error | Family-mean price error | Log R² | RMS log error |
|---|---:|---:|---:|---:|---:|---:|
| Joint multiplicative model | 56/56 | 8/8 | 44.21% | 40.72% | 0.400968 | 0.553900 |
| Ridge · λ 0.001 | 56/56 | 8/8 | 44.00% | 40.38% | 0.405106 | 0.551984 |
| Nonnegative ridge · λ 0.001 | 56/56 | 8/8 | 35.96% | 30.08% | 0.493450 | 0.509352 |
| Ridge · λ 0.01 | 56/56 | 8/8 | 42.25% | 37.60% | 0.436518 | 0.537213 |
| Nonnegative ridge · λ 0.01 | 56/56 | 8/8 | 35.83% | 29.94% | 0.499599 | 0.506251 |
| Ridge · λ 0.1 | 56/56 | 8/8 | 34.95% | 26.46% | 0.535037 | 0.487995 |
| Nonnegative ridge · λ 0.1 | 56/56 | 8/8 | 34.94% | 28.46% | 0.535277 | 0.487869 |
| Ridge · λ 1 | 56/56 | 8/8 | 39.22% | 29.83% | 0.540122 | 0.485319 |
| Nonnegative ridge · λ 1 | 56/56 | 8/8 | 39.22% | 29.83% | 0.540122 | 0.485319 |
| Ridge · λ 10 | 56/56 | 8/8 | 88.04% | 59.44% | -0.065877 | 0.738856 |
| Nonnegative ridge · λ 10 | 56/56 | 8/8 | 88.04% | 59.44% | -0.065877 | 0.738856 |
| CPU baseline + GPU increment | 4/56 | 1/8 | 36.78% | 36.78% | -6.388060 | 0.356797 |

On the intersection of 56 tested configurations, the original joint candidate has 44.21% error, the selected joint-ridge-0.1-positive candidate has 34.94% fixed-method error, and nested selection has 36.04% error. The nested procedure is rated **Poor generalization**; the fixed-method comparison does not replace that result.

### Choices made inside each outer holdout

The withheld family does not contribute to its choice of method or penalty. CPU-baseline training excludes that outer family and each inner held-out family.

| Outer withheld family | Training GPU rows | Test rows | Selected method | Inner family-mean squared log error |
|---|---:|---:|---|---:|
| alibaba:ecs.gn6i | 51 | 5 | joint-ridge-0.1-positive | 0.132840 |
| alibaba:ecs.gn7i | 52 | 4 | cpu-plus-gpu | 0.080629 |
| aws:g4dn | 51 | 5 | joint-ridge-0.1-positive | 0.088524 |
| aws:g7e | 53 | 3 | joint-ridge-0.1-positive | 0.134604 |
| aws:p3 | 55 | 1 | joint-ridge-0.1-positive | 0.138823 |
| aws:p5 | 55 | 1 | joint-ridge-0.1-positive | 0.133198 |
| azure:NCads_A100_v4 | 55 | 1 | joint-ridge-0.1-positive | 0.138436 |
| gcp:n1 | 20 | 36 | joint-ridge-0.001-positive | 0.113357 |

- GPU scores are hardware-model proxies. The fitted response is the whole VM rental, including CPU and system RAM.
- 8 GPU machine families cover 56 configurations; repeated GPU models and related sizes are not independent hardware measurements.
- This is nested cross-validation on the observed sample, not a separate prospective test. Future pricing and new GPU generations can differ.

Confidence intervals use 400 deterministic resamples of entire families (400 valid fits). They are withheld if fewer than 80% of resamples identify valid fits. They do not cover benchmark measurement error or omitted-variable bias. GPU intervals are conditional on the selected method and ridge penalty; they do not include uncertainty from model selection. Shared CPU/GPU families use the same bootstrap multiplicity; remaining CPU-only families are resampled separately.

## Data and limits

Geekbench 6.1–6.7 multi-core, Linux without SME, exact VM shape and full vCPU count; no score scaling. Geekbench 7 OpenCL hardware-model reference; a labeled proxy for a single allocated GPU.

Prices: [AWS](https://aws.amazon.com/ec2/pricing/on-demand/), [Microsoft Azure](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices), [Google Cloud Compute Engine](https://cloud.google.com/products/compute/pricing), [Alibaba Cloud](https://www.alibabacloud.com/en/product/ecs/pricing), [Oracle Cloud](https://www.oracle.com/cloud/compute/pricing/), [IBM Cloud](https://cloud.ibm.com/docs/account?topic=account-getting-pricing-api). CPU benchmarks: exact VM runs from [Spare Cores](https://github.com/SpareCores/sc-inspector-data) (adapted under CC BY-SA 4.0) and directly linked Geekbench Browser results. GPU proxies: [official Geekbench 7 OpenCL chart](https://browser.geekbench.com/opencl-benchmarks). Per-record provenance lives in the JSON datasets and model report.

Both models require measured CPU performance and matching nominal host vCPU/RAM. GPU VM prices include the bundled CPU and RAM; the GPU model also requires sourced VRAM and a matching Geekbench GPU-model proxy. Google N1 plus GPU rows may use the measured exact underlying N1 host shape, clearly labeled as paired host measurements; the benchmark was not run with that GPU attached. No CPU performance is imputed from processor names or core counts. Multi-GPU machines are excluded: single-device scores are never multiplied. Prices older than 36 hours, missing benchmarks and incompatible runs are excluded. Cloud hardware and historical benchmark regions may differ from the priced region.

Memory follows the source definition: Google Cloud binary GB are preserved as GiB; explicitly decimal GB are converted using 10⁹/2³⁰. Original capacities and source units remain recorded. Catalog rows with an unspecified nominal GB byte convention retain their original values and units and remain outside the fit. Provider memory-label conventions limit comparison and do not establish differences in usable device memory.

Resource exponents are conditional statistical associations, not provider line items or causal prices. Estimated CPU/GPU contributions are not observed component charges. RAM, CPU, VRAM and GPU performance covary, and included storage, networking, provider margins and hardware generation are omitted. A high training R² or the best fixed-method comparison alone does not establish reliable generalization.

Exclusions:

- No compatible exact-VM CPU benchmark: 1350
- Not a verified single-GPU configuration: 270
- No matching Geekbench 7 GPU-model score: 47
- No compatible exact-host CPU benchmark for GPU bundle: 12
- Memory byte convention not verified: 76
