# Decisions

Decisions taken on twake-directory-manager, oldest first. Append only: a decision that changes gets a new entry that replaces the old one and cites it. Entry format: the `twake-decisions` skill of [linagora/twake-guidelines](https://github.com/linagora/twake-guidelines/blob/main/skills/twake-decisions/SKILL.md).

Categories: UX, UI, Product, Architecture, Infra, Tech.

## 2026-12-01, [Product] A password's rules are the deployment's, said in the administrator's language

- Decision: the deployment writes what its password policy asks, by language (`DM_CONSOLE_PASSWORD_RULES`, served by the image's `consoleSettings` plugin). The console says it under _Set a password_ and under a new account's _Password_, and in place of the directory's refusal when a password is refused for its strength, a CSV import's line included (`ConstraintViolationError: Password…`, other than its history or age). Without the variable, that refusal only says, in the interface's language, that the password does not meet the policy. The console does not work the rules out of the policy: an organization's administrators may not read it, and the quality module's rules (ppm) are not written for people.
- Decided by: Xavier Guimard, at the request of the email.gov.mn deployment (organization administrators must be told to use a strong password, in Mongolian), 2026-12-01; agent (this PR) for the UI, to be confirmed by the designer.
- Why: the directory's refusal is English and says nothing of what would pass; administrators tried password after password.
- Scope: desktop and mobile, _Reset password_, the new account's form and the CSV import.
