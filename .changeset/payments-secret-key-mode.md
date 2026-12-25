---
"@krizaka/payments": minor
---

`secretKeyMode(secretKey)`: the one function that tells the mode of a processor key. Test mode is recognised by its prefix
(`sk_test_`, `rk_test_`), everything else is live and refused by `ensureCatalogue` and `krizaka-payments-setup` without the
owner's flag. `stripeCall` reads its `mode` from it.
