---
"@krizaka/api-keys": major
"@krizaka/architecture": major
"@krizaka/audit": major
"@krizaka/auth": major
"@krizaka/brief": major
"@krizaka/config": major
"@krizaka/contract": major
"@krizaka/coupons": major
"@krizaka/credits": major
"@krizaka/db": major
"@krizaka/docs": major
"@krizaka/documents": major
"@krizaka/email-verification": major
"@krizaka/mail": major
"@krizaka/notifications": major
"@krizaka/org": major
"@krizaka/organize": major
"@krizaka/outbox": major
"@krizaka/page-audit": major
"@krizaka/payments": major
"@krizaka/privacy": major
"@krizaka/rate-limit": major
"@krizaka/resilience": major
"@krizaka/settings": major
"@krizaka/sovkora-client": major
"@krizaka/storage": major
"@krizaka/time": major
"@krizaka/video": major
"@krizaka/visits": major
"@krizaka/webhooks": major
---

One repository, one version: the 30 packages of Krizaka TS now carry the same number and are released together, from 2.0.0 on.
The jump of the number asks nothing of your code: this change alters no export.

- A project keeps every `@krizaka/*` package of Krizaka TS on the same version, 2.0.0 or later.
- A package that did not change still takes the number of the release: its changelog then says « No changes in this release. »
- A breaking change in one package is a major of all of them.
