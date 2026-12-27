import { strict as assert } from "node:assert"
import { createServer } from "node:http"
import { once } from "node:events"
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
let calls = 0
let unavailable = false
const listener = createServer(async (req, res) => {
  calls++
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (unavailable) {
    res.writeHead(503)
    res.end()
    return
  }
  const response = await web.handler(new Request(url, {
    method: req.method, headers: req.headers, body: Buffer.concat(chunks)
  }))
  res.writeHead(response.status, Object.fromEntries(response.headers))
  for await (const chunk of response.body) res.write(chunk)
  res.end()
})
listener.listen(0, "127.0.0.1")
await once(listener, "listening")
const url = "http://127.0.0.1:" + listener.address().port + "/rpc"
try {
  await verify(remote(url))
  assert.ok(calls > 0)
  const job = Effect.gen(function* () {
    const engine = yield* ComputeEngine
    return yield* engine.compute({ seed: 1, steps: 1 })
  })
  const before = calls
  unavailable = true
  const signal = AbortSignal.timeout(10000)
  await assert.rejects(Effect.runPromise(Effect.provide(job, remote(url)), { signal }))
  assert.ok(calls > before)
  assert.equal(signal.aborted, false, "the HTTP failure must reach the caller before timeout")
} finally {
  listener.close()
  await web.dispose()
}

await import("./generated.mjs")
