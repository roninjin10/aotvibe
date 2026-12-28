import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync, readFileSync } from "node:fs"
import { cpus, availableParallelism } from "node:os"
import { join } from "node:path"

const commands = {
  plain: ["bun","run","bench/plain.ts"],
  jit: ["bun","run","bench/effect.ts"],
  compiled: ["dist/effect"],
  bun: ["dist/aotvibe"],
  native: ["dist/native"]
}
const counts = {"ok":500000,"missing":100000,"denied":100000,"invalid":100000,"policy":30000,"scope":150000,"disk":6}
const names = Object.keys(commands)
const execute = ([cmd,...args],timeout=120000) => execFileSync(cmd,args,{encoding:"utf8",timeout}).trim()
// Each host runs one warmup and every timed round in a single child.
export const workerTimeout = runs => Math.min(2147483647,120000 + runs*20000)
const median = xs => [...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)]
const ratio = (a,b) => (a/b).toFixed(2)+"×"

function validateWorkers({workers, runs}) {
  assert.ok(Number.isSafeInteger(runs) && runs > 0, "worker run count")
  assert.deepEqual(Object.keys(workers).sort(), ["bun", "node"], "worker hosts")
  let checksum
  for (const [host, rows] of Object.entries(workers)) {
    assert.deepEqual(rows.map(row => row.size), [0, 1, 2, 4], host+" pool sizes")
    for (const {size, threads, ms, checksum: sum} of rows) {
      const label = host+" pool "+size
      assert.ok(threads.length === (size || 1) && new Set(threads).size === threads.length &&
        threads.every(id => Number.isSafeInteger(id) && (size ? id > 0 : id === 0)), label+" threads")
      assert.ok(ms.length === runs && ms.every(t => Number.isFinite(t) && t > 0), label+" samples")
      assert.ok(Number.isSafeInteger(sum), label+" checksum")
      checksum ??= sum
      assert.equal(sum, checksum, label+" checksum")
    }
  }
}

export function benchmark(runs, save) {
  const cases = {}
  for (let round = 0; round < runs; round++) {
    for (let i = 0; i < names.length; i++) {
      const name = names[(round+i)%names.length]
      const lines = execute(commands[name]).split("\n")
      assert.equal(lines.length,Object.keys(counts).length)
      for (const [index,line] of lines.entries()) {
        const fields = line.trim().split(/\s+/)
        assert.equal(fields.length,5,line)
        const [key,n,ms,last,sum] = fields
        assert.equal(key,Object.keys(counts)[index])
        assert.equal(+n,counts[key])
        assert.ok(Number.isFinite(+ms) && +ms>0 && Number.isSafeInteger(+sum) && Number.isSafeInteger(+last),line)
        const item = cases[key] ??= {n:+n,last:+last,sum:+sum,ns:{},median:{},speedup:{}}
        assert.deepEqual([+last,+sum],[item.last,item.sum],name+" "+line)
        ;(item.ns[name] ??= []).push(+ms*1e6/+n)
      }
      console.error("verified",round+1,name)
    }
  }
  for (const item of Object.values(cases)) {
    for (const name of names) item.median[name] = median(item.ns[name])
    for (const target of ["bun","native"]) {
      item.speedup[target] = Object.fromEntries(["plain","jit","compiled"].map(base =>
        [base,item.median[base]/item.median[target]]))
    }
  }
  const workers = {}
  for (const host of ["node","bun"]) {
    workers[host] = JSON.parse(execute([host,"bench/workers.mjs",String(runs)],workerTimeout(runs)))
  }
  validateWorkers({workers, runs})
  for (const host of ["node","bun"]) {
    for (const row of workers[host]) {
      row.median = median(row.ms)
      row.speedup = workers[host][0].median/row.median
    }
  }
  const data = {
    time:new Date().toISOString(), runs, cpu:cpus()[0].model, cores:availableParallelism(),
    node:process.version,bun:execute(["bun","-v"]),cc:execute(["cc","--version"]).split("\n")[0],
    versions:JSON.parse(readFileSync("package.json","utf8")).dependencies,
    cases,workers
  }
  console.log(report(data))
  if (save) saveEvidence(data)
}

function caseTable(d) {
  const lines = [
    "| Case | Plain TS | Effect JIT | Effect binary | AOT Bun | Native preview | Bun vs JIT | Native vs JIT | Checksum |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|"
  ]
  for (const [key,item] of Object.entries(d.cases)) {
    const m = item.median
    lines.push("| "+[key,...names.map(n=>m[n].toFixed(2)),ratio(m.jit,m.bun),ratio(m.jit,m.native),item.sum].join(" | ")+" |")
  }
  return lines.join("\n")
}

function workerTable(d) {
  validateWorkers(d)
  const lines = ["| Host | Workers | Median ms | Jobs/s | vs local |","|---|---:|---:|---:|---:|"]
  for (const [host,rows] of Object.entries(d.workers)) for (const row of rows)
    lines.push("| "+[host,row.size||"local",row.median.toFixed(2),(16000/row.median).toFixed(1),ratio(rows[0].median,row.median)].join(" | ")+" |")
  return lines.join("\n")
}

export function report(d) {
  return [
    "# Benchmark results","",
    d.time+" · "+d.cpu+" · "+d.cores+" available CPUs · Node "+d.node+" · Bun "+d.bun+" · "+d.cc,
    "", "VibeLang "+d.versions.vibelang+" and Effect "+d.versions.effect+". Medians of "+d.runs+" runs in ns/op. Ratios divide Effect JIT by the target time. Lower times are better.",
    "", caseTable(d), "", "## VIP-57 worker pools", "",
    "Each batch advances 16 deterministic random sequences by two million steps each. Includes dispatch and collection. One untimed batch per layer precedes timing.",
    "", workerTable(d), "", "See [raw samples and ratios](benchmarks.json) and [methodology](../language.md).", ""
  ].join("\n")
}

function replaceSection(text, name, content) {
  const start = "<!-- " + name + " -->"
  const end = "<!-- /" + name + " -->"
  const from = text.indexOf(start)
  const to = text.indexOf(end)
  assert.ok(from >= 0 && to > from, "Missing README section " + name)
  return text.slice(0, from + start.length) + "\n" + content + "\n" + text.slice(to)
}

export function saveEvidence(data, root = ".") {
  const path = join(root, "README.md")
  const versions = "Effect "+data.versions.effect+", Node "+data.node.replace(/^v/,"")+" and Bun "+data.bun
  const cases = "Measured with " + versions + ".\n\n" + caseTable(data)
  const readme = replaceSection(readFileSync(path, "utf8"), "benchmark-cases", cases)
  const updated = replaceSection(readme, "benchmark-workers", workerTable(data))
  const directory = join(root, "docs/evidence")
  mkdirSync(directory, {recursive:true})
  writeFileSync(join(directory, "benchmarks.json"), JSON.stringify(data,null,2)+"\n")
  writeFileSync(join(directory, "benchmarks.md"), report(data))
  writeFileSync(path, updated)
}
