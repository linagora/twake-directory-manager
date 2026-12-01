# Decisions

Decisions taken on twake-directory-manager, oldest first. Append only: a decision that changes gets a new entry that replaces the old one and cites it. Entry format: the `twake-decisions` skill of [linagora/twake-guidelines](https://github.com/linagora/twake-guidelines/blob/main/skills/twake-decisions/SKILL.md).

Categories: UX, UI, Product, Architecture, Infra, Tech.

## 2026-12-01, [Product] An account's lock is shown on its card and lifted from it

- Decision: when the directory has locked an account after failed sign-ins (`pwdAccountLockedTime`, read through ldap-rest's `password-status`), its card shows a _Locked_ tag and the time of the lock, in the reader's time zone (a lock lasts minutes as often as days, unlike the directory's dates, which are days and said in UTC), and offers _Unlock_ to whoever may change the account (`canWrite`, so a local administrator for the accounts of their organizations). Unlocking asks no confirmation. A lock with no date, the "locked forever" marker `000001010000Z` that an administrator or SCIM (`active: false`) sets, is shown as an administrative lock with no _Unlock_: lifting it would undo a deactivation. A lock whose duration has run out (`isLocked: false`, still dated until the next sign-in) is not shown and offers no _Unlock_. A server that cannot tell the lock leaves the card drawn as if unlocked, and one that tells it without lifting it (no `unlockUser` route) shows it without _Unlock_.
- Decided by: Xavier Guimard, at the request of the email.gov.mn deployment (local administrators must unlock their users), 2026-12-01; agent (this PR) for the UI, to be confirmed by the designer.
- Why: lifting a lock the directory set after failed sign-ins gives no new right and comes back with the next failures; only the directory administrator could lift it before.
- Scope: desktop and mobile, an account's card.
