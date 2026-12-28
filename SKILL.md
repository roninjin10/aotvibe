---
name: aotvibe
description: Build, verify and extend AotVibe workloads, VibeLang 0.0.16 AOT programs and VIP-57 compute layers. Use when changing benchmarks, worker RPC or compiler fixtures.
---

# AotVibe

Use Node 26.15.1, Bun 1.4.5 and a C compiler on Linux. Install with `bun install --frozen-lockfile`. Run commands from the checkout with `node bin/aotvibe.mjs`.

1. Run `check` for the service project and TypeScript twins. Use `build` for the AOT subset. Inspect the analysis and `dist/suite.ts` plus its worker entry. Verify that the numeric shard appears as a multi-core kernel.
2. Keep the transport contract in `src/engine.vibe`. Declare schema parameters, explicit Effect or Stream return types and schema errors. Export the service and default implementation layer. Import the worker handle with one default binding.
3. Keep one caller in `src/pool.vibe`. Exercise local, pool and loopback with identical assertions in `test/transports.mjs`. Scope worker runtimes and close the HTTP listener on failure.
4. Mirror each new workload in `bench/suite.vibe`, `bench/effect.ts` and `bench/plain.ts`. Match inputs, warmups, iterations, release order and observable results. Add its count to `bench/run.mjs`. Keep functions that cross AOT workers numeric and self-contained.
5. Run `test` before benchmarking. A mismatch blocks publication. For a compiler regression preserve a minimal fixture, the exact code and the target that rejected it.
6. Run `bench 5` on an idle four-vCPU host and inspect `report`. The benchmark refreshes both files under `docs/evidence/` and the README tables. Review the host description, run `node test/evidence.mjs` and commit both evidence files and `README.md` together. Record host, versions, denominator, raw samples and limitations. Report slowdowns as well as wins. Never substitute an upstream result for a local measurement.

## Tested examples

<!-- smithers:examples -->
- Running `aotvibe prompt` prints the agent guide from SKILL.md. [Test](test/docs.test.mjs#L9)
- The report command reproduces the saved benchmark table from the recorded measurements. [Test](test/docs.test.mjs#L13)
- The benchmark rejects even round counts before starting a build. [Test](test/docs.test.mjs#L21)
<!-- tests c5e22bd25969031a3c86f32d40d731343cb010ef184ef70c841492f8dbbf7228 -->
<!-- /smithers:examples -->
