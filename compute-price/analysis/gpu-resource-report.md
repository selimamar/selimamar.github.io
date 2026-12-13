# GPU price estimates and model comparisons

The displayed equation estimates the hourly price of a whole machine in USD.

**P = H + n × (0.00186839 × B)**

H is the [CPU and RAM estimate](experiments-report.md). The GPU contribution scales with the number of full GPUs (n) and memory bandwidth per device (B, in GB/s). The fit minimizes squared log errors in total price, giving each machine family equal weight. It keeps every observation, including the 3 priced at or below its fitted host cost.

The catalog for December 12, 2026 (Pacific time) contains 355 eligible whole-GPU candidates before matching. The comparison uses 115 complete configurations across 20 provider-specific families and 11 GPU models. All candidates require the same data, including FP32 throughput and VRAM, even when an equation omits them.

## Reading the checks

Each split refits both stages, excluding the test machines' families from the CPU baseline. Errors measure absolute differences as a percentage of the listed price. The mean and median count each configuration once. The equal-family column averages family means. Check test counts before comparing models.

We chose the bandwidth equation after examining alternatives. These results describe how the fixed equations performed on this sample. Independent data would be needed to test the choice itself.

## Holding out one machine family at a time

| GPU contribution | Tested | Mean error | Median error | Equal-family error | Log R² |
|---|---:|---:|---:|---:|---:|
| Bandwidth only · linear | 115/115 | 23.94% | 22.00% | 29.53% | 0.941 |
| VRAM only · linear | 115/115 | 44.55% | 39.53% | 41.72% | 0.820 |
| Bandwidth only · power law | 115/115 | 26.37% | 24.76% | 30.24% | 0.940 |
| VRAM only · power law | 115/115 | 47.54% | 45.99% | 42.74% | 0.821 |
| additive GPU resources | 115/115 | 23.94% | 22.00% | 29.53% | 0.941 |
| multiplicative GPU resources | 115/115 | 26.37% | 24.76% | 30.24% | 0.940 |

## Holding out one GPU model across providers

| GPU contribution | Tested | Mean error | Median error | Equal-family error | Log R² |
|---|---:|---:|---:|---:|---:|
| Bandwidth only · linear | 115/115 | 25.51% | 22.00% | 31.01% | 0.931 |
| VRAM only · linear | 115/115 | 47.76% | 41.09% | 44.03% | 0.778 |
| Bandwidth only · power law | 115/115 | 29.53% | 28.30% | 31.33% | 0.924 |
| VRAM only · power law | 115/115 | 55.70% | 46.67% | 47.56% | 0.728 |
| additive GPU resources | 115/115 | 25.69% | 22.00% | 31.24% | 0.929 |
| multiplicative GPU resources | 115/115 | 29.74% | 28.30% | 31.58% | 0.922 |

## Sensitivity of the reference price

Applying each refitted equation to the same reference shows how much the choice of machines matters. The all-data estimate is $6.775 per hour.

- Omitting one machine family at a time gave totals from $6.510 to $7.042 per hour.
- Omitting one GPU hardware model at a time gave totals from $5.894 to $7.327 per hour.
- Omitting the H100 group (3 configurations) gave $6.974 per hour for the same reference.

These ranges summarize the observed refits. They have no prescribed confidence level and may miss larger errors on hardware outside the sample.

## What changes with other GPU inputs

Per-device bandwidth and VRAM have a correlation of 0.823 across 115 configurations. Many configurations share hardware. Correlation and zero coefficients in a constrained fit cannot establish the market value of an individual component.

F is peak dense FP32 throughput in TFLOPS per GPU. V is nominal memory in GiB per GPU under the catalog's unit conventions. Each equation counts the devices once. The additive coefficients and power-law exponents are constrained to be nonnegative.

| GPU contribution | Fitted equation in USD per hour |
|---|---|
| Bandwidth only · linear | P = H + n × (0.00186839 × B) |
| VRAM only · linear | P = H + n × (0.05256382 × V) |
| Bandwidth only · power law | P = H + n × (1.882048 × (B/1000)^0.866831) |
| VRAM only · power law | P = H + n × (1.989139 × (V/40)^0.720737) |
| CPU baseline + additive GPU resources | P = H + n × (0.00000000 × F + 0.00186839 × B + 0.00000000 × V) |
| CPU baseline + multiplicative GPU resources | P = H + n × (1.882048 × (F/30)^0.000000 × (B/1000)^0.866831 × (V/40)^0.000000) |

The earlier joint RAM, CPU score, VRAM and FP32 model tested 115/115 of these machines with a mean error of 41.54%. It also changes the fitting objective, so the comparison cannot isolate the effect of bandwidth.

## Inputs and reproduction

Run **node scripts/fit-gpu-resources.mjs** in the project directory. The [full results](../data/gpu-resource-experiments.json) retain every prediction, missing-input count, fold fit and solver diagnostic. See the [bandwidth](../data/gpu-bandwidth.json) and [FP32](../data/gpu-fp32.json) mappings for sources and variants. Hardware peaks describe specifications and may differ from application performance.

Snapshot 2026-12-13T02:36:14.630Z · Computed 2026-12-13T02:36:38.248Z · Model 1.1.0 · Input signature 8df64ca6
