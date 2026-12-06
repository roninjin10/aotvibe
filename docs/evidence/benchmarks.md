# Benchmark results

2026-12-06T08:53:19.147Z · AMD EPYC · 4 available CPUs · Node v26.5.0 · Bun 1.4.4 · cc (Debian 12.2.0-14+deb12u1) 12.2.0

VibeLang 0.0.16 and Effect 4.1.6. Medians of 5 runs in ns/op. Ratios divide Effect JIT by the target time. Lower times are better.

| Case | Plain TS | Effect JIT | Effect binary | AOT Bun | Native preview | Bun vs JIT | Native vs JIT | Checksum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ok | 7.58 | 938.71 | 752.65 | 15.49 | 2.52 | 60.60× | 373.18× | 994024208 |
| missing | 10.29 | 2635.61 | 2391.59 | 39.48 | 2.70 | 66.76× | 976.69× | 40400000 |
| denied | 8.41 | 2519.88 | 2159.25 | 31.74 | 1.34 | 79.40× | 1884.43× | 40100000 |
| invalid | 9.00 | 2531.91 | 2162.87 | 29.82 | 2.95 | 84.92× | 857.58× | 40000000 |
| policy | 277.04 | 38911.08 | 34773.00 | 544.60 | 216.56 | 71.45× | 179.68× | 2984659 |
| scope | 24.46 | 7224.74 | 6467.84 | 160.43 | 3.67 | 45.03× | 1965.98× | 5068315144 |
| disk | 126497009.17 | 126939736.67 | 126641112.83 | 34625754.67 | 5248330.83 | 3.67× | 24.19× | 9425861 |

## VIP-57 worker pools

Each batch advances 16 deterministic random sequences by two million steps each. Includes dispatch and collection. One untimed batch per layer precedes timing.

| Host | Workers | Median ms | Jobs/s | vs local |
|---|---:|---:|---:|---:|
| node | local | 761.21 | 21.0 | 1.00× |
| node | 1 | 782.93 | 20.4 | 0.97× |
| node | 2 | 402.20 | 39.8 | 1.89× |
| node | 4 | 208.01 | 76.9 | 3.66× |
| bun | local | 951.61 | 16.8 | 1.00× |
| bun | 1 | 1091.52 | 14.7 | 0.87× |
| bun | 2 | 504.33 | 31.7 | 1.89× |
| bun | 4 | 277.28 | 57.7 | 3.43× |

See [raw samples and ratios](benchmarks.json) and [methodology](../language.md).
