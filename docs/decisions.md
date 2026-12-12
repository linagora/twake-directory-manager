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

- Decision: what the deployment decides about the console (`features.console`: full names, applications, password rules, hidden attributes) is read by `ConsoleSettings` (`src/api/consoleSettings.ts`), read-only behind getters, and reached as `ConsoleApiClient.settings`. `ConsoleApiClient.appList` and `ConsoleApiClient.fullNameFormat` stayed as deprecated getters delegating to it in 0.19.0, for a page that builds the exported client itself, and were removed in 0.20.0; the release notes of both say so.
- Decided by: Xavier Guimard, 2026-12-01, on the review of #402; agent (this PR).
- Why: `ConsoleApiClient.ts` was at its line ceiling, and making `fullNameFormat` a public field to fit the password rules would have made it writable; the getters keep a published API from breaking without warning.
- Scope: `src/api/`, and the client exported by `src/index.ts`.

## 2026-12-07, [Product] Organizations can name a helpdesk and readers beside their local administrators

- Decision: when the deployment turns the roles on (ldap-rest's `--authz-helpdesk-attribute` and `--authz-reader-attribute`, off by default, with the directory schema amended), an organization names, beside its local administrators, a helpdesk, who reads the branch and, on its accounts, may only set a password, lock or lift a lock set after failed sign-ins and switch the state between Active and Disabled, and readers, who read and export the branch and change nothing. The server enforces the roles; the console offers on each entry what the branch's `role` in `/api/v1/authz/scope` allows, and shows the two fields on an organization only where the deployment's schema declares them.
- Decided by: Xavier Guimard, 2026-12-07, [on linagora/ldap-rest#871](https://github.com/linagora/ldap-rest/pull/871#issuecomment-7478600187); console side in #424.
- Why: deployments with a helpdesk or auditors had to give them full local administrator rights or nothing, and tenders ask for that separation of duties.
- Scope: desktop and mobile, the organization card and form, the actions of an account's card, the scope banner; ldap-rest's `authzLinid1`.

## 2026-12-07, [Product] The rights on an entry are the union of the grants of every organization containing it

- Decision: a person's rights on an entry are the union of what every organization containing it grants them, so naming a local administrator reader or helpdesk of a sub-organization never lowers the rights they hold from an enclosing one, and a role link only ever adds access.
- Decided by: Xavier Guimard, 2026-12-07, [on linagora/ldap-rest#871](https://github.com/linagora/ldap-rest/pull/871#issuecomment-7478600187) (option (a) of its open questions).
- Why: one rule kept in one place, rather than refusing overlapping roles in both directions on every change of a role link.
- Scope: ldap-rest's authorization (`authzLinid1`), and the rights the console reads from `/api/v1/authz/scope`.

## 2026-12-07, [Product] Deleted accounts and groups are restored or deleted for good from a Deleted items page

- Decision: when the server serves ldap-rest's trash (`features.trash`), the sidebar offers _Deleted items_ to whoever writes somewhere (the server lists an entry only to whoever could write it where it was deleted from). It lists the trashed entries, newest first: name, type, the organization deleted from, when, by whom when the server recorded it, and the day it goes for good. Each row offers _Restore_ and _Delete for good_, asked first; no action on a selection in this first version. A restore goes back into the organization the entry was attached to when it still exists and the caller writes it, and otherwise asks which of the caller's organizations to restore into, rather than let the server put the entry back linked to an organization gone. The question says whether groups and roles come back (`membershipRestore`), and the restored entry's card opens. The delete question says _It can be restored from Deleted items for N days_ only for an entry under a branch the server says it watches (`watchedBases`, linagora/ldap-rest#880), and _This cannot be undone_ otherwise, a server that does not say included.
- Decided by: Xavier Guimard, 2026-12-07 (per-row actions with the organization choice, the watched bases asked of ldap-rest); agent (this PR) for the UI, to be confirmed by the designer.
- Why: a wrong deletion had no way back; the competing consoles keep deleted users 20 to 30 days. A promise of a restore must never be made for an entry deleted for good.
- Scope: desktop and mobile, the sidebar, the Deleted items page, the delete questions of a card and of a list's selection.

## 2026-12-07, [Product] A deleted account's mail address stays reserved while it waits in the trash

- Decision: ldap-rest keeps refusing a mail address held by an account in the trash, until the account is restored or deleted for good, as Microsoft 365 and Google Workspace do; the console says why when a save is refused for an address a trashed entry the caller may manage holds: _“alice@example.com” belongs to a deleted entry kept in Deleted items: delete it for good there to use the address again._ An address held by an entry the caller cannot see in the trash keeps the server's refusal.
- Decided by: Xavier Guimard, 2026-12-07.
- Why: a restore must not find its address taken, and the server's refusal ("already used") did not say by what.
- Scope: the account forms, creation and edition.

## 2026-12-07, [Infra] The image keeps no trash unless the deployment turns it on

- Decision: the image loads neither ldap-rest's trash nor its storage by default: a deletion stays final. A deployment turns it on with `DM_EXTRA_PLUGINS=core/storage,core/ldap/trashApi`, a storage backend and `DM_TRASH_WATCHED_BASES` naming the accounts' and the groups' branches (README, _Deleted items_). The QA stack turns it on, file storage, when the image's ldap-rest says which deletes it keeps, so the e2e suite covers it from that version and skips it on older ones.
- Decided by: Xavier Guimard, 2026-12-07.
- Why: keeping deleted people for 30 days is a personal-data decision for each deployment; and the trash needs deployment-specific branches, without which it would take every delete, organizations and mail domains included.
- Scope: the image (`Dockerfile`, unchanged), README, `scripts/qa-environment/start.sh`.

## 2026-12-12, [Product] Twake Directory Manager and ldap-rest send no mail themselves

- Decision: neither the console nor ldap-rest sends mail. ldap-rest publishes what happens and what is due as events: the lifecycle events, the `disableDue` and `deletionDue` reminders before a scheduled disable or deletion (`twake/lifecycleSchedule`), a hand-over to an organization naming the entry, the organization and the note. A consumer of those events (Twake Mail, a notification service) decides whether and how to tell people, in which language. Where an issue asked for a mail (a reminder to the local administrators before an account is disabled, a notice to the receiving administrators of a hand-over), the console's part is to show what is due or waiting, and the server's to publish the event.
- Decided by: Xavier Guimard, 2026-12-12, on [#427](https://github.com/linagora/twake-directory-manager/issues/427#issuecomment-7646778508) and [#421](https://github.com/linagora/twake-directory-manager/issues/421#issuecomment-7646778842).
- Why: it keeps SMTP configuration, translated templates, retries and recipient resolution out of the directory server, and leaves room for a shared Twake notification service.
- Scope: the console and ldap-rest; #421 (hand-over to an organization), #427 (scheduled lifecycle and reminders), and any later request for a notification.

## 2026-12-12, [Infra] The QA stack names a helpdesk and a reader of Human Resources

- Decision: the QA stack turns the helpdesk and reader roles on as a deployment would: the directory's schema declares `twakeHelpdeskLink` and `twakeReaderLink` on `twakeDepartment` (`ldap/twake-schema.ldif`, under the OIDs of ldap-rest's own fixture), `DM_AUTHZ_HELPDESK_ATTRIBUTE` and `DM_AUTHZ_READER_ATTRIBUTE` name them, and an organization schema of its own, ldap-rest's plus the _Helpdesk_ and _Readers_ fields (`helpdesk` and `readers` roles, `referentialIntegrity: remove`), is mounted under ldap-rest's static schemas (`DM_ORGANIZATION_SCHEMA`). The seed names henry the helpdesk and iris a reader of Human Resources, where the accounts the e2e tests create land, so the roles are tried on the tests' own accounts and Sales and Engineering, whose lists the scope cases read whole, stay as they were. The e2e cases of the two roles skip on a server that reports no role (before ldap-rest 2.10.0). The console offers the helpdesk nothing on their own account, which the server refuses them.
- Decided by: agent (#424), the placement on Human Resources confirmed by Xavier Guimard, 2026-12-12; the fields' labels (_Helpdesk_ and _Readers_, _Assistance_ and _Lecteurs_, _Тусламжийн алба_ and _Уншигчид_) kept by Xavier Guimard, 2026-12-12, to be confirmed by the designer and the translators.
- Why: the recorded scopes and the e2e suite need the two roles from the real server, and a helpdesk or a reader named on Sales or Engineering would have had nothing of their own to work on.
- Scope: `scripts/qa-environment/` (schema, seed, compose, organization schema), `e2e/`, the recorded fixtures of `test/fixtures/`; an account's card.

## 2026-12-12, [UI] The scope banner names each branch under the role held there

- Decision: the banner groups the caller's branches by the `role` `/api/v1/authz/scope` reports there, each group under its own title, in this order: the branches administered (`admin`, or no role from a server before ldap-rest 2.10.0), under _You administer_ with their rights as today; those where the caller is the helpdesk, under _You are the helpdesk of_, with what the helpdesk may do (passwords, unlocking, Active or Disabled); those read only, under _Read only_. A group with no branch is left out.
- Decided by: Xavier Guimard, 2026-12-12 (#424); to be confirmed by the designer.
- Why: under the one title _You administer_, a helpdesk or a reader was told they administered a branch where they change nothing or almost nothing.
- Scope: desktop and mobile, the scope banner.

## 2026-12-12, [UX] A helpdesk refused on an account holding a role is told why

- Decision: when the server refuses the helpdesk of an account (403) a password, an unlock or a change of state, because the account itself holds a role (local administrator, helpdesk or reader) on an organization the helpdesk does not administer, the console says so: _This account holds a role on an organization you do not administer: only its administrators can change it._ The actions stay offered: telling such an account apart before acting would cost a search on every card.
- Decided by: Xavier Guimard, 2026-12-12 (#424).
- Why: the generic refusal, _You do not administer X_, named an organization the helpdesk does work for, and read as a fault.
- Scope: desktop and mobile, an account's card: _Set password_, _Unlock_, _Change state…_.

## 2026-12-12, [UX] A hand-over names the organization it is for, and a note

- Decision: where the server keeps a hand-over's addressee and note (`transitAddress` in `/api/v1/authz/scope`, ldap-rest 2.10.0), _Hand over_ asks _To_, the organization search of _Claim…_ (the transit branch left out), _Any administrator (Transit)_ while nothing is chosen, and a _Note for the receiving administrator_, optional, at most the server's length (500), without a live counter; a note can go without an addressee. The card of an addressed entry says _For_ and the organization's path, built from its DN (the caller may not read it), then the note; the transit listings get a _For_ column, the note under the path, _Any administrator_ for an entry addressed to nobody. The Overview lists first what is addressed to the caller's organizations, then to anyone, then to others; the banner's _Transit (N)_ counts only what the caller may claim, addressed to an organization they write (or one below) or to nobody, while the table's heading counts all it lists. _Claim…_ is offered on an addressed entry only to who writes its addressee, and preselects it. A helpdesk or a reader neither counts nor claims. Telling the addressee's administrators is not the console's: ldap-rest publishes `handedOver` (decision of 2026-12-12 on mail).
- Decided by: Xavier Guimard, 2026-12-12 (#421), on the agent's proposal; to be confirmed by the designer.
- Why: the transit branch filled with entries nobody felt were theirs; addressing one, and saying why, tells the receiving administrator it is for them without taking it from the others' sight.
- Scope: desktop and mobile, _Hand over_, _Claim…_, an entry's card, the Overview and the Transit card, the banner's counter.

## 2026-12-12, [Product] Which organizations a sender may address a hand-over to is the deployment's

- Decision: a local administrator finds, in _To_, only the organizations the server lets them search. ldap-rest 2.10.0 lets them search only those they read, so addressing a hand-over to another department needs the server to let them find it; showing every organization's name to every administrator is harmless in one company's directory and a leak between the tenants of a shared one, so the deployment decides where they may look, off by default ([linagora/ldap-rest#906](https://github.com/linagora/ldap-rest/issues/906)). The console searches from the top organization and needs no change when the server answers.
- Decided by: Xavier Guimard, 2026-12-12 (#421).
- Why: the server accepts any organization as addressee, but a sender cannot name one they cannot find.
- Scope: _Hand over_'s _To_; ldap-rest's organization search.

## 2026-12-12, [UX] What is scheduled shows on the Overview and on the account's card

- Decision: where the server runs ldap-rest's scheduled lifecycle task (`features.lifecycle`, `enabled: true`), the Overview has an _Upcoming_ section, after _Waiting in transit_, over the next 30 days of the caller's branches: _To be disabled (N)_ and _To be deleted (N)_, soonest first, an account with both dates in both, a list with nothing left out, _Nothing is scheduled in your branches_ when both are empty, a `+` and a note when the server cut its answer, one muted line when it could not be read. Each row offers _Postpone…_ (a new date, from today) and _Cancel_ (no confirmation, as _Unlock_) to whoever writes the account, judged on the organization the row names; a server that names none (ldap-rest 2.10.0, [linagora/ldap-rest#909](https://github.com/linagora/ldap-rest/issues/909)) gets no row action, and the date is changed from the card. The account's card says _Will be disabled on …_ and _Will be deleted on …_ for a date of today or later. With the task off, neither is shown: nothing would act on the date.
- Decided by: Xavier Guimard, 2026-12-12 (#427), on the agent's proposal; to be confirmed by the designer.
- Why: the dates were fields nobody saw again until the day nothing happened; the console says what will happen, and only when something will.
- Scope: desktop and mobile, the Overview, an account's card.

## 2026-12-12, [UX] An account's reminder delay is a choice, the deployment's default first

- Decision: where the user schema declares the `accountReminderDays` role, the account's form offers _Deployment default_ (no value: ldap-rest's `--twake-lifecycle-reminder-days` applies), _No reminder_ (`0`), and 7, 14 or 30 days before; a value the console does not offer is kept as an option of its own, so saving the form leaves it. The card shows the same words. A reminder is an event ldap-rest publishes, not a mail (decision of 2026-12-12 on mail). A disable date in the past is refused by the form and the CSV import, as a deletion date is.
- Decided by: Xavier Guimard, 2026-12-12 (#427), on the agent's proposal.
- Why: _none_ was ambiguous between "as the deployment says" and "never", which ldap-rest tells apart (`0`).
- Scope: the account's form and card, the CSV import.

## 2026-12-12, [Infra] The QA stack runs the scheduled lifecycle task, hourly, on the console's instance

- Decision: where the image's ldap-rest has `core/twake/lifecycleSchedule`, the QA stack loads it with the task on at its default interval (an hour, its first run an hour after start-up, so never during the e2e suite), on the console's instance only (`DM_INSTANCE_API_…_ENABLED=false`, two instances would both run it); the directory's schema declares `twakeDisableDate` (ldap-rest's fixture OID) and a user schema of the stack's own declares it, mounted under ldap-rest's static schemas. No reminder is configured, so `core/storage` is not needed. The seed carries no date.
- Decided by: Xavier Guimard, 2026-12-12 (#427).
- Why: the console shows the schedule only where the task runs, and the e2e suite must see it without the task acting on its data.
- Scope: `scripts/qa-environment/`, the recorded fixtures.

## 2026-12-12, [UX] A group's members are a table, and can be exported

- Decision: on the card of a group (and of a flat entity holding members, a team mailbox's), _Members (N)_ is a table: _Name_ (the full name, or the group's name with a _Group_ tag for a group nested in it), _Identifier_ (the link to the member's card, as the card always had), _Email_ and _Status_ (the account's state, as the lists say it), and the × of each row the caller may use. _Export members_, beside _Add members…_, downloads `<group>-members.csv` (_Identifier_, _Full name_, _Email_, _Kind_: _Account_ or _Group_; header and kind in the interface's language, a byte-order mark and CRLF as the lists' export) of every direct member the card lists, not of the page shown. The card reads only the rows of the page shown (the first when it opens, another when the page turns), and _Export members_ reads, on demand, the members no page has shown yet, the button busy meanwhile. A nested group is read through the group list, one call per batch of 50 names, as an account's groups are (#388). An account, whose flat list takes no raw `match` filter (ldap-rest lists the whole branch without `attribute`), is read with one GET, at most five in flight at once (the batches of groups share the same cap): at most a page's worth when the card opens or the page turns, the rest at export. [linagora/ldap-rest#917](https://github.com/linagora/ldap-rest/issues/917) (`ids=` on flat lists) will allow batches there, and the reading of accounts can then be batched too. One the server did not answer keeps its identifier alone, as the card named it. The table pages as the lists do (25, 50, 100 or 200 rows, the choice shared with them), once there are more than 25. A delegated group's reader gets the members the server lists for them, as before (_the other members are hidden_): the table and the export hold those and no other.
- Decided by: the agent (this PR, #416), 2026-12-12, on the proposal of the feature suggestions of twake-qa; to be confirmed by Xavier Guimard in review.
- Why: "who receives all-staff?" took copying identifiers and looking each up by hand.
- Scope: desktop and mobile, the card of a group, ldap-rest's lists of accounts and groups. Opening a card of a large group costs one page's names, as much as 25 to 200 members make; only the export reads all of them.

## 2026-12-12, [UX] A selection of accounts or groups moves to another organization in one action

- Decision: the users and the groups lists offer _Move to…_ on their selection to whoever writes somewhere (a helpdesk or a reader gets none), opening _Move N entries_ with _Into the organization_, the organizations _Claim…_ offers (those of the branches the caller writes, the transit branch left out, a search over a tree too wide to list), and _Move N entries_. Each entry goes through `POST …/:id/move`, the route of _Claim…_ and _Hand over_, which writes the organization link and its path as the form's _Department_ does, one request an entry, the panel counting them and held while they go; the toast says _N entries moved to {organization path}_, the list is read again, and those not moved are listed by identifier, with why (_N entries were not moved:_, which holds for a refusal and for an entry the console failed before reaching). As the other bulk actions, the entries the caller may not change are left out and counted, rather than the action be hidden for a selection holding one. An entry waiting in transit is left out too, for everyone, the global administrator included, and counted with them (_N entries left out: you do not administer them, or they are in transit._), worded so that it asserts neither of one entry: it arrives through _Claim…_, which offers first the organization it is handed over to and shows the note left with it (decision of 2026-12-12 on addressed hand-overs), and a bulk move would take it past both. The words say _entries_ on both lists. A move out of the caller's organizations stays a hand-over, which says whom it is for: _Move to…_ offers none. Groups, position and roles are left as they are, as when the _Department_ field is edited.
- Decided by: the agent (this PR, #417), 2026-12-12; to be confirmed by Xavier Guimard in review, and by the designer.
- Why: a team moving under another department took an edit of each account and group, ten edits for ten accounts.
- Scope: desktop and mobile, the users and groups lists' selection; the organizations of _Claim…_, now shared (`src/console/targets.ts`).

## 2026-12-12, [Product] An account is created, then put in the state chosen on the form

- Decision: where the user schema's status attribute (role `accountStatus`) declares `states`, the New user form has a _Status_ field, a select of the states, _Active_ (`enabled`) held from the start, shown on creation only and with the required fields, never folded. ldap-rest refuses a status in the creation (the attribute is `generated`, so the creation answers 400 "computed by the server and cannot be set"): the console creates the account without it and, only when the state chosen is not Active (the server's default), then sets it with the call _Change state…_ makes (`POST …/status`). That leaves a window, between the two requests, in which the account is Active; where the second request fails the account exists, and the message says so, names the state not applied and points to _Change state…_ on the card, which opens next. linagora/ldap-rest#916 asks the server to accept a declared state at creation: the console will then send one request. The states are named as _Change state…_, the card and the lists name them (`pointerLabel` over the entities, the deployment's own label, else the catalogue's words), so a deployment that renamed its states sees the same words everywhere; the one-line help under the one chosen is the catalogue's, the descriptions of the reference entries, which _Change state…_ also reads, not being fetched by the form. The import's Status column is #411's.
- Decided by: the agent (this PR, #418, the form part), 2026-12-12; to be confirmed by Xavier Guimard in review. Two requests rather than one: Xavier Guimard, 2026-12-12, after the server's refusal.
- Why: the issue proposed two steps, and the server allows no other today; a state set after the creation is what _Change state…_ already does, so its refusals (rights, unknown state) are already worded. Naming the account that exists, rather than a bare failure, stops a retry from creating a second one.
- Scope: the account creation form, the message after a failed second step, the card opened after it.

## 2026-12-12, [UX] The locked accounts and the passwords expiring soon show on the Overview

- Decision: where the server lists them (`getLockedAccounts`, `getExpiringSoon` of ldap-rest's `core/ldap/passwordPolicy`), the Overview has two sections after _Upcoming_, each read once with the page, no account read apart: _Locked accounts (N)_, latest first (name, identifier, mail, locked since in the reader's time zone, failed sign-ins), and _Passwords expiring soon (N)_, within the server's warning period (`--ppolicy-warn-days`, said as the server answers it), soonest first by the instant (name, identifier, mail, expires on). A password expired already is not listed: the server leaves it out, and the card says it. Each name leads to the card. _No account is locked_ and _No password expires in the next N days_ when a list is empty; one muted line in its section when it could not be read. They are shown to whoever administers a branch or is its helpdesk, who lift a lock and set a password there, and to nobody whose branches are all read only: a reader-only caller sees neither and nothing is asked. The server narrows both lists to the branches the caller reads, so a caller who also reads a branch they neither administer nor help finds its accounts listed too, until the lists name each account's organization ([linagora/ldap-rest#911](https://github.com/linagora/ldap-rest/issues/911)): one muted line under the lists says they may hold accounts the caller only reads when the scope holds a branch the caller only reads (only "may": the server judges an account by its nearest branch, and the branch read may hold none of them). _Locked accounts_ leaves out the administrative locks (no date, or no failure held), as the card does (decision of 2026-12-01 on locks); a lock whose duration has run out stays listed until the next sign-in clears it, as ldap-rest 2.10.0 lists every `pwdAccountLockedTime` ([linagora/ldap-rest#910](https://github.com/linagora/ldap-rest/issues/910)). Neither list is paged ([linagora/ldap-rest#912](https://github.com/linagora/ldap-rest/issues/912)): both are still read with the page, with no cache, and each section shows its first 50 accounts, then _And N more, not shown here._, the heading counting them all; ldap-rest 2.10.0 reads the whole user base for each list, so a base larger than the directory's size limit for ldap-rest's bind DN may fail the list or cut it, until the server pages them. No tab on the Password policies page, which only the policy managers see. No mail: a sign-in service reading the policy warns the person (decision of 2026-12-12 on mail).
- Decided by: Xavier Guimard, 2026-12-12 (#426).
- Why: the helpdesk discovered locked accounts and expired passwords when people called; the Overview is the page they open, and the Password policies page is not theirs.
- Scope: desktop and mobile, the Overview.

## 2026-12-12, [UX] The locked and expiring lists offer no row action until the server names each account's organization

- Decision: the rows of _Locked accounts_ and _Passwords expiring soon_ offer no _Unlock_ nor _Reset password_, on a row or on a selection: the name leads to the card, one click away, where both are offered as today. Row actions come once the lists carry each account's organization ([linagora/ldap-rest#911](https://github.com/linagora/ldap-rest/issues/911)), which the rights on a row are judged by, as _Upcoming_ waits for [linagora/ldap-rest#909](https://github.com/linagora/ldap-rest/issues/909).
- Decided by: Xavier Guimard, 2026-12-12 (#426).
- Why: without the organization, the console cannot tell which rows the caller may act on without reading each account, and the Overview reads no account apart.
- Scope: desktop and mobile, the Overview.

## 2026-12-12, [Product] A password policy is applied to an account by whoever manages the policies

- Decision: where the server applies a policy (`assignPolicy`) and tells which one applies (`getUserStatus`), an account's edit form has a _Password policy_ select above _Save_, and the Users list's selection bar _Apply a password policy…_, both offered only to whoever manages the policies (`managesPolicies`, the policies readable: ldap-rest reads the policy as the caller) and, for the form, may change the account; the bulk action leaves out the accounts the caller does not write, as the other bulk actions do. The select offers _Default policy_ first, naming the default one when the server says which (_Default policy (<default policy name>)_, else _Default policy_), writing `null`, then every other policy by name; the default policy is offered once. ldap-rest 2.10.0 does not tell an account naming the default policy from one naming none ([linagora/ldap-rest#913](https://github.com/linagora/ldap-rest/issues/913)): the form preselects the policy `password-status` says applies, shown as _Default policy (<default policy name>)_ when it is the default one or the server names none, and writes only when the choice changes, after the account's attributes are saved; an account left as it was keeps whatever it held. A policy the account names that the list lacks (removed since, or not readable) is offered by its name, chosen, rather than taken for the default one, which would write `null` over it; when the server marks several policies default, the first is _Default policy_ and the others are listed by name. A policy refused once the attributes are saved is said apart (_Saved; the password policy could not be applied: …_), the form closed and the card drawn again: the save stands. A failure to read the policies, or the account's, is said in place of the select, each its own way, and nothing is written. A new account takes the default policy: its own is chosen once it exists. The bulk action applies the choice to each account in turn, says _Policy X applied to N accounts_ (_Default policy applied to N accounts_), and lists the accounts refused by identifier with why. The card names the policy applied (_Password policy: X_) to the same callers only.
- Decided by: Xavier Guimard, 2026-12-12 (#426), the behaviour with the default policy on the agent's proposal, to be confirmed in review.
- Why: a policy could be written but applied to nobody; and writing only a changed choice is the one behaviour faithful to what the server cannot yet say.
- Scope: desktop and mobile, an account's form and card, the Users list's selection bar.

## 2026-12-12, [UX] An account's card says when its password expires

- Decision: from `password-status`, which the card reads for the lock already, the card says _Password expires on …_, the date and time in the reader's time zone as the lock's, or _Password expired_, under the lock, to every reader of the card; nothing for a password that does not expire.
- Decided by: Xavier Guimard, 2026-12-12 (#426).
- Why: the server said it and the console dropped it; the helpdesk needs it when a person calls.
- Scope: desktop and mobile, an account's card.

## 2026-12-12, [Infra] The QA stack seeds a lockout policy and a short expiry policy

- Decision: the seed holds, beside `cn=default`, `cn=lockout` (`pwdLockout`, five failures, an hour's lock, dated) and `cn=short-expiry` (`pwdMaxAge` of a week), applied to no seeded account, and the stack says `DM_PPOLICY_WARN_DAYS=14`, ldap-rest's default. The e2e suite gives them to accounts of its own, in Human Resources or the tenant's organization, locked through failed sign-ins on Dex, and the QA tries _Password policy_ with them; the seeded accounts, their scopes and the recorded fixtures do not change.
- Decided by: the agent (this PR, #426), 2026-12-12, for what the e2e suite needs; to be confirmed by Xavier Guimard in review.
- Why: a lock after failed sign-ins and an expiry within the warning period need a policy that sets them, and the default one sets nothing so that every account keeps signing in.
- Scope: `scripts/qa-environment/` (seed, compose), `e2e/`.

## 2026-12-12, [Infra] The accounts' branch is told to ldap-rest as `DM_LDAP_USERS_BASE`

- Decision: the QA stack sets `DM_LDAP_USERS_BASE=ou=users,dc=example,dc=com`, the README's _Password policies_ asks a deployment to set it to the branch holding its accounts, and the Helm chart takes it as `ldap.usersBase` (unset by default, as `ldap.groupBase`). From ldap-rest 2.9.0 (f4e957e4) the routes naming an account by DN — `password-status`, `unlock`, `password-policy` — answer 404 for a DN that is not directly under `--ldap-users-base`, which defaults to `--ldap-base`: with the accounts in `ou=users`, every account's lock, expiry and policy was "not found", the card said none of them and offered no _Unlock_, and every policy applied was refused. The console keeps addressing the accounts by DN (`AccountLocks`) and reads no setting of its own for it.
- Decided by: the agent (fix of the e2e suite after #437 to #440), 2026-12-12; to be confirmed by Xavier Guimard in review.
- Why: the e2e suite on ldap-rest 2.10.0 failed PWLIST-01 to PWLIST-04 on these 404s, and a deployment configured as the QA stack was would lose the same features without a word; `ou=users` is already the conventional accounts' branch of ldap-rest's authorization plugins.
- Scope: `scripts/qa-environment/docker-compose.yaml`, the README, the Helm chart.
