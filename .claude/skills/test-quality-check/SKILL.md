---
name: test-quality-check
description: Find weak tests by making small deliberate bugs in the code (flipped conditions, moved boundaries) and seeing whether the tests notice. Use when asked how good the tests are, whether tests would catch a regression, or to mutation-test a file, class or change.
---

# Test quality check

A test suite is only as good as the bugs it catches. Plant small bugs one at a time; each one the suite misses marks a gap.

## Workflow

1. Agree the target: a file, a class, or the lines changed on this branch. Keep it to logic with decisions in it.
2. Read the target and its tests. Read `references/mutation-operators.md` and choose 5 to 15 mutations that would each change observable behaviour.
3. Write them to a plan file outside the source tree:
   ```json
   [
     { "id": "m1", "file": "src/Shop/Pricing.cs", "line": 42, "find": ">=", "replace": ">", "why": "price exactly at the minimum is dropped" }
   ]
   ```
   `find` must appear exactly once on that line. `file` is relative to the current directory.
4. Run it from the repository root, with the project's own build and test commands:
   `node "${CLAUDE_SKILL_DIR}/scripts/mutate.mjs" --plan <plan.json> --build "dotnet build -v q" --test "dotnet test --no-build"`
   The script edits source files in place and restores them, so do not edit those files while it runs. If a run is interrupted, run it again with `--restore`.
5. Check `git diff` to confirm the target files are as you found them.
6. Report in the format below. Add or change tests only if asked; if you do, rerun the same plan to prove the gap is closed.

## Reading the results

- `survived`: no test noticed. Name the missing case and the test that should have caught it.
- `killed`: a test failed. Check it failed for the planted reason.
- `invalid`: the mutant did not compile. It says nothing about the tests; replace it.
- `timeout`: usually an endless loop. Count it as noticed, and say so.

Before reporting a survivor, make sure the mutant can change behaviour at all. If no input could tell the two versions apart, it is equivalent: leave it out of the score.

## Report format

```text
Target: <files>   Noticed: <n> of <m> valid mutants

Weak spots
1. <file>:<line>  `<original>` -> `<mutant>`
   Slips through: <the bug a user would see>
   Add: <input and expected result>
```

For a whole project, suggest [Stryker.NET](https://stryker-mutator.io/docs/stryker-net/introduction/) instead; this skill is for a focused look.
