import { strict as assert } from "node:assert"
import { createServer } from "node:http"
import { once } from "node:events"
import { Effect } from "effect"
import { HttpRouter } from "effect/http"
import local from "../dist/engine.js"
import { pool, inspectEngine } from "../dist/pool.js"
import { server, remote } from "../dist/rpc.js"

async function verify(layer) {
  const result = await Effect.runPromise(Effect.provide(inspectEngine(), layer))
  assert.deepEqual(result, { value: 1596680831, rejected: -1, progress: [0, 10] })
  console.log(result)
}

await verify(local)
await verify(pool(2))
const web = HttpRouter.toWebHandler(server)
let calls = 0
const listener = createServer(async (req, res) => {
  calls++
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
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
} finally {
  listener.close()
  await web.dispose()
}
