// Differential test: generated jobs run through the local and worker-pool layers
// and are checked against a closed-form oracle. Requires a prior build.
// Replay: GENERATED_SEED=<seed> node test/generated.mjs (or bun)
import { strict as assert } from "node:assert"
import { threadId } from "node:worker_threads"
import { Effect, Stream } from "effect"
import local, { ComputeEngine } from "../dist/engine.js"
import { pool } from "../dist/pool.js"

const MODULUS = 2147483647
const CHUNK = 250000
const MAX_STEPS = 100000000
const ROUNDS = 6
const seed = Number(process.env.GENERATED_SEED ?? 20570057) >>> 0
const replay = `GENERATED_SEED=${seed} ${process.versions.bun ? "bun" : "node"} test/generated.mjs`

// Mulberry32, deliberately unrelated to the generator under test.
let state = seed
function random() {
  state = (state + 0x6d2b79f5) | 0
  let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
}
const int = (min, max) => min + Math.floor(random() * (max - min + 1))

const goodSeed = () => int(0, 3) === 0 ? MODULUS - int(1, 3) : int(1, MODULUS - 1)
const goodSteps = [
  () => int(1, 64),
  () => 1 + (int(0, 2 ** 18 - 1) >> int(0, 17)),
  () => CHUNK * int(1, 2) + int(-1, 1)
]
const badSeed = [
  () => 0 - int(0, 1000),
  () => int(1, 1000000) + 0.5,
  () => MODULUS + int(0, 2),
  () => 2 ** 53
]
const badSteps = [
  () => 0 - int(0, 1000),
  () => int(1, 1000) + 0.5,
  () => MAX_STEPS + int(1, 3)
]

// Validity comes from construction, so the oracle never repeats the validator.
// Every round visits every class, whichever seed is used.
const cases = []
for (let round = 0; round < ROUNDS; round++) {
  for (const steps of goodSteps) cases.push({ valid: true, job: { seed: goodSeed(), steps: steps() } })
  for (const bad of badSeed) cases.push({ valid: false, job: { seed: bad(), steps: int(1, 64) } })
  for (const bad of badSteps) cases.push({ valid: false, job: { seed: goodSeed(), steps: bad() } })
}

// n steps multiply the seed by 48271^n, computed here by binary exponentiation.
function jump({ seed, steps }) {
  const modulus = BigInt(MODULUS)
  let value = BigInt(seed)
  let factor = 48271n
  for (let bits = BigInt(steps); bits > 0n; bits >>= 1n) {
    if (bits & 1n) value = (value * factor) % modulus
    factor = (factor * factor) % modulus
  }
  return Number(value)
}

function expected({ valid, job }) {
  if (!valid) {
    const failure = { tag: "InvalidJob", seed: job.seed, steps: job.steps }
    return { compute: failure, progress: failure, seen: [] }
  }
  const starts = Array.from({ length: Math.ceil(job.steps / CHUNK) }, (_, index) => index * CHUNK)
  return { compute: jump(job), progress: "done", seen: [...starts, job.steps] }
}

const outcome = (result, success) => result._tag === "Success"
  ? success(result.success)
  : { tag: result.failure._tag, seed: result.failure.seed, steps: result.failure.steps }

// More callers than workers, with failures between successes, so a reply or
// stream element delivered to the wrong caller changes that caller's outcome.
const observe = Effect.gen(function* () {
  const engine = yield* ComputeEngine
  const thread = yield* engine.thread()
  const results = yield* Effect.forEach(cases, ({ job }) => Effect.gen(function* () {
    const computed = yield* Effect.result(engine.compute(job))
    const seen = []
    const streamed = yield* Effect.result(Stream.runForEach(
      engine.progress(job),
      (done) => Effect.sync(() => { seen.push(done) })
    ))
    return {
      compute: outcome(computed, (value) => value),
      progress: outcome(streamed, () => "done"),
      seen
    }
  }), { concurrency: 8 })
  return { thread, results }
})

for (const [name, layer, offThread] of [["local", local, false], ["pool(2)", pool(2), true]]) {
  try {
    const { thread, results } = await Effect.runPromise(Effect.provide(observe, layer))
    assert.equal(thread !== threadId, offThread, `${name} ran on thread ${thread}, caller is ${threadId}`)
    assert.equal(results.length, cases.length)
    for (const [index, actual] of results.entries()) {
      const wanted = expected(cases[index])
      assert.deepEqual(actual, wanted, [
        `${name} case ${index}: ${JSON.stringify(cases[index].job)}`,
        `expected ${JSON.stringify(wanted)}`,
        `actual   ${JSON.stringify(actual)}`,
        `replay   ${replay}`
      ].join("\n"))
    }
  } catch (error) {
    console.error(`generated jobs failed on ${name}; replay: ${replay}`)
    throw error
  }
}
console.log({ generated: cases.length, seed })
