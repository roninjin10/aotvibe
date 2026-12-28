import { once } from "node:events"
import { createServer } from "node:http"

async function respond(web, origin, req, res) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const response = await web.handler(new Request(new URL(req.url, origin), {
    method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined
  }))
  res.writeHead(response.status, Object.fromEntries(response.headers))
  if (response.body) {
    for await (const chunk of response.body) res.write(chunk)
  }
  res.end()
}

export async function withLoopback(web, run) {
  const failure = Promise.withResolvers()
  let origin
  const listener = createServer((req, res) => {
    respond(web, origin, req, res).catch(error => {
      // EventEmitter does not forward rejected promises to the test.
      failure.reject(error)
      if (res.headersSent) res.destroy()
      else res.writeHead(500).end()
    })
  })
  try {
    listener.listen(0, "127.0.0.1")
    await once(listener, "listening")
    origin = "http://127.0.0.1:" + listener.address().port
    await Promise.race([failure.promise, run(origin)])
  } finally {
    try {
      await new Promise(resolve => listener.close(resolve))
    } finally {
      await web.dispose()
    }
  }
}
