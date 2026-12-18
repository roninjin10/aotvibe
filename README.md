# AotVibe

[![CI](https://github.com/roninjin10/aotvibe/actions/workflows/ci.yml/badge.svg)](https://github.com/roninjin10/aotvibe/actions/workflows/ci.yml)

How much does a typed failure cost inside a hot loop? Can a service move between the main thread, a worker pool and an HTTP server without changing the caller? AotVibe tests both questions with the published **VibeLang 0.0.16** compiler and **Effect 4.2.1**.

## Run it

Use Linux, Node 26.15.1, Bun 1.4.5 and clang or gcc. The native target is experimental.

```sh
bun install --frozen-lockfile
node bin/aotvibe.mjs check
node bin/aotvibe.mjs build
./dist/aotvibe                 # standalone Bun AOT benchmark executable
./dist/native                  # native preview
node bin/aotvibe.mjs compute examples/demo.compute 2
node bin/aotvibe.mjs test      # includes rebuild and one differential round
node bin/aotvibe.mjs bench 5   # replace evidence with five measured rounds
node bin/aotvibe.mjs report    # read checked-in results
node bin/aotvibe.mjs prompt    # print SKILL.md
```

A [`.compute` file](examples/demo.compute) is a JSON array of jobs. Choose `local`, `1`, `2`, `4` or a trusted HTTP RPC URL as the final argument. Results preserve input order. Use integer seeds from 1 through 2,147,483,646 and step counts from 1 through 100 million.

## Measured in Cloudflare

Four-vCPU `node26` sandbox. Each AOT program and all three baselines must agree on every final sample and checksum. The table shows median ns/op. Each speedup divides stock Effect JIT time by the corresponding AOT time.

| Case | Plain TS | Effect JIT | Effect binary | AOT Bun | Native preview | Bun vs JIT | Native vs JIT | Checksum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ok | 7.58 | 938.71 | 752.65 | 15.49 | 2.52 | 60.60× | 373.18× | 994024208 |
| missing | 10.29 | 2635.61 | 2391.59 | 39.48 | 2.70 | 66.76× | 976.69× | 40400000 |
| denied | 8.41 | 2519.88 | 2159.25 | 31.74 | 1.34 | 79.40× | 1884.43× | 40100000 |
| invalid | 9.00 | 2531.91 | 2162.87 | 29.82 | 2.95 | 84.92× | 857.58× | 40000000 |
| policy | 277.04 | 38911.08 | 34773.00 | 544.60 | 216.56 | 71.45× | 179.68× | 2984659 |
| scope | 24.46 | 7224.74 | 6467.84 | 160.43 | 3.67 | 45.03× | 1965.98× | 5068315144 |
| disk | 126497009.17 | 126939736.67 | 126641112.83 | 34625754.67 | 5248330.83 | 3.67× | 24.19× | 9425861 |

A request here is an in-memory policy decision. Each scope owns two logical handles. The disk case counts hits for two million random points per batch. Its AOT runs request four threads while synchronous Effect fibers share one JS thread. Treat the ratios as workload-specific. Plain TS, native preview and Bun can optimize constant responses differently.

[Raw runs](docs/evidence/benchmarks.json) · [Tables](docs/evidence/benchmarks.md) · [Methodology and compiler limits](docs/language.md)

## One caller, three layers

```vibe
import local, { ComputeEngine } from "./engine.vibe"
import worker from "./engine.vibe" with { type: "worker" }
import { ExperimentalNodeRpc } from "vibelang-runtime/experimental/platform-node"
import { remote } from "./rpc.vibe"

const pool = Layer.provide(
  Experimental.Rpc.workers(worker, { size: 4 }), ExperimentalNodeRpc.layer
)

effect function runJob() {
  const engine = try ComputeEngine
  return try engine.compute({ seed: 1, steps: 10 })
}

// Choose local, pool or remote(url) at the composition root.
await runPromise(Effect.provide(runJob(), pool))
```

The [tested caller](src/pool.vibe) also catches `InvalidJob` and collects a progress stream. The [transport test](test/transports.mjs) uses an ephemeral loopback listener and exercises all three layers on Node and Bun. The [worker benchmark](bench/workers.mjs) checks thread IDs before timing calls. The [AOT suite](bench/suite.vibe) uses a separate Sendable kernel with `try.all`.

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

## Extend it

Read [SKILL.md](SKILL.md) before adding a workload. CI rebuilds both targets, checks nine [negative fixtures](test/fixtures), exercises the layers and compares all runners. CI gates correctness. Timing depends on the machine.
