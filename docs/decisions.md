# Decisions

Decisions taken on twake-directory-manager, oldest first. Append only: a decision that changes gets a new entry that replaces the old one and cites it. Entry format: the `twake-decisions` skill of [linagora/twake-guidelines](https://github.com/linagora/twake-guidelines/blob/main/skills/twake-decisions/SKILL.md).

Categories: UX, UI, Product, Architecture, Infra, Tech.

## 2026-12-01, [Product] An account's lock is shown on its card and lifted from it

- Decision: when the directory has locked an account after failed sign-ins (`pwdAccountLockedTime`, read through ldap-rest's `password-status`), its card shows a _Locked_ tag and the time of the lock, in the reader's time zone (a lock lasts minutes as often as days, unlike the directory's dates, which are days and said in UTC), and offers _Unlock_ to whoever may change the account (`canWrite`, so a local administrator for the accounts of their organizations). Unlocking asks no confirmation. A lock is taken for one set after failed sign-ins only when the directory still holds failures on the account (`failureCount > 0`): OpenLDAP keeps no trace of who wrote `pwdAccountLockedTime`, but a lock it sets keeps the failures that set it, and a lock written by hand records none afterwards (observed on 2.6.16). Any other lock — the "locked forever" marker `000001010000Z` that an administrator or SCIM (`active: false`) sets, or a date written by hand or by SCIM with `--scim-user-lock-value` — is shown as an administrative lock, with its time when it has one, and no _Unlock_: lifting it would undo a deactivation. The one case this misreads is an account deactivated with a dated lock while it still held failures from before, until they are cleared. A lock whose duration has run out (`isLocked: false`, still dated until the next sign-in) is not shown and offers no _Unlock_. A server that cannot tell the lock leaves the card drawn as if unlocked, and one that tells it without lifting it (no `unlockUser` route) shows it without _Unlock_.
- Decided by: Xavier Guimard, at the request of the email.gov.mn deployment (local administrators must unlock their users), 2026-12-01; agent (this PR) for the UI, to be confirmed by the designer.
- Why: lifting a lock the directory set after failed sign-ins gives no new right and comes back with the next failures; only the directory administrator could lift it before.
- Scope: desktop and mobile, an account's card.

## 2026-12-01, [Product] A password's rules are the deployment's, said in the administrator's language

- Decision: the deployment writes what its password policy asks, by language (`DM_CONSOLE_PASSWORD_RULES`, served by the image's `consoleSettings` plugin). The console says it under _Set a password_ and under a new account's _Password_, and in place of the directory's refusal when a password is refused for its strength, a CSV import's line included (`ConstraintViolationError: Password…`, other than its history or age). Without the variable, that refusal only says, in the interface's language, that the password does not meet the policy. The console does not work the rules out of the policy: an organization's administrators may not read it, and the quality module's rules (ppm) are not written for people.
- Decided by: Xavier Guimard, at the request of the email.gov.mn deployment (organization administrators must be told to use a strong password, in Mongolian), 2026-12-01; agent (this PR) for the UI, to be confirmed by the designer.
- Why: the directory's refusal is English and says nothing of what would pass; administrators tried password after password.
- Scope: desktop and mobile, _Reset password_, the new account's form and the CSV import.

## 2026-12-01, [Architecture] The console's settings live in `api/consoleSettings.ts`

- Decision: what the deployment decides about the console (`features.console`: full names, applications, password rules, hidden attributes) is read by `ConsoleSettings` (`src/api/consoleSettings.ts`), read-only behind getters, and reached as `ConsoleApiClient.settings`. `ConsoleApiClient.appList` and `ConsoleApiClient.fullNameFormat` stay as deprecated getters delegating to it, for a page that builds the exported client itself, and are removed in 0.20.0, the release after the one that brings `settings`; the release notes of both say so.
- Decided by: Xavier Guimard, 2026-12-01, on the review of #402; agent (this PR).
- Why: `ConsoleApiClient.ts` was at its line ceiling, and making `fullNameFormat` a public field to fit the password rules would have made it writable; the getters keep a published API from breaking without warning.
- Scope: `src/api/`, and the client exported by `src/index.ts`.
