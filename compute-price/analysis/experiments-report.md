# CPU price estimates and alternative models

The displayed CPU model uses 2438 configurations across 318 families from 4 providers. It estimates the hourly price of a complete machine. The [GPU report](gpu-resource-report.md) uses this same CPU and RAM estimate as the host cost.

**P = 0.267594 × (ramGiB/16)^0.699699 × (cpuScore/5000)^0.464699 USD/hour**

We fit the natural log of price by ordinary least squares. RAM is measured in GiB. The CPU score is the median of distinct compatible Geekbench 6 multi-core runs for the same machine size. Each configuration has equal weight. The fitted price describes the geometric center of prices at those inputs.

The fixed CPU equation had **27.27% mean absolute percentage error** and 22.67% median error across 2438/2438 held-out configurations. The five folds keep related sizes from each provider together. Held-out log R² was 0.949, compared with 0.949 in training.

- Holding out entire providers gave 27.99% mean error across 2438/2438 machines, with log R² of 0.946.

## Comparing models on the same machines

Every model in a table sees the same training configurations and test boundaries. Errors are absolute differences as a percentage of listed price. The mean counts each configuration once. The equal-family column averages family means. Family log MSE averages within-family mean squared log errors.

The reference uses Geekbench to compare measured performance. The vCPU alternative answers a different question about allocated capacity. Comparisons below evaluate fixed equations. Picking the lowest error from a table would require an independent check.

### Does CPU Geekbench improve the same configurations?

All equations predicted 2438 shared test rows out of 2438 eligible configurations.

| Inputs | Eligible | Families | Tested | Mean error | Equal-family error | Log R² | Family log MSE |
|---|---:|---:|---:|---:|---:|---:|---:|
| RAM + CPU Geekbench | 2438 | 318 | 2438 | 27.27% | 26.43% | 0.949 | 0.1174 |
| RAM + vCPU count | 2438 | 318 | 2438 | 20.33% | 19.95% | 0.970 | 0.0685 |
| RAM only | 2438 | 318 | 2438 | 35.19% | 32.83% | 0.920 | 0.1640 |
| CPU Geekbench only | 2438 | 318 | 2438 | 67.57% | 69.05% | 0.720 | 0.8125 |
| vCPU count only | 2438 | 318 | 2438 | 33.48% | 31.89% | 0.902 | 0.1884 |

### CPU models with different data requirements

These samples differ. A lower error can reflect easier machines or different providers as well as a change in inputs.

| Inputs | Eligible | Families | Tested | Mean error | Equal-family error | Log R² | Family log MSE |
|---|---:|---:|---:|---:|---:|---:|---:|
| RAM + CPU Geekbench | 2438 | 318 | 2438 | 27.27% | 26.43% | 0.949 | 0.1174 |
| RAM + vCPU count | 3769 | 424 | 3769 | 21.90% | 21.67% | 0.970 | 0.0770 |
| RAM only | 3769 | 424 | 3769 | 36.46% | 34.49% | 0.926 | 0.1713 |
| CPU Geekbench only | 2438 | 318 | 2438 | 67.57% | 69.05% | 0.720 | 0.8125 |
| vCPU count only | 3825 | 447 | 3825 | 35.92% | 39.24% | 0.913 | 0.2431 |

### CPU selection on the broader sample

**RAM + vCPU count** was selected on 3769 configurations across 424 families. The equation below uses all eligible rows.

P = 0.325482 × (ramGiB/16)^0.501063 × (vcpus/8)^0.513470 USD/hour

Within each outer fold, the training families alone determine which inputs minimize equal-family squared log error with complete coverage. The nested procedure achieved 21.90% mean error on 3769/3769 test rows. The equation chosen can vary by fold.

| Candidate | Full-sample cross-validation loss | Outer folds choosing it |
|---|---:|---:|
| RAM + vCPU count | 0.076988 | 5 |
| RAM only | 0.171338 | 0 |
| vCPU count only | 0.214577 | 0 |

Holding the final inputs fixed gives the following transfer checks.

- Holding out providers gave 22.63% mean error across 3769/3769 machines, with log R² of 0.967.

## Alternative GPU models

