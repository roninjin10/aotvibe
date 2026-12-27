# Benchmark results

2026-12-27T08:02:58.816Z · AMD EPYC · 4 available CPUs · Node v26.15.1 · Bun 1.4.5 · cc (Debian 12.2.0-14+deb12u1) 12.2.0

VibeLang 0.0.16 and Effect 4.2.1. Medians of 5 runs in ns/op. Ratios divide Effect JIT by the target time. Lower times are better.

| Case | Plain TS | Effect JIT | Effect binary | AOT Bun | Native preview | Bun vs JIT | Native vs JIT | Checksum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ok | 5.30 | 686.07 | 432.92 | 11.40 | 1.57 | 60.18× | 436.12× | 994024208 |
| missing | 5.21 | 1991.81 | 1718.43 | 24.71 | 1.61 | 80.61× | 1240.14× | 40400000 |
| denied | 4.05 | 1881.64 | 1945.88 | 25.06 | 0.65 | 75.10× | 2883.34× | 40100000 |
| invalid | 5.45 | 2193.01 | 1785.19 | 22.41 | 1.52 | 97.84× | 1444.86× | 40000000 |
| policy | 219.11 | 32939.53 | 28686.93 | 433.86 | 187.67 | 75.92× | 175.51× | 2984659 |
| scope | 23.34 | 6885.23 | 6213.29 | 168.80 | 2.92 | 40.79× | 2357.95× | 5068315144 |
| disk | 102146400.50 | 102702978.83 | 103792697.17 | 27427481.67 | 4606151.33 | 3.74× | 22.30× | 9425861 |

## VIP-57 worker pools

Each batch advances 16 deterministic random sequences by two million steps each. Includes dispatch and collection. One untimed batch per layer precedes timing.

| Host | Workers | Median ms | Jobs/s | vs local |
|---|---:|---:|---:|---:|
| node | local | 601.79 | 26.6 | 1.00× |
| node | 1 | 622.35 | 25.7 | 0.97× |
| node | 2 | 309.98 | 51.6 | 1.94× |
| node | 4 | 160.24 | 99.9 | 3.76× |
| bun | local | 787.31 | 20.3 | 1.00× |
| bun | 1 | 811.92 | 19.7 | 0.97× |
| bun | 2 | 407.13 | 39.3 | 1.93× |
| bun | 4 | 214.68 | 74.5 | 3.67× |

See [raw samples and ratios](benchmarks.json) and [methodology](../language.md).
