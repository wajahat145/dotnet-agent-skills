# Catalogue search

A small .NET 8 product search API. It is also the practice ground for the skills in `.claude/skills/`.

## Commands

```sh
dotnet build CatalogueSearch.sln --no-incremental
dotnet test CatalogueSearch.sln
dotnet run --project src/Catalogue.Api
```

Run one test: `dotnet test --filter "FullyQualifiedName~SearchBoundaryTests"`

## Map

- `src/Catalogue.Api/Program.cs`: DI and the two endpoints, `GET /search` and `GET /items/{id}`
- `src/Catalogue.Api/Search/`: validation, scoring, ordering and mapping to `SearchResult`
- `src/Catalogue.Api/Catalogue/`: the item record and repository (in memory for now)
- `tests/Catalogue.Api.Tests/`: `SearchServiceTests` use the demo data, `SearchBoundaryTests` use a stub repository, `EndpointTests` go over HTTP
- `.claude/skills/`: one folder per skill

## Rules the code can't show

- Map explicitly, as in `SearchResultMapper`. No AutoMapper or other mapping libraries: a renamed property must break the build.
- Bad input is an expected outcome. Return `SearchOutcome.Invalid`; do not throw.
- Ask before adding a NuGet package.
- The demo data is part of the tests' expectations. Put new edge cases in a stub repository instead of adding items.
- Never change an expected value only to make a test pass. Say which of the test or the code is wrong, and why.

## Do not touch

- `nuget.config`: pins restore to nuget.org so a clone never depends on a private feed.
- `Directory.Build.props`: do not relax warnings to get a build through.
- `CatalogueSearch.sln`: change it with `dotnet sln`, not by hand.

## Done means

1. The full build above has no warnings.
2. All tests pass, none skipped.
3. New behaviour has a test that fails without it.
