---
"@krizaka/config": minor
---

`@krizaka/config/dependency-cruiser`: `withOptions({ layers })` holds the layers of the family's standard (domain, application, ports, persistence, adapters, entry, client, features), each with a named rule. A repository that declares no layer sees no change. `krizaka-known-violations` refuses a declared layer that matches no file, unless it says why it is empty.
