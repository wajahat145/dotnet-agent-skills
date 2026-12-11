#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const usage = `Usage: node collect-changes.mjs [--base <ref>]

Prints JSON: the changed files (committed since <ref>, staged, unstaged and
untracked) and lines worth a closer look. Read-only.
Default base: the merge base with main or master, or HEAD when on that branch.`;

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(usage);
  process.exit(0);
}

const git = (...params) =>
  execFileSync("git", ["-c", "core.quotepath=false", ...params], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });

const tryGit = (...params) => {
  try {
    return git(...params).trim();
  } catch {
    return "";
  }
};

function defaultBase() {
  const current = tryGit("rev-parse", "--abbrev-ref", "HEAD");

  for (const branch of ["origin/main", "origin/master", "main", "master"]) {
    if (branch.replace("origin/", "") === current) {
      continue;
    }

    const mergeBase = tryGit("merge-base", "HEAD", branch);
    if (mergeBase) {
      return mergeBase;
    }
  }

  return "HEAD";
}

const isTestFile = (file) => /(^|\/)tests?\/|Tests?\.cs$|\.(test|spec)\.[jt]s$/i.test(file);

const addedLineChecks = [
  ["skipped-test", /\bSkip\s*=|\[Ignore\b/],
  ["silenced-warning", /#pragma\s+warning\s+disable|<NoWarn>|SuppressMessage|TreatWarningsAsErrors>\s*false/],
  ["discarded-task", /^\s*_\s*=\s*\w+.*Async\(|\basync\s+void\b/],
];

const removedTestChecks = [
  ["removed-assertion", /\bAssert\.|\.Should\(\)|\.Verify\(|\bexpect\(/],
  ["removed-test-case", /\[(Fact|Theory|InlineData|Test|TestCase)\b/],
];

function parseDiff(diff) {
  const files = new Map();
  let file = null;
  let oldPath = null;
  let oldLine = 0;
  let newLine = 0;
  let inHunk = false;

  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith("diff --git ")) {
      inHunk = false;
      file = null;
    } else if (!inHunk && line.startsWith("--- ")) {
      oldPath = line.slice(4).replace(/^a\//, "").trimEnd();
    } else if (!inHunk && line.startsWith("+++ ")) {
      const newPath = line.slice(4).replace(/^b\//, "").trimEnd();
      const deleted = newPath === "/dev/null";
      file = { path: deleted ? oldPath : newPath, deleted, added: [], removed: [] };
      files.set(file.path, file);
    } else if (line.startsWith("@@")) {
      const match = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)/);
      oldLine = Number(match[1]);
      newLine = Number(match[2]);
      inHunk = true;
    } else if (inHunk && file) {
      if (line.startsWith("+")) {
        file.added.push({ line: newLine, text: line.slice(1) });
        newLine += 1;
      } else if (line.startsWith("-")) {
        file.removed.push({ line: oldLine, text: line.slice(1) });
        oldLine += 1;
      } else if (line.startsWith(" ")) {
        oldLine += 1;
        newLine += 1;
      }
    }
  }

  return files;
}

// Brace matching is approximate (braces in strings confuse it); the reviewer confirms.
function quietCatches(source, addedLines) {
  const found = [];
  const pattern = /\bcatch\b\s*(\([^)]*\))?\s*(when\s*\([^{]*\))?\s*\{/g;

  for (const match of source.matchAll(pattern)) {
    let depth = 1;
    let end = match.index + match[0].length;

    while (end < source.length && depth > 0) {
      if (source[end] === "{") depth += 1;
      if (source[end] === "}") depth -= 1;
      end += 1;
    }

    const body = source.slice(match.index + match[0].length, end - 1);
    const first = source.slice(0, match.index).split("\n").length;
    const last = source.slice(0, end).split("\n").length;
    const touched = [...addedLines].some((line) => line >= first && line <= last);

    if (touched && !/\bthrow\b/.test(body)) {
      found.push({ line: first, text: match[0].replace(/\s+/g, " ").trim() });
    }
  }

  return found;
}

function mockedSubjects(file, added) {
  const subject = path.basename(file).replace(/Tests?\.cs$/, "");

  return added.filter(({ text }) => {
    const mocked = text.match(/(?:new\s+Mock<|Substitute\.(?:For|ForPartsOf)<|A\.Fake<)\s*([\w.]+)/);
    return mocked && mocked[1].split(".").pop().replace(/^I(?=[A-Z])/, "") === subject;
  });
}

try {
  const root = git("rev-parse", "--show-toplevel").trim();
  process.chdir(root);

  const baseIndex = args.indexOf("--base");
  if (baseIndex !== -1 && !args[baseIndex + 1]) {
    throw new Error("--base needs a ref.");
  }

  const base = baseIndex === -1 ? defaultBase() : args[baseIndex + 1];
  const hasCommits = Boolean(tryGit("rev-parse", "--verify", "HEAD"));
  const files = hasCommits
    ? parseDiff(git("diff", "--no-color", "--no-ext-diff", "--no-renames", "--src-prefix=a/", "--dst-prefix=b/", base, "--"))
    : new Map();

  const untracked = tryGit("ls-files", "--others", "--exclude-standard").split("\n").filter(Boolean);

  for (const file of untracked) {
    const content = readFileSync(file);
    const added = content.includes(0)
      ? []
      : content.toString("utf8").split(/\r?\n/).map((text, index) => ({ line: index + 1, text }));
    files.set(file, { path: file, deleted: false, untracked: true, added, removed: [] });
  }

  const signals = [];
  const signal = (kind, file, line, text) => signals.push({ kind, file, line, text: text.trim().slice(0, 160) });

  for (const file of files.values()) {
    const isCode = /\.(cs|csproj|props|targets|[jt]s|mjs)$/.test(file.path);
    if (!isCode) continue;

    for (const { line, text } of file.added) {
      for (const [kind, pattern] of addedLineChecks) {
        if (pattern.test(text)) signal(kind, file.path, line, text);
      }
    }

    if (isTestFile(file.path)) {
      if (file.deleted) signal("deleted-test-file", file.path, 1, file.path);

      for (const { line, text } of file.removed) {
        for (const [kind, pattern] of removedTestChecks) {
          if (pattern.test(text)) signal(kind, file.path, line, `(old line) ${text}`);
        }
      }

      for (const { line, text } of mockedSubjects(file.path, file.added)) {
        signal("mocked-subject", file.path, line, text);
      }
    }

    if (!file.deleted && file.path.endsWith(".cs") && file.added.length > 0) {
      const source = readFileSync(file.path, "utf8");
      const lines = new Set(file.added.map((entry) => entry.line));

      for (const { line, text } of quietCatches(source, lines)) {
        signal("catch-without-throw", file.path, line, text);
      }
    }
  }

  const summary = [...files.values()].map((file) => ({
    path: file.path,
    status: file.untracked ? "untracked" : file.deleted ? "deleted" : "changed",
    added: file.added.length,
    removed: file.removed.length,
    test: isTestFile(file.path),
  }));

  console.log(JSON.stringify({ base, files: summary, signals }, null, 2));
} catch (error) {
  console.error(`collect-changes failed: ${error.stderr?.toString().trim() || error.message}`);
  console.error(usage);
  process.exit(1);
}