These experiments compare peak single-precision throughput (FP32), GPU benchmark scores and memory. The displayed GPU estimate uses the separate [linear bandwidth model](gpu-resource-report.md).

### Add FP32 to the previously selected CPU-baseline + GPU-increment model

All equations predicted 4 shared test rows out of 56 eligible configurations.

| Inputs | Eligible | Families | Tested | Mean error | Equal-family error | Log R² | Family log MSE |
|---|---:|---:|---:|---:|---:|---:|---:|
| Existing CPU baseline + (VRAM × GPU Geekbench) increment | 56 | 8 | 4 | 36.71% | 36.71% | -6.364 | 0.1269 |
| Existing additive model + FP32 in GPU increment | 56 | 8 | 4 | 63.33% | 63.33% | -13.647 | 0.2524 |
| CPU baseline + (VRAM × FP32) increment | 56 | 8 | 4 | 74.08% | 74.08% | -17.301 | 0.3154 |

### Add FP32 or replace GPU Geekbench on the same configurations

All equations predicted 56 shared test rows out of 56 eligible configurations.

| Inputs | Eligible | Families | Tested | Mean error | Equal-family error | Log R² | Family log MSE |
|---|---:|---:|---:|---:|---:|---:|---:|
| Host RAM + CPU Geekbench + VRAM + GPU Geekbench | 56 | 8 | 56 | 44.21% | 40.72% | 0.401 | 0.2064 |
| All four original variables + FP32 | 56 | 8 | 56 | 49.68% | 48.93% | 0.238 | 0.3352 |
| Host RAM + CPU Geekbench + VRAM + FP32 | 56 | 8 | 56 | 58.95% | 65.36% | 0.052 | 0.5241 |

### Drop CPU Geekbench and memory variables on the same configurations

All equations predicted 115 shared test rows out of 115 eligible configurations.

| Inputs | Eligible | Families | Tested | Mean error | Equal-family error | Log R² | Family log MSE |
|---|---:|---:|---:|---:|---:|---:|---:|
| Host RAM + CPU Geekbench + VRAM + FP32 | 115 | 20 | 115 | 41.54% | 35.61% | 0.775 | 0.2255 |
| Host RAM + vCPU count + VRAM + FP32 | 115 | 20 | 115 | 41.21% | 36.62% | 0.752 | 0.2494 |
| Host RAM + VRAM + FP32 | 115 | 20 | 115 | 40.89% | 36.50% | 0.758 | 0.2479 |
| Host RAM + vCPU count + FP32 | 115 | 20 | 115 | 51.93% | 46.63% | 0.581 | 0.3920 |
| Host vCPU count + FP32 | 115 | 20 | 115 | 51.43% | 50.20% | 0.685 | 0.4200 |
| FP32 only | 115 | 20 | 115 | 66.91% | 62.51% | 0.637 | 0.6178 |

**Unstable fit.** For “Host RAM + vCPU count + FP32”, the largest miss was a factor of 15.73 on gcp:n1-highcpu-4 + 1× v100. With gcp:n1 held out, the maximum variance inflation factor was 11.5. The remaining inputs were so closely related that their separate effects were hard to estimate. The table keeps the extreme errors.

### Does memory add value when no Geekbench score is required?

All equations predicted 285 shared test rows out of 285 eligible configurations.

| Inputs | Eligible | Families | Tested | Mean error | Equal-family error | Log R² | Family log MSE |
|---|---:|---:|---:|---:|---:|---:|---:|
| Host RAM + vCPU count + VRAM + FP32 | 285 | 31 | 285 | 55.34% | 49.17% | 0.346 | 0.2938 |
| Host RAM + vCPU count + FP32 | 285 | 31 | 285 | 67.71% | 65.40% | -0.150 | 0.4604 |
| Host vCPU count + FP32 | 285 | 31 | 285 | 62.60% | 64.71% | 0.261 | 0.4224 |
| VRAM + FP32 | 285 | 31 | 285 | 66.39% | 49.40% | 0.666 | 0.2875 |
| FP32 only | 285 | 31 | 285 | 63.53% | 65.68% | 0.662 | 0.4536 |

