import { readFileSync } from "node:fs"
import { Effect, Schema } from "effect"
import local, { ComputeEngine, Job } from "../dist/engine.js"
import { pool } from "../dist/pool.js"
import { remote } from "../dist/rpc.js"

export async function compute(input, target) {
  const jobs = Schema.decodeUnknownSync(Schema.Array(Job))(JSON.parse(readFileSync(input,"utf8")))
  const layer = target === "local" ? local
    : /^https?:\/\//.test(target) ? remote(target)
    : ["1","2","4"].includes(target) ? pool(Number(target))
    : null
  if (!layer) throw Error("Expected local, 1, 2, 4 or an HTTP RPC URL")
  const program = Effect.gen(function* () {
    const engine = yield* ComputeEngine
    return yield* Effect.forEach(jobs, (job, index) => engine.compute(job).pipe(
      Effect.mapError(error => error._tag === "InvalidJob"
        ? new Error("InvalidJob at job " + (index + 1) + " (seed=" + job.seed + ", steps=" + job.steps + ")")
        : error)
    ), { concurrency: 16 })
  })
  console.log(JSON.stringify(await Effect.runPromise(Effect.provide(program, layer))))
}
