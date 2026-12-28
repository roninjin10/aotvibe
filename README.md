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
node bin/aotvibe.mjs bench 5   # refresh evidence and README tables with five measured rounds
node bin/aotvibe.mjs report    # read checked-in results
node bin/aotvibe.mjs prompt    # print SKILL.md
```

A [`.compute` file](examples/demo.compute) is a JSON array of jobs. Choose `local`, `1`, `2`, `4` or a trusted HTTP RPC URL as the final argument. Results preserve input order. Use integer seeds from 1 through 2,147,483,646 and step counts from 1 through 100 million.

## Measured in Cloudflare

The benchmark ran in a four-vCPU Cloudflare sandbox. Each AOT program and all three baselines must agree on every final sample and checksum. The table shows median ns/op. Each speedup divides stock Effect JIT time by the corresponding AOT time.

<!-- benchmark-cases -->
Measured with Effect 4.2.1, Node 26.15.1 and Bun 1.4.5.

| Case | Plain TS | Effect JIT | Effect binary | AOT Bun | Native preview | Bun vs JIT | Native vs JIT | Checksum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ok | 5.30 | 686.07 | 432.92 | 11.40 | 1.57 | 60.18× | 436.12× | 994024208 |
| missing | 5.21 | 1991.81 | 1718.43 | 24.71 | 1.61 | 80.61× | 1240.14× | 40400000 |
| denied | 4.05 | 1881.64 | 1945.88 | 25.06 | 0.65 | 75.10× | 2883.34× | 40100000 |
| invalid | 5.45 | 2193.01 | 1785.19 | 22.41 | 1.52 | 97.84× | 1444.86× | 40000000 |
| policy | 219.11 | 32939.53 | 28686.93 | 433.86 | 187.67 | 75.92× | 175.51× | 2984659 |
| scope | 23.34 | 6885.23 | 6213.29 | 168.80 | 2.92 | 40.79× | 2357.95× | 5068315144 |
| disk | 102146400.50 | 102702978.83 | 103792697.17 | 27427481.67 | 4606151.33 | 3.74× | 22.30× | 9425861 |
<!-- /benchmark-cases -->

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

<!-- benchmark-workers -->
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
<!-- /benchmark-workers -->

Values below 1× mean dispatch and collection cost more than the time saved by running jobs in parallel.

## Extend it

Read [SKILL.md](SKILL.md) before adding a workload. CI rebuilds both targets, checks nine [negative fixtures](test/fixtures), exercises the layers and compares all runners. CI gates correctness. Timing depends on the machine.

## Tested examples

<!-- smithers:examples -->
- Running `aotvibe prompt` prints the agent guide from SKILL.md. [Test](test/docs.test.mjs#L9)
- The report command reproduces the saved benchmark table from the recorded measurements. [Test](test/docs.test.mjs#L13)
- The benchmark rejects even round counts before starting a build. [Test](test/docs.test.mjs#L21)
<!-- tests c5e22bd25969031a3c86f32d40d731343cb010ef184ef70c841492f8dbbf7228 -->
<!-- /smithers:examples -->

[Refresh these examples](https://github.com/smithersai/action/blob/40d0826e9f0fab38e189aa64ab8fa6a25af23303/docs/README.md) after changing the tests.
