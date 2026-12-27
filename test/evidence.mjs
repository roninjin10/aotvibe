import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { workerTimeout, report } from "../bench/run.mjs"

const evidence = JSON.parse(readFileSync("docs/evidence/benchmarks.json","utf8"))
const readme = readFileSync("README.md","utf8")
const measured = "Effect "+evidence.versions.effect+", Node "+evidence.node.replace(/^v/,"")+" and Bun "+evidence.bun
assert.ok(readme.includes(measured), "README must state the measured versions " + measured)
assert.equal(readFileSync("docs/evidence/benchmarks.md","utf8"),report(evidence))
for (const row of report(evidence).split("\n").filter(line => line.startsWith("| ")))
  assert.ok(readme.includes(row), "Missing measured row " + row)

// 43 timed rounds plus warmup needed more than two minutes in earlier measurements.
assert.ok(workerTimeout(43) > 44*2825)
assert.ok(workerTimeout(43) > workerTimeout(5))
assert.equal(workerTimeout(Number.MAX_SAFE_INTEGER),2147483647)
const directory = mkdtempSync(join(tmpdir(),"aot-compute-"))
try {
  const input = join(directory,"jobs.compute")
  writeFileSync(input,JSON.stringify([{seed:1,steps:1},{seed:0,steps:1}]))
  const result = spawnSync(process.execPath,["bin/aotvibe.mjs","compute",input,"local"],{encoding:"utf8",timeout:30000})
  assert.equal(result.status,1)
  assert.match(result.stderr,/InvalidJob at job 2 \(seed=0, steps=1\)/)
} finally {
  rmSync(directory,{recursive:true,force:true})
}
console.log("evidence and CLI diagnostics passed")
