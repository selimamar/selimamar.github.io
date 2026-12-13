# Historical estimates for AWS in Northern Virginia

This series asks what a fixed set of resources would cost at each date's Linux on-demand rates. All prices are nominal USD per hour. The headline models pool several providers, so their estimates can differ from this AWS series even on the same date.

The CPU reference has 16 GiB of RAM and a Geekbench 6 multi-core score of 20,525. The GPU reference adds 3,350 GB/s of memory bandwidth for one GPU. These inputs describe the Mac mini M6 CPU and an H100 SXM. A point before either device existed is a model estimate for those fixed inputs.

## Prices and sample sizes

Each date links to its price source. The GPU total includes the host. Each sample column gives the number of machines followed by the number of families.

| Date | CPU | GPU total | GPU increment | CPU sample | GPU sample |
|---|---:|---:|---:|---:|---:|
| [2016-10-26](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20161026205455/us-east-1/index.csv) | 1.0268 | 5.6720 | 4.6451 | 13 / 3 | 2 / 1 |
| [2017-10-07](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20171007002655/us-east-1/index.csv) | 0.8155 | 5.0920 | 4.2765 | 26 / 6 | 5 / 2 |
| [2018-10-11](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20181011211712/us-east-1/index.csv) | 0.8113 | 8.0820 | 7.2706 | 77 / 14 | 8 / 3 |
| [2019-10-10](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20191010174937/us-east-1/index.csv) | 0.8747 | 8.3678 | 7.4931 | 164 / 24 | 15 / 5 |
| [2020-09-24](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20200924194735/us-east-1/index.csv) | 0.6761 | 8.5011 | 7.8249 | 230 / 32 | 16 / 5 |
| [2021-09-30](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20210930205019/us-east-1/index.csv) | 0.6833 | 8.0936 | 7.4103 | 281 / 40 | 17 / 6 |
| [2022-10-04](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20221004190654/us-east-1/index.csv) | 0.6414 | 7.6828 | 7.0413 | 399 / 56 | 25 / 7 |
| [2023-09-28](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20230928174545/us-east-1/index.csv) | 0.5728 | 7.6522 | 7.0794 | 554 / 75 | 25 / 7 |
| [2024-09-25](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20240925190622/us-east-1/index.csv) | 0.5354 | 7.2955 | 6.7601 | 620 / 82 | 43 / 10 |
| [2025-09-30](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20250930212021/us-east-1/index.csv) | 0.5010 | 6.6412 | 6.1402 | 754 / 97 | 43 / 10 |
| [2026-09-29](https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/ec2-ondemand-without-sec-sel/US%20East%20(N.%20Virginia)/Linux/index.json) | 0.5133 | 6.3264 | 5.8131 | 999 / 113 | 50 / 11 |
| [2026-11-13](https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/ec2-ondemand-without-sec-sel/US%20East%20(N.%20Virginia)/Linux/index.json) | 0.5133 | 6.3264 | 5.8131 | 999 / 113 | 50 / 11 |
| [2026-12-13](https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/ec2-ondemand-without-sec-sel/US%20East%20(N.%20Virginia)/Linux/index.json) | 0.5133 | 6.3264 | 5.8131 | 999 / 113 | 50 / 11 |

## How to read the series

- The 10 annual archives use publication dates. Subsequent observations use successful AWS checks. Missing dates stay empty.
- A match requires the same instance name, vCPU count and nominal RAM. We use frozen benchmark results, often measured years after the price. Hardware changes and missing benchmarks can bias the comparison.
- Sample composition changes with each catalog. The first GPU point rests on 2 machines in 1 family. Its accuracy on other families is unknown.
- The table below compares the CPU reference with the fastest machine at or below its RAM limit. This joint check can reveal extrapolation even when both inputs lie within their separate ranges. The bandwidth column is the largest per-device value in each GPU sample.

## Fitted coefficients and coverage

We fit **H = A × (RAM / 16)^a × (score / 5,000)^b** by least squares on logs. The GPU total is **H + n × k × B**. Here n counts GPUs and B is per-device bandwidth in GB/s. We choose a nonnegative k to minimize squared log errors of total price, giving each family equal weight. The historical diagnostics describe the training samples only.

| Date | Max score at ≤ 16 GiB | Max GB/s | A | a | b | k | Rejected |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2016-10-26 | 4,493 | 240 | 0.44770 | 0.6035 | 0.5878 | 0.00138661 | 1 |
| 2017-10-07 | 4,493 | 240 | 0.36427 | 0.6425 | 0.5707 | 0.00127657 | 1 |
| 2018-10-11 | 4,531 | 900 | 0.35638 | 0.6355 | 0.5825 | 0.00217034 | 1 |
| 2019-10-10 | 4,531 | 900 | 0.36556 | 0.6222 | 0.6178 | 0.00223674 | 1 |
| 2020-09-24 | 5,457 | 900 | 0.31517 | 0.6643 | 0.5405 | 0.00233580 | 0 |
| 2021-09-30 | 5,457 | 1,555 | 0.31863 | 0.6653 | 0.5402 | 0.00221204 | 0 |
| 2022-10-04 | 8,116 | 1,555 | 0.31074 | 0.6673 | 0.5132 | 0.00210189 | 0 |
| 2023-09-28 | 8,436 | 1,555 | 0.29211 | 0.6906 | 0.4768 | 0.00211326 | 0 |
| 2024-09-25 | 10,286 | 1,555 | 0.28224 | 0.6986 | 0.4533 | 0.00201795 | 0 |
| 2025-09-30 | 10,286 | 1,555 | 0.27192 | 0.7169 | 0.4327 | 0.00183291 | 0 |
| 2026-09-29 | 13,985 | 1,597 | 0.27173 | 0.7232 | 0.4503 | 0.00173526 | 267 |
| 2026-11-13 | 13,985 | 1,597 | 0.27173 | 0.7232 | 0.4503 | 0.00173526 | 267 |
| 2026-12-13 | 13,985 | 1,597 | 0.27173 | 0.7232 | 0.4503 | 0.00173526 | 307 |

Archived rejection counts include hardware conflicts removed during extraction. Later observations begin with the full regional catalog and also count machines without a matching benchmark. The two rejection counts have different starting populations.

## Reproduction

Run **node scripts/fit-reference-history.mjs** in the project directory. The [price extracts](../data/historical-aws-prices.json) retain archive identifiers and hashes. The [hardware mapping](../data/historical-benchmark-mapping.json) records the benchmark sources. The [full results](../data/reference-history.json) retain individual prices, input ranges, warnings and diagnostics.

Computed 2026-12-13T02:36:38.913Z · Model 1.1.0
