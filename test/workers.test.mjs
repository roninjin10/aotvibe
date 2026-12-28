import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { report } from "../bench/run.mjs"

const snapshot = name => readFileSync(new URL("../docs/evidence/benchmarks."+name, import.meta.url), "utf8")
const evidence = JSON.parse(snapshot("json"))
test("all worker samples reproduce the published report", () => {
  assert.equal(report(evidence), snapshot("md"))
})

for (const [label, mutate, error] of [
  ["absent host", w => delete w.node, /worker hosts/],
  ["missing local baseline", w => w.bun.shift(), /bun pool sizes/],
  ["duplicate pool size", w => w.node[3].size = 2, /node pool sizes/],
  ["reused thread", w => w.node[2].threads.fill(1), /node pool 2 threads/],
  ["local thread in pool", w => w.bun[1].threads[0] = 0, /bun pool 1 threads/],
  ["incomplete round", w => w.bun[3].ms.pop(), /bun pool 4 samples/],
  ["zero elapsed", w => w.node[0].ms[0] = 0, /node pool 0 samples/],
  ["missing checksum", w => delete w.node[0].checksum, /node pool 0 checksum/],
  ["different results", w => w.bun[3].checksum++, /bun pool 4 checksum/],
]) {
  test("reject "+label, () => {
    const data = structuredClone(evidence)
    mutate(data.workers)
    assert.throws(() => report(data), error)
  })
}
