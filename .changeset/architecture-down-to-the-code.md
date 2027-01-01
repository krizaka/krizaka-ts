---
"@krizaka/architecture": minor
---

The levels under a container come from the code. `@krizaka/architecture/code` reads the repository's codegraph index and returns its components, their classes, records, functions and types with their lines, comment, members and links in both directions, and says when the index is behind the files; `krizaka-architecture code <repo>` prints it. `buildC4` now finds the containers of every ecosystem a repository holds (crates, Python projects and Terraform stacks beside npm workspaces and Maven modules, nested modules included) and the packages of a Maven module as its components.
