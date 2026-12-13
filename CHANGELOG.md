# Changelog

## Unreleased

Requires ldap-rest 2.13.0 (was 2.1.0): upgrade the server first.
Built on ldap-rest 2.13.0.

### Features

- _Membership_ of a group: chosen by hand or _From a rule_ the server keeps (organization, position, title, state, mail domain), checked before saving (a refused condition highlighted) and said on the card; needs ldap-rest's `core/ldap/ruleGroups` and its schema amendment (#428)

- _Rename…_ on an account's or a group's card and _Move…_ on an organization's,
  memberships and Department paths following; the image loads `core/ldap/departmentSync` (#410)

- _Services_ on an account's card: the state of its mail, calendar and Workplace, and _Set up again_ for whoever edits it; needs ldap-rest's Twake integrations (#420)

- _History_: the changes made to the directory, with old and new values, filtered and exported as CSV, and on each card; needs ldap-rest's audit plugin with PostgreSQL (#419)

- _Administrators_ lists who holds a role on which organization, with a CSV export; _Who administers this_ on a card says it for one entry (#413, #422)

- _Search the directory_ in the header (`/`): accounts, groups and organizations in one box (#414)

- Lists sort by column and filter by state, group or list type and
  organization, in the browser over the rows read (#409)

- _Export all (N)_: every list offers, next to its count, the whole result
  (all pages, after the search) as `<list>-<yyyy-mm-dd>.csv`, as _Columns
  shown_ or _All fields_. Headings are the labels of the interface's
  language, values are written as the list names them (a state, an
  organization's path, no DN), multi-values joined with `|`: in English and
  French an _All fields_ file is matched by _Import_ without manual mapping
  (not in Mongolian: the import's matching does not read Cyrillic labels).
  The import also takes off the apostrophe that guards a value a spreadsheet
  would run as a formula, which it used to write into the directory. _Export selection_
  writes the same headings and values; the menu says when the server left
  entries out. The export reads nothing more than the list holds (#415)

- _Reset passwords…_: the users list resets the passwords of a selection,
  one generated password an account through the route of _Reset password_,
  a change at next sign-in required unless unticked, the panel counting
  them. The passwords are shown once, in one panel (_Identifier_, _Full
  name_, _Email_, _Password_), with _Download as CSV_ (`passwords.csv`: the
  attribute names as headings, the password written as generated) and
  _Copy_; closing them neither downloaded nor copied asks _Close? The
  passwords will not be shown again._ The accounts refused are listed by
  identifier with why. Offered to administrators and to the helpdesk, whose
  one action on a selection it is; the accounts the caller may not give a
  password to are left out and counted. The import's line on the accounts
  created without a password now points to it, under _Just imported_. No
  mail is sent ([admin guide](docs/admin-guide/users.rst), #412)

- _Group members as a table_: the card of a group lists each member with
  its full name (a nested group says _Group_), identifier, address and
  state, the × kept on each row, and pages like the lists over 25.
  _Export members_ downloads `<group>-members.csv` (_Identifier_, _Full
  name_, _Email_, _Kind_) of the members the reader sees: a delegated
  group's reader gets theirs. The card reads the names of the page shown
  only (accounts by `ids=`, 200 a call); the export reads the rest when
  clicked
  ([README](README.md#group-members), #416)

- _Move to…_: the users and groups lists move a selection into one of the
  organizations you administer, the transit branch left out, as _Claim…_
  offers them, through the same server route, one entry after the other
  with the panel counting them; the toast says how many moved, the list
  shows their new _Department path_, and those refused are listed by
  identifier with why. Entries you do not administer, and those waiting in
  transit, which are claimed, are left out; a helpdesk or a reader is not
  offered it ([admin guide](docs/admin-guide/lists.rst), #417)

- _State at creation_: the New user form has a _Status_ field, Active by
  default, with the one-line help of _Change state…_ under the state chosen,
  where the schema's status attribute declares states. The creation names
  that state, in one request
  ([linagora/ldap-rest#916](https://github.com/linagora/ldap-rest/issues/916)).
  The import's Status column comes with #411 (#418)

- _Password policies applied, locked accounts and expiring passwords_: the
  administrators who manage the password policies apply one to an account
  (_Password policy_ on its form, _Default policy (<name>)_ first) or to a selection
  (_Apply a password policy…_, the accounts refused listed by identifier);
  the card names the policy applied to them, and says to every reader when
  the password expires. The Overview lists the _Locked accounts_ and the
  _Passwords expiring soon_ of the caller's branches to their
  administrators and their helpdesk, not to their readers, with each
  account's mail and organization, 50 at most (_N+_ when more), each name
  leading to the card and each row offering _Unlock_ or _Reset password_ to
  whoever may use them; ldap-rest 2.11.0's listings and `assignedPolicy`
  ([linagora/ldap-rest#910 to #913](https://github.com/linagora/ldap-rest/pull/914))
  ([README](README.md#password-policies), #426)

- _Scheduled disables and deletions_: where the server's task runs
  (ldap-rest's `twake/lifecycleSchedule`, turned on), the
  Overview's _Upcoming_ lists the accounts of your branches to be disabled
  or deleted within 30 days, each name leading to the card; an account's
  card says _Will be disabled on…_ and _Will be deleted on…_; the form
  takes a disable date from today onwards, as the deletion date, and
  offers a choice of reminder (_Deployment default_, _No reminder_, 7, 14
  or 30 days) for an attribute the schema gives the `accountReminderDays`
  role, which the card says in the same words. _Postpone…_ and _Cancel_
  are offered on a row to whoever may change the account, judged by the
  organization the list carries
  ([linagora/ldap-rest#909](https://github.com/linagora/ldap-rest/issues/909)).
  Reminders are events
  ldap-rest publishes, not mails. Nothing of it shows while the task is
  off ([README](README.md#scheduled-disables-and-deletions), #427)

- _Addressed hand-overs_: _Hand over_ can name the organization the entry
  is for (_To_) and leave a note for the receiving administrator. The card
  and the transit listings say _For_ and show the note, the Overview lists
  first what is for you, the banner's _Transit_ counter counts only what you
  may claim, and _Claim…_ preselects the addressee. It needs a deployment
  that turns it on
  ([README](README.md#addressed-hand-overs)); a local administrator finds in
  _To_ only the organizations they read, unless the deployment names where
  to search
  ([linagora/ldap-rest#906](https://github.com/linagora/ldap-rest/issues/906))
  (#421)

- _Helpdesk and readers_: an organization can name a helpdesk and readers.
  The helpdesk sets an account's password, lifts a lock set after failed
  sign-ins and switches it between Active and Disabled, and nothing else;
  a reader reads and exports. The banner groups the organizations by role
  (_You administer_, _You are the helpdesk of_, _Read only_), and the
  organization's form shows the _Helpdesk_ and _Readers_ fields where the
  schema declares them; a helpdesk named reader of a sub-organization stays
  its helpdesk there. It needs a deployment that turns the roles on ([README](README.md#helpdesk-and-readers), #424)

- _Deleted items_: where the server keeps a trash, a deleted account or
  group is restored, with its groups and roles, or deleted for good from a
  page of its own, and the delete question says how long it can be
  restored. It is off in the image by default ([README](README.md#deleted-items), #423)

### Bug Fixes

- _Require a change at next sign-in_ says it needs a policy requiring the
  change and an identity provider applying it, which Dex does not (#429)

- An account sharing its `uid` with one waiting in the trash signs in, and
  its _Services_ are its own, with ldap-rest 2.13.0
  ([linagora/ldap-rest#933](https://github.com/linagora/ldap-rest/issues/933))

- Set `DM_LDAP_USERS_BASE` (Helm: `ldap.usersBase`) to the branch holding
  the accounts: from ldap-rest 2.9.0 an account's lock, password expiry and
  password policy are served only directly under it, and it defaults to
  `DM_LDAP_BASE`; without it the card shows no lock nor expiry, offers no
  _Unlock_, and every policy applied is refused
  ([README](README.md#password-policies))

### Security

- The image moves to ldap-rest 2.12.0, which closes GHSA-5vx3-q2j8-98r8 (a reader
  could move an organization or its accounts into a branch they administer).

## v0.20.1 (2026-12-06)

Built on ldap-rest 2.9.2.

### Security

- The image moves to ldap-rest 2.9.2, which closes the advisories of the
  2.9.0–2.9.2 release train; nothing the console reads changed.

## v0.20.0 (2026-12-02)

Built on ldap-rest 2.7.1.

### Features

- The image serves the API alone on another port, beside the console, with
  an authentication of its own (HMAC-signed requests, for scripts):
  `DM_INSTANCES` names the servers, `DM_INSTANCE_<NAME>_*` sets each one's
  settings, and `DM_INSTANCE_<NAME>_CONSOLE=false` leaves the page out. The
  entrypoint composes each server's plugins, and refuses one without an
  authentication plugin. The chart's `instances` runs them in one pod
  ([README](README.md#the-api-alone-on-another-port))

### Bug Fixes

- The server no longer reports the image's own variables at startup
  (`Unknown configuration: DM_AUTH_PLUGINS, DM_CONSOLE_PLUGINS…`); from
  ldap-rest 2.7.1, nor a common variable that only another server reads
  ([linagora/ldap-rest#818](https://github.com/linagora/ldap-rest/issues/818))

### For embedders

- `ConsoleApiClient.appList` and `.fullNameFormat`, deprecated in 0.19.0,
  are removed: read `ConsoleApiClient.settings.appList` and
  `.fullNameFormat`

## v0.19.0 (2026-12-01)

Built on ldap-rest 2.6.2.

### Features

- An account the directory locked after failed sign-ins shows _Locked_ on
  its card, with the time of the lock, and _Unlock_ for the administrators
  who may change it, local administrators included. A lock set by an
  administrator or by provisioning (SCIM's `active: false`) is shown as
  theirs, without _Unlock_ (#400)
- `DM_CONSOLE_PASSWORD_RULES` says what the password policy asks, by
  language, under the password fields (_Reset password_, a new account) and
  in place of the directory's English refusal of a weak password, a CSV
  import's line included. Without it, that refusal says, translated, that the
  password does not meet the policy (#402)

### Bug Fixes

- From ldap-rest 2.6.2: unlocking an account works; the directory refused
  every unlock before
  ([linagora/ldap-rest#802](https://github.com/linagora/ldap-rest/pull/802))

### Deprecations

- `ConsoleApiClient.appList` and `ConsoleApiClient.fullNameFormat`, for a
  page that builds the exported client itself: read
  `ConsoleApiClient.settings.appList` and `.fullNameFormat`. Both go in
  0.20.0

## v0.18.0 (2026-11-28)

Built on ldap-rest 2.6.1.

### Security

- From ldap-rest 2.6.1: the sign-in rate limit holds against parallel
  attempts
  ([GHSA-chj2-66q7-q7h2](https://github.com/linagora/ldap-rest/security/advisories/GHSA-chj2-66q7-q7h2)),
  and a Cloudery provisioning in one organization can no longer act on
  another's instance
  ([GHSA-2xpw-hwrg-vqxf](https://github.com/linagora/ldap-rest/security/advisories/GHSA-2xpw-hwrg-vqxf))

### Features

- The header offers the Workplace's other applications in a grid, from
  `DM_CONSOLE_APP_LIST` in Twake Calendar's `appList` format; none inside the
  Home, whose bar lists them already (#392)

### Bug Fixes

- Claim… opens after one read on a tree wider than it lists, instead of
  walking 50 organizations first (#397)
- Claim…'s search offers what the other branches found when one of them
  fails, and says that some are missing (#398)

## v0.17.0 (2026-11-26)

Built on ldap-rest 2.6.0, which refuses a change a browser sends from an
origin other than `DM_BASE_URL`'s, and stops at startup on a configuration it
used to serve half of
([upgrading](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md)):

- A console served from another origin than `DM_BASE_URL`'s names it in
  `DM_AUTH_TRUSTED_ORIGINS`; the one the image serves, on the API's own
  origin, needs nothing
- A `DM_GROUP_SCHEMA` or `DM_ORGANIZATION_SCHEMA` that cannot be read or
  parsed stops the server, as does a `postgres` or `valkey` storage without
  its package (the image carries both) and plugin overrides in `DM_PLUGINS`
  that are not a JSON object

### Security

- A change sent by a browser from another site is refused by the OpenID
  Connect and LemonLDAP::NG sign-ins
  ([GHSA-cpph-5pcw-wv66](https://github.com/linagora/ldap-rest/security/advisories/GHSA-cpph-5pcw-wv66))

### Bug Fixes

- The Claim… dialog searches the organizations as the operator types, instead
  of offering a select of the first 200 organizations found, which left most
  of a thousand domains under one parent out, among them the one an account
  was meant for. A tree small enough to list keeps the select, as does a server
  without the organization `search` endpoint

## v0.16.0 (2026-11-19)

Built on ldap-rest 2.4.0.

### Bug Fixes

- A user's card reads the account's groups in one request, not one whole
  group each (#388)
- A DN value escaped as hex octets keeps the character it names

## v0.15.0 (2026-11-13)

Built on ldap-rest 2.3.0, which takes three security fixes of its bulk
import and Twake plugins; a bulk import schema now names its base
([upgrading](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md)).

### Security

- A DN made of a run of backslashes or spaces no longer freezes the tab that
  shows or imports it
  ([GHSA-3hrr-hc56-86g8](https://github.com/linagora/twake-directory-manager/security/advisories/GHSA-3hrr-hc56-86g8))
- The release workflow runs its actions at fixed commits
  ([GHSA-5hc3-w7w8-7mcq](https://github.com/linagora/twake-directory-manager/security/advisories/GHSA-5hc3-w7w8-7mcq))

### Features

- A multi-valued picker keeps its search after a pick, so several values come
  from one search (#369)
- Suggestions and the organization tree's filter ignore accents: `reseau`
  finds `Réseau`

### Bug Fixes

- A value refused for its format is named, the field's hint following as
  help (#374)
- A local administrator is offered only the mail domains linked above the
  organization, and a refused link is said under the field (#375)
- A reference value's tooltip shows its name, not its DN (#373)
- A Department path naming the root organization is a link (#376)
- A form kept open across a language change asks before discarding in its
  own language (#377)
- A prerelease, or a fix to an older line, no longer moves the `latest`, `X`
  and `X.Y` image tags

## v0.14.2 (2026-11-10)

Built on ldap-rest 2.2.1. Nothing the console calls changed shape; the image
takes a security fix, and the Twake hints now read as help rather than as a
refusal.

### Security

- A long uid or SCIM `userName` no longer blocks the server: the instance
  slug is trimmed in linear time
  ([GHSA-qvxx-xx29-6qrf](https://github.com/linagora/ldap-rest/security/advisories/GHSA-qvxx-xx29-6qrf))

### Bug Fixes

- A form's hint says what to type instead of reading as a refusal: "An email
  address, e.g. …", "A date from today onwards", "A size such as …", "The DN
  of an entry of this directory" (ldap-rest #704, #705)

## v0.14.1 (2026-11-10)

Built on ldap-rest 2.2.0.

### Bug Fixes

- Handing an account over takes it out of the groups offered before moving
  it to Transit, so a delegated group's administrator can remove it; a
  refused move puts the groups back (#329)
- A form interrupted by an expired session is offered back when the sign-in
  returns without its page (#330)
- A card no longer links an organization the caller cannot read (#331)
- A scope the server refuses with `403` is shown as no branch, not as a
  temporary failure; a disabled account no longer sees the navigation (#332)
- The reload that signs in again no longer asks the browser's "Leave site?"
  question; a form that keeps no draft still asks (#333)
- The first Tab reaches the skip link again: the current navigation entry is
  scrolled only when it is out of view (#334)
- The New organization form names the parent it creates under (#335)
- Bulk Add says what each group took and what it held already (#336)
- The Status tooltip shows the state's name, not its DN (#337)

## v0.14.0 (2026-11-08)

Built on ldap-rest 2.2.0, taking the security fixes of 2.1.0 and 2.2.0.
A deployment loading `core/auth/openidconnect` needs `DM_OIDC_SESSION_SECRET`,
a session key of its own, at least 32 characters; sessions opened before the
upgrade are refused. A deployment loading `core/auth/totp` needs its clients
to send `Authorization: Bearer <name>:<code>`, a code accepted once
([upgrading](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md)).

### Security

- ldap-rest 2.1.0 and 2.2.0 close nine authentication and authorization
  advisories affecting the plugins the console can load: the session key
  above, the case of an authentication path, James and Calendar WebAdmin URL
  encoding, `authzLinid1` and `authzPerBranch` rights, a disabled
  administrator's rights, TOTP reuse and the rate limiter's client address
  ([advisories](https://github.com/linagora/ldap-rest/security/advisories))

### Features

- A delegated group shows its members to the administrators of the
  organizations it names, who add and remove their own; Edit and Delete stay
  hidden (#326)
- A form interrupted by an expired session offers back what was typed once
  signed in again, a password excepted; the request is not replayed and the
  draft goes on save or when the form is left (#68)

### Bug Fixes

- Delete selection leaves out the entries the caller may not delete and
  says how many (#266)
- A DN the card points at, delegates included, leads to its card; account
  states and reference data stay out of relation links (#267)
- A field's hint describes its control to assistive technology (#268)
- A size is read and written in the interface's units, _4 Go_ in French and
  a decimal comma accepted (#269)
- A list keeps its selection when the language changes (#270)
- An empty Groups table says no group instead of no one (#271)
- A touch screen reads the whole department path and the exact mailbox size
  that only a tooltip held (#272)
- The tree says why a branch could not be read and that opening it again
  retries; the top organization refreshes when it is edited (#163)
- The transit count follows a save or a deletion, and a read-only
  administrator is no longer invited to claim (#163)
- A page left while its entries' names were read sends no read and draws
  nothing (#264)
- An organization card is no longer lost after two quick language switches
  (#257)

## v0.13.2 (2026-11-06)

Built on ldap-rest 2.0.5.

## v0.13.1 (2026-11-04)

Built on ldap-rest 2.0.3. Nothing the console calls changed shape between
1.2.0 and 2.0.3; the image takes ldap-rest's operational changes, among
them an undeclared `DM_*` variable named at startup and a `HEALTHCHECK`
in the image,
[upgrading](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md).

### Security

- A page on another site can no longer sign an administrator out by linking
  to `/logout`
  ([GHSA-v2cg-hch2-c7fx](https://github.com/linagora/ldap-rest/security/advisories/GHSA-v2cg-hch2-c7fx)).
  The console signs out from its own origin and needs nothing; a console
  served from another origin than the server is named in
  `DM_OIDC_LOGOUT_ORIGINS`,
  [upgrading](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#a-console-on-another-origin-must-be-trusted-for-logout)
- A branch administrator no longer reads the other branches of the
  organization tree, their descriptions or their local administrators
  ([GHSA-qgm2-pmv5-9g66](https://github.com/linagora/ldap-rest/security/advisories/GHSA-qgm2-pmv5-9g66))
- The image upgrades its Alpine packages and installs npm 11.21.1, whose
  bundled tar fixes CVE-2026-59873

### Known issues

- For a branch administrator, the account form offers every mail domain:
  the organizations above the branch are no longer readable, so the console
  cannot tell which domains the tree allows. The server still refuses a
  domain the branch may not use, on save

## v0.13.0 (2026-10-28)

Built on ldap-rest 1.2.0, whose
[`core/twake/migrationProxy`](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/integrations/mail-migration.md)
plugin, loaded through `DM_EXTRA_PLUGINS` with `DM_MIGRATION_PROXY_URL`,
`DM_MIGRATION_PROXY_TOKEN` and `DM_MIGRATION_PROXY_BRANCHES`, puts the
accounts the console creates on the Twake Mail migration proxy's list while
a mail platform moves to Twake Mail. The image also takes 1.2.0's
operational changes: the process ends on an uncaught exception, where it
kept serving, `GET /healthz` and `GET /readyz` answer without
authentication, `core/metrics` serves Prometheus metrics on port 9464 when
loaded, and every answer carries an `X-Request-Id`,
[upgrading](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#from-11-to-120).
Nothing the console sends falls under 1.2.0's stricter checks of a value's
shape.

### Features

- A high-contrast mode, chosen under Language in the sidebar or taken from
  the system's `prefers-contrast`; the choice is kept in the browser (#210)
- For keyboard and screen-reader users: the page declares its language, every
  view has a title, a skip link leads to the content, the navigation is a
  list; tables name their columns and the searches and boxes their purpose;
  the results, the selection and the import steps are announced; the focus
  stays where it was when a list or the tree is redrawn, and a field's help
  is a button it reaches (#207, #208, #209, #211, #212, #213, #214, #215,
  #216, #217, #218, #219). Every view is checked against WCAG 2.2 AA with
  axe-core in the e2e suite
- The page runs under a strict `Content-Security-Policy`: no inline script
  or style, and every value drawn is escaped by construction, so a value
  written in the directory cannot run in the console (#223)
- A failure in the background, a load or a save the page did not wait for,
  is reported in the page instead of being lost (#229)
- The supported ldap-rest range is declared in `package.json` (`ldapRest.min`
  to `ldapRest.tested`) and the e2e suite runs against both ends; the README
  says what an older server lacks (#225)

### Bug Fixes

- A server error on a list or a pointer field is reported as such: it was
  read as a search too broad for the directory and said to narrow it (#230)
- The French Claim button reads "Rattacher…", as its name says
- The page no longer scrolls by a few pixels on every view: the LINAGORA
  badge took no room in the layout (#206)

## v0.12.0 (2026-10-25)

Built on ldap-rest 1.1.0: a page of another origin that frames the console
must now be named,
[upgrading](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#the-static-files-can-no-longer-be-framed-by-another-origin).

### Features

- The form hints speak the administrator's words: _A size such as 4 GB, 500
  MB or 100 KB_ under a size, nothing about DNs under a search by name, and
  the banner says _Transit_ once (#171)
- An account that is disabled, has no access or is to be deleted shows its
  state as a badge in the lists, the organization and transit tables and on
  its card; an active one reads as before (#172)
- The keyboard focus is a solid ring on every control, clear on white and
  around a blue button, and the × that removes a group or a value is 24 px at
  least (#184)
- Organizations opens on the top of the tree, its card shown and its address
  named, and an organization's managers and local administrators are links
  to their cards (#173)
- Edit and Delete are offered only where the server allows them: an
  organization is judged by its parent, as the server does, and reference
  data kept outside the console offers neither; a line says why where they
  would be (#167)
- The Users and Groups searches offer the department path, which Every field
  no longer searches, and an organization's card lists everyone in it,
  sub-organizations included, when its table cannot (#166)
- A changed create or edit form asks _Discard what you typed?_ before Escape,
  its × or Cancel close it, and the browser asks before a reload loses it
  (#169)
- An account created without a password is given one, generated and shown
  in the form's panel before its card opens, and an import says how many
  accounts it created without one (#164)
- A group's card counts its members and, for whoever may write the group,
  offers a × on each and _Add members…_; the member search says it finds a
  name, an email address or an employee ID (#168)
- A hand-over offers to take the account out of the department's groups the
  administrator writes, checked, and names those it stays in; a claim names
  the person and opens their card (#165)
- The accounts selected in the Users list join groups, or change state, in
  one action: _Add to a group…_ and _Change state…_ beside Export and Delete
  (#170)

### Bug Fixes

- The claim dialog's button names the organization alone, _Claim into
  Backend_, instead of repeating the whole path the select above it shows,
  which ran over three lines
- The French password policy labels and hints use the typographic apostrophe,
  as the rest of the console does (#179)
- The password policy form marks the fields it refuses for assistive
  technology and takes the focus to the first, and names each unit after its
  duration (#177)
- A mailbox size reads the interface's way on the account card and in the
  lists: _1,07 Go_ in French, not _1.07 GB_ (#178)
- An organization address that names no DN, `#/organizations/zzz`, says the
  entry does not exist, as any other unknown entry does, instead of the
  server's English refusal in red (#175)
- A new password policy under a name already taken says so under Name, in
  the interface's language, instead of a toast quoting the server's English
  and the other policy's DN (#176)
- The LINAGORA badge closes the page instead of staying in the corner over
  the rows scrolling under it, hiding them and taking their clicks (#180)
- A password typed or generated in the Reset password panel no longer stays
  in the page once the panel is closed, and the panel is sent once and stays
  open until the server answers (#182)
- An account's groups and a group's members and owners are links to their
  cards, which a middle click opens in a new tab, instead of buttons (#174)

## v0.11.0 (2026-10-23)

Built on ldap-rest 0.25.1.

### Features

- The Overview names who is signed in, offers the languages by their own
  names, and tells an account administering nothing so, with a _Sign out_
  button, instead of three cards leading nowhere (#134)
- An administrator sees what waits in transit: _Waiting in transit (N)_ on
  the Overview with _Claim…_ on each entry, _Transit (N)_ in the banner, and
  the origin in the hand-over message. A local administrator is no longer
  offered _Edit_ and _Delete_ on the Transit card (#127)
- An account's card is headed by its full name, groups its details, folds
  the empty fields and the DN away, reads sizes as _1.07 GB_, and keeps _Hand
  over_ and _Delete_ under _More_ (#133)
- An account's groups are managed from its card: the _Groups_ section gives
  each group's type, _Add to a group…_ searches the groups one may write, and
  a × takes the account out of one (#129)
- An organization's card lists its _People_ and _Groups_ in two tables, with
  _New user here_ and _New group here_ (#128)
- The Organizations filter searches the whole tree and lists matches by
  path; the card offers _New organization here_ (#132)
- A CSV import lists the entries it created, linked to their cards, and the
  list then shows them as _Just imported (N)_ (#136)
- The server's common refusals are said in the interface's language, under
  the field at fault, naming the organization when rights are missing (#126,
  linagora/ldap-rest#372)
- Deletions and hand-overs are confirmed in a dialog of the console naming
  the person, the groups they leave and the button's action, offering
  _Disabled_ instead of deleting an account (#131)
- _Change state…_ opens a panel describing each state and writes nothing
  until the choice is confirmed; the states are named the same everywhere
  (#125)

### Bug Fixes

- On OpenLDAP 2.4, a password policy no longer offers the settings the
  directory lacks (#118, linagora/ldap-rest#366)
- The keyboard opens an entry from a list: the first column of each row is a
  link (#135)
- A generated password stays in its panel, with _Copy_, until closed on
  purpose (#124)
- The New user form shows the identifier the address gives, fills the common
  name, and Enter takes the offered mail domain (#130)
- A local administrator's page load no longer asks for the password policies
  only to be refused (#138, linagora/ldap-rest#367)
- An unknown address says the page does not exist instead of showing the
  Overview (#137)

## v0.10.2 (2026-10-23)

Built on ldap-rest 0.24.0.

### Bug Fixes

- Deleting an account takes it out of the organizations it managed or
  administered, the mailboxes delegated to it and the groups it owned: an
  account created again at the same address inherited the old one's rights.
  Links left by accounts deleted before: see ldap-rest's
  [upgrade note](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#links-to-deleted-accounts)
  (#101, linagora/ldap-rest#365)
- The import's rules call the department an _organisation_ in French and
  _байгууллага_ in Mongolian, as its field and the template's column do (#119)
- An empty required field says _Required_ under it, no longer the form's
  legend _Fields marked with \* are required_ once per field (#120)
- A password policy offers only the settings the directory knows: OpenLDAP
  2.4 refused _Maximum length_, _Account unused for_ and the delays after a
  failure. Takes effect with an ldap-rest that lists them
  (linagora/ldap-rest#366, not in 0.24.0) (#118)

## v0.10.1 (2026-10-22)

Built on ldap-rest 0.23.0.

### Bug Fixes

- French creates and imports in plain French: _Créer un utilisateur_,
  _Importer des utilisateurs_ (#85)
- Changing the language keeps an open form and what was typed into it (#79)
- Deleting a reference entry still in use says so in words, naming the field
  using it (#81)
- A reference entry's edit panel and deletion name it as its card does (#109)
- An organization filter matching nothing says so (#108)
- A member picked from the suggestions reads by its identifier (#107)
- A refused mailbox size is explained with examples (#84)
- _Export selection_ writes its CSV with a BOM and CRLF, as the import's
  template (#77)
- Accessibility: refused fields are marked invalid and focused (#78), the
  organization tree's buttons are named (#80), toasts are announced (#82),
  a value's × is named after it (#83)

## v0.10.0 (2026-10-22)

Built on ldap-rest 0.23.0.

### Features

- The full name is written from the first and last names as they are typed,
  until it is written otherwise; `DM_CONSOLE_FULL_NAME_FORMAT` sets their
  order, `{surname} {givenName}` where the family name comes first. The
  fields are found by their schema roles, `givenName` and `surname` (#98)
- A field the schema gives a `help` explains itself in a tooltip next to its
  label: the Employee ID does with the Twake schema (#98)
- Email aliases are folded with the optional fields: an account rarely
  starts with any (#98)
- The Department comes right after the Employee ID
  (linagora/ldap-rest#364)

## v0.9.0 (2026-10-22)

Built on ldap-rest 0.22.1.

### Features

- A long form creating an entry, an account's for one, folds the fields the
  schema does not require under _Optional fields_, below the required ones,
  what is pushed to Twake Mail and the password; it opens on a refused
  value. The address fields, the position or the common name no longer
  stretch the form past the screen (#96)

### Bug Fixes

- After an upgrade, browsers load the new console without a forced reload:
  the page names its script and stylesheet with a digest of their content;
  they kept running the former bundle (#95)

## v0.8.1 (2026-10-21)

Built on ldap-rest 0.22.1.

### Bug Fixes

- The administrators of `DM_AUTHZ_GLOBAL_ORGANIZATION` below the top
  organization are offered every mail domain for an organization, as the
  server lets them link any (linagora/ldap-rest#363); they were offered
  none (#93)

## v0.8.0 (2026-10-21)

Built on ldap-rest 0.22.0.

### Features

- Mail domains added and deleted from their page by the administrators the
  server lets write them, `DM_AUTHZ_GLOBAL_WRITE_BRANCHES` with
  `authzLinid1`; ldap-rest creates and removes them in Twake Mail (see the
  README, linagora/ldap-rest#361)
- An organization's mail domains are picked by typing part of their name;
  below the top organization, only the domains an organization above links
  are offered, the only ones the server accepts
- Typing "@" in an address or an alias offers the mail domains allowed for
  the entry's department, or every domain when none restricts them

## v0.7.3 (2026-10-20)

Built on ldap-rest 0.21.3.

## v0.7.2 (2026-10-20)

Built on ldap-rest 0.21.2.

### Features

- Team mailboxes in a tab of their own, kept out of the lists Twake Mail
  expands, with ldap-rest's `twake/teamMailboxes.json` (see the README,
  linagora/ldap-rest#358)

### Bug Fixes

- A card no longer shows a value every entry of its entity holds, such as a
  team mailbox's fixed type (#89)

## v0.7.1 (2026-10-20)

Built on ldap-rest 0.21.1.

### Bug Fixes

- The password policies page is shown to whoever the server lets read them:
  with `authzLinid1` it was shown to nobody. With `DM_AUTHZ_GLOBAL_BRANCHES`,
  only the administrators of the top organization, or of
  `DM_AUTHZ_GLOBAL_ORGANIZATION`, see it (see the README). It moves to
  Reference data (#88, linagora/ldap-rest#356)

## v0.7.0 (2026-10-20)

Built on ldap-rest 0.21.0.

### Breaking Changes

- The image loads `core/ldap/passwordPolicy`: with several password
  policies, set `DM_PPOLICY_DEFAULT_DN` (see the README) —
  [ldap-rest notes](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#several-password-policies)

### Features

- Global administrators edit the password policies: expiry, quality, the
  check module's configuration, lockout (#87)
- An administrator of a branch below the tree root creates organizations in
  it, choosing the parent when they write several branches; the tree offers
  "+" only where they may create (#86)

## v0.6.3 (2026-10-14)

Built on ldap-rest 0.20.1.

### Bug Fixes

- An account's mailing lists show without the `memberof` overlay (#70,
  linagora/ldap-rest#328)
- Refusing to delete a non-empty organization names it, translated (#73)
- The reset password dialog says an empty field generates one (#74)
- French format errors space their colon (#72)
- The current sidebar entry carries `aria-current` (#69)
- Admin guide: Delivery mode and Other mailboxes are hidden by default (#71)

## v0.6.2 (2026-10-13)

Built on ldap-rest 0.20.0.

## v0.6.1 (2026-10-13)

Built on ldap-rest 0.19.1.

### Features

- A shared mailbox's member search offers only the accounts of its mail
  domain, and no external member, once ldap-rest keeps team mailboxes to
  their domain (#66, linagora/ldap-rest#327)

### Bug Fixes

- A local administrator could change the members of any group, link a
  sub-organization to any mail domain, and read or unlock any account's
  password state; ldap-rest 0.19.1 holds them to their branch
  (linagora/ldap-rest#325)

## v0.6.0 (2026-10-12)

Built on ldap-rest 0.19.0.

### Breaking Changes

- With `core/twake/james`, mail forwards are no longer mirrored to Twake
  Mail; `DM_JAMES_SYNC_FORWARDS=true` restores it (#62) —
  [ldap-rest notes](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#forwards-are-no-longer-copied-to-twake-mail)

### Features

- A mailing list's external member is added by its address (#59)
- Twake schemas' labels, hints and form sections in Mongolian

### Bug Fixes

- _Other mailboxes_ and _Delivery mode_ are hidden;
  `DM_CONSOLE_HIDDEN_ATTRIBUTES` chooses what is hidden (#62, #63)
- A pointer offers only the entries its schema describes (#58)
- Cards and lists name a mail domain by its name, not its RDN (#57)

## v0.5.0 (2026-10-12)

Built on ldap-rest 0.18.0.

### Breaking Changes

- With `core/twake/james`, mailing lists are no longer copied to James
  address groups: Twake Mail reads them from LDAP. Delete the address groups
  already created —
  [ldap-rest notes](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#mailing-lists-are-no-longer-copied-to-james)

### Features

- Field hints and form sections in the interface language (#24)
- Reference data shows readable names under Name and Description columns
  (#33)
- An account's card lists its mailing lists, given the directory's
  `memberof` overlay (#35)
- A mail domain is offered by its name, `example.org`, not its identifier

### Bug Fixes

- A group with an owner can be saved again (#23)
- Adding a member that does not exist says so (#42)
- The side panel opens at its top, and closes when the page changes under it
  (Back, a typed address) (#44, #45)
- The list's header checkbox shows a selected page and can clear it (#34)
- Dates read as dates in the interface's language, not `20310115000000Z` (#41)
- An organization, a state and the transit branch are named, not shown by
  their DN or key, in the delete confirmation, the state toast and the scope
  banner (#36, #37, #46)
- A multi-valued pointer's values are named, not shown as DNs (#27)
- The department search stays within the administrator's scope (#22)
- CSV import maps an "Email address" column to Email (#25)
- The language selector stays reachable on narrow screens (#26)
- Multi-valued fields are labelled for screen readers (#29)
- A count of one reads in the singular: "Import 1 entry", "1 row read",
  "Importer 1 entrée" (#49)
- An organization's card says how many attached entries it does not list,
  past the server's limit of 50 (#43)
- A group's owners are named and lead to their entries, not shown as DNs
  (#48)
- The form and the CSV import check a mailbox size and a deletion date
  before sending, and a refusal from the server names fields by their
  labels (#28)
- The organization tree stays open after a save, a creation or a deletion,
  with the organization still shown, and opens down to the organization an
  address or a Department path link names (#31, #38)
- Back from a card returns to the list as it was left: same search, field
  and page (#40)
- The side panel takes the keyboard focus, keeps Tab inside, closes on
  Escape and is announced as a dialog (#32)
- An account administering no branch is told there is nothing to manage
  rather than shown red permission errors; a refused read is said plainly
  (#30)

## v0.4.10 (2026-10-12)

### Features

- Mongolian locale
- A group's members and owners are found by email address as you type; a
  full DN is still accepted (#50)
- An entry's page shows its DN, with a copy button (#50)

### Bug Fixes

- The bare host (`/`) redirects to the console instead of answering
  "Cannot GET /" (#51)

### Known issues

- A group that has an owner cannot be saved: ldap-rest 0.17.1 only accepts
  an owner directly under the directory base

## v0.4.9 (2026-10-10)

Built on ldap-rest 0.17.1.

### Bug Fixes

- A mail change now renames the Twake Mail account (mailboxes, quota,
  aliases) even when Twake Mail's directory replica lags behind
- Deleting a user keeps their Twake Mail data
- Opening a unit that no longer exists answers "not found" instead of a
  server error

## v0.4.8 (2026-10-10)

### Bug Fixes

- Built on ldap-rest 0.17.0, whose Twake user schema no longer has the
  "Mail quota" field: it wrote `mailQuota`, an attribute the Twake directory
  schema does not define, so the directory refused every save that filled
  it, with the other changes of the same save. The mailbox quota is
  "Mailbox size". A change the directory refuses for its content now
  answers 400 with the directory's reason instead of 500

## v0.4.7 (2026-10-09)

Built on ldap-rest 0.16.2.

### Bug Fixes

- The filter of the organization tree no longer types backwards ("lin" came
  out as "nil"): every keystroke redrew the tree and replaced the input, whose
  new copy had its caret at the start. Only the list is redrawn now
- The department field of a form searches the organization tree as the
  operator types, instead of offering a select of the first 200 organizations
  found, which left most of a thousand domains out. It needs the organization
  `search` endpoint of ldap-rest 0.16.2; a server without it keeps the
  select. The department of an account being edited is shown by its path

## v0.4.6 (2026-10-07)

Built on ldap-rest 0.16.1.

### Bug Fixes

- The quota set in the console reaches Twake Mail: the image sets
  `DM_QUOTA_ATTRIBUTE=mailQuotaSize`. ldap-rest defaults it to `mailQuota`,
  which the Twake schemas keep as a message count, so the `twake/james` plugin
  never saw the size. A deployment that set `DM_QUOTA_ATTRIBUTE` itself keeps
  its value
- Built on ldap-rest 0.16.1, whose `twake/james` plugin names the user's
  default identity in Twake Mail after the display name, rather than the
  server-set one: Twake Mail answered that by adding a second identity, named
  "givenName sn", for every account. A change of `displayName` alone now
  reaches Twake Mail too

## v0.4.5 (2026-10-06)

Built on ldap-rest 0.15.0.

### Features

- Helm chart: `secrets.extraEnv` passes ldap-rest settings that are
  credentials, such as `DM_JAMES_WEBADMIN_TOKEN` and
  `DM_CALENDAR_WEBADMIN_TOKEN`, through the Secret rather than the ConfigMap
  `extraEnv` lands in

## v0.4.4 (2026-10-06)

Built on ldap-rest 0.15.0.

### Bug Fixes

- The groups list shows their email address, and exports it: the console asks
  ldap-rest for the attributes of the group schema, where it answered the name
  and the members only

## v0.4.3 (2026-10-06)

Built on ldap-rest 0.15.0.

### Features

- A schema can mark a collection large, `"entity": { "large": true }`: it is
  searched before it is listed, and a pointer into it is a search box. A
  directory without an organization tree — where nothing else tells the
  accounts apart — lists them whole otherwise,
  [doc](docs/usage.md#behaviour-worth-knowing)

## v0.4.2 (2026-10-06)

Built on ldap-rest 0.15.0.

### Features

- Helm chart: `extraVolumes` and `extraVolumeMounts` mount a directory's own
  schemas; `secrets.existingSecret` may hold the bind DN as well, with
  `ldap.bindDn` left empty; `fullnameOverride` names the objects when the
  chart is embedded in another

## v0.4.1 (2026-10-06)

Built on ldap-rest 0.15.0, which reads array, number and DN options from the
environment differently: a deployment passing `DM_AUTH_HMAC`, `DM_AUTH_TOTP` or
a DN option through `extraEnv` should check the
[ldap-rest notes](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#to-0150).
The image's own settings are unaffected.

### Security

- Behind `--trusted-proxy`, an IPv4-mapped IPv6 address no longer passes for a
  trusted subnet; a TOTP entry whose digits are not a number no longer lets
  `Bearer NaN` authenticate (ldap-rest 0.15.0)

## v0.4.0 (2026-10-01)

Built on ldap-rest 0.14.0. 0.3.1 was never published: its changes are part of
this release.

### Breaking Changes

- A session ends when its access token expires, unless the identity provider
  issues refresh tokens to the console: the next action then reloads the page
  through the provider, which signs back in without asking while its own
  session lasts, but anything typed in a form and not yet saved is lost. Have
  the provider issue refresh tokens to the client (LemonLDAP::NG: _Issue
  refresh tokens_ in the relying party's options) —
  [ldap-rest notes](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#an-openid-connect-session-ends-with-its-access-token)

### Bug Fixes

- An action taken once the session has ended goes back through the identity
  provider and signs in again; the server left the console's request
  unanswered, and the console waited
- A list or a search matching more entries than the directory answers in one
  search — the accounts of a large directory listed without searching, or a
  search as loose as `demo` — no longer ends in "Internal Server Error": the
  console asks for 1,000 entries at most and says when there are more, and
  explains a refusal instead of showing the server's generic error. The button
  reads "List without searching". The groups list is not bounded yet:
  ldap-rest does not take `limit` there
- Choosing a second entry in a multi-valued pointer field, such as delegated
  users, adds it instead of replacing the ones already chosen
- Importing a file with a column pointing into a large branch — managers,
  among many accounts — no longer stops on the server's error: the values the
  file holds are looked up one by one (#11)
- A pointer field whose choices could not be loaded says why instead of
  offering an empty choice, and becomes a search box when its branch is too
  large to list (#12); a search in a pointer field that matches too many
  entries is explained the same way

### For embedders

- `ConsoleApiClient.listBounded()` returns the entries with a `truncated`
  flag, and `EntityList`'s `load` may return that `EntryList`; `list()` and a
  `load` returning a plain map work as before

## v0.3.0 (2026-09-28)

Built on ldap-rest 0.12.0.

### Features

- A sign-out button in the header, behind OpenID Connect: it ends the session
  at the provider too. It needs an ldap-rest that advertises its logout route
  ([linagora/ldap-rest#224](https://github.com/linagora/ldap-rest/pull/224));
  an older one shows no button
- Back-Channel Logout, in the Helm chart (`bcl.enabled`): a logout at the
  provider or in another application ends the console's session, and the
  console signs in again on its next request. The records live in the
  directory, a file volume, PostgreSQL or Valkey (`bcl.backend`)

## v0.2.3 (2026-09-27)

Built on ldap-rest 0.11.2.

### Bug Fixes

- An organization field no longer clears the value the entry holds when it is
  clicked before its list of candidates is loaded: the field is inert until
  they are there, and a branch that answered nothing keeps the value instead
  of offering an empty choice

## v0.2.2 (2026-09-27)

Built on ldap-rest 0.11.2.

### Bug Fixes

- Attaching an account another tool created as a bare `inetOrgPerson` no longer
  fails with a server error: ldap-rest gives the entry the object class its
  organization link needs

## v0.2.1 (2026-09-27)

Built on ldap-rest 0.11.1.

### Features

- Handing entries over between organizations through ldap-rest's transit
  branch — [doc](docs/usage.md#handing-an-entry-over-the-transit-branch)

## v0.2.0 (2026-09-26)

Built on ldap-rest 0.11.0 —
[its upgrade notes](https://github.com/linagora/ldap-rest/blob/master/docs/usage/upgrading.md#to-0110).

### Security

- A signed-in account no longer reads every group and its members: groups are
  shown to the administrators of the organizations they are attached to

### Bug Fixes

- An administrator lists and changes the accounts of their organizations
  without `DM_AUTHZ_FILTER_ATTACHED_ENTRIES`, which the image never set

## v0.1.0 (2026-09-26)

The console leaves ldap-rest, where it was developed as
`browser/directory-console`, and becomes a product of its own.

### Features

- An administration interface for an enterprise directory — entity lists with
  search, paging and bulk actions, an organization tree that stays on screen,
  forms explaining each pattern under its field, the lifecycle actions and the
  caller's own scope. Built from ldap-rest's `GET /v1/config` and
  `GET /v1/authz/scope` alone, so a deployment naming its things differently
  gets its own interface, its own language included. See
  [Using the console](docs/usage.md)

- In the look of the Twake applications, light and dark, restyled through CSS
  custom properties

- Creating accounts in bulk from a CSV file: columns matched to fields by
  their names and labels, every row checked and every reference looked up
  before anything is written, then each entry created through the same
  endpoint as the form, with a downloadable report of what was refused. See
  [Importing entries](docs/usage.md#importing-entries-from-a-csv-file)

- A nomenclature value shown by the name its schema gives it, and the
  options of a select sorted by name

- Reference data — positions, titles, account states — gathered in a section
  of its own, below the organization tree and what is attached to it

- A Docker image: ldap-rest with the console and the plugins it needs,
  authenticating through OpenID Connect. It refuses to start without an
  authentication plugin. See the
  [README](README.md#running-it)

- A Helm chart, published as
  `oci://ghcr.io/linagora/charts/twake-directory-manager`. See the
  [README](README.md#kubernetes)
