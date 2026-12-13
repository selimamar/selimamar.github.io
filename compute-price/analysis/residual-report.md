# How far the displayed estimates miss

These checks use the same whole-machine predictions as the price plots for 2026-12-13T02:36:14.630Z. Each prediction comes from a fit that excluded the machine's family. We count each configuration once and retain every error.

The signed error is **ln(listed price / predicted price)**. Positive values mean the estimate was too low. A mean near zero can hide large misses in opposite directions. The last column measures the average absolute difference as a percentage of the listed price.

| Model | Machines | Families | Mean log error | Std. dev. | Skewness | Excess kurtosis | Mean absolute % error |
|---|---:|---:|---:|---:|---:|---:|---:|
| CPU | 2438 | 318 | 0.0003 | 0.3348 | 0.2628 | -0.0772 | 27.27% |
| GPU | 115 | 20 | 0.0093 | 0.2871 | 0.1766 | -0.8825 | 23.94% |

## Errors by provider

These are subsets of the same family tests. Other families at the same provider can still appear in training. Small samples can reflect a single hardware family.

| Model | Provider | Machines | Families | Mean log error | Mean absolute % error |
|---|---|---:|---:|---:|---:|
| CPU | Alibaba Cloud | 250 | 44 | 0.0383 | 25.85% |
| CPU | AWS | 1100 | 132 | 0.0476 | 27.72% |
| CPU | Microsoft Azure | 807 | 124 | -0.0820 | 26.46% |
| CPU | Google Cloud | 281 | 18 | 0.0172 | 29.11% |
| GPU | Alibaba Cloud | 10 | 3 | 0.1793 | 27.38% |
| GPU | AWS | 48 | 11 | -0.0647 | 19.09% |
| GPU | Microsoft Azure | 4 | 2 | -0.5238 | 69.03% |
| GPU | Google Cloud | 53 | 4 | 0.0845 | 24.29% |

## Reading the charts

The bell curve uses the observed mean and maximum-likelihood standard deviation (variance divisor n). The histogram uses density so that the bar areas sum to one. Related machine sizes and shared training sets make the errors dependent. The curve describes their shape and cannot supply a calibrated prediction interval. Choosing the GPU equation after inspecting the comparisons can make its reported accuracy optimistic.

The [saved residuals](../data/residual-diagnostics.json) include each listed price, prediction and log error. Run **node scripts/fit-residuals.mjs** to regenerate them. See also the [NIST guide to residual analysis](https://www.itl.nist.gov/div898/handbook/pri/section2/pri24.htm).
