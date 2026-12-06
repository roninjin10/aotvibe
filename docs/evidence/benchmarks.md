# Benchmark results

2026-12-06T08:50:54.729Z · AMD EPYC · 4 available CPUs · Node v26.5.0 · Bun 1.4.4 · cc (Debian 12.2.0-14+deb12u1) 12.2.0

VibeLang 0.0.16 and Effect 4.1.6. Medians of 5 runs in ns/op. Ratios divide Effect JIT by the target time. Lower times are better.

| Case | Plain TS | Effect JIT | Effect binary | AOT Bun | Native preview | Bun vs JIT | Native vs JIT | Checksum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ok | 6.60 | 925.43 | 664.80 | 14.63 | 1.88 | 63.27× | 493.07× | 994024208 |
| missing | 10.36 | 2585.73 | 2230.02 | 31.29 | 1.97 | 82.64× | 1312.95× | 40400000 |
| denied | 8.70 | 2482.54 | 2149.62 | 23.03 | 0.81 | 107.78× | 3050.93× | 40100000 |
| invalid | 8.98 | 2391.53 | 2162.71 | 28.01 | 2.30 | 85.38× | 1038.26× | 40000000 |
| policy | 257.88 | 34602.67 | 31423.05 | 494.61 | 212.10 | 69.96× | 163.14× | 2984659 |
| scope | 24.21 | 6918.47 | 6422.28 | 161.49 | 3.24 | 42.84× | 2137.18× | 5068315144 |
| disk | 108190725.50 | 108121927.17 | 110300945.67 | 28791796.17 | 4617499.00 | 3.76× | 23.42× | 9425861 |

## VIP-57 worker pools

Each batch advances 16 deterministic random sequences by two million steps each. Includes dispatch and collection. One untimed batch per layer precedes timing.

| Host | Workers | Median ms | Jobs/s | vs local |
|---|---:|---:|---:|---:|
| node | local | 610.68 | 26.2 | 1.00× |
| node | 1 | 632.76 | 25.3 | 0.97× |
| node | 2 | 317.76 | 50.4 | 1.92× |
| node | 4 | 162.28 | 98.6 | 3.76× |
| bun | local | 802.70 | 19.9 | 1.00× |
| bun | 1 | 835.91 | 19.1 | 0.96× |
| bun | 2 | 414.03 | 38.6 | 1.94× |
| bun | 4 | 218.48 | 73.2 | 3.67× |

See [raw samples and ratios](benchmarks.json) and [methodology](../language.md).
