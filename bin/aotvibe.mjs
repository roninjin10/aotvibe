#!/usr/bin/env node
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { benchmark, report } from "../bench/run.mjs"

import { resolve } from "node:path"
const inputPath = resolve(process.argv[3] ?? ".")
process.chdir(fileURLToPath(new URL("../", import.meta.url)))
const run = (cmd, ...args) => execFileSync(cmd, args, {stdio:"inherit", timeout:120000})
const vibe = "node_modules/.bin/vibe"
function check() {
  run(vibe, "-p", ".", "--noEmit")
  run("node_modules/.bin/tsc", "--ignoreConfig", "--noEmit", "--target", "esnext",
    "--module", "nodenext", "--strict", "--skipLibCheck", "--allowImportingTsExtensions",
    "bench/effect.ts", "bench/plain.ts")
}
function build() {
  mkdirSync("dist", {recursive:true})
  run(vibe, "-p", ".")
  const aot = (...args) => run(vibe, "aot", "bench/suite.vibe", "--threads", "4", ...args)
  aot("--report", "--emit-only", "-o", "dist/suite.ts")
  aot("-o", "dist/aotvibe")
  aot("--target=native", "--preview-native", "-o", "dist/native")
  run("bun", "build", "--compile", "bench/effect.ts", "--outfile", "dist/effect")
}

const [command, arg, target] = process.argv.slice(2)
switch (command) {
  case "compute":
    if (!arg) throw Error("Supply a .compute file")
    await (await import("./compute.mjs")).compute(inputPath,target ?? "local")
    break
  case "check": check(); break
  case "build": build(); break
  case "test":
    check()
    build()
    run("node", "test/diagnostics.mjs")
    for (const host of ["node","bun"]) run(host, "test/transports.mjs")
    run("node", "--test", "test/workers.test.mjs")
    run("node", "test/evidence.mjs")
    benchmark(1, false)
    break
  case "bench": {
    const runs = Number(arg ?? 5)
    if (!Number.isSafeInteger(runs) || runs < 3 || runs % 2 !== 1)
      throw Error("Choose an odd run count of at least three")
    build()
    benchmark(runs, true)
    break
  }
  case "report": console.log(report(JSON.parse(readFileSync("docs/evidence/benchmarks.json","utf8")))); break
  case "prompt": console.log(readFileSync("SKILL.md","utf8")); break
  default:
    console.log("aotvibe check | build | compute file [local|1|2|4|url] | test | bench [odd runs] | report | prompt")
    if (command && !["help","--help","-h"].includes(command)) process.exitCode = 1
}
