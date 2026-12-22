---
"@krizaka/auth": minor
---

Breaking: `createRoles` now requires a `transaction` dependency. `setRole` and `remove` lock the owner rows and count and write in one transaction, so two requests at once can no longer remove or demote the last owner of a scope. Pass your pool's transaction (the same shape as `dbAccounts`).
