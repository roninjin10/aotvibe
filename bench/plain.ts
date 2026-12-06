import { sample } from "./sample.ts"
const directory = { lookup: (id: number) => id >= 1000 ? 404 : id * 7 + 200 }
function route(token: number, id: number) {
  if (token !== 7) return 401
  if (id < 0) return 400
  return directory.lookup(id)
}

function allowance(depth: number, tenant: number): number {
  if (depth === 0) return tenant + 100
  const parent = allowance(depth - 1, tenant)
  const cap = 80 + (tenant & 15) + ((tenant ^ depth) & 127)
  return parent < cap ? parent : cap
}

let releases = 0
function release(r: {handle: number, active: boolean}) {
  r.active = false
  releases = (releases * 3 + r.handle) & 65535
}
function transaction(id: number) {
  const connection = { handle: id, active: true }
  try {
    const cursor = { handle: id + 1, active: true }
    try {
      return connection.handle + cursor.handle
    } finally { release(cursor) }
  } finally { release(connection) }
}

function batch(seed: number) {
  return sample(seed, 500000) + sample(seed + 1, 500000)
    + sample(seed + 2, 500000) + sample(seed + 3, 500000)
}

function measure() {
  for (let i = 0; i < 1000; i++) {
    route(7, i & 511)
  }
  let sum0 = 0
  let last0 = 0
  const start0 = performance.now()
  for (let i = 0; i < 500000; i++) {
    last0 = route(7, i & 511)
    sum0 += last0
  }
  const elapsed0 = performance.now() - start0
  console.log("ok", 500000, elapsed0, last0, sum0)

  for (let i = 0; i < 1000; i++) {
    route(7, 1000 + (i & 511))
  }
  let sum1 = 0
  let last1 = 0
  const start1 = performance.now()
  for (let i = 0; i < 100000; i++) {
    last1 = route(7, 1000 + (i & 511))
    sum1 += last1
  }
  const elapsed1 = performance.now() - start1
  console.log("missing", 100000, elapsed1, last1, sum1)

  for (let i = 0; i < 1000; i++) {
    route(i & 3, i & 511)
  }
  let sum2 = 0
  let last2 = 0
  const start2 = performance.now()
  for (let i = 0; i < 100000; i++) {
    last2 = route(i & 3, i & 511)
    sum2 += last2
  }
  const elapsed2 = performance.now() - start2
  console.log("denied", 100000, elapsed2, last2, sum2)

  for (let i = 0; i < 1000; i++) {
    route(7, -1 - (i & 511))
  }
  let sum3 = 0
  let last3 = 0
  const start3 = performance.now()
  for (let i = 0; i < 100000; i++) {
    last3 = route(7, -1 - (i & 511))
    sum3 += last3
  }
  const elapsed3 = performance.now() - start3
  console.log("invalid", 100000, elapsed3, last3, sum3)

  for (let i = 0; i < 1000; i++) {
    allowance(64 + (i & 15), i & 255)
  }
  let sum4 = 0
  let last4 = 0
  const start4 = performance.now()
  for (let i = 0; i < 30000; i++) {
    last4 = allowance(64 + (i & 15), i & 255)
    sum4 += last4
  }
  const elapsed4 = performance.now() - start4
  console.log("policy", 30000, elapsed4, last4, sum4)

  for (let i = 0; i < 1000; i++) {
    transaction(i & 1023)
  }
  let sum5 = 0
  let last5 = 0
  const start5 = performance.now()
  for (let i = 0; i < 150000; i++) {
    last5 = transaction(i & 1023)
    sum5 += last5 + releases
  }
  const elapsed5 = performance.now() - start5
  console.log("scope", 150000, elapsed5, last5, sum5)

  for (let i = 0; i < 2; i++) {
    batch(i + 1)
  }
  let sum6 = 0
  let last6 = 0
  const start6 = performance.now()
  for (let i = 0; i < 6; i++) {
    last6 = batch(i + 1)
    sum6 += last6
  }
  const elapsed6 = performance.now() - start6
  console.log("disk", 6, elapsed6, last6, sum6)
}
measure()
