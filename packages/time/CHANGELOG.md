# @krizaka/time

## 0.3.0

### Minor Changes

- 82919a3: The time ast-grep rules now fix with `@krizaka/time` (never date-fns) and the codemod ships as the `krizaka-sg-fix` bin; `@krizaka/time` exports `hoursToMilliseconds` and `minutesToMilliseconds`. The bin reads the files it rewrites from ast-grep's own JSON output, so it runs outside a git repository and calls no command from the PATH.

## 0.2.0

### Minor Changes

- 2a7898c: `isIsoDate`, `isEmail`, `isHttpUrl`, `isSlug`, `isE164Phone`, `isCanadianPostalCode`: the helpers the new no-hand-written-validation-regex rule points to (krizaka/.github#422).

## 0.1.0

### Minor Changes

- da6d980: New package: date arithmetic on an instant (`addSeconds`, `addMinutes`, `addHours`, `subSeconds`, `subMinutes`, `subHours`, `differenceInSeconds`, `differenceInMilliseconds`, `isBefore`, `isAfter`), exact in any time zone: the facade the « Krizaka first » dates rule points to (krizaka-ts#76), so the new packages import no date library of their own.
