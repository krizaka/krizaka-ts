---
"@krizaka/config": minor
---

`krizaka-family`: the steps of a release for a repository that releases its packages together. It reads what is still to release from the git tags, waits until npm serves every version, says what remains after a publish that stopped, and writes one GitHub release for the family.
