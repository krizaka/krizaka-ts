---
"@krizaka/page-audit": patch
---

The `hardColors` check no longer counts an inline declaration that writes `light-dark()`: it holds both themes. A one-theme colour beside it is still counted.
