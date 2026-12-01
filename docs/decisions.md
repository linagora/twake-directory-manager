# Decisions

Decisions taken on twake-directory-manager, oldest first. Append only: a decision that changes gets a new entry that replaces the old one and cites it. Entry format: the `twake-decisions` skill of [linagora/twake-guidelines](https://github.com/linagora/twake-guidelines/blob/main/skills/twake-decisions/SKILL.md).

Categories: UX, UI, Product, Architecture, Infra, Tech.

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
