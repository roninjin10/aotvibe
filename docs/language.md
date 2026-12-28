# Language and measurement notes

## Two compiler paths

The npm packages `vibelang` and `vibelang-runtime` are pinned to 0.0.16. The first exposes both `vibe` and `vibelang`. The registry returned 404 for a separate `vibelang-aot-runtime` package. Both targets built with the pinned dependencies here.

```sh
bun install --frozen-lockfile
npx --no-install vibe aot --help
mkdir -p dist
npx --no-install vibe -p .
npx --no-install vibe aot bench/suite.vibe --threads 4 --report --emit-only -o dist/suite.ts
npx --no-install vibe aot bench/suite.vibe --threads 4 -o dist/aotvibe
npx --no-install vibe aot bench/suite.vibe --threads 4 --target=native --preview-native -o dist/native
```

The ordinary project compiles the schema service and its callers to ESM. AOT takes a separate whole-program entry. Its host timing and stdout calls belong to the benchmark harness. Running those files through the ordinary project checker can trigger platform diagnostics. AOT reported one monomorphic service, three tagged errors, one zero-allocation scope and one multi-core kernel. The emitted worker is a separate entry bundled into the executable. Released Bun used `bun build --compile` without trimming.

In the router, `try Directory` reads the service supplied by `provide Live`. A failed lookup or a thrown typed error reaches the matching recovery arm. In the scope, acquiring the connection before the cursor means the cursor releases first. Each release feeds an order-sensitive rolling hash into the checksum. The recursive policy walk uses 64–79 levels. This measures nested calls and makes no guarantee of unlimited native stack depth.

Native preview uses checked integer arithmetic for these workloads. All products in the integer generator fit within the exact JavaScript range. Avoid assuming arbitrary objects, Math calls or unrestricted JavaScript semantics lower to C. The suite verifies only the programs and inputs exercised here.

## Location transparency

`schema service` generates a service key and an RPC group. The default layer exports the implementation. A normal import obtains that layer, while the worker attribute creates a handle. The pool uses the Node-compatible RPC host on Node and Bun. `src/rpc.vibe` wires the same service into NDJSON over HTTP with `Experimental.Rpc.serve` and `Experimental.Rpc.client`. The integration test binds an ephemeral loopback port. The listener is a test adapter without authentication, TLS or exposure to other machines.

`InvalidJob` carries both the seed and step count. Update the worker or HTTP server and its client together because the earlier error schema omitted the seed. The compute CLI also reports the one-based job number.

`inspectEngine` runs the success case, recovers InvalidJob and collects progress. The worker benchmark keeps one ManagedRuntime per size, warms it, checks the thread identities, times the full ordered batch and disposes the runtime. It checks every result against local execution and the aggregate across hosts. The service kernel advances a deterministic sequence. Its milliseconds measure RPC plus compute, independently of the AOT disk simulation.

## Measurement protocol

Run `node bin/aotvibe.mjs bench 5` to rebuild, replace both evidence files and refresh the measured versions and tables in the README. Review the host description and interpretation after each run. Run `node test/evidence.mjs` to check that the numbers agree, then commit both files under `docs/evidence/` and `README.md` together.

Each host runs all timed worker rounds in a single child process with a two-minute base timeout plus 20 seconds per round, capped at 2,147,483,647 ms. Each round rotates the starting runner. Each executable runs in a fresh process. Timers surround the hot loops and exclude process startup, build time, warmup and console output. Each case warms for 1,000 iterations except disk, which warms for two batches. Scope warmup contributes to the initial release hash. Each line carries the case, iteration count, elapsed milliseconds, final sample and sum. The harness checks all five columns, compares the final sample and sum across every runner and round, and converts elapsed milliseconds to ns/op before taking medians.

| Case | One operation |
|---|---|
| ok | Authenticate and look up a tenant via the directory |
| missing | Recover a directory miss as 404 |
| denied | Reject a token as 401 before lookup |
| invalid | Reject a negative ID as 400 |
| policy | Resolve one recursive chain of inherited limits |
| scope | Acquire and release two logical handles in LIFO order |
| disk | Four numeric shards of 500,000 points each, counting quarter-disk hits |

Plain TS uses direct status returns and try/finally. Stock Effect uses untraced generators, tagged errors, a provided layer and scoped finalizers. Its concurrent Effect.all schedules CPU-bound synchronous shards on one JS thread. Both AOT targets request four threads. A disk ratio therefore includes parallelism. `dist/effect` embeds the same Effect TS entry as the JIT run. A Bun executable still uses a JS engine. These ratios compare specific implementations, including different optimization opportunities. Constant error statuses can be folded by an optimizer. Short loops are sensitive to timer noise, and shared CPU scheduling affects worker scaling. No network, database or production latency is modeled.

## Compiler guardrails

| Code | Fixture |
|---|---|
| EK5701 | Property in a schema service |
| EK2109 | Plain interface on an RPC boundary |
| EK5702 | Worker default export is a number |
| EK5703 | Named worker binding |
| AOT001 | Import of vibelang-runtime |
| AOT002 | Unsupported producer syntax |
| AOT003 | Unlowered Console |
| AOT004 | Local succeed shadows an intrinsic |
| AOT005 | Native preview cannot lower the Math call |

See the upstream [AOT reference](https://github.com/smithersai/vibelang/blob/172b208b0059a40d6d835b7b07836ca09d02c567/docs/user/src/vibelang-features/aot.md), [differential benchmarks](https://github.com/smithersai/vibelang/tree/172b208b0059a40d6d835b7b07836ca09d02c567/experiments/bench/aot) and [VIP-57 guide](https://github.com/smithersai/vibelang/blob/172b208b0059a40d6d835b7b07836ca09d02c567/docs/user/src/vibelang-features/126-schema-services-and-workers.md). The executable tests here determine which forms work in the published release.

## Tested examples

<!-- smithers:examples -->
- Running `aotvibe prompt` prints the agent guide from SKILL.md. [Test](../test/docs.test.mjs#L9)
- The report command reproduces the saved benchmark table from the recorded measurements. [Test](../test/docs.test.mjs#L13)
- The benchmark rejects even round counts before starting a build. [Test](../test/docs.test.mjs#L21)
<!-- tests c5e22bd25969031a3c86f32d40d731343cb010ef184ef70c841492f8dbbf7228 -->
<!-- /smithers:examples -->
