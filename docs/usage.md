# Twake Directory Manager

A complete administration interface — the equivalent of what an administrator
does in _Active Directory Users and Computers_ and in the _Exchange Admin
Center_, running on top of [ldap-rest](https://github.com/linagora/ldap-rest).

It is built entirely from what the server advertises. `GET /v1/config` gives
the entities, their schemas and their endpoints; `GET /v1/authz/scope` gives
what the signed-in administrator may do. No entity name, attribute name or
label is written in the console, so a deployment that names its things
differently gets its own interface without a change.

## Using it

The Docker image serves the console at `/static/console/`, next to the API
it reads — see the [README](../README.md). To embed it in a page of your own:

```html
<link rel="stylesheet" href="/static/console/twake-directory-manager.css" />
<div id="console"></div>
<script type="module">
  import { DirectoryConsole } from '/static/console/twake-directory-manager.esm.js';
  await new DirectoryConsole({ containerId: 'console' }).init();
</script>
```

`npm run build` writes the bundles and a ready-made page to `dist/`. Any
ldap-rest serves it with its static plugin:

```sh
npx ldap-rest --plugin core/static --static-path ./dist --static-name console …
# http://localhost:8081/console/
```

```ts
new DirectoryConsole({
  containerId: 'console',
  apiBaseUrl: 'https://directory.example.org', // defaults to the page's origin
  apiPrefix: '/ldap', // only if the server does not serve the API under `/api`
  language: 'fr', // defaults to the browser's, falling back to English
  onError: (error, context) => collect(error, context), // see below
});
```

`apiPrefix` exists because everything else is asked at the prefix
`GET {apiPrefix}/v1/config` advertises — and that one request has nothing to
read it from. A server started without `--api-prefix` needs neither option.

`onError` is told of a failure in work the console started without waiting
for it — a view drawn again after a save, the transit count read for the
banner, a bulk action — once the console has shown it to the administrator
(_Something went wrong: …_) and written it to the browser's console. The
console sends nothing anywhere itself: the page decides. `context` names what
was started (`renderMain`, `readTransit`, `bulkChangeState`…).

`init()` draws the console and starts listening to the page (the hash, the
keyboard, errors); `unmount()` stops it and empties the container, for a host
that mounts the console more than once on one page. The constructor's second
argument gives the console what it would build itself — `{ api }`, a
`ConsoleApiClient` — which a test uses to answer from fixtures; a page needs
none of it.

The context `unhandled` is an exception or a rejection nobody handled, caught
by the console's own `error` and `unhandledrejection` listeners on the window.
Those take only an error whose stack names the console's bundle
(`twake-directory-manager.esm.js` and the others the build writes), so that
the page's own errors are left to it: a page that bundles the console under
another name, from the npm package, gets nothing under `unhandled`, and still
gets everything else. The console marks such an error handled, which spares
the browser's second log line; a global collector the page registered itself
still sees it there too. The components exported on their own (`EntityForm`,
`EntityList`…) take the same kind of reporter as `report` in their options,
and log to the browser's console without one.

An `apiBaseUrl` on another origin makes every call a cross-origin one, sent
with credentials: that deployment has to allow the console's origin _and_
credentials in its CORS policy, or the browser drops the answer. It also has
to expose the `X-Result-Truncated` header (`Access-Control-Expose-Headers`),
or the browser hides it and a truncated list reads as complete.

The page the image serves comes with a `Content-Security-Policy`
(`DM_STATIC_CSP` in the `Dockerfile`, sent by ldap-rest's static plugin with
everything under `/static`): scripts, styles and requests from the page's own
origin only, no inline script or style. A page of your own served from under
`/static` is under the same policy; one that reaches an API on another origin
widens `connect-src` to it. The console itself needs no inline script or
style, and writes none: every value it shows goes through `html` (see
_Exported pieces_), which escapes it.

## What the server has to expose

| Plugin                       | What the console does with it                               |
| ---------------------------- | ----------------------------------------------------------- |
| `core/configApi`             | Discovers the entities and their schemas                    |
| `core/ldap/flatGeneric`      | Lists, reads, creates, updates, renames and deletes entries |
| `core/ldap/groups`           | Same, for groups                                            |
| `core/ldap/organizations`    | The tree, with `--organization-schema` set                  |
| `core/ldap/departmentSync`   | Move… of an organization: its entries follow                |
| `core/ldap/enterpriseRules`  | Rename…: the groups and delegations naming the entry follow |
| `core/ldap/accountLifecycle` | The state and password actions on an account                |
| `core/ldap/passwordPolicy`   | The policies page, and an account's lock                    |
| `core/auth/authzScope`       | The scope banner, and which actions to offer                |

Only `core/configApi` and one entity plugin are required; the rest add
capabilities as they are loaded.

## What the schema drives

Everything the console shows about an attribute comes from its schema
definition — see [flat-generic](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/ldap/flat-generic.md).

| Schema                  | Effect in the interface                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| `label`                 | Column heading, field label, term in the detail card                                                  |
| `hint`                  | Under the field, in the interface language, and after a refused value                                 |
| `help`                  | Shown on demand, in a tooltip next to the label                                                       |
| `test`                  | Checked before the round trip: a refused value is named, the hint after it, before the server answers |
| `required`              | Marked with `*`, with the legend that explains it                                                     |
| `generated`, `readOnly` | Shown on the detail card, never offered for editing                                                   |
| `neverReturn`           | Offered on the form, never shown back                                                                 |
| `type: array`           | A list of removable tokens, with the instruction to press Enter                                       |
| `type: pointer`         | A select filled from the branch the pointer names                                                     |
| `type: boolean`, `date` | A yes/no select, a date picker                                                                        |
| `group`                 | Groups the fields under a heading, in the interface language                                          |
| `states`                | The states the account can be moved to                                                                |
| `role`                  | Which columns the table shows, and which actions appear                                               |
| `entity.large`          | Searched before listed, and searched from a pointer field                                             |

## Behaviour worth knowing

- **The organization tree and what is attached to it come first.** Accounts,
  groups and organizations lead the navigation and the overview; the
  collections they point at — positions, titles, account states, mail
  domains — sit below, under _Reference data_, a section that stays closed
  until opened and opens by itself on one of its pages. What tells them apart
  is the `organizationLink` role: a collection attached to a node of the tree
  is everyday work, one attached to none is reference data. A directory with
  no organization tree puts every collection forward.
- **A field pointing into a large branch is searched, not listed.** The
  delegates of an account, the managers and local administrators of an
  organization point at accounts, and a select of every account of a
  directory holds thousands of options, downloaded each time the form opens.
  Such a field — any pointer into a large branch, see below — is a search
  box instead: three characters, then the matching
  entries by display name and identifier, chosen with the mouse or the
  arrow keys. A pointer into a small branch stays a select.
- **Long forms open as a side panel**, short ones as a dialog. A form of
  twenty fields inside a modal puts its Save button off screen.
- **A long form creating an entry folds its optional fields** under
  _Optional fields_, below the required ones: what must be filled in fits on
  screen. What goes there follows the schema's `required`, so a field made
  optional moves into it on its own. The mailbox and the password stay shown
  (roles `primaryEmail`, `emailQuota`, `emailQuotaSize`, `password`,
  `passwordReset`), with the whole schema group of any of them: the mailbox
  settings are not split. Aliases are folded. The fold opens when it hides a refused
  value; editing shows every field.
- **The search covers every field the schema marks `searchable`**, not the
  identifier alone, and the selector still narrows it to one. A schema that
  marks nothing is guessed at, which is why a large branch should mark its
  indexed attributes — see
  [flat-generic](https://github.com/linagora/ldap-rest/blob/master/docs/usage/plugins/ldap/flat-generic.md).
- **A large branch is not listed unfiltered.** It asks for three characters
  before searching, or for _List without searching_; the small reference
  tables are listed whole. A large branch is one whose schema sets
  `"entity": { "large": true }`, or else one attached to the organization
  tree: a directory without a tree marks its accounts itself.
- **A list asks for 1,000 entries at most**, searched or not
  (`?limit=1000`). A server that honours it and answers
  `X-Result-Truncated: true` gets a notice above the table: there are more,
  to be reached by searching. A search the directory refuses as too broad
  (`422`) is explained rather than shown in the server's words for an API
  client; a proxy giving up on a slow search (`502`, `504`) is read the same
  way, hedged. A failure of the server's own (`500`) says the list could not
  be loaded, with the cause the server names, if any.
- **A locked account says so on its card.** When the directory has locked
  an account after failed sign-ins (`pwdLockout` in its password policy), the
  card shows _Locked_ and since when, and offers _Unlock_ to whoever may
  change the account: a local administrator for the accounts of their
  organizations. A lock held with no failed sign-in, set by an administrator
  or by SCIM (`active: false`), is shown as an administrator's or a tool's,
  without _Unlock_.
- **The page size is remembered**, along with the chosen language.
- **A group may open its members to other organizations.** When
  `/v1/authz/scope` lists a group in `delegatedGroups`, the console offers its
  Members, **Add members…** and the removal × to that administrator, with a
  notice; Edit and Delete stay hidden. The server filters the member list to
  the caller's own organizations and refuses a member of another one. A server
  that does not answer `delegatedGroups` offers nothing new.
- **A group's members are found by email address.** With ldap-rest's
  `core/ldap/externalUsersInGroups`, an address no entry holds is offered as an
  _external member_: the console sends `mail=<address>,<branch>`, and the
  server creates the entry. An address at one of the directory's own mail
  domains (`DM_MAIL_DOMAIN`) is refused before sending: it belongs to an
  account, to be chosen instead.
- **A deep organization path is shortened** to its root and its leaf, with the
  whole path in the cell's tooltip.
- **The tree stays on screen** while a node is read or edited.
- **The scope is shown permanently** — which branches the caller administers,
  and with which rights. An action they cannot perform is not offered. A
  server that does not load `core/auth/authzScope` restricts nothing and the
  console says so. Nor does a scope the server cannot describe — the caller is
  judged by `authzPerRoute` or `authzDynamic` alone, which gate routes and
  tokens rather than branches: every action is offered, and the server answers
  each one. A scope request that _fails_ is a different thing, and the console
  then offers no write action at all rather than every one of them.
- **The interface is in one language at a time**, and the whole of it, not
  only the chrome. Two catalogues meet: the console's own, which holds the
  interface words (`Search`, `Per page`, `Delete selection`) and ships with the
  product; and the schema's `label` / `entity.label`, which names _your_
  entities and attributes and travels with your configuration. Neither knows
  the other's words, which is what lets a deployment be fully translated
  without the product learning its vocabulary.

  A lifecycle state is named by the console when it is one it knows —
  `enabled`, `disabled`, `noAccess`, `toDelete` — and keeps the name the
  deployment gave it otherwise. The chosen language is remembered.

## Handing an entry over: the transit branch

An administrator moves an entry only between organizations they write. To
hand one over to an organization they do not manage, ldap-rest (0.11.1 or
later) offers a transit branch, named with `DM_AUTHZ_TRANSIT_BRANCH` (the
Helm chart takes it under `extraEnv`):

```bash
-e DM_AUTHZ_TRANSIT_BRANCH='ou=Transit,ou=organization,dc=example,dc=org'
```

The branch is an organization like any other, created in the tree
beforehand. Once the server names it:

- **The Overview opens on _Waiting in transit (N)_** when entries wait
  there: one row per entry (name, email, position or group type), each with
  _Claim…_. The section is absent when nothing waits.
- **The scope banner shows it** after the caller's own branches, counting
  what waits there (_Transit (2)_), and links to its card, which lists the
  entries waiting in it, with _Claim…_ on each: every administrator sees
  them. The tree marks it where it stands, but a local administrator's tree
  starts at their own branch and seldom holds it, so the Overview and the
  banner are their way in.
- **Its card offers _Edit_ and _Delete_ only to a caller who writes above
  it**, a global administrator: every administrator writes the transit
  branch to hand entries over, which gives them no right to change it.
- **An entry of an organization the caller writes offers _Hand over_**, which
  moves it into the transit branch after a confirmation. The caller no longer
  manages it, and the message names the organization it left: _bob (Sales /
  Germany) is in transit_.
- **An entry in transit is marked _In transit_ and offers _Claim…_**, which
  moves it into one of the organizations the caller writes, and only those.
  Its other actions (edit, state, password, deletion) are offered only to a
  caller who writes the transit branch itself: the server judges them there,
  so the entry is claimed first.

ldap-rest also counts an account attached to no organization as in transit.
The console shows it so, and offers to claim it, only when a transit branch
is named: without one, the server's answer does not say whether it judges by
attachment, and when it does not, nobody may claim such an entry. A group
attached to no organization is in transit but cannot be claimed: ldap-rest's
group move refuses it.

## Importing entries from a CSV file

A list whose entries the caller may create has an **Import CSV** button: a
file of accounts becomes accounts, in four steps, nothing written before the
last.

1. **The file.** Separated by commas, semicolons or tabs — whatever the
   spreadsheet saved — with a header row. _Download an empty file_ gives one
   with a column per field, named in the interface language.
2. **The columns.** Each is matched to a field by its name: the attribute's
   own, or its label in any language, whatever the case, spacing or accents.
   A column whose name only starts or ends like a label (`Email address`,
   `Phone number`) is matched when nothing else fits it. What is not matched
   is shown as _Ignore_ and chosen by hand; a required field no column fills,
   or a field two columns fill, stops the step.
3. **The check.** Every row is checked the way the form checks a field —
   required fields, the schema's `test`, yes/no and date values — and every
   pointer is looked up the way a person names it: a title or a position by
   its name, a department by its path, or any of them by its DN. The
   pointer's branch is listed whole for that; a branch the directory will not
   list in one search — the accounts of a large directory, for a column of
   managers — is refused (`422`, or a proxy's `502`/`504`), and the values
   the file holds are then looked up one by one instead, a few at a time; a
   failure of the server's own (`500`) stops the check and is said. A DN is read as such when it names a direct
   child of the branch by its main attribute, the way ldap-rest's flat
   entities are laid out; any other DN is not found. Anything else is read as
   an identifier, which settles it exactly: written in another case, it is
   found as the full list finds it, and two identifiers differing only by
   accents (`jose`, `josé`), which the full list would refuse as ambiguous,
   are told apart by the directory. A value that is no identifier is then
   searched for, and compared exactly with what the search finds: a name two
   entries share is refused as ambiguous, and a value so short that too many
   entries contain it for the search to rule out another spelling is refused
   as such rather than reported missing — a DN settles it. A row
   reusing a value an earlier row holds, where the schema marks it `unique`,
   is refused with the line it repeats. The rows in error can be downloaded,
   with the reason in a last column, to be corrected and imported again.
4. **The import.** Each valid row is sent to the entity's create endpoint,
   four at a time — the endpoint the form uses, so the server applies every
   rule it applies to an entry typed in, and the caller's rights with them.
   What it refuses (an address already in use, a department outside the
   caller's branch) is listed with the server's own message, and can be
   downloaded the same way. The import can be stopped; what was created
   stays created.

A cell of a multi-valued field holds its values separated by `|`. A date is
written `2027-09-30` or `30/09/2027`; a yes/no field takes yes, no, oui, non,
true, false, 1 or 0.

## Appearance

The console follows the Twake Workplace applications: quiet neutrals, one
blue, rounded surfaces and pill buttons, in light and dark following the
system setting. Its mark — an organization chart on the gradient tile the
Twake applications share — is drawn inline, and ships on its own as
[`public/logo.svg`](../public/logo.svg)
for a page that wants it as a favicon.

Everything is written against custom properties on `.dc-app`, so a deployment
restyles the console from its own stylesheet without forking it:

```css
.dc-app {
  --dc-accent: #6b2fd6; /* buttons, links, selection, focus */
  --dc-accent-dark: #5623b0; /* primary button hover */
  --dc-accent-soft: rgb(107 47 214 / 10%); /* active and selected tints */
  --dc-focus: 0 0 0 3px rgb(107 47 214 / 28%);
  --dc-radius: 14px;
}
```

The other tokens are `--dc-ink`, `--dc-muted`, `--dc-line`,
`--dc-line-strong`, `--dc-surface`, `--dc-ground`, `--dc-hover`,
`--dc-danger`, `--dc-danger-soft`, `--dc-radius-small`, `--dc-shadow` and
`--dc-shadow-raised`. A deployment overriding colours sets them for dark mode
too, inside `@media (prefers-color-scheme: dark)`.

Text is set in Inter when the page provides it, the system font otherwise:
the console loads no font of its own, so an intranet deployment makes no
request outside it.

## Exported pieces

The bundle exports the components as well as the application, for a client
that wants to assemble its own:

```ts
import {
  DirectoryConsole,
  ConsoleApiClient,
  EntityList,
  EntityDetail,
  EntityForm,
  OrganizationTree,
  Translator,
  roleAttribute,
  html,
  render,
  trusted,
} from 'twake-directory-manager';
```

`html` is the tagged template every piece of the console's markup is written
with: it escapes each interpolation unless it is a `SafeHtml` made by another
template, or by `trusted()` for a constant of your own; `render(element,
markup)` writes it into the page. A client assembling its own page writes its
markup the same way, and never a value from the directory into `innerHTML`.

`ConsoleApiClient.list(entity, search?, attribute?, limit?)` answers the
entries as a map keyed by identifier. `listBounded()` takes the same
arguments and answers an `EntryList` — `{ entries, truncated }` — where
`truncated` is the server's `X-Result-Truncated` header: it is the one to use
with a `limit`, which may leave entries out. The `load` an `EntityList` is
given may answer either shape; a plain map is read as complete.

## Filling a pointer field

A `pointer` names a branch, and the console fills the select from it:

- the branch of the organization tree is searched as the operator types (three
  characters, in the name, description or path of the organizations), through
  the organization `search` endpoint ldap-rest advertises in its config, and
  each is named by its readable path. A server without that endpoint has the
  tree walked instead, bounded to 200 organizations, into a select;
- a branch that is the base of a known entity is listed through that entity;
- any other branch is read through `core/ldap/raw`, so load that plugin for
  nomenclature branches (titles, list types, delivery modes) to be offered.
  Without it the select keeps the value the entry already holds and offers no
  others.

A pointer into the branch of an entity attached to the organization tree —
the accounts — is a search box from the start rather than a select.

When the listing fails, the select keeps the value the entry holds either
way. A branch the caller may not read (`403`) offers nothing more, and says
nothing: that is what it holds for them. Any other failure is said under the
field, in the words the entity list uses. A branch refused as too broad
(`422`, or a proxy's `502`/`504`) that an entity owns becomes a search box
instead, since its entries can still be
found by typing — by the attributes the entity's list searches, not by a
nomenclature's labels, which live in its schema. The organization tree has no
search, and keeps the select with the message. A raw branch still offers
nothing when it cannot be read, without a message: `core/ldap/raw` not being loaded is the usual reason, and
not a failure.

## Adding a language

The console ships with English, French and Mongolian. A further one is a
catalogue in `src/i18n.ts` — `availableLanguages` lists them all, and the
catalogue test in `test/translator.test.ts` walks that list — plus, on the
deployment side, the matching key in every schema `label`; a label without it
falls back to English, so a half-translated screen stays readable.
A sentence that holds a count has one key per plural form the language tells
apart, `key.one` and `key.other` in English and French, named after
`Intl.PluralRules`; a language whose nouns do not change after a number keeps
the plain key.

## Known limits

- A list holds 1,000 entries at most, in the directory's order before the
  console sorts them, and pages through them in the browser; the rest are
  reached by searching, not by paging. That needs a server that honours
  `limit` on the list endpoint: ldap-rest 0.12.0 ignores it, still fetches a
  branch or a search in full, and fails once the directory's size limit is
  exceeded, with a `500` the console shows as a server failure: it no longer
  reads that version's `500` as a search too broad. Across origins, the deployment's CORS policy has to expose
  `X-Result-Truncated` (`Access-Control-Expose-Headers`), or the list looks
  complete and shows no notice.
- Moving an entry between two organizations the caller writes has no control
  of its own: its organization field is changed in its form. The move
  controls are the transit branch's.
- Nothing lists the entries attached to no organization: they are found by a
  search, and ldap-rest has no filter for a missing link.
- Bulk actions cover export and deletion; assignment is not there yet. _Export
  all_ writes the result the list holds, at most 1000 entries.
- The exported CSV neutralises a cell a spreadsheet would read as a formula by
  prefixing it with an apostrophe, so such a value comes back with one.
- A sign-out control shows only when the server advertises one in
  `GET /v1/config`, which OpenID Connect does: its `/logout` ends the session
  at the provider too. Behind any other authentication the console sends
  whatever credential the browser already holds, so ending a session is the
  host application's to offer, not its own.
- A `401` from the API means the session ended since the page was loaded — a
  logout elsewhere told through Back-Channel Logout, or an expiry. The
  console loads the page again, which goes through the sign-in and comes back
  to it; once a minute at most, so a page served without a session shows the
  error instead of reloading for ever. Not when the API is on another origin,
  where reloading the page signs nothing in.
- The members listed under an organization's card stop at
  `ldap_organization_max_subnodes` (50 by default) and the card does not say
  it truncated. The tree itself is unaffected: child organizations are asked
  for by class and are not capped.
