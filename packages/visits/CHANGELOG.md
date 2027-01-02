# @krizaka/visits

## 2.3.0

### Patch Changes

- @krizaka/db@2.3.0

## 2.2.0

### Patch Changes

- @krizaka/db@2.2.0

## 2.1.0

### Minor Changes

- 424d90a: `@krizaka/visits/arrival`: `signalArrival(host, now)` lets a site with no server signal an arrival to the family's visit counter, once per loaded page, and says whether it is the browser's first of the day or of the month. The date of the last visit stays in the browser; `?visits=off` stops the count there. No cookie, no identifier. The lint rule of `@krizaka/config` that refuses a local copy of a package's names knows its names.

### Patch Changes

- @krizaka/db@2.1.0

## 2.0.0

### Major Changes

- 26cbfc9: One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
  The jump of the number asks nothing of your code: this change alters no export.
  
  - A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
  - A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
  - A breaking change in one package is a major of all of them.

### Patch Changes

- Updated dependencies [26cbfc9]
  - @krizaka/db@2.0.0

## 0.3.0

### Minor Changes

- 3464f10: A visit's day is the calendar day in a time zone the caller passes (`visitRowOf(input, now, timeZone, ownHosts)`, `RecordOptions.timeZone`), through `localDay` of `@krizaka/intl`, no longer the UTC day.

## 0.2.0

### Minor Changes

- e59371d: Schema v2 keeps `utm_source` and `utm_campaign` as counts: `VisitInput` gains `utmSource` and `utmCampaign`, read through `utmValue` (lower case, `a-z 0-9 _ . -`, at most 64 characters, rejected otherwise, never the full URL); the aggregate key and the daily row cap include them; `weeklyCampaignVisits` reads them. Apply migration 2 of `visitsSchema` before deploying.

## 0.1.0

### Minor Changes

- 2edde6c: New: a cookieless visit count. Path and referrer-domain normalisation, a bot filter, a daily row cap, a fail-closed `recordVisit`, the `visit_counts` table and a weekly read per page (krizaka-internal#4122).
