// Run with node test/workloads.mjs or bun test/workloads.mjs. No build required.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import evidence from "../docs/evidence/benchmarks.json" with { type: "json" }
import { sample } from "../bench/sample.ts"

const modulus = 2147483647n
const radius = 32768n
const multiplier = 48271n
const stride = multiplier ** 2n % modulus

// Point i uses powers 2i+1 and 2i+2 of the multiplier. Track the odd and
// even powers separately in exact arithmetic, applying the seed at lookup.
function expectedHits(seed, count) {
  const scale = BigInt(seed)
  let odd = multiplier
  let even = stride
  let hits = 0
  for (let i = 0; i < count; i++) {
    const x = scale * odd % modulus % radius
    const y = scale * even % modulus % radius
    if (x * x + y * y < radius * radius) hits++
    odd = odd * stride % modulus
    even = even * stride % modulus
  }
  return hits
}

function check(seed, count) {
  const actual = sample(seed, count)
  assert.equal(actual, expectedHits(seed, count), `seed=${seed} count=${count}`)
  return actual
}

function checkPrefixes(seed) {
  for (let count = 0; count <= 8; count++) check(seed, count)
}

// The first product doesn't wrap for seeds 1..32768. Since 48271 is odd,
// their first x visits every 15-bit coordinate. Also exercise the high end.
for (let seed = 1; seed <= Number(radius); seed++) {
  checkPrefixes(seed)
  checkPrefixes(Number(modulus) - seed)
}

// First draws straddling the first modular reduction.
checkPrefixes(44488)
checkPrefixes(44489)

// First points (20167, 25827) and (256, 32767) have squared distances
// 32768² - 6 and 32768² + 1. A rounded distance would put both on the rim.
assert.equal(sample(899118939, 1), 1, "point just inside the disk")
assert.equal(sample(659918209, 1), 0, "point just outside the disk")

// The six measured batches overlap. Compute each distinct full shard once
// and reconstruct the final sample and checksum independently of the runners.
const shards = Array.from({ length: 9 }, (_, i) => check(i + 1, 500000))
const sum = values => values.reduce((total, value) => total + value, 0)
const batches = Array.from({ length: 6 }, (_, i) => sum(shards.slice(i, i + 4)))

// Count whole cycles and a remainder instead of replaying the timed loops.
function periodic(n, cycle) {
  const whole = Math.floor(n / cycle.length)
  const tail = cycle.slice(0, n % cycle.length)
  return [n, cycle[(n - 1) % cycle.length], whole * sum(cycle) + sum(tail)]
}

// The inherited allowance is the minimum of the root and all ancestor caps.
const allowances = Array.from({ length: 256 }, (_, tenant) => {
  const offset = tenant % 16
  const caps = Array.from({ length: 64 + offset }, (_, i) =>
    80 + offset + ((tenant ^ (i + 1)) % 128))
  return Math.min(tenant + 100, ...caps)
})

function scopeTotals() {
  const n = 150000
  let hash = 0
  // Releasing cursor (id+1) then connection (id) composes two hash steps
  // into 3 * (3 * hash + id + 1) + id. Only the hash survives warmup.
  function releasePair(id) {
    hash = (9 * hash + 4 * id + 3) % 65536
  }
  for (let id = 0; id < 1000; id++) releasePair(id)
  let total = 0
  let last = 0
  for (let i = 0; i < n; i++) {
    const id = i % 1024
    releasePair(id)
    last = 2 * id + 1
    total += last + hash
  }
  return [n, last, total]
}

// Compare deterministic columns only. Agreement among runners alone can
// miss mistakes shared by the baseline, Effect and AOT implementations.
const expected = [
  ["ok", ...periodic(500000, Array.from({ length: 512 }, (_, id) => 200 + 7 * id))],
  ["missing", ...periodic(100000, [404])],
  ["denied", ...periodic(100000, [401])],
  ["invalid", ...periodic(100000, [400])],
  ["policy", ...periodic(30000, allowances)],
  ["scope", ...scopeTotals()],
  ["disk", batches.length, batches.at(-1), sum(batches)]
]
const output = execFileSync(process.execPath, ["bench/plain.ts"], {
  cwd: new URL("../", import.meta.url), encoding: "utf8", timeout: 30000
})
const actual = output.trim().split("\n").map(line => {
  const [name, n, , last, checksum] = line.trim().split(/\s+/)
  return [name, Number(n), Number(last), Number(checksum)]
})
assert.deepEqual(actual, expected, "plain benchmark")
for (const [name, n, last, checksum] of expected) {
  const row = evidence.cases[name]
  assert.deepEqual([row.n, row.last, row.sum], [n, last, checksum], "saved " + name)
}
console.log("disk prefixes, boundaries and all seven workload totals passed")
