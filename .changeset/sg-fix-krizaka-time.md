---
"@krizaka/config": minor
"@krizaka/time": minor
---

The time ast-grep rules now fix with `@krizaka/time` (never date-fns) and the codemod ships as the `krizaka-sg-fix` bin; `@krizaka/time` exports `hoursToMilliseconds` and `minutesToMilliseconds`. The bin reads the files it rewrites from ast-grep's own JSON output, so it runs outside a git repository and calls no command from the PATH.
