---
"@krizaka/config": minor
---

`krizaka-workspace-guard` also holds one version per repository: in a workspace that publishes two packages or more with Changesets, it
refuses a public package that is outside the `fixed` group or listed in `ignore`, a second group, and two versions in the group when no
changeset waits to align them.
