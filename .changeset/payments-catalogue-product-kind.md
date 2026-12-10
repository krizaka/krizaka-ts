---
"@krizaka/payments": minor
---

`ensureCatalogue` finds a product by `metadata.product` and `metadata.kind` (new optional `CataloguePlan.kind`, default the lookup key), sets its name from the catalogue and reuses it when a lookup key moves, instead of creating a product per key.
