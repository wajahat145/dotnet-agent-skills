# Mutation operators for C#

Pick mutations that stand for bugs a person could plausibly write.

| Kind | Change | Gap it exposes |
| --- | --- | --- |
| Boundary | `<` ↔ `<=`, `>` ↔ `>=` | no test at the exact edge |
| Negation | `==` ↔ `!=`, drop `!` | one branch never asserted |
| Logic | `&&` ↔ `\|\|` | conditions only tested together |
| Constant | `10` → `11`, `0` → `1` | value never pinned down |
| Arithmetic | `+=` → `=`, `+` ↔ `-` | only single-item cases tested |
| Ordering | `OrderBy` ↔ `OrderByDescending`, delete `ThenBy(...)` | ties never tested |
| Removal | delete a `Where`, `Distinct` or guard line | rule has no test |
| Comparison | `OrdinalIgnoreCase` → `Ordinal` | casing never tested |

To delete a whole line, set `find` to the line's code and `replace` to an empty string.

## Equivalent mutants

Some changes cannot alter behaviour: `i < n` to `i != n` in a plain counting loop, or reordering two filters that do not depend on each other. Do not report them.
