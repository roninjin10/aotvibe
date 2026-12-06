import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"

function reject(args) {
  const result = spawnSync("node_modules/.bin/vibe", args, {encoding:"utf8",timeout:30000})
  assert.ifError(result.error)
  assert.ok(result.status > 0, args.join(" ") + result.stderr + result.stdout)
  return result.stdout + result.stderr
}

const messages = reject(["-p","test/fixtures"])
for (const code of ["EK2109","EK5701","EK5702","EK5703"]) {
  assert.ok(messages.split("\n").some(line => line.includes(code + ".vibe(") && line.includes("error " + code + ":")), messages)
  console.log(code)
}
for (const code of ["AOT001","AOT002","AOT003","AOT004","AOT005"]) {
  const output = "dist/rejected-" + code
  const flags = code === "AOT005" ? ["--target=native","--preview-native"] : ["--emit-only"]
  const log = reject(["aot","test/fixtures/"+code+".vibe",...flags,"-o",output])
  assert.ok(log.includes("error " + code + ":"), log)
  assert.ok(!existsSync(output))
  console.log(code)
}
