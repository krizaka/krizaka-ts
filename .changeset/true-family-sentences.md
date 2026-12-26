---
"@krizaka/org": minor
---

The family's sentences are true (krizaka/krizaka-internal#8166).

- **Krizaka Java** names no registry, **Kridoc** says what it does (« les documents que vos clients vous confient, gardés au Canada »), **Krizaka** no longer says its software is built in the open.
- **Krizaka Agents** is public, with its site and no repository. Its new `kind` is `method`: it is in `org.members` and in the « products » group of `org.family`, never in `org.products`, `org.sites` or `brands`.
- **Krizaka Lab** is private: it leaves `org.members`, `org.family` and `org.sites`. `familyName("lab")` and `footerFor("lab")` still answer for its own site.

The sites that change words when they take this version:

- **krizaka.com**: the home's lines of Kridoc, Krizaka Agents and Krizaka Java. Its lists built on `org.members` gain Krizaka Agents and lose the lab, so the bump comes with a change there: `displayName("agents")` throws, since a method is not a brand.
- **blog.krizaka.com** and **ui.krizaka.com**: the footer's columns, read from `footerFor`, gain Krizaka Agents and lose Krizaka Lab.
- **The README blocks** written by `krizaka-family render` (the organisation's profile, the members' and the repositories' READMEs).

No word changes on java.krizaka.com, ts.krizaka.com and rust.krizaka.com, which draw the names only and already show Krizaka Agents without the lab, nor on the product sites, which read their own entry of `org.products`.
