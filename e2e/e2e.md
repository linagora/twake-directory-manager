# Backlog of the e2e suite

One line per case of the QA test plan
(`automation/twake-qa/twake-directory-manager/TEST_PLAN.md`, audit of 2026-10-18), with its
identifier. A ticked line has a spec whose title starts with the identifier
(`npx playwright test -g USER-05`); the spec file is given after it. A case the plan changes is
updated here and in its spec.

Where the plan changes a seeded entry (bob handed over, dave's state, backend-guild's members,
erin made local administrator, users created in Engineering…), the spec does the same on entries
of its own, or as the administrator of a branch of its own (`tenant`) for what the plan does as
sophie.martin or eric.dubois: the seed stays as it is for the cases that read it (README,
Conventions).

## Sign-in and session

- [x] AUTH-01 (P1) Sign in through Dex lands on the overview — `auth.spec.ts` (greeted by name and address, no DN, #134)
- [x] AUTH-02 (P2) Sign out ends the session at the provider — `auth.spec.ts`
- [x] AUTH-03 (P3) Deep link to an entry — `auth.spec.ts`
- [x] AUTH-04 (P2) Non-administrator account signs in and may do nothing — `auth.spec.ts` (alice, grace, erin; the overview says it once with a Sign out button, the sidebar offers only the Overview and the banner's dot is not green, #134)
- [x] AUTH-05 (P3) Disabled account — `auth.spec.ts` (the overview of an account administering nothing, #134)

## Layout, navigation and language

- [x] NAV-01 (P2) Sidebar, highlighted entry and Reference data section — `navigation.spec.ts` (Password policies listed for admin, a global administrator of the stack)
- [x] NAV-02 (P2) Overview cards — `navigation.spec.ts` (step 3 follows d698457: a local administrator's Organizations card offers New organization, created under their branch; the plan still reads "Creation not allowed here"; sophie.martin is greeted by name and address, #134)
- [x] NAV-03 (P1) Switch the whole interface to French and back — `navigation.spec.ts` (the Language select names each language in itself, #134)
- [x] NAV-04 (P3) French on secondary screens — `navigation.spec.ts`
- [x] NAV-05 (P3) Narrow screen and dark mode — `navigation.spec.ts` (dark mode: background and contrast of the headings; focus visibility not judged)
- [x] NAV-06 (P3) Mongolian interface — `navigation.spec.ts`
- [x] NAV-07 (P3) The bare host opens the console — `navigation.spec.ts`
- [x] NAV-08 (P2) Side panel is a modal dialog: focus, Tab, Escape — `navigation.spec.ts` (a field's help is a button the keyboard reaches, hidden by Escape without closing the form, #216)
- [x] NAV-09 (P3) Side panel opens at its top and closes when the page changes — `navigation.spec.ts`
- [x] NAV-10 (P3) An unknown address says there is no page there, with a link to the Overview — `navigation.spec.ts` (`#/passwordPolicies`, `#/accountStates`; `#/` and the bare console still open the Overview)
- [x] NAV-11 (P2) The frame for keyboard and screen-reader users: a title per page (#214), a skip link to the main area (#215), the sidebar as lists (#219), the page's `lang` and the focus kept on the Language select (#209) — `navigation.spec.ts`
- [x] NAV-12 (P2) The discard question of a changed form is read with the Keep editing button it focuses (a group named by the question, the button described by it) — `navigation.spec.ts` (#217)
- [x] NAV-13 (P2) High contrast: a checkbox under Language switches the colours at once (field borders 7:1, the current entry in bold with a bar, links underlined), the choice survives a reload and a change of language, the system's `prefers-contrast: more` is followed until the reader chooses — `navigation.spec.ts` (#210)

## Scope banner and authorization

- [x] SCOPE-01 (P1) Local administrator sees only their branch — `scope.spec.ts`
- [x] SCOPE-02 (P2) Local administrator of Engineering — `scope.spec.ts`
- [x] SCOPE-03 (P2) Actions offered follow the scope; the server refuses out-of-scope writes — `scope.spec.ts`
- [x] SCOPE-04 (P3) Scope API agrees with the banner — `scope.spec.ts`
- [x] SCOPE-05 (P2) Server holds a local administrator to their branch — `scope.spec.ts` (control on a tenant's group, not sales-team)
- [x] SCOPE-06 (P1) Server refuses a local administrator any write on an account outside their branch: edit, state, password, move, delete, creation, and pushing an own account out — `scope.spec.ts` (#100; 404 accepted for a move of an entry the caller cannot see)

## Helpdesk and readers of an organization

The seed names henry the helpdesk of Human Resources and iris a reader there (#424).

- [x] ROLE-01 (P1) The helpdesk's banner says what the role allows; on an account of the organization it offers Reset password and Change state… only, the state offering Active and Disabled alone, and both work — `roles.spec.ts`
- [x] ROLE-02 (P1) The server refuses the helpdesk any other write: an edit, another state, a deletion, the organization itself — `roles.spec.ts`
- [x] ROLE-03 (P2) The helpdesk changes nothing of the organization (no action on its card, no New user, no Import), nor their own account — `roles.spec.ts`
- [x] ROLE-04 (P1) A reader reads the organization's accounts and exports a selection, and is offered no change on an account nor on the organization — `roles.spec.ts`
- [x] ROLE-05 (P2) An administrator names and removes the helpdesk and the readers on the organization's form — `roles.spec.ts`
- [x] ROLE-06 (P2) A helpdesk named reader of a sub-organization is its helpdesk there: the banner lists it under You are the helpdesk of, and the card offers and the server takes Reset password — `roles.spec.ts` (an organization of the test's own; linagora/ldap-rest#905)

## Lists, search and bulk actions

- [x] LIST-01 (P1) Users list: three-character search and List without searching — `list.spec.ts` ("1–12 of 12" only on a stack of its own: the total is checked against the counter)
- [x] LIST-02 (P2) Search scoped to one field — `list.spec.ts`
- [x] LIST-03 (P2) Groups list and search — `list.spec.ts`
- [x] LIST-04 (P3) Paging and remembered page size — `list.spec.ts`
- [x] LIST-05 (P3) Sorting and path shortening — `list.spec.ts`
- [x] LIST-06 (P2) Export selection as CSV — `list.spec.ts`
- [x] LIST-07 (P2) Delete selection — `list.spec.ts` (the confirmation lists the entries and its button says how many, #131; also as a local administrator, an entry in transit in the selection: refused, named in the red toast, kept)
- [x] LIST-08 (P2) Reference data lists — `list.spec.ts` (Mail domains offers New domain to admin since the stack sets `DM_AUTHZ_GLOBAL_WRITE_BRANCHES`; the domains other tests add, `*.test`, ignored)
- [x] LIST-09 (P3) Header checkbox reflects the selection and clears the page — `list.spec.ts`
- [x] LIST-10 (P2) Back from a card returns to the list as it was left — `list.spec.ts`
- [x] LIST-11 (P3) A count of one reads in the singular — `list.spec.ts`
- [x] LIST-12 (P2) A keyboard user opens an entry from a list: Tab reaches a link in each row, Enter opens the card — `list.spec.ts` (#135; not in the plan)
- [x] LIST-13 (P3) The LINAGORA badge covers no row — `list.spec.ts`
- [x] LIST-14 (P2) The selection joins a group, and changes state, in one action — `list.spec.ts` (#170)
- [x] LIST-15 (P2) The search ("Search Users"), its scope ("Search in"), the table and each row's box ("Select alice") are named for a screen reader, in French too — `list.spec.ts` (#211; what a load brings and each change of selection are said to a screen reader through the frame's hidden live region, #212)
- [x] LIST-16 (P2) The keyboard keeps its place when the list is redrawn: List without searching focuses the first row's name, a ticked box and the header's box keep the focus, Per page keeps it, Next keeps it or hands it to Previous at the last page — `list.spec.ts` (#208)
- [x] LIST-17 (P1) Admin ticks two accounts of a tenant, **Move to…** Human Resources: the toast says 2 entries moved, both rows read Department path "Human Resources", LDAP holds the link and the path — `move.spec.ts` (#417)
- [x] LIST-18 (P1) sophie.martin's **Move to…** offers only Sales, Sales / France and Sales / Germany, the transit branch left out — `move.spec.ts` (alice and bob only ticked: nothing moves out of Sales, #417)
- [x] LIST-19 (P2) A group ticked moves the same way, by its organization's local administrator into a sub-organization of theirs — `move.spec.ts` (#417)
- [x] LIST-20 (P2) The helpdesk and a reader of Human Resources are offered no **Move to…**: the helpdesk's bar holds **Reset passwords…** alone (#412), the reader's nothing — `move.spec.ts` (#417)
- [x] LIST-21 (P1) Admin ticks three accounts of Human Resources, **Reset passwords…**: the panel shows three passwords, each binds in the directory (the old one no longer), `pwdReset` is TRUE, **Download as CSV** downloads `passwords.csv` with the three rows, and one account signs in on Dex with its password — `bulk-passwords.spec.ts` (#412; the change at sign-in is read in LDAP: the default policy sets no `pwdMustChange` and Dex reads no password policy control, #429)
- [x] LIST-22 (P2) Closing the passwords neither downloaded nor copied asks "Close? The passwords will not be shown again.", Back keeps them, Escape asks again, Close closes — `bulk-passwords.spec.ts` (#412)
- [x] LIST-23 (P1) The tenant's local administrator ticks an account of their organization and one waiting in transit: **Reset passwords…** is offered, the transit one left out and counted; with two of their organization, both are reset — `bulk-passwords.spec.ts` (#412; the tenant stands for sophie.martin, whose Sales SCOPE cases read whole)
- [x] LIST-24 (P2) The helpdesk of Human Resources resets two accounts of it, **Reset passwords…** the one action of the bar, no change required: `pwdReset` cleared — `bulk-passwords.spec.ts` (#412)
- [x] LIST-25 (P2) Users listed, the Full name heading sorts the seeded accounts ascending (`aria-sort`), Enter on it descending, the order kept from a card and a new search — `list.spec.ts` (#409)
- [x] LIST-26 (P1) Status = Disabled, chosen with nothing typed, reads the users as List without searching does: frank alone of the seeded accounts, the count "(filtered from N)"; Active leaves him out, kept from a card; Clear filters lists everyone — `list.spec.ts` (#409)
- [x] LIST-27 (P2) Organization Engineering, sub-organizations included: carol, dave, eric.dubois and frank of the seeded accounts; unticked, eric.dubois alone — `list.spec.ts` (#409)
- [x] LIST-28 (P3) Groups listed, Group type = Shared mailbox: sales-team, not all-staff, engineering nor backend-guild — `list.spec.ts` (#409)
- [x] EXPORT-01 (P1) Engineering, Department path: **Export all (N)**, _Columns shown_, writes every row whatever the page size under the list's headings (French ones in French), frank as Disabled, no DN — `export.spec.ts` (#415)
- [x] EXPORT-02 (P1) 27 accounts on 25-row pages: Export all holds the 27, Export selection the same headings and values — `export.spec.ts` (#415)
- [x] EXPORT-03 (P1) _All fields_ adds Phone, Title and Mailbox size, no technical name, and Import Users matches the file without manual mapping — `export.spec.ts` (#415)

## Search of the header

Not in the plan (#414). The entries found are the test's own, in its tenant's organization or in Human Resources.

- [x] SEARCH-01 (P1) Admin types in **Search the directory**: an account (name and address), a group and an organization (name and path) are listed under People, Groups and Organizations, and each opens its card — `search.spec.ts`
- [x] SEARCH-02 (P1) A tenant's local administrator does not find an account of Human Resources sharing the name of one of theirs; admin finds both — `search.spec.ts`
- [x] SEARCH-03 (P2) The keyboard: `/` focuses the box, the arrows walk the matches (`aria-activedescendant`), Escape closes and gives the focus back, ArrowDown opens again, Enter opens the match reached — `search.spec.ts`

## User accounts

- [x] USER-01 (P1) Account card: the full name as heading, the identifier and address under it, details grouped under headings, empty fields folded, the mailbox size rounded, Rename…, Hand over and Delete in a More menu worked from the keyboard (#133, #410), its Groups each with its type (#129) — `users.spec.ts`
- [x] USER-02 (P1) Create an account through the form — `users.spec.ts`
- [x] USER-03 (P2) Form validation before sending — `users.spec.ts`
- [x] USER-04 (P2) Server rules: unique address and allowed domain — `users.spec.ts` (each said under _Email_ in the console's words, the field invalid and focused, the toast pointing there; the taken address also in French)
- [x] USER-05 (P1) Edit an account — `users.spec.ts` (also the address: an address or alias another account holds and a foreign domain refused on edit, under _Email_, a new one saved and searched, the identifier kept)
- [x] USER-06 (P1) Department field searches the tree — `users.spec.ts`
- [x] USER-07 (P2) Account-pointer fields are search boxes (Delegates) — `users.spec.ts`
- [x] USER-08 (P1) Change an account's state — `users.spec.ts` (also as a local administrator, on an account of their branch)
- [x] USER-09 (P1) Reset password: generated and typed — `users.spec.ts` (typed, also as a local administrator; the button reads Reset password, #131)
- [x] USER-10 (P2) Delete an account — `users.spec.ts` (the confirmation names the person by full name, email and department and the groups they leave, starts on Cancel, Escape cancels, its tip opens Change state with Disabled picked, #131; also as a local administrator; the account leaves the groups it owns and belongs to; its organizations' Local administrators and Managers and its accounts' Delegates, #101)
- [x] USER-11 (P2) Move an account between two organizations of one's scope — `users.spec.ts`
- [x] USER-12 (P2) Local administrator creates an account in their branch only — `users.spec.ts`
- [x] USER-13 (P3) An entry's DN with a Copy button, folded under Technical details (#133) — `users.spec.ts`
- [x] USER-14 (P3) A date reads as a date in the interface language — `users.spec.ts` (also from Pacific/Honolulu)
- [x] USER-15 (P2) The creation form writes the full name, completes the domain after "@" and folds the optional fields, opening them on a refused value — `users.spec.ts` (#105; v0.8.0 to v0.10.0, after the plan's audit; the domains offered are those the department and the organizations above it link)
- [x] USER-16 (P2) An account's Groups, each with its type: Add to a group… joins groups chosen by search, by click or Enter, the arrows walking the suggestions, the × takes the account out of one in one click, with the keyboard too; a local administrator is offered, and gets a × on, the groups of their branch only — `users.spec.ts` (#129; not in the plan; on groups of the test's own, in Sales and Engineering, and as a `tenant` rather than sophie.martin)
- [x] USER-18 (P3) The New user form offers the account's State, Active by default with its help line: a Disabled account is created Disabled, the state in the creation request, no state call — `users.spec.ts` (#418)
- [x] USER-19 (P2) Rename… an account: the card opens at the new identifier, its groups kept, the new identifier signs in — `rename.spec.ts` (#410; not in the plan; on an account of the test's own)
- [x] USER-20 (P2) Rename… to a taken identifier (alice) is refused under the field, nothing changed — `rename.spec.ts` (#410)
- [x] USER-21 (P3) An account's _Services_ (#420) are not on the card of a server that advertises no `accountServices`, as the QA stack, which runs no Twake service — `users.spec.ts` (skipped on a server telling them; the rows, the states and _Set up again_ are covered by the unit tests)

## Groups

- [x] GROUP-01 (P2) Group card and members — `groups.spec.ts`
- [x] GROUP-02 (P2) Create a group — `groups.spec.ts`
- [x] GROUP-03 (P2) Add and remove members — `groups.spec.ts` (one search takes several members, the list staying after a choice)
- [x] GROUP-04 (P2) Edit and delete a group — `groups.spec.ts` (the confirmation says the members stay, #131)
- [x] GROUP-05 (P3) Local administrator's groups — `groups.spec.ts`
- [x] GROUP-06 (P2) Owners: chosen by search, saved, named on the card — `groups.spec.ts`
- [x] GROUP-07 (P2) Unknown member: refused by name, external address — `groups.spec.ts` (follows `features.externalUsersInGroups` of `/api/v1/config`)
- [x] GROUP-08 (P3) Shared mailbox's member search — `groups.spec.ts` (follows `features.james`)
- [x] GROUP-09 (P2) Members added and removed from the group card — `groups.spec.ts`
- [x] GROUP-14 (P2) Members table and Export members — `groups.spec.ts` (name, identifier, email, state, the Group tag of a nested group, the CSV, #416)
- [x] GROUP-15 (P3) The members table pages like the lists — `groups.spec.ts` (#416)
- [x] GROUP-16 (P2) A delegated group's reader exports the members they see — `groups.spec.ts` (sophie.martin, all-staff, #416)
- [x] GROUP-17 (P2) Rename… a group: members and owners unchanged, its members' cards list it by its new name — `rename.spec.ts` (#410)
- [x] RULE-01 (P2) A local administrator keeps a group from a rule on their organization: Check counts and names the accounts, the card says the rule (Department and Status) and offers no hand edit, an account of the organization activated afterwards through the API joins it and leaves once disabled — `rule-groups.spec.ts` (#428)
- [x] RULE-02 (P2) A rule naming no organization is refused to a local administrator, said under the rule — `rule-groups.spec.ts` (#428)
- [x] RULE-03 (P2) A rule group turned back into a group chosen by hand keeps its members, which take the × again — `rule-groups.spec.ts` (#428)
- [x] RULE-04 (P2) The condition the server refuses is highlighted and focused, on Check and on Save — `rule-groups.spec.ts` (#428)
- [x] RULE-05 (P2) An account's card shows its rule group without ×, said _Member through its rule_, and _Add to a group…_ does not offer it to an account the rule leaves out, a group chosen by hand offered — `rule-groups.spec.ts` (#454)

## Organizations

- [x] ORG-01 (P1) Browse the tree and open a card — `organizations.spec.ts` (the Sales card lists People (1) and Groups (1) in tables, with name, email, position or group type, and status, #128; opened from the keyboard, an arrow keeps the focus and says its new state, #208)
- [x] ORG-02 (P1) Tree filter types forwards — `organizations.spec.ts` (from two letters the filter lists paths from the whole tree, #132; the filter is named "Filter organizations", #211)
- [x] ORG-03 (P2) Create a sub-organization — `organizations.spec.ts`
- [x] ORG-04 (P2) Edit an organization: managers, local administrators, mail domains — `organizations.spec.ts` (Mail domains is a typed search since v0.8.0, no longer a select; the new administrator's banner is checked at once, without the 5 min cache wait)
- [x] ORG-05 (P2) Delete an organization — `organizations.spec.ts` (confirmed in the console's dialog, in French too, #131)
- [x] ORG-06 (P2) Local administrator and organizations — `organizations.spec.ts`
- [x] ORG-07 (P3) Department path link from an entry opens the tree — `organizations.spec.ts`
- [x] ORG-08 (P2) Tree keeps its state after a write, and a typed address opens it down — `organizations.spec.ts`
- [x] ORG-09 (P3) Organization card counts the attached entries it does not list — `organizations.spec.ts` (accounts written to the directory rather than imported; the singular with 51; the notice under the People table, headed People (50+), #128)
- [x] ORG-10 (P1) Filter finds an organization under a closed branch, selecting a row opens it, its "+" stays shown, and the card's New organization here creates under it — `organizations.spec.ts` (#132)
- [x] ORG-11 (P2) A local administrator's filter finds only their branch's organizations — `organizations.spec.ts` (#132)
- [x] ORG-12 (P1) The card's People and Groups rows open the entry's card (click, Enter, Back returns), New user here shows where the caller creates (sophie.martin on Sales / France, not alice), and creates with the department set, the new account joining the table without a reload — `organizations.spec.ts` (#128; the tables are named by their headings, count included, #218)
- [x] ORG-13 (P2) Move… an organization under another: the tree shows it there, selected, and its people's Department path follows — `rename.spec.ts` (#410; within the test's `tenant` rather than Sales and Engineering, which the scope cases read whole)
- [x] ORG-14 (P2) A local administrator has no Move on their own organization, and moves a sub-organization only among theirs, not into itself, below it nor where it is — `rename.spec.ts` (#410; as a `tenant` rather than sophie.martin)
- [x] ORG-15 (P3) The root organization has no Move — `rename.spec.ts` (#410)

## Transit: hand over and claim

- [x] TRANSIT-01 (P1) Hand an account over to transit — `transit.spec.ts` (the confirmation names the person and the organization they leave, #131; the toast names it too, the banner link counts what waits, and the Transit card offers the local administrator neither Edit nor Delete, #127)
- [x] TRANSIT-02 (P1) Claim an entry into one's own organization — `transit.spec.ts` (the button reads Claim into {organization}, the organization alone, and follows the select, #131)
- [x] TRANSIT-03 (P3) Admin sees full actions on an entry in transit, Rename… included (#410) — `transit.spec.ts` (and keeps Edit and Delete on the Transit card, #127)
- [x] TRANSIT-04 (P2) Hand over and claim a group — `transit.spec.ts` (the toast names the organization it leaves, #127)
- [x] TRANSIT-05 (P3) Account with no rights to claim into — `transit.spec.ts`
- [x] TRANSIT-06 (P1) The Overview lists what waits in transit with Claim… on each row, first among its sections, and a claim from there takes the entry off the list without a reload — `transit.spec.ts` (the exact count and the absence of the section with Transit empty are unit-tested: other tests put entries in transit in parallel, #127)
- [x] TRANSIT-08 (P1) Hand an account over to an organization, with a note — `transit.spec.ts` (To offers Any administrator (Transit) by default and a search of the organizations; the toast names the organization, LDAP holds the address and the note, the card says For {organization} and the note, #421; sent by admin, a local administrator's case being TRANSIT-10)
- [x] TRANSIT-09 (P1) An entry handed over to Engineering: eric.dubois sees it For Engineering with the note, first on the Overview and counted in Transit (N), and Claim… chooses Engineering first; sophie.martin lists it but neither counts nor claims it; claimed, it loses the address and the note — `transit.spec.ts` (claimed by admin into an organization of the test's own: SCOPE-02 reads Engineering whole, #421)
- [x] TRANSIT-10 (P1) A local administrator addresses a hand-over to an organization they do not read: To finds Engineering through the server's addressee search, and LDAP holds the address — `transit.spec.ts` (the stack names the whole tree in `DM_AUTHZ_TRANSIT_TARGET_BASES`, linagora/ldap-rest#906; so the tree search of a deployment naming no base, an empty `targetBases`, is covered by the unit tests only)

## Deleted items

- [x] TRASH-01 (P1) A deleted account is restored with its groups, from Deleted items — `trash.spec.ts` (the delete question says it can be restored; skipped without a trash, #423)
- [x] TRASH-02 (P2) A deleted account is deleted for good — `trash.spec.ts`
- [x] TRASH-03 (P2) An address a deleted account holds is said to be kept in Deleted items, to whoever may restore or purge it — `trash.spec.ts` (linagora/ldap-rest#942)

## Who administers what

- [x] ADMINS-01 (P1) As admin, the sidebar's Administrators lists who holds a role on which organization (Sophie Martin on Sales, Eric Dubois on Engineering, Henry the helpdesk and Iris a reader of Human Resources), all-staff under Delegated groups with Sales and Engineering; the filter narrows the rows and Export (N) writes those shown — `administrators.spec.ts` (#413, linagora/ldap-rest#920)
- [x] ADMINS-02 (P1) As sophie.martin, then eric.dubois, Administrators lists the holders of their own branch only, neither the other's nor admin's — `administrators.spec.ts`
- [x] ADMINS-03 (P2) A holder whose account is disabled stands out as "Account not active" — `administrators.spec.ts` (on an organization of the test's own)
- [x] ADMINS-04 (P1) Who administers this, folded on alice's card: as admin, Sales (Sophie Martin) then the top (Ada Admin), and the caller's own rights; as sophie.martin, Sales only, what lies above said without names — `administrators.spec.ts` (#422)
- [x] ADMINS-05 (P2) As eric.dubois, all-staff's card says who manages its members: Eric Dubois from Engineering, no administrator he can see from Sales (not his to read), never admin, named only above both — `administrators.spec.ts`

## History

- [x] HISTORY-01 (P1) An edit by a local administrator on an account of their branch is on the card's History, opened, with the old and new values, by them and in their organization, and on the History page filtered by _Changed by_, linked to the card — `history.spec.ts` (the tenant stands for sophie.martin; the stack stores the History in its PostgreSQL, skipped without it, #419)
- [x] HISTORY-02 (P1) a local administrator's History lists their branches' changes only: admin changes an account in the tenant's branch and one in another; the tenant's administrator lists the first and not the second, eric.dubois neither and only Engineering's — `history.spec.ts`
- [x] HISTORY-03 (P2) A password reset is recorded as _Password: changed (the value is not recorded)_, the password nowhere — `history.spec.ts`
- [x] HISTORY-04 (P2) _Export CSV_ saves the records the filters keep, `history-<date>.csv`, the change line in its Details — `history.spec.ts`

## Scheduled disables and deletions

- [x] LIFE-01 (P1) A Disable date set to tomorrow on an account's form (refused in the past, as the deletion date) is said on its card, "Will be disabled on …", and listed under the Overview's Upcoming, To be disabled, its name leading to the card — `lifecycle.spec.ts` (the stack loads ldap-rest's `lifecycleSchedule` with its task on, hourly, its first run an hour after start-up; the console shows nothing of a task off, #427)
- [x] LIFE-02 (P1) Upcoming's Postpone… moves a disable date, from today onwards, and Cancel takes a deletion date off the account; the directory holds what the console says — `lifecycle.spec.ts` (judged by the organization the list carries for each account, linagora/ldap-rest#909)
- [x] LIFE-03 (P2) A local administrator's Upcoming lists the accounts of their branches only, with Postpone… and Cancel; eric.dubois's lists neither the tenant's account nor one of Human Resources — `lifecycle.spec.ts` (the tenant stands for eric.dubois: SCOPE-02 reads Engineering whole)

## Password policies applied, locked accounts and expiring passwords

The seed holds two policies no seeded account holds: `lockout` (five failed sign-ins lock an account for an hour) and `short-expiry` (a password lasts a week); `DM_PPOLICY_WARN_DAYS` is 14. The tests give them to accounts of their own, locked through failed sign-ins on Dex.

- [x] PWLIST-01 (P1) An account's form offers Password policy, the default policy once and first ("Default policy (<the seeded default's name>)", chosen for an account naming none); saving with a policy writes `pwdPolicySubentry` and the card says "Password policy: …"; choosing the default policy again takes it off — `password-lists.spec.ts` (#426)
- [x] PWLIST-02 (P1) Apply a password policy… on two accounts selected applies it to each, "Policy … applied to 2 accounts" — `password-lists.spec.ts`
- [x] PWLIST-03 (P1) After five failed sign-ins on Dex, an account whose policy locks out is listed under the Overview's Locked accounts, with its organization, its failures and Unlock; its name leads to the card, which says the lock, and Unlock on its row takes it off the list — `password-lists.spec.ts` (linagora/ldap-rest#911)
- [x] PWLIST-04 (P1) An account whose policy expires passwords after a week is listed under Passwords expiring soon (within the server's 14 days), and its card says "Password expires on …"; the password set again as root must carry `pwdChangedTime` — `password-lists.spec.ts`
- [x] PWLIST-05 (P2) The tenant's local administrator lists the accounts of their organization only, one locked and one expiring; the reader of Human Resources sees neither list; the helpdesk of Human Resources lists those of Human Resources, each with its action, and not the tenant's — `password-lists.spec.ts` (the tenant stands for eric.dubois: SCOPE-02 reads Engineering whole)

## CSV import

- [x] IMPORT-01 (P2) Import panel and empty template — `import.spec.ts`
- [x] IMPORT-02 (P2) Column matching — `import.spec.ts`
- [x] IMPORT-03 (P1) Check and import valid rows — `import.spec.ts` (the result names each created account, linked to its card; once closed, the list shows them as "Just imported (2)" until Back to search; each step moves the focus to what it says: the rows read, the review summary, the result, #213)
- [x] IMPORT-04 (P2) Rows with errors and refused rows — `import.spec.ts` (a repeated address reads "is already on line N", the plan's "repeats line N" predates it; the address the server refuses is said in the console's words, on screen and in the refused rows file)
- [x] IMPORT-05 (P2) Import respects the scope — `import.spec.ts`
- [x] IMPORT-06 (P3) Stop an import — `import.spec.ts` (150 rows)

## Global reference data: password policies and mail domains

Not in the plan (audit of 2026-10-18), which predates them (#106). The stack configures them as a
deployment should: `DM_PPOLICY_BASE` and `DM_PPOLICY_DEFAULT_DN` (the seed's
`cn=default,ou=policies`, also slapd's `olcPPolicyDefault`), `DM_AUTHZ_GLOBAL_BRANCHES` on the
policies and `DM_AUTHZ_GLOBAL_WRITE_BRANCHES` on the mail domains: admin manages them, the local
administrators do not.

- [x] POLICY-01 (P2) Only the global administrators see the password policies; the default one cannot be deleted — `policies.spec.ts` (the policies API answers 403 to a local administrator, whose page load no longer asks for them: the scope says it, #138)
- [x] POLICY-02 (P1) Create, edit and delete a policy: durations sent in seconds, an emptied field removes its attribute, and only the settings the directory defines are offered (no Maximum length on OpenLDAP 2.4, offered on 2.6, #118); Cancel on the deletion's confirmation gives the form back — `policies.spec.ts`
- [x] POLICY-03 (P2) A policy accounts use is not deleted — `policies.spec.ts` (that it holds their passwords cannot be checked: ldap-rest binds as the rootdn, which ppolicy exempts)
- [x] POLICY-04 (P2) A name already taken is said under Name, not in a toast — `policies.spec.ts` (#176)
- [x] POLICY-05 (P1) A keyboard user opens a policy: its name is a button, Enter and Space open the panel, which stays open, Escape and Cancel give the focus back to it; the mouse opens from anywhere on the row — `policies.spec.ts` (#207)
- [x] DOMAIN-01 (P2) A global administrator adds a mail domain, offered after "@" at once, and deletes it — `domains.spec.ts` (named `*.test`, which LIST-08 and USER-15 ignore)
- [x] DOMAIN-02 (P2) A local administrator reads the mail domains and changes none — `domains.spec.ts`

## Messages and error handling

- [x] MSG-01 (P2) Server refusal shown as a red toast with the reason — `messages.spec.ts`
- [x] MSG-02 (P3) Session ended elsewhere — `messages.spec.ts`
- [x] MSG-03 (P3) A failure the console did not wait for shows as a toast, the page stays usable — `messages.spec.ts`

## Security

- [x] SEC-01 (P1) The page is served under a strict Content-Security-Policy, and every view keeps to it — `security.spec.ts`
- [x] SEC-02 (P1) A directory value written as markup is shown as text, on the card, in the list and in the organization's table, and runs nowhere — `security.spec.ts`

## Accessibility

The views and panels below, scanned by axe-core against WCAG 2.2 AA (`support/a11y.ts`), as the global administrator and as a local one, in English and in French (Mongolian is not scanned; the catalogue changes no markup) — `a11y.spec.ts`. The scan waits for the page to settle (`aria-busy`), then judges what is there at that moment: a section filled late (the overview's transit count) or a hover tint under the mouse is covered only when the run meets it. The claim and hand-over dialogs are not scanned yet (they need an entry in transit). A view with a defect on file is marked `knownIssue` until it is fixed; a new defect fails the run.

- [x] A11Y-01 (P1) Overview
- [x] A11Y-02 (P1) Users list
- [x] A11Y-03 (P1) A user's card
- [x] A11Y-04 (P1) The create-user panel
- [x] A11Y-05 (P1) Groups list
- [x] A11Y-06 (P1) A group's card
- [x] A11Y-07 (P1) Organizations with a card open
- [x] A11Y-08 (P1) The CSV import panel
- [x] A11Y-09 (P1) Password policies with the form open (global administrator)
- [x] A11Y-10 (P1) The edit panel of a user
- [x] A11Y-11 (P1) The reset password dialog
- [x] A11Y-12 (P2) The delete confirmation
- [x] A11Y-13 (P2) The Add to a group dialog
- [x] A11Y-14 (P2) The change of state
- [x] A11Y-15 (P1) The CSV import with its columns matched, then checked (one row in error)
- [x] A11Y-16 (P1) Deleted items, its Restore and Delete for good questions, and the choice of an organization to restore into (global administrator; skipped without a trash, #423)

With `E2E_A11Y_EVERYWHERE=1`, every scenario scans each state its page objects reach (`support/a11y.ts`, `scanHere`), off by default (#226, step 4).
