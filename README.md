# Twake Directory Manager

The administration console of an enterprise directory: organizations, users,
groups and positions, with what an administrator does in _Active Directory
Users and Computers_ and the _Exchange Admin Center_ — create accounts and
move them, a selection at once, disable them, reset a password, manage a
group's members — on OpenLDAP, behind a single sign-on, for the Twake
Workplace.

It runs on [ldap-rest](https://github.com/linagora/ldap-rest) and is built
entirely from what that server advertises: the entities, their schemas and
what the signed-in administrator may do. No entity, attribute or label is
written in the console, so a directory laid out differently gets its own
interface from its own schemas.

## Running it

The image is ldap-rest with the console and the plugins it needs:

```sh
docker run -p 8081:8081 \
  -e DM_LDAP_URL=ldaps://ldap.example.org \
  -e DM_LDAP_DN='cn=admin,dc=example,dc=org' \
  -e DM_LDAP_PWD=secret \
  -e DM_LDAP_BASE='dc=example,dc=org' \
  -e DM_LDAP_TOP_ORGANIZATION='ou=organization,dc=example,dc=org' \
  -e DM_LDAP_GROUP_BASE='ou=groups,dc=example,dc=org' \
  -e DM_OIDC_SERVER=https://auth.example.org \
  -e DM_OIDC_CLIENT_ID=twake-directory-manager \
  -e DM_OIDC_CLIENT_SECRET=secret \
  -e DM_OIDC_SESSION_SECRET=a-key-of-its-own-at-least-32-characters \
  -e DM_BASE_URL=https://directory.example.org \
  ghcr.io/linagora/twake-directory-manager
```

`DM_LDAP_BASE` is required: ldap-rest refuses to start without it, and every
search — the one finding who signed in included — runs under it.

Reach the directory over `ldaps://`: with `ldap://`, the bind account's
password and every password the console sets cross the network in clear, and
ldap-rest has no StartTLS. Keep `ldap://` for a directory on the same host or
an encrypted network. The directory's certificate is checked: when a private
CA signed it, mount that CA's certificate and name it in
`NODE_EXTRA_CA_CERTS`:

```sh
  -v /etc/ssl/directory-ca.pem:/etc/ssl/directory-ca.pem:ro \
  -e NODE_EXTRA_CA_CERTS=/etc/ssl/directory-ca.pem \
```

The console is then at `https://directory.example.org/static/console/` (the
bare `https://directory.example.org/` redirects there), behind
the HTTPS reverse proxy that serves that name, and the API
it uses under `/api`. Every other ldap-rest setting is an environment
variable too — see the
[ldap-rest configuration](https://github.com/linagora/ldap-rest/tree/master/docs/usage).

### Plugins

`DM_PLUGINS` is composed when the container starts, from three parts:

| Variable             | Default                                                                                                                                                                                                      | What it is                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `DM_AUTH_PLUGINS`    | `core/auth/openidconnect,core/auth/authzLinid1`                                                                                                                                                              | Who the caller is, and which branches they administer                       |
| `DM_CONSOLE_PLUGINS` | `core/static`, `/app/plugins/{consoleRoot,consoleSettings}.mjs`, `core/configApi`, `core/ldap/{groups,organizations,departmentSync,enterpriseRules,accountLifecycle,passwordPolicy}`, `core/auth/authzScope` | What the console reads and writes                                           |
| `DM_EXTRA_PLUGINS`   | _(empty)_                                                                                                                                                                                                    | Anything else: `core/twake/james`, `core/ldap/trash`, `core/auth/crowdsec`… |

`DM_PLUGINS_OVERRIDE` replaces the whole list, for a deployment that knows
exactly what it wants.

`core/ldap/departmentSync` keeps the accounts and groups attached to an
organization in step with it: when an organization moves (or is renamed by
code using the server), it gives each entry attached to it or below it the
new organization link and _Department path_, and, with
`core/ldap/enterpriseRules`, points every other reference at the new DN.
ldap-rest refuses every organization move without it, so a list that leaves
it out leaves _Move…_ refused. It reads the link and path attributes from the
schemas' `organizationLink` and `organizationPath` roles
(`twakeDepartmentLink` and `twakeDepartmentPath` with the Twake schemas,
which are also the defaults of `DM_LDAP_ORGANIZATION_LINK_ATTRIBUTE` and
`DM_LDAP_ORGANIZATION_PATH_ATTRIBUTE`): nothing to configure. A move costs a
search per attribute that could name each moved entry; an equality index on
those attributes keeps it cheap in a large tree.

`/app/plugins/consoleRoot.mjs` sends the bare host to the console; a list
that leaves it out leaves `/` unanswered. `/app/plugins/consoleSettings.mjs`
passes `DM_CONSOLE_HIDDEN_ATTRIBUTES` on to the console, and the groups'
placeholder member (`DM_GROUP_DUMMY_USER`), which the History leaves out;
without it, nothing is hidden and the History lists the placeholder.

**The container refuses to start with `DM_AUTH_PLUGINS` empty.** ldap-rest
refuses to start with an authorization plugin but no authentication plugin,
and with neither it serves every request; this interface creates accounts,
resets passwords and deletes organizations. Set
`DM_ALLOW_ANONYMOUS=true` for a test instance that nobody else can reach.

### Password policies

The directory must hash the passwords: ldap-rest writes them as they are
given, and OpenLDAP stores them so unless its ppolicy overlay has
`olcPPolicyHashCleartext: TRUE`. Set it before the console sets any password;
one stored in clear before stays so until it is next changed.

The console edits the OpenLDAP password policies kept under
`DM_PPOLICY_BASE` (the top of the directory by default). With several
policies, set `DM_PPOLICY_DEFAULT_DN` to the one slapd applies by default
(`olcPPolicyDefault`): ldap-rest cannot read it, and without it no policy is
the default one. Set `DM_LDAP_USERS_BASE` to the branch holding the accounts
(`ou=users` under `DM_LDAP_BASE`): an account's lock, its
password's expiry and the policy applied to it are read and changed only
directly under it, and it defaults to `DM_LDAP_BASE`; elsewhere the server
answers that the account does not exist, the card says neither lock nor
expiry and offers no _Unlock_, and a policy is refused. See ldap-rest's
[password policy plugin](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/ldap/password-policy.md).

Who manages them is the server's rule, and the console shows the page to
whoever it lets read them. With `authzLinid1`, set `DM_AUTHZ_GLOBAL_BRANCHES`
to `DM_PPOLICY_BASE`: only the administrators of the top organization, or of
`DM_AUTHZ_GLOBAL_ORGANIZATION`, then read and change them. Without it, every
administrator reads them and nobody changes them
([global branches](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/auth/authz-linid1.md#global-branches)).

Whoever manages them also applies one to an account (#426): _Password
policy_ on the account's form, _Default policy (<default policy name>)_
first, and _Apply a password policy…_ on a selection of accounts; the card
names the policy applied. A new account takes the default policy. The form
shows _Default policy (<default policy name>)_ for an account naming no
policy, and the default policy by its name for one naming it
(`assignedPolicy` of `password-status`,
[linagora/ldap-rest#913](https://github.com/linagora/ldap-rest/issues/913));
it writes only when its choice changes. A policy refused once the account
is saved is said apart: the account stays saved. Every reader of a card sees when the password expires, from
`password-status`.

The Overview lists the _Locked accounts_ and the _Passwords expiring soon_
(within `DM_PPOLICY_WARN_DAYS`, 14 by default) of the caller's branches,
to their administrators and their helpdesk, not to their readers, with
each account's mail and organization; a name leads to the card. A row
offers _Unlock_ (on a lock set after failed sign-ins) and _Reset password_
to whoever may use them, judged by the organization the server names for
each account
([linagora/ldap-rest#911](https://github.com/linagora/ldap-rest/issues/911));
the accounts the caller only reads are left out. A password expired already
is not listed (the server leaves it out): its card says it. Neither is an
account disabled by an administrator (`000001010000Z`) nor a lock whose
duration has run out
([linagora/ldap-rest#910](https://github.com/linagora/ldap-rest/issues/910));
a lock a tool dated, with no failed sign-in held, is listed without
_Unlock_, as on its card. Each list asks for 50 accounts at most, the
accounts the caller only reads counted; when the server says more matched
([linagora/ldap-rest#912](https://github.com/linagora/ldap-rest/issues/912)),
its count reads _N+_ and a line says so. _Passwords expiring soon_ are then
the soonest of all; _Locked accounts_ the first the server read, sorted
latest first.

### Mail domains

The mail domains are reference data, outside the organization tree: with
`authzLinid1`, every administrator reads them and nobody adds or deletes
one. Set `DM_AUTHZ_GLOBAL_WRITE_BRANCHES` to their branch
(`ou=domains,ou=nomenclature` under `DM_LDAP_BASE`): the administrators of
the top organization, or of `DM_AUTHZ_GLOBAL_ORGANIZATION`, then add and
delete them, and every other administrator still reads them to link an
organization or complete an address. Unlike `DM_AUTHZ_GLOBAL_BRANCHES`, it
hides nothing. ldap-rest's James plugin creates each new domain in Twake
Mail and removes a deleted one, and refuses to delete a domain an
organization links or an address uses. ldap-rest's API only handles entries
right under the branch: a domain nested deeper (`dc=example,dc=org,ou=domains,…`)
shows on the page but can be neither changed nor deleted. See ldap-rest's
[global branches](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/auth/authz-linid1.md#global-branches)
and [mail domains](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/integrations/james-mail.md#mail-domains).

### Team mailboxes

Twake Mail expands every group of its mailing list branch: a team mailbox
created among the lists would deliver twice. ldap-rest's
`twake/teamMailboxes.json` schema keeps them in a branch of their own,
`ou=teammailboxes` under `DM_LDAP_BASE`, with a sidebar entry of their own:
create that branch, append the schema to `DM_LDAP_FLAT_SCHEMA`, and set
`DM_JAMES_MAILING_LIST_BRANCHES` to the lists branch so that ldap-rest
refuses a team mailbox there. Leave `cn=teamMailbox` out of the mailbox type
nomenclature: the groups form then does not offer it. See ldap-rest's
[team mailboxes](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/integrations/james-mailboxes.md#team-mailboxes-in-a-branch-of-their-own).

### Group members

The card of a group lists its members as a table: the full name (a nested
group says _Group_), the identifier, the address and the state of each, with
the × to take it out. _Export members_ downloads them as
`<group>-members.csv`; a delegated group's reader gets, in both, the members
the server lists for them. The card reads the page shown, _Export members_ the
rest, so no setting is needed: groups through their list, 50 names a call,
accounts through theirs by `ids=`, 200 a call, five calls at once; a call
carries at most 4000 characters of names, so its URL stays under the 8 KB a
reverse proxy commonly accepts. Members a call fails to read keep their
identifier, and the card says so.

### Groups from a rule

Off by default. Turned on, a group's form offers _Membership_: _Chosen by
hand_, as before, or _From a rule_, whose members the server keeps: _all_ or
_any_ of conditions on the accounts' organization (with its
sub-organizations or not), position, title, state or mail domain, the fields
the server advertises. _Check_ says how many accounts the rule selects and
names the first ones. The group's card says the rule in words (_Members from
a rule: Department is Sales, sub-organizations included; Status is Active_)
and lists the members without the × nor _Add members…_: the server refuses a
hand edit of them. On an account's card, such a group is said _Member through
its rule_, without its ×, and _Add to a group…_ does not offer it; a group
turned into one meanwhile is refused with the reason. _Chosen by hand_ again
turns it back into an ordinary group, which keeps its members.

A rule is a delegation: it takes in the accounts created later that match it.
The server lets a local administrator save a rule naming only organizations
they administer; any other rule (naming none, or _any_ mixing an organization
with another field) is the global administrator's. It needs ldap-rest's
`core/ldap/ruleGroups`, and the directory's schema the attribute holding the
rule (ldap-rest's `twake-membership-rule-schema-amendment.ldif`, adding
`twakeMembershipRule` to `twakeGroup` and `twakeStaticGroup`):

```
DM_EXTRA_PLUGINS=core/ldap/onChange,core/ldap/ruleGroups
DM_RULE_GROUP_ATTRIBUTE=twakeMembershipRule
DM_RULE_GROUP_ACCOUNTS=users
DM_RULE_GROUP_RECOMPUTE_INTERVAL=86400      # the default, in seconds
```

The console edits neither the _always included_ nor the _never included_
accounts a rule may hold through the API: it keeps them, and the card counts
them. See ldap-rest's
[rule groups](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/ldap/rule-groups.md).

### Renaming and moving

_Rename…_, in the _More_ menu of an account's or a group's card, gives it a
new identifier (_New identifier_, _New name_ for a group), held to the
creation form's rule; the card then opens at its new address. With
`core/ldap/enterpriseRules`, which the image loads, the server points the
groups, owners and delegations naming it at the new DN before it answers, so
memberships follow; without it, the entry is renamed and what named it keeps
the former DN. _Move…_, in the _More_ menu of an organization's card, puts
it under another organization the caller administers (not itself, not below
itself, not where it is, not the transit branch, not above the tree's top);
its sub-organizations, accounts and groups follow, with their _Department
path_, and the tree selects it where it now stands. Both are offered where
the server publishes the route (`rename` of the users and groups,
`ldapOrganizations.endpoints.move`) and the caller may do it: Edit's and
Delete's rights on the entry for a rename, which ldap-rest judges as a
delete where the entry stays, never on one's own account; Delete's for a
move, never on the top organization nor the transit branch. A refusal, a
taken identifier included, is said in the panel, which stays open; when the
server did the rename or move but left some references behind (`207`), the
panel says so and _Retry_ sends the same request, which finishes them. A
move needs `core/ldap/departmentSync` (_Plugins_): ldap-rest answers every
move with `503` without it (its [organizations
documentation](https://github.com/linagora/ldap-rest/blob/v2.13.1/docs/usage/plugins/ldap/organizations.md#move-organization)),
which the panel says. Organizations are not renamed: ldap-rest publishes no
route.

A large move takes time, as the server answers once every entry under the
organization follows: about 4 ms an account, 24 ms for one covered by
[groups from a rule](#groups-from-a-rule), so some 36 s for 1,500 of those
([linagora/ldap-rest#953](https://github.com/linagora/ldap-rest/issues/953)).
A move answered `504` or `502` (a proxy that stopped waiting, or a server
not reached: the console cannot tell) may still be running: the panel says
so and offers no second _Move_, the tree is read again, and so is the card
on _Close_; reload the page a minute later to see where it stands, and move
it again only if it did not. ingress-nginx waits 60 s by default: the Helm
chart raises it to 300 s (`ingress.proxyTimeout`, see
[Kubernetes](#kubernetes)); raise it, or another proxy's timeout, for larger
moves.

### Searching the directory

_Search the directory_, in the header (`/` from anywhere but a field), looks
for the text in the accounts, the groups and the organizations at once, from
three characters: up to five of each kind, each opening its card. Accounts
and groups are the first the directory finds, with _See all in Users_ (or
_Groups_) opening the list on the same search when there are more;
organizations are the first five by path, and the section says when more
match. One request per kind, in parallel, limited by the server to what the
caller reads. Accounts and groups are asked for six, and groups for the
shown attributes only (name, address, path), no member lists. Team mailboxes kept as groups
are found under _Groups_; reference data stays in its lists.

### Exporting a list

_Export all (N)_, next to the count of every list, downloads the whole result
(every page, after the search and the filters, in the list's order) as
`<list>-<yyyy-mm-dd>.csv`: _Columns shown_ or _All fields_, the readable
attributes of the schema in its order, without those
`DM_CONSOLE_HIDDEN_ATTRIBUTES` hides and without the group memberships a list
does not carry; the department is one column, under its own label, by
its path. Headings are the labels the import matches, so in English and in
French an _All fields_ file is read back by _Import_ without mapping its
columns (in Mongolian, whose Cyrillic labels the import's matching does not
read, the columns are chosen by hand). A state or a department is written by
its name, several values joined with `|` (a `|` inside a value splits it on
re-import), a date as `2026-12-31`; the import takes off the apostrophe that
guards a value a spreadsheet would run as a formula. _Export selection_ writes the
same headings and values. It costs no request: the export writes what the list
read, at most 1000 entries (the list says when the server left some out, and
so does the menu).

### Sorting and filtering a list

A list's column headings sort it (ascending, then descending), and filters
under its search keep the rows of a state, a group or list type, or an
organization with or without its sub-organizations. Both work in the
browser over the rows the list read, at most 1000 (the list says so when
the server left some out): no request, no server setting. Exports and the
selection follow the rows shown, in their order.

### Deleted items

Off by default: a deletion is final. Turned on, a deleted account or group
goes to ldap-rest's trash for `DM_TRASH_RETENTION_DAYS` (30 by default), and
the console's _Deleted items_ page restores it, with its groups and roles,
or deletes it for good ([admin guide](docs/admin-guide/deleted-items.rst)).
ldap-rest serves the trash's API and says which deletes it keeps
([linagora/ldap-rest#880](https://github.com/linagora/ldap-rest/issues/880));
the deployment turns it on:

```
DM_EXTRA_PLUGINS=core/storage,core/ldap/trashApi
DM_STORAGE_BACKEND=file              # or ldap, postgres, valkey
DM_STORAGE_FILE_DIRECTORY=/var/lib/ldap-rest
DM_TRASH_BASE=ou=trash,dc=example,dc=com
DM_TRASH_WATCHED_BASES=ou=users,dc=example,dc=com;ou=groups,dc=example,dc=com
```

Name the accounts' and the groups' branches in `DM_TRASH_WATCHED_BASES`:
left empty, the trash takes every delete, the organizations, the password
policies and the mail domains with them. The storage keeps what a restore
puts back and who deleted what; without it, a restore cannot put the
groups and roles back, and the console says so before restoring. Deleted
people stay in the directory for the retention, a delay to state in the
deployment's personal data register. While an account waits
there, its mail address stays reserved: a new account cannot take it until
the old one is deleted for good. The trash keeps the last deletion of each
entry: an account deleted again replaces its earlier copy, which can then no
longer be restored. See ldap-rest's
[trash](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/ldap/trash.md).

### History

Off by default. Turned on, ldap-rest records each change made through it,
and the console's _History_ page lists them, newest first: who changed what,
when and in which organization, with each attribute's old and new values
([admin guide](docs/admin-guide/history.rst)). It filters by dates, author,
kind of change, kind of entry and organization (with its sub-organizations),
and exports what the filters keep as a CSV file, the latest 5,000 changes at
most. The cards of accounts, groups and organizations hold a folded
_History_ section with the entry's own changes, across its renames and moves.
A password, or a binary value, is said to have changed, its value never
recorded.

The server shows each person the changes in the branches they read:
administrators, helpdesks and readers alike, through `authzLinid1`, which the
image loads. It needs a PostgreSQL database, where ldap-rest creates its
table; the image ships the driver:

```
DM_EXTRA_PLUGINS=core/ldap/onChange,core/ldap/audit
DM_AUDIT_ENABLED=true
DM_AUDIT_POSTGRES_URL=postgres://audit:secret@db.example.com/audit
DM_AUDIT_RETENTION_DAYS=365                 # the default
```

Without `DM_AUDIT_POSTGRES_URL`, the plugin only writes each change as a JSON
line on the container's output, and the console shows no History. The records
name the people who made the changes: state their retention in the
deployment's personal data register. See ldap-rest's
[audit](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/ldap/audit.md).

### Helpdesk and readers

Off by default. An organization can name a helpdesk, who sets an account's
password, lifts a lock and switches it between Active and Disabled, and
readers, who only read and export
([admin guide](docs/admin-guide/scope.rst)). It needs three things from the
deployment:

1. The directory's schema declares the two links on the organization: apply
   ldap-rest's
   [schema amendment](https://github.com/linagora/ldap-rest/blob/master/docs/client-development/examples/ldif/twake-role-links-schema-amendment.ldif).
2. ldap-rest is told which attributes they are:

```
DM_AUTHZ_HELPDESK_ATTRIBUTE=twakeHelpdeskLink
DM_AUTHZ_READER_ATTRIBUTE=twakeReaderLink
```

3. The organization form offers the _Helpdesk_ and _Readers_ fields: serve an
   organization schema of your own, ldap-rest's `twake/organizations.json`
   plus the two fields, with the roles `helpdesk` and `readers`, through
   `DM_ORGANIZATION_SCHEMA`
   ([the QA stack's](scripts/qa-environment/schemas/organizations.json)).
   The console reads the schema from ldap-rest's static schemas, so the file
   has to sit under `/app/node_modules/ldap-rest/static/schemas/`: mount it
   there (see `scripts/qa-environment/docker-compose.yaml`), and point
   `DM_ORGANIZATION_SCHEMA` at it.

Without the schema, the roles are set directly in the directory; without the
two variables, the fields are shown and grant nothing.

The roles of an organization apply to its sub-organizations: a helpdesk named
only reader of a sub-organization is still its helpdesk there, and the
banner lists it under _You are the helpdesk of_
([linagora/ldap-rest#905](https://github.com/linagora/ldap-rest/issues/905)).

### Who administers what

The sidebar's _Administrators_ page lists who holds a role on which
organization — administrators, helpdesk and readers, sub-organizations
included — with each account's state (one that cannot sign in is marked
_Account not active_), a filter, sorting by column, a CSV export, and the
groups delegating the management of their members. On the card of an
account, a group or an organization, _Who administers this_, folded beside
_Technical details_, says which organizations hold the entry, from its own up
to the top, who holds a role on each, who manages a delegating group's
members, and what the reader may do to it
([admin guide](docs/admin-guide/scope.rst)).

Both read ldap-rest's `GET /v1/authz/delegations` (`authzScope` with
`authzLinid1`, 2.12.0,
[linagora/ldap-rest#920](https://github.com/linagora/ldap-rest/issues/920)),
as the reader: everyone holding an organization sees what they may read, and
the organizations above it are said to be there without being named. The
image loads both plugins; nothing to turn on. A server whose authorization
names no role holders gets neither.

### Account services

On an account's card, a folded _Services_ section, read when opened, says the
state of each Twake service the server provisions for it — _Mail_,
_Calendar_, _Workplace_: _Ready_, _Being set up_, _Not set up_ or _Error_ with
the server's reason, and the address of the account's Workplace instance once
ready. Whoever may edit the account gets _Set up again_ on a service that is
not ready; the row then shows the state the server answers. Nothing is
polled: reopen the card to see a service being set up
([admin guide](docs/admin-guide/users.rst)).

It comes with ldap-rest's `core/twake/james`, `core/twake/calendar` or
`core/twake/instances` (through `DM_EXTRA_PLUGINS`), which advertise
`accountServices`; a server with none of them shows no section. See
ldap-rest's
[account services](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/integrations/account-services.md).

### Addressed hand-overs

Off by default. _Hand over_ can name the organization an entry is for and
leave a note for the receiving administrator
([admin guide](docs/admin-guide/transit.rst)). It needs a transit branch
(`DM_AUTHZ_TRANSIT_BRANCH`) and two things from the deployment:

1. The directory's schema declares the two attributes: apply ldap-rest's
   [schema amendment](https://github.com/linagora/ldap-rest/blob/master/docs/client-development/examples/ldif/twake-transit-address-schema-amendment.ldif).
2. ldap-rest is told which attributes they are:

```
DM_AUTHZ_TRANSIT_TARGET_ATTRIBUTE=twakeTransitTarget
DM_AUTHZ_TRANSIT_NOTE_ATTRIBUTE=twakeTransitNote
```

Neither the console nor ldap-rest sends mail: ldap-rest publishes a
`handedOver` event, naming the entry, the organization and the note, for a
consumer to act on
([lifecycle events](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/integrations/lifecycle-events.md#hand-overs)).

A local administrator finds in _To_ only the organizations they read, unless
the deployment names where any sender searches
([linagora/ldap-rest#906](https://github.com/linagora/ldap-rest/issues/906)):

```
DM_AUTHZ_TRANSIT_TARGET_BASES=ou=organization,dc=example,dc=com
```

Several bases are separated by `;`. _To_ then searches the organizations
under them by name and path, and the server answers only their DN, name and
path. Off by default: every sender searches every base named, so every local
administrator sees the names of all the organizations under them. A single
company's directory names its top organization. A shared one, several tenants
in one tree, names one base per tenant only if hand-overs across tenants are
meant, and none otherwise.

### Scheduled disables and deletions

Off by default. ldap-rest's lifecycle task disables an account on its
disable date and deletes it on its deletion date; the console then lists
what falls due within 30 days on the Overview (_Upcoming_) and says the
dates on the account's card
([admin guide](docs/admin-guide/users.rst)). It needs, from the deployment:

1. The plugin, beside any other extra:

```
DM_EXTRA_PLUGINS=core/twake/lifecycleSchedule
```

2. For the disable date, which the stock Twake schema lacks: the directory's
   schema declares `twakeDisableDate` (ldap-rest's
   [schema amendment](https://github.com/linagora/ldap-rest/blob/master/docs/client-development/examples/ldif/twake-disable-date-schema-amendment.ldif)),
   and a user schema of your own, ldap-rest's `twake/users.json` plus the
   field, with the role `accountDisableDate`, is served through
   `DM_LDAP_FLAT_SCHEMA` ([the QA stack's](scripts/qa-environment/schemas/users.json)),
   mounted under `/app/node_modules/ldap-rest/static/schemas/` as the
   organization schema of [Helpdesk and readers](#helpdesk-and-readers) is.
   Without it, only the deletion date is acted on.
3. The task, which disables and deletes for real once turned on:

```
DM_TWAKE_LIFECYCLE_SCHEDULE_ENABLED=true
DM_TWAKE_LIFECYCLE_SCHEDULE_INTERVAL=3600     # seconds between runs, the default
DM_TWAKE_LIFECYCLE_REMINDER_DAYS=30,7         # optional, none by default
```

Neither the console nor ldap-rest sends mail: a reminder is a `disableDue` or
`deletionDue` event, published by `core/twake/lifecycleEvents` to the targets
its rules name, for a consumer to act on. Reminders need `core/storage`, which
remembers what was raised. An account can set its own delays in an integer
attribute carrying the `accountReminderDays` role, in no stock schema: the
form then offers _Deployment default_ (no value, the option's delays apply),
_No reminder_ (`0`) and 7, 14 or 30 days, and the card says the choice in the
same words. See ldap-rest's
[scheduled lifecycle actions](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/twake/lifecycle-schedule.md).

_Upcoming_ is read through ldap-rest, scoped by the authorization plugin
(`authzLinid1` in the image); without one, ldap-rest refuses it and the
section says it could not be read. The console shows the dates and
_Upcoming_ only while the task runs (`features.lifecycle.enabled`): with
the plugin loaded and its task off, nothing promises a date nothing acts
on. The QA stack turns it on at the default interval, its first run an
hour after start-up.

A row of _Upcoming_ offers _Postpone…_ and _Cancel_ to whoever may change
the account, judged by the organization the list carries for each account
([linagora/ldap-rest#909](https://github.com/linagora/ldap-rest/issues/909)).
An account attached to no organization is offered no action, rather than
read apart, and its name leads to the card, where _Edit_ changes the dates.

### Authentication

The default is OpenID Connect, with any provider — LemonLDAP::NG is one. The
container does not start until the four variables above are set. At the
provider, declare a confidential client:

- redirect URI `https://directory.example.org/callback`;
- scopes `openid profile email`;
- no post-logout redirect URI: signing out ends on the provider's own page;
- `sub` holding the account's `uid`, which is LemonLDAP::NG's default.
  `authzLinid1` finds the account by it, and refuses every request with a
  `403` when that `uid` names several live entries under `DM_LDAP_BASE` (an
  account waiting in the trash is no one, ldap-rest 2.13.0). Keep uids
  unique, with OpenLDAP's `unique` overlay.

`authzLinid1` then grants each administrator the branches whose
`twakeLocalAdminLink` names them, and their sub-branches: an account named on
no organization signs in and may do nothing. An administrator of the whole
directory is named on the top organization itself.

LemonLDAP::NG's own handler is the alternative when the provider is
LemonLDAP::NG and its configuration is reachable from the container:

```sh
  -e DM_AUTH_PLUGINS=core/auth/llng,core/auth/authzLinid1 \
  -v /etc/lemonldap-ng/lemonldap-ng.ini:/etc/lemonldap-ng/lemonldap-ng.ini:ro \
```

with this server's name in the file's `[node-handler] nodeVhosts`.

A SAML 2.0 identity provider works too, from ldap-rest 2.16.0; prefer OpenID
Connect when the provider speaks both:

```sh
  -e DM_AUTH_PLUGINS=core/auth/saml,core/auth/authzLinid1 \
  -e DM_BASE_URL=https://directory.example.org \
  -e DM_SAML_IDP_METADATA_FILE=/etc/saml/idp.xml \
  -e DM_SAML_PRIVATE_KEY_FILE=/etc/saml/saml.key \
  -e DM_SAML_CERTIFICATE_FILE=/etc/saml/saml.crt \
  -e DM_SAML_USER_ATTRIBUTE=uid \
  -e DM_EXTRA_PLUGINS=core/storage \
  -e DM_STORAGE_BACKEND=file \
  -e DM_STORAGE_FILE_DIRECTORY=/var/lib/ldap-rest \
  -v /etc/saml:/etc/saml:ro \
  -v directory-sessions:/var/lib/ldap-rest \
```

The provider sends the account's `uid` in the attribute
`DM_SAML_USER_ATTRIBUTE` names. The container's `node` user (1000) must be able
to read the key and write the storage directory, which keeps the sessions; with
several replicas, use a storage they share. Signing out ends the session at the
provider too. See ldap-rest's
[SAML Authentication](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/auth/saml.md).

### The API alone, on another port

One container can also serve the API alone, to scripts and other services,
with an authentication of its own, beside the console: `DM_INSTANCES` names
the servers, each on a port of its own. Each takes the
common settings, and its own `DM_INSTANCE_<NAME>_<VARIABLE>` in their place:

```sh
  -e DM_INSTANCES=console,api \
  -e DM_INSTANCE_API_PORT=8082 \
  -e DM_INSTANCE_API_AUTH_PLUGINS=core/auth/hmac,core/auth/authzLinid1 \
  -e DM_INSTANCE_API_AUTH_HMAC='sync:<a secret of 32 characters or more>:sync' \
  -e DM_INSTANCE_API_CONSOLE=false \
  -p 127.0.0.1:8082:8082 \
```

The port speaks plain HTTP, and the answers carry the directory's data, the
generated passwords included: publish it on the loopback, as here, behind an
HTTPS reverse proxy for the services of other hosts.

- The image composes each server's plugins as the console's, from
  `DM_INSTANCE_<NAME>_AUTH_PLUGINS`, `_CONSOLE_PLUGINS` and `_EXTRA_PLUGINS`
  where they are set (even empty), and from the common ones otherwise;
  `DM_INSTANCE_<NAME>_PLUGINS_OVERRIDE` replaces all three. It refuses to
  start a server without an authentication plugin, unless
  `DM_INSTANCE_<NAME>_ALLOW_ANONYMOUS=true`, and a
  `DM_INSTANCE_<NAME>_PLUGINS` it would overwrite. Names are written in
  capitals in the variables.
- `DM_INSTANCE_<NAME>_CONSOLE=false` leaves the console's page out: the
  server answers the API alone, with the same plugins otherwise, so a write
  there fires the same hooks (Twake Mail, the migration proxy…) as one made in
  the console.
- [`core/auth/hmac`](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/auth/hmac.md)
  takes requests signed with the secret. `authzLinid1` grants the service
  the branches that the account named by the third field (`sync` above)
  administers, as for a person: without such an account, it is refused
  everything. A service with no account in the directory gets rights of
  its own, by its name, from
  [`core/auth/authzPerBranch`](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/auth/authz-per-branch.md)
  (read, write and delete by branch, `DM_INSTANCE_API_AUTHZ_PER_BRANCH_CONFIG`)
  or
  [`core/auth/authzPerRoute`](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/auth/authz-per-route.md)
  (the routes it may call, `DM_INSTANCE_API_AUTHZ_PER_ROUTES`), in place of
  `authzLinid1` in `DM_INSTANCE_API_AUTH_PLUGINS`.
- The common settings reach every server, including those meant for another
  server's plugins: `DM_AUTHZ_TRANSIT_BRANCH`, for instance, is read by
  `authzLinid1` and ignored by `authzPerBranch`, which warns that it does.
- The image's health check, and the chart's probes, ask every server's
  `/healthz`.

### Schemas

The Twake schemas that ship with ldap-rest are loaded by default:

| Variable                 | Default                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| `DM_LDAP_FLAT_SCHEMA`    | `twake/users.json`, `twake/positions.json`, `twake/nomenclature/*.json` |
| `DM_GROUP_SCHEMA`        | `twake/groups.json`                                                     |
| `DM_ORGANIZATION_SCHEMA` | `twake/organizations.json`                                              |

under `/app/node_modules/ldap-rest/static/schemas/`.

The nomenclatures — titles, account states, list and mailbox types, mail
domains — are loaded as entities of their own. They have to be: a
select in a form is filled by listing the entity whose base its `branch`
names, and a nomenclature nobody loaded leaves its select empty. A deployment
replacing `DM_LDAP_FLAT_SCHEMA` keeps them in its list. The delivery modes
(`twake/nomenclature/twakeDeliveryMode.json`) are not loaded: see below.

The New user form offers the account's state (_Status_, Active by default)
where the user schema's status attribute (role `accountStatus`) declares
`states`; the creation names the state chosen, in one request
([linagora/ldap-rest#916](https://github.com/linagora/ldap-rest/issues/916)).
Without `states` the field is absent.

An account's card lists its groups from `memberOf` when the directory
maintains it — OpenLDAP's `memberof` overlay, set for `groupOfNames` and
`member`. Otherwise it searches the groups whose `member` holds the
account's DN.

### Hidden attributes and forwards

Some attributes of the Twake user schema have no effect in a Twake
deployment, and an administrator finding them under _Mailbox settings_ would
fill them in expecting one. The console does not show them:

| Variable                       | Default                               | What it is                                                           |
| ------------------------------ | ------------------------------------- | -------------------------------------------------------------------- |
| `DM_CONSOLE_HIDDEN_ATTRIBUTES` | `twakeOtherMailbox,twakeDeliveryMode` | Attributes left out of the forms, the cards, the lists and CSV files |
| `DM_STATIC_CSP`                | see the `Dockerfile`                  | The `Content-Security-Policy` sent with the console's page           |
| `DM_JAMES_SYNC_FORWARDS`       | `false`                               | `true` to mirror `mailForwardingAddress` to Twake Mail forwards      |

- `twakeOtherMailbox` (_Other mailboxes_) is read by no plugin, and by
  nothing in Twake Mail.
- `twakeDeliveryMode` is applied by no plugin; new accounts keep receiving
  its default, `normal`.
- **Forwards are a user setting in Twake Mail**, with "keep a copy in my
  mailbox", and ldap-rest leaves them to it since 0.19.0.
  `DM_JAMES_SYNC_FORWARDS=true` (ldap-rest's `--james-sync-forwards`) is for a
  deployment where the directory owns forwards: with `core/twake/james`,
  `DM_FORWARD_ATTRIBUTE` (`mailForwardingAddress`) is then mirrored to them, and
  **the directory overwrites what users set in Twake Mail**, change after
  change, without being told of what they set there.

The page is served with a strict `Content-Security-Policy`: scripts, styles
and requests from its own origin only, no inline script or style, images from
the origin or inlined. A value written into the directory cannot run in the
console, whatever it holds. A deployment that serves the page from one origin
and the API from another adds the API's origin to `connect-src` in
`DM_STATIC_CSP` (ldap-rest's `--static-csp`); `off` sends none. It also lists
the page's origin in `DM_AUTH_TRUSTED_ORIGINS` (`--auth-trusted-origin`,
comma-separated): OpenID Connect and LemonLDAP::NG refuse
a change a browser sends from an origin other than `DM_BASE_URL`'s. The page
the image serves is on the API's own origin, and needs nothing.

Hidden attributes stay in the directory as they are: the console neither
shows nor sends them. An empty `DM_CONSOLE_HIDDEN_ATTRIBUTES` shows them all
again.

A deployment with its own
schemas mounts them and points these variables at them: the mail domains, the
national formats and the payroll-number rules of a directory belong there,
never in the code. A `DM_GROUP_SCHEMA` or `DM_ORGANIZATION_SCHEMA` that cannot
be read or parsed stops the server, rather than serve groups or
organizations without their rules.

### Full names

A form writes the full name (role `displayName`) from the given name and the
surname (roles `givenName` and `surname`) as they are typed, until the
administrator writes it otherwise. Which comes first depends on the country:

| Variable                      | Default                 | What it is                                                     |
| ----------------------------- | ----------------------- | -------------------------------------------------------------- |
| `DM_CONSOLE_FULL_NAME_FORMAT` | `{givenName} {surname}` | The full name, `{givenName}` and `{surname}` standing for them |

`{surname} {givenName}` puts the family name first, as in Mongolia, China or
Japan.

### A change at next sign-in

_Require a change at next sign-in_, under _Reset password_ and _Reset
passwords…_, sets `pwdReset` on the account. Two things must then hold for
the user to be asked for a new password: the account's password policy
requires it (_Change required after a reset_, `pwdMustChange`, under
_Password policies_), and the identity provider reads the password policy
control OpenLDAP answers the sign-in with. LemonLDAP::NG does once its LDAP
password policy control is enabled; Dex does not and signs the user in as
usual. The QA stack meets neither: its default policy sets no
`pwdMustChange` (#429). The option says so under it.

### Passwords of a selection

_Reset passwords…_, in the action bar of the users list, gives each account
selected a password the server generates, one request an account through the
route _Reset password_ takes on a card, a change at next sign-in required by
default. The passwords are shown once, in one panel, to download as
`passwords.csv` (the attribute names as headings, `uid`, `displayName`,
`mail` and `password` on the QA stack, a byte-order mark and CRLF) or copy;
closing them neither downloaded nor copied asks first. The accounts the server
refuses are listed with why. It is offered to administrators and to the
helpdesk, whose one action on a selection it is, and the accounts the caller
may not give a password to are left out and counted. The password column is
written as generated, without the apostrophe the console puts before a cell
opening on `=`, `+`, `-` or `@`, which would change the password: a
spreadsheet may read such a cell as a formula. No mail is sent: the passwords
are handed over by whoever reset them
([admin guide](docs/admin-guide/users.rst), #412).

### Password rules

A password the directory finds too weak is refused in its own words, in
English: `ConstraintViolationError: Password fails quality checking policy`,
which says nothing of what would pass. The deployment writes what its policy
asks, and the console says it under every password field (_Reset password_,
the new account's form) and in place of that refusal, there and against a
line of a CSV import, in the administrator's language:

| Variable                    | Default | What it is                                                  |
| --------------------------- | ------- | ----------------------------------------------------------- |
| `DM_CONSOLE_PASSWORD_RULES` | (none)  | `{"en": "At least 12 characters…", "mn": "…"}`, or one text |

A language the object leaves out gets the English text, else the first one.
A value that looks like JSON (`{`, `[` or `"` first) but is no object
holding at least one text says no rules, and the server warns of it in its
log; in an object, a value that is no text is left out.
Without the variable, a refusal for the password's strength says only that
the password policy refused it, in the administrator's language. The console
cannot read the rules itself: an organization's administrators may not read
the policy, and the quality module's rules (ppm's `pwdCheckModuleArg`) are not
written to be read by people.

### Applications

The header offers the Workplace's other applications in a grid, as Twake
Calendar and Contacts do, when the deployment lists them (#392). The list is
Twake Calendar's `appList`, as JSON:

| Variable              | Default | What it is                                                             |
| --------------------- | ------- | ---------------------------------------------------------------------- |
| `DM_CONSOLE_APP_LIST` | (none)  | `[{"name": "Mail", "link": "https://mail.example.com/", "icon": "…"}]` |

`link` is an http(s) address or a path; `icon` an image's address, a path or a
`data:image/` URI, and the application's initial stands in without one or
when it does not load. A path is the console's: the icons of Twake
Calendar's own list, such as `/assets/images/svg/app-calendar.svg`, are
Calendar's, and are written as its full address here. An
entry without a name, or whose link is no web address, is left out; a value
that is no JSON array offers none, and the server says so in its log. Inside
the Home, whose bar offers the applications already, the console shows no
button.

The image's Content-Security-Policy (`DM_STATIC_CSP`) loads images from the
console's own origin and `data:` URIs only: icons served elsewhere, such as
by another application of the Workplace, need their origin in its `img-src`.

### ldap-rest version

The console requires ldap-rest 2.14.0: the floor (`ldapRest.min` in
`package.json`), which CI tests, and 2.16.0, the version the `Dockerfile`
builds on and CI also tests against (`ldapRest.tested`). A fallback for an older server
is tagged `compat(ldap-rest<X.Y.Z)` where it stands, and `npm run lint`
refuses it once the floor passes it, until it is removed. The base image is a
build argument:

```sh
docker build --build-arg LDAP_REST_IMAGE=ghcr.io/linagora/ldap-rest:<version> \
  -t twake-directory-manager .
```

An older ldap-rest is neither tested nor supported: the console uses what
2.11.0 to 2.14.0 serve without a fallback (the state given at creation, the
lists read by `ids=`, the addressees of a hand-over, the password lists, the
role a branch inherits, the groups list bounded by `limit`, the codes of a
rule group's, a delete's and a restore's refusals and the trashed holder of
a value, an organization move that keeps rule groups and hand-overs
right), and misbehaves on a server without it.

### Kubernetes

A Helm chart is published with each release, under the same version as the
image (`--version` names the release to install):

```sh
helm install directory-manager \
  oci://ghcr.io/linagora/charts/twake-directory-manager --version 0.12.0 \
  --set ldap.url=ldaps://ldap.example.org \
  --set ldap.bindDn='cn=admin,dc=example,dc=org' \
  --set ldap.base='dc=example,dc=org' \
  --set oidc.server=https://auth.example.org \
  --set ingress.enabled=true \
  --set ingress.hostname=directory.example.org \
  --set secrets.ldapPassword=secret \
  --set secrets.oidcClientSecret=secret \
  --set secrets.oidcSessionSecret=a-key-of-its-own-at-least-32-characters
```

`secrets.existingSecret` names a Secret holding `DM_LDAP_PWD`,
`DM_OIDC_CLIENT_SECRET` and `DM_OIDC_SESSION_SECRET` instead — and
`DM_LDAP_DN`, when `ldap.bindDn` is left empty — and `extraEnv` passes any
other ldap-rest setting. `DM_OIDC_SESSION_SECRET` must be a key of its own,
at least 32 characters, separate from the client secret: ldap-rest refuses
to start without it. Those that are credentials go under
`secrets.extraEnv` instead, which lands in the Secret
rather than a ConfigMap: the WebAdmin tokens of the `core/twake/james` and
`core/twake/calendar` plugins, for instance,

```sh
  --set extraEnv.DM_EXTRA_PLUGINS='core/twake/james\,core/twake/calendar' \
  --set extraEnv.DM_JAMES_WEBADMIN_URL=http://tmail-admin.tmail:8000 \
  --set secrets.extraEnv.DM_JAMES_WEBADMIN_TOKEN=secret \
  --set extraEnv.DM_CALENDAR_WEBADMIN_URL=http://calendar-webadmin:8080 \
  --set secrets.extraEnv.DM_CALENDAR_WEBADMIN_TOKEN=secret
```

`instances` runs other servers in the same pod, each on a port of its own of
the container and of the Service, and no Ingress: the API alone, for
instance (see [above](#the-api-alone-on-another-port) and
[values.yaml](helm/twake-directory-manager/values.yaml)). Each instance's
`extraEnv` and `secretEnv` take the place of the common settings; the chart
refuses at render what the image or ldap-rest would refuse at start. Their
ports speak plain HTTP: a caller outside the cluster's own network goes
through an Ingress or a proxy with TLS.

`ingress.proxyTimeout`, 300 s by default, is how long ingress-nginx waits
for an answer (its `proxy-read-timeout` and `proxy-send-timeout`, which
other controllers ignore, and which `ingress.annotations` overrides): a
large organization move outlasts its own default of 60 s (see [Renaming and
moving](#renaming-and-moving)); `0` keeps the controller's default. The
chart renders every annotation as a string. F5 NGINX Ingress reads
`nginx.org/proxy-read-timeout` instead, and Traefik v3 its
serversTransport's `forwardingTimeouts.responseHeaderTimeout`.

A directory's own schemas are mounted with `extraVolumes` and
`extraVolumeMounts`, and named in `extraEnv`. `fullnameOverride` names the
objects instead of the release, for a chart that embeds this one. See
[values.yaml](helm/twake-directory-manager/values.yaml).

The certificate of a private CA that signed the directory's is mounted the
same way, from a ConfigMap (`directory-ca` here, its key `ca.pem`):

```yaml
extraVolumes:
  - name: directory-ca
    configMap:
      name: directory-ca
extraVolumeMounts:
  - name: directory-ca
    mountPath: /etc/ssl/directory-ca
    readOnly: true
extraEnv:
  NODE_EXTRA_CA_CERTS: /etc/ssl/directory-ca/ca.pem
```

Have the provider issue refresh tokens to the client: without them a session
ends with its access token, and the console's next action goes back through
the provider, losing what a form held. See ldap-rest's
[session lifetime](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/auth/oidc.md#session-lifetime).

`bcl.enabled=true` turns on Back-Channel Logout: a logout at the provider, or
in another application, ends the console's session too. Declare
`https://directory.example.org/backchannel-logout` as the client's
back-channel logout URI. The ended sessions are recorded under
`bcl.backend`: `ldap` (the default, in the branch `bcl.ldap.base`, which must
exist), `file` (on a volume, one replica only), `postgres` or `valkey`. See
ldap-rest's
[Back-Channel Logout](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/auth/back-channel-logout.md)
and [storage](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/utilities/storage.md).

`audit.enabled=true` turns on the [History](#history), stored in the
PostgreSQL database of `audit.postgres.url` (into the Secret) for
`audit.retentionDays` (365 by default).

## Documentation

- [Administrator's guide](docs/admin-guide/): getting started with the
  console, for global and local administrators. Sphinx sources:
  `make -C docs/admin-guide html`, or `make -C docs/admin-guide pdf` for the
  PDF (Docker only). The _Administrator's guide_ workflow builds the PDF on
  demand.
- [Using the console](docs/usage.md): what the server has to expose, what
  each schema marker changes in the interface, the behaviour worth knowing,
  and how a deployment restyles it.

## Development

```sh
npm ci
npm test               # unit tests, no server needed
npm run test:coverage  # the same, with coverage (thresholds in .c8rc.json)
npm run build          # bundles and page in dist/
npm run lint
npm run format:check
```

A release is a tag `vX.Y.Z` on `main`. The commit under it bumps
`package.json` with `npm version X.Y.Z --no-git-tag-version`, which also
writes the version into the Helm chart, and adds a `## vX.Y.Z (date)` section
to `CHANGELOG.md`: the release workflow refuses a tag that disagrees with any
of the three, and takes the release notes from that section. A prerelease
(`vX.Y.Z-rc.1`) follows the same rule, under its own version.

The image is tagged `X.Y.Z`, and the tags that follow a line, `X.Y`, `X` and
`latest`, move to the newest stable release of that line only: a prerelease
moves none of them, and a fix to an older line leaves `latest`, and the
GitHub release marked _Latest_, where they are.

To try a change against a directory, serve `dist/` from a local ldap-rest:

```sh
npx ldap-rest --plugin core/static --static-path ./dist --static-name console \
  --plugin core/configApi --plugin core/ldap/flatGeneric …
# http://localhost:8081/console/
```

End to end tests (Playwright, against the stack of `scripts/qa-environment/`):
[`e2e/README.md`](e2e/README.md).

How the code is put together: [ARCHITECTURE.md](ARCHITECTURE.md); how to
change it, and how a release is cut: [CONTRIBUTING.md](CONTRIBUTING.md); the
decisions behind it: [docs/adr/](docs/adr/).

## License

[AGPL-3.0](LICENSE) — © LINAGORA
