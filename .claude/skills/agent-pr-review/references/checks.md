# Checks

## Out-of-scope changes

Every changed file needs a reason that traces to the task. Look for drive-by reformatting, renames, package upgrades, config or CI edits, and new files nothing uses. A change the task forces (a new DI registration, an updated caller) is in scope.

## Tests bent to pass

Compare old and new tests, not only the new ones. Look for:

- an expected value changed to match new output, with no change in the requirement
- an assertion removed or loosened (`Equal` to `NotNull`, `Single` to `NotEmpty`)
- a test deleted, skipped, or an `InlineData` case dropped
- a branch in production code that only a test can reach

A changed expectation is fine when the old one was wrong. Work out which from the requirement, not from the code's output.

## Swallowed exceptions

A `catch` that neither rethrows, returns an explicit failure, nor handles a specific expected case. Logging and carrying on is still swallowing when the caller then believes the work succeeded. Also check discarded tasks (`_ = DoAsync()`) and `async void`.

## Invented or unused APIs

The compiler catches missing methods in C#, so a successful full build settles ordinary calls. It does not settle names resolved at run time: reflection strings, `dynamic`, configuration keys, route templates, JSON property names, SQL or search query fields. Check each new one against its definition or the library's documentation.

## Mocks of the code under test

A test must run the real unit it names. Flag a mock or substitute of that class, a partial mock that overrides the method being tested, and a test whose only assertions verify calls it set up itself. Mocking the unit's dependencies is normal.

## Silenced warnings

`#pragma warning disable`, `NoWarn`, `SuppressMessage`, a new `!` null-forgiving operator, or `TreatWarningsAsErrors` turned off.

## Severity

- **blocker**: wrong behaviour, lost errors, or a test that no longer protects anything
- **should-fix**: out of scope, silenced warning, or a weak test
- **question**: you need the author's intent to decide
