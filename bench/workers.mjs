import { strict as assert } from "node:assert"
import { Effect, ManagedRuntime } from "effect"
import local, { ComputeEngine } from "../dist/engine.js"
import { pool } from "../dist/pool.js"

const jobs = Array.from({length: 16}, (_, i) => ({seed: i + 1, steps: 2000000}))
const work = Effect.gen(function* () {
  const engine = yield* ComputeEngine
  return yield* Effect.forEach(jobs, job => engine.compute(job), {concurrency:"unbounded"})
})
const runs = Number(process.argv[2] ?? 3)
const measurements = []
let expected
for (const size of [0, 1, 2, 4]) {
  const runtime = ManagedRuntime.make(size ? pool(size) : local)
  try {
    const warmup = await runtime.runPromise(work)
    expected ??= warmup
    assert.deepEqual(warmup, expected)
    const ids = await runtime.runPromise(Effect.gen(function* () {
      const engine = yield* ComputeEngine
      return yield* Effect.forEach(jobs, () => engine.thread(), {concurrency:"unbounded"})
    }))
    const threads = [...new Set(ids)]
    console.error({size, threads})
    assert.equal(threads.length, size || 1)
    if (size) assert.ok(!threads.includes(0))
    const ms = []
    for (let i = 0; i < runs; i++) {
      const start = performance.now()
      const results = await runtime.runPromise(work)
      ms.push(performance.now() - start)
      assert.deepEqual(results, expected)
    }
    measurements.push({size,threads,ms,checksum:expected.reduce((a,b) => a+b,0)})
  } finally {
    await runtime.dispose()
  }
}
console.log(JSON.stringify(measurements))
