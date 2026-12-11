# dotnet-agent-skills

A `CLAUDE.md` and a set of Claude Code skills for .NET work, with a small .NET 8 catalogue search API for them to work on.

## Try it

You need the .NET SDK (8 or later) with the .NET 8 runtime, and Node.js 18 or later for the skill scripts.

```sh
dotnet test CatalogueSearch.sln
dotnet run --project src/Catalogue.Api
```

Then open `/search?q=drill` on the address it prints. Open the folder in Claude Code and the skills load from `.claude/skills/`.

## What is here

### [CLAUDE.md](CLAUDE.md)

Build and test commands, a project map, the rules the code can't show, and what "done" means.
Kept under 100 lines.

Problem caught: none recorded yet.

### [agent-pr-review](.claude/skills/agent-pr-review/SKILL.md)

Reviews an agent's changes like a colleague's pull request and lists each problem by file and line.
Looks for out-of-scope edits, weakened tests, swallowed exceptions, invented APIs and mocks of the code under test.

Problem caught: none on real work yet. On a seeded test repository its script flagged the swallowed exception, the skipped test, the removed assertion, the mocked subject and the silenced warning.

### [test-quality-check](.claude/skills/test-quality-check/SKILL.md)

Plants small bugs in the code one at a time and runs the tests.
Each bug that goes unnoticed marks a missing test.

Problem caught: all 12 tests of the first search service passed, yet 10 of 15 planted bugs went unnoticed. Items priced exactly at the minimum or maximum could vanish, and the 50-result cap could be deleted. `SearchBoundaryTests` closes those gaps; the same 15 are now all caught.

## Planned

- **api-contract-check**: catch breaking API changes before they reach customers.
- **mongo-query-check**: slow MongoDB queries, such as missing indexes, no limit and lookups repeated in a loop.
- **search-relevance-check**: test which engine answers each query and where the right result ranks. Needs hybrid search first: ID-like queries to Elasticsearch, text queries to Qdrant, unclear ones to both, merged by reciprocal rank fusion.
