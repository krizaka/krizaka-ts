---
"@krizaka/auth": patch
---

`@krizaka/auth`: `acceptInvitation` runs whole in the `transaction` you already pass and takes the lock every other change of role takes. It takes the invitation row first, in one statement that checks it is still unused, then locks the owner rows before it reads the role: an invitation never demotes a person made owner meanwhile, the same link accepted twice lets one request in, and a failed membership write leaves the link good. `revokeInvitation` refuses with `INVITE_INVALID` an invitation accepted first, instead of reporting a revocation that changed nothing. No product changes its code.
