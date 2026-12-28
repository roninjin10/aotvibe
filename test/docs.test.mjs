import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const bin = "bin/aotvibe.mjs";
const cli = (...args) => execFileSync(process.execPath, [bin, ...args], { encoding: "utf8" });

test("Docs: Running `aotvibe prompt` prints the agent guide from SKILL.md.", () => {
  assert.equal(cli("prompt"), readFileSync("SKILL.md", "utf8") + "\n");
});

test("Docs: The report command reproduces the saved benchmark table from the recorded measurements.", () => {
  const output = cli("report").trimEnd();
  assert.equal(output, readFileSync("docs/evidence/benchmarks.md", "utf8").trimEnd());
  for (const row of output.split("\n").filter(line => line.startsWith("| "))) {
    assert.ok(readFileSync("README.md", "utf8").includes(row), row);
  }
});

test("Docs: The benchmark rejects even round counts before starting a build.", () => {
  const result = spawnSync(process.execPath, [bin, "bench", "4"], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /odd run count of at least three/);
});