**Unstable fit.** For “Host RAM + vCPU count + VRAM + FP32”, the largest miss was a factor of 18.14 on gcp:n1-highcpu-2 + 8× v100. With gcp:n1 held out, the maximum variance inflation factor was 10.6. The remaining inputs were so closely related that their separate effects were hard to estimate. The table keeps the extreme errors.

### GPU models with different data requirements

These samples differ. A lower error can reflect easier machines or different providers as well as a change in inputs.

| Inputs | Eligible | Families | Tested | Mean error | Equal-family error | Log R² | Family log MSE |
|---|---:|---:|---:|---:|---:|---:|---:|
| Host RAM + CPU Geekbench + VRAM + GPU Geekbench | 56 | 8 | 56 | 44.21% | 40.72% | 0.401 | 0.2064 |
| All four original variables + FP32 | 56 | 8 | 56 | 49.68% | 48.93% | 0.238 | 0.3352 |
| Host RAM + CPU Geekbench + VRAM + FP32 | 115 | 20 | 115 | 41.54% | 35.61% | 0.775 | 0.2255 |
| Host RAM + vCPU count + VRAM + FP32 | 285 | 31 | 285 | 55.34% | 49.17% | 0.346 | 0.2938 |
| Host RAM + vCPU count + FP32 | 290 | 32 | 290 | 67.75% | 65.51% | -0.179 | 0.4643 |
| Host RAM + VRAM + FP32 | 285 | 31 | 285 | 56.90% | 49.31% | 0.286 | 0.2974 |
| Host vCPU count + FP32 | 298 | 39 | 298 | 62.41% | 64.49% | 0.283 | 0.4148 |
| Host vCPU count + FP32 + GPU count | 298 | 39 | 298 | 47.77% | 45.89% | 0.661 | 0.2658 |
| VRAM + FP32 | 285 | 31 | 285 | 66.39% | 49.40% | 0.666 | 0.2875 |
| VRAM only | 335 | 51 | 335 | 55.79% | 37.75% | 0.767 | 0.1946 |
| FP32 only | 298 | 39 | 298 | 62.97% | 64.28% | 0.672 | 0.4469 |
| GPU Geekbench only | 69 | 14 | 69 | 45.51% | 34.72% | 0.525 | 0.1883 |

### GPU selection on the broader sample

**Host vCPU count + FP32 + GPU count** was selected on 298 configurations across 39 families. The equation below uses all eligible rows.

P = 1.965511 × (vcpus/8)^0.140991 × (gpuFp32Tflops/30)^0.491286 × (gpuCount/1)^0.546309 USD/hour

Within each outer fold, the training families alone determine which inputs minimize equal-family squared log error with complete coverage. The nested procedure achieved 47.77% mean error on 298/298 test rows. The equation chosen can vary by fold.

| Candidate | Full-sample cross-validation loss | Outer folds choosing it |
|---|---:|---:|
| Host vCPU count + FP32 | 0.414839 | 0 |
| Host vCPU count + FP32 + GPU count | 0.265846 | 39 |
| FP32 only | 0.446941 | 0 |

Holding the final inputs fixed gives the following transfer checks.

- Holding out providers gave 47.36% mean error across 298/298 machines, with log R² of 0.624.

- Holding out GPU hardware models gave 64.24% mean error across 298/298 machines, with log R² of 0.574.

### Earlier GPU procedure

On 56 shared test machines the [earlier procedure](model-report.md) had 36.04% mean error and the broader FP32 procedure had 35.42%. Their training data and selection rules also differ.

## Scope and reproduction

Of 4295 catalog rows, 3825 CPU and 355 GPU configurations passed the initial price and hardware filters. Each comparison then requires complete inputs. We exclude failed providers, prices outside the 36-hour window, burstable or shared CPUs and partial or unknown GPU allocations.

Run **node scripts/fit-experiments.mjs** in the project directory. The [full results](../data/experiments.json) include fitted parameters, validation splits, exclusions and unit conventions. [FP32 mappings](../data/gpu-fp32.json) document peak rates per device.

Snapshot 2026-12-13T02:36:14.630Z · Computed 2026-12-13T02:36:36.758Z · Model 1.3.0 · Input signature c6387f8b
