import { Context, Data, Effect, Layer } from "effect"

class Denied extends Data.TaggedError("Denied")<{token: number}> {}
class Missing extends Data.TaggedError("Missing")<{id: number}> {}
class Malformed extends Data.TaggedError("Malformed")<{id: number}> {}
class Directory extends Context.Service<Directory, {
  lookup(id: number): Effect.Effect<number, Missing>
}>()("Directory") {}
const Live = Layer.succeed(Directory, {
  lookup: (id: number) => id >= 1000 ? Effect.fail(new Missing({ id })) : Effect.succeed(id * 7 + 200)
})

const resolveRoute = Effect.fnUntraced(function* (token: number, id: number) {
  if (token !== 7) return yield* Effect.fail(new Denied({ token }))
  if (id < 0) return yield* Effect.fail(new Malformed({ id }))
  const directory = yield* Directory
  return yield* directory.lookup(id)
})

function route(token: number, id: number) {
  return Effect.catchTags(resolveRoute(token, id), {
    Denied: () => Effect.succeed(401),
    Missing: () => Effect.succeed(404),
    Malformed: () => Effect.succeed(400)
  })
}

function allowance(depth: number, tenant: number): Effect.Effect<number> {
  return Effect.gen(function* () {
    if (depth === 0) return tenant + 100
    const parent = yield* allowance(depth - 1, tenant)
    const cap = 80 + (tenant & 15) + ((tenant ^ depth) & 127)
    return parent < cap ? parent : cap
  })
}

let releases = 0
function lease(id: number) {
  return Effect.acquireRelease(
    Effect.sync(() => ({ handle: id, active: true })),
    (r) => Effect.sync(() => { r.active = false; releases = (releases * 3 + r.handle) & 65535 })
  )
}
function transaction(id: number) {
  return Effect.scoped(Effect.gen(function* () {
    const connection = yield* lease(id)
    const cursor = yield* lease(id + 1)
    return connection.handle + cursor.handle
  }))
}

import { sample } from "./sample.ts"
const shard = (seed: number) => Effect.sync(() => sample(seed, 500000))
const batch = Effect.fnUntraced(function* (seed: number) {
  const parts = yield* Effect.all([
    shard(seed), shard(seed + 1), shard(seed + 2), shard(seed + 3)
  ], { concurrency: "unbounded" })
  return parts[0] + parts[1] + parts[2] + parts[3]
})

const measure = Effect.gen(function* () {
  for (let i = 0; i < 1000; i++) {
    yield* route(7, i & 511)
  }
  let sum0 = 0
  let last0 = 0
  const start0 = performance.now()
  for (let i = 0; i < 500000; i++) {
    last0 = yield* route(7, i & 511)
    sum0 += last0
  }
  const elapsed0 = performance.now() - start0
  console.log("ok", 500000, elapsed0, last0, sum0)

  for (let i = 0; i < 1000; i++) {
    yield* route(7, 1000 + (i & 511))
  }
  let sum1 = 0
  let last1 = 0
  const start1 = performance.now()
  for (let i = 0; i < 100000; i++) {
    last1 = yield* route(7, 1000 + (i & 511))
    sum1 += last1
  }
  const elapsed1 = performance.now() - start1
  console.log("missing", 100000, elapsed1, last1, sum1)

  for (let i = 0; i < 1000; i++) {
    yield* route(i & 3, i & 511)
  }
  let sum2 = 0
  let last2 = 0
  const start2 = performance.now()
  for (let i = 0; i < 100000; i++) {
    last2 = yield* route(i & 3, i & 511)
    sum2 += last2
  }
  const elapsed2 = performance.now() - start2
  console.log("denied", 100000, elapsed2, last2, sum2)

  for (let i = 0; i < 1000; i++) {
    yield* route(7, -1 - (i & 511))
  }
  let sum3 = 0
  let last3 = 0
  const start3 = performance.now()
  for (let i = 0; i < 100000; i++) {
    last3 = yield* route(7, -1 - (i & 511))
    sum3 += last3
  }
  const elapsed3 = performance.now() - start3
  console.log("invalid", 100000, elapsed3, last3, sum3)

  for (let i = 0; i < 1000; i++) {
    yield* allowance(64 + (i & 15), i & 255)
  }
  let sum4 = 0
  let last4 = 0
  const start4 = performance.now()
  for (let i = 0; i < 30000; i++) {
    last4 = yield* allowance(64 + (i & 15), i & 255)
    sum4 += last4
  }
  const elapsed4 = performance.now() - start4
  console.log("policy", 30000, elapsed4, last4, sum4)

  for (let i = 0; i < 1000; i++) {
    yield* transaction(i & 1023)
  }
  let sum5 = 0
  let last5 = 0
  const start5 = performance.now()
  for (let i = 0; i < 150000; i++) {
    last5 = yield* transaction(i & 1023)
    sum5 += last5 + releases
  }
  const elapsed5 = performance.now() - start5
  console.log("scope", 150000, elapsed5, last5, sum5)

  for (let i = 0; i < 2; i++) {
    yield* batch(i + 1)
  }
  let sum6 = 0
  let last6 = 0
  const start6 = performance.now()
  for (let i = 0; i < 6; i++) {
    last6 = yield* batch(i + 1)
    sum6 += last6
  }
  const elapsed6 = performance.now() - start6
  console.log("disk", 6, elapsed6, last6, sum6)
})
await Effect.runPromise(Effect.provide(measure, Live))
