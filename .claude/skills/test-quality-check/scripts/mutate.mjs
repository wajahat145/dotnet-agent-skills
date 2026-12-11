#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const usage = `Usage: node mutate.mjs --plan <plan.json> --build <cmd> --test <cmd> [--timeout <seconds>]
       node mutate.mjs --restore

Applies each mutation in turn, builds, tests, and restores the file.
Plan: [{ "id", "file", "line", "find", "replace" }]. Prints JSON results.
--restore puts back a file left mutated by an interrupted run.
Exit codes: 0 completed, 1 bad input or failing baseline.`;

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};

// One backup per working directory, so a killed run can be undone later.
const backupFile = path.join(
  tmpdir(),
  `mutate-backup-${createHash("sha1").update(process.cwd()).digest("hex").slice(0, 12)}.json`,
);

function restore() {
  if (!existsSync(backupFile)) return null;

  const { file, content } = JSON.parse(readFileSync(backupFile, "utf8"));
  writeFileSync(file, Buffer.from(content, "base64"));
  rmSync(backupFile);
  return file;
}

function fail(message) {
  console.error(`mutate failed: ${message}`);
  process.exit(1);
}

let running = null;

function killTree(child) {
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
  } else {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      child.kill("SIGKILL");
    }
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (running) killTree(running);
    restore();
    process.exit(1);
  });
}

function run(command, timeoutSeconds) {
  return new Promise((resolve) => {
    const child = spawn(command, { shell: true, detached: process.platform !== "win32" });
    running = child;
    let output = "";
    let timedOut = false;

    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, timeoutSeconds * 1000);

    child.on("close", (code) => {
      clearTimeout(timer);
      running = null;
      resolve({ code, output, timedOut });
    });
  });
}

function applyMutation(source, mutation) {
  const lines = source.split("\n");
  const text = lines[mutation.line - 1];

  if (text === undefined) {
    throw new Error(`${mutation.id}: ${mutation.file} has no line ${mutation.line}.`);
  }

  const parts = text.split(mutation.find);

  if (parts.length !== 2) {
    throw new Error(`${mutation.id}: "${mutation.find}" appears ${parts.length - 1} times on ${mutation.file}:${mutation.line}; it must appear once.`);
  }

  lines[mutation.line - 1] = parts.join(mutation.replace);
  return lines.join("\n");
}

function failedTests(output) {
  const names = [...output.matchAll(/^\s*Failed\s+([\w.]+(?:\(.*?\))?)\s+\[/gm)].map((match) => match[1]);
  return [...new Set(names)];
}

async function main() {
  if (args.includes("--help") || args.includes("-h")) {
    console.log(usage);
    return;
  }

  if (args.includes("--restore")) {
    const file = restore();
    console.log(JSON.stringify({ restored: file }));
    return;
  }

  const planFile = option("--plan");
  const build = option("--build");
  const test = option("--test");
  const timeout = Number(option("--timeout") ?? 300);

  if (!planFile || !build || !test || !(timeout > 0)) fail(`missing or invalid options.\n${usage}`);

  if (existsSync(backupFile)) {
    fail("an earlier run left a file mutated. Run with --restore first.");
  }

  const plan = JSON.parse(readFileSync(planFile, "utf8"));
  if (!Array.isArray(plan) || plan.length === 0) fail("the plan must be a non-empty array.");

  // Check every mutation before touching anything.
  for (const mutation of plan) {
    const { id, file, line, find, replace } = mutation;
    if (!id || !file || !Number.isInteger(line) || !find || typeof replace !== "string" || find === replace) {
      fail(`invalid mutation: ${JSON.stringify(mutation)}`);
    }
    applyMutation(readFileSync(file, "utf8"), mutation);
  }

  for (const [label, command] of [["build", build], ["test", test]]) {
    console.error(`baseline ${label}...`);
    const result = await run(command, timeout);
    if (result.code !== 0) {
      fail(`the baseline ${label} does not pass, so results would mean nothing.\n${result.output.slice(-3000)}`);
    }
  }

  const results = [];

  for (const mutation of plan) {
    const original = readFileSync(mutation.file);
    writeFileSync(backupFile, JSON.stringify({ file: path.resolve(mutation.file), content: original.toString("base64") }));

    let outcome;
    let failed = [];

    try {
      writeFileSync(mutation.file, applyMutation(original.toString("utf8"), mutation));
      const built = await run(build, timeout);

      if (built.code !== 0) {
        outcome = "invalid";
      } else {
        const tested = await run(test, timeout);
        outcome = tested.timedOut ? "timeout" : tested.code === 0 ? "survived" : "killed";
        failed = failedTests(tested.output);
      }
    } finally {
      restore();
    }

    console.error(`${mutation.id}: ${outcome}`);
    results.push({ ...mutation, outcome, failedTests: failed });
  }

  // Rebuild so no mutated binaries are left behind.
  const rebuilt = await run(build, timeout);
  const count = (outcome) => results.filter((result) => result.outcome === outcome).length;

  console.log(JSON.stringify({
    summary: { killed: count("killed"), survived: count("survived"), invalid: count("invalid"), timeout: count("timeout") },
    cleanRebuild: rebuilt.code === 0,
    results,
  }, null, 2));
}

main().catch((error) => {
  restore();
  fail(error.message);
});
