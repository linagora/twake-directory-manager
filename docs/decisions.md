# Decisions

Decisions taken on twake-directory-manager, oldest first. Append only: a decision that changes gets a new entry that replaces the old one and cites it. Entry format: the `twake-decisions` skill of [linagora/twake-guidelines](https://github.com/linagora/twake-guidelines/blob/main/skills/twake-decisions/SKILL.md).

Categories: UX, UI, Product, Architecture, Infra, Tech.

## 2026-12-01, [Product] An account's lock is shown on its card and lifted from it

- Decision: when the directory has locked an account after failed sign-ins (`pwdAccountLockedTime`, read through ldap-rest's `password-status`), its card shows a _Locked_ tag and the time of the lock, and offers _Unlock_ to whoever may change the account (`canWrite`, so a local administrator for the accounts of their organizations). Unlocking asks no confirmation. A server that cannot tell the lock leaves the card drawn as if unlocked.
- Decided by: Xavier Guimard, at the request of the email.gov.mn deployment (local administrators must unlock their users), 2026-12-01; agent (this PR) for the UI, to be confirmed by the designer.
- Why: lifting the lock gives no new right and can be undone by failing again, and only the directory administrator could do it before.
- Scope: desktop and mobile, an account's card.
