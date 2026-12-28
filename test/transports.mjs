import { strict as assert } from "node:assert"
import { withLoopback } from "./loopback.mjs"
import { Effect } from "effect"
import { HttpRouter } from "effect/http"
import local, { ComputeEngine } from "../dist/engine.js"
import { pool, inspectEngine } from "../dist/pool.js"
import { server, remote } from "../dist/rpc.js"

async function verify(layer) {
  const result = await Effect.runPromise(Effect.provide(inspectEngine(), layer))
  assert.deepEqual(result, { value: 1596680831, rejected: -1, progress: [0, 10] })
  // One step at each valid endpoint gives independently checkable values.
  await Effect.runPromise(Effect.provide(Effect.gen(function* () {
    const engine = yield* ComputeEngine
    for (const seed of [0, 2147483647]) {
      const rejected = yield* Effect.result(engine.compute({ seed, steps: 1 }))
      assert.equal(rejected._tag, "Failure")
      assert.equal(rejected.failure._tag, "InvalidJob")
      assert.equal(rejected.failure.seed, seed)
      assert.equal(rejected.failure.steps, 1)
    }
    assert.equal(yield* engine.compute({ seed: 1, steps: 1 }), 48271)
    assert.equal(yield* engine.compute({ seed: 2147483646, steps: 1 }), 2147435376)
  }), layer))
  console.log(result)
}

await verify(local)
await verify(pool(2))
const web = HttpRouter.toWebHandler(server)
const paths = []
let unavailable = false
await withLoopback({
  handler(request) {
    paths.push(new URL(request.url).pathname)
    return unavailable ? new Response(null, { status: 503 }) : web.handler(request)
  },
  dispose: () => web.dispose()
}, async origin => {
  await verify(remote(origin + "/rpc"))
  assert.ok(paths.length > 0)
  // The Effect HTTP client appends a trailing slash to its endpoint.
  assert.ok(paths.every(path => path === "/rpc/"))
  const job = Effect.gen(function* () {
    const engine = yield* ComputeEngine
    return yield* engine.compute({ seed: 1, steps: 1 })
  })
  async function expectFailure(path) {
    const before = paths.length
    const signal = AbortSignal.timeout(10000)
    await assert.rejects(Effect.runPromise(Effect.provide(job, remote(origin + path)), { signal }))
    assert.ok(paths.length > before)
    assert.equal(paths.at(-1), path + "/")
    assert.equal(signal.aborted, false, "the HTTP failure must reach the caller before timeout")
  }
  await expectFailure("/wrong")
  unavailable = true
  await expectFailure("/rpc")
})

const cause = new Error("loopback handler failed")
let disposed = false
const signal = AbortSignal.timeout(5000)
await assert.rejects(withLoopback({
  async handler() { throw cause },
  async dispose() { disposed = true }
}, origin => fetch(origin + "/rpc", { method: "POST", signal })), error => error === cause)
assert.ok(disposed)
assert.equal(signal.aborted, false)

await import("./generated.mjs")
