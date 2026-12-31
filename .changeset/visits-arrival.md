---
"@krizaka/visits": minor
"@krizaka/config": patch
---

`@krizaka/visits/arrival`: `signalArrival(host, now)` lets a site with no server signal an arrival to the family's visit counter, once per loaded page, and says whether it is the browser's first of the day or of the month. The date of the last visit stays in the browser; `?visits=off` stops the count there. No cookie, no identifier. The lint rule of `@krizaka/config` that refuses a local copy of a package's names knows its names.
