Managing user accounts
======================

The :guilabel:`Users` entry of the sidebar opens the list of the accounts in
one’s scope (see :doc:`lists` for searching and selecting).

Creating an account
-------------------

#. In the users list, click :guilabel:`New user` (the same button is on the
   overview).
#. Fill in the form, which opens in the side panel (see
   :ref:`filling-in-a-form`).
#. Click :guilabel:`Create`.

The console then shows the new account’s card.

An account that must not be usable yet (a hire who starts next month, a
contractor) is created in the state it will have until then: choose
:guilabel:`Disabled` in :guilabel:`Status` before :guilabel:`Create`: the
account is created in that state, never :guilabel:`Active` in between. The
field offers the states the
deployment's schema declares (:guilabel:`Active`, :guilabel:`Disabled`,
:guilabel:`No access`, :guilabel:`To delete`) and is absent where the schema
declares none.

To create many accounts at once, see :doc:`import`.

The fields of an account
~~~~~~~~~~~~~~~~~~~~~~~~

With the default Twake schemas:

.. list-table::
   :header-rows: 1
   :widths: 32 68

   * - Field
     - Notes
   * - :guilabel:`Employee ID` \*
     - The employee’s number. Unique in the directory, except for the
       value ``UNIT``, kept for non-personal accounts. The :guilabel:`?`
       next to the field says so in the form.
   * - :guilabel:`Department` \*
     - The organization the account is attached to. It decides who
       administers the account, and the :guilabel:`Department path` that
       follows from it.
   * - :guilabel:`Last name` \*, :guilabel:`First name` \*,
       :guilabel:`Full name` \*
     - The full name is the one applications show (lists, mail…). It is
       written from the first and last names as they are typed, until it is
       written otherwise; emptied, it follows them again. Whether the first
       name or the last comes first is the deployment’s choice.
   * - :guilabel:`Common name`
     - Technical name of the entry; optional. On a new account it follows
       the full name, until it is written otherwise: the members of a
       group are found by it.
   * - :guilabel:`Title`, :guilabel:`Position`
     - Picked from the matching reference data.
   * - :guilabel:`Comment`
     - Free text.
   * - :guilabel:`Email` \*
     - The main address. See :ref:`email-address`.
   * - :guilabel:`Email aliases`
     - Further addresses delivered to the same mailbox.
   * - :guilabel:`Phone`, :guilabel:`Mobile`, :guilabel:`Address`,
       :guilabel:`Zip code`, :guilabel:`Locality`
     - Contact details.
   * - :guilabel:`Password`
     - The initial password. It is never shown again. Left empty, one is
       generated once the account is created and shown in the panel, with
       :guilabel:`Copy`, before the account's card opens; it cannot be read
       again afterwards (see :ref:`reset-password`). A typed password must
       satisfy the directory's password policy: see
       :ref:`password-rules`.
   * - :guilabel:`Password reset required`
     - :guilabel:`Yes` makes the user change their password at their next
       sign-in. A generated password is to be changed unless this says
       :guilabel:`No`.
   * - :guilabel:`Status`
     - The state the account is created in, :guilabel:`Active` unless
       another is chosen, with the line saying what the chosen state is for
       (see `Creating an account`_). Shown on a new account only: an
       existing one is moved with :guilabel:`Change state…`.
   * - :guilabel:`Deletion date`
     - The date the account is due to be deleted; not earlier than today.
       Where the deployment schedules deletions, the server deletes the
       account that day (see :ref:`scheduled-lifecycle`).
   * - *Mailbox Settings* section: :guilabel:`Mailbox size`,
       :guilabel:`Delegates`
     - Mailbox settings. The size is written like ``5GB`` or ``500MB``.
       Delegates are accounts allowed into the mailbox. The
       :guilabel:`Other mailboxes` field is hidden by default (see the
       note below).

Filled automatically, and shown on the card only:

- the :guilabel:`Identifier`, derived from the email address (the part before
  ``@``, in lower case, with a suffix when it is already taken). It is the
  sign-in name; the form does not change it, :guilabel:`Rename…` does (see
  :ref:`renaming-an-account`). The form shows it under the
  :guilabel:`Email` field as soon as the address is complete;
- the :guilabel:`Department path`;
- the :guilabel:`Groups` the account belongs to, each with its type: read
  from ``memberOf`` when the directory maintains it (OpenLDAP's ``memberof``
  overlay), otherwise searched among the groups whose ``member`` holds the
  account's DN. :guilabel:`Add to a group…` and
  the × after each group change them from the card (see
  :doc:`groups`).

.. note::

   :guilabel:`Other mailboxes` and :guilabel:`Delivery mode` have no effect
   in a Twake deployment, so the console hides them by default. They appear
   only when the administrator of the console empties or changes
   ``DM_CONSOLE_HIDDEN_ATTRIBUTES``.

.. _email-address:

Email address
~~~~~~~~~~~~~

The server checks two rules each time an entry is saved:

- **the address is unique**: it must be neither the address nor an alias of
  another account or of a group;
- **the domain is allowed**: it must be one of the :guilabel:`Mail domains` of
  the department the entry is attached to, or of one of its parent
  organizations. An account’s address must use one of those domains exactly;
  a group’s address may also use a subdomain of one
  (``all@lists.example.org`` under ``example.org``). When no organization
  declares a domain, every domain is accepted.

Once you type ``@`` in an address or an alias, the form lists the domains
allowed for the entry's department (and, for a group, the directory's
subdomains of those). The first one is selected: :kbd:`Enter` completes
the address with it, :kbd:`↓` and :kbd:`↑` choose another, :kbd:`Esc` closes
the list. Typing the address whole works as before.

Once created, a message names the account.

A refusal shows with the server’s message; the form stays open for the
correction.

Editing an account
------------------

Open the account’s card, click :guilabel:`Edit`, change the fields, then
:guilabel:`Save`. The administrators who manage the password policies also
find :guilabel:`Password policy` there (see :ref:`apply-policy`).

.. tip::

   **Moving an account to another department.** Between two organizations of
   one’s scope, change its :guilabel:`Department` field, or see
   :ref:`moving-accounts` for several accounts at once. Towards an
   organization one does not manage, go through the transit organization (see
   :doc:`transit`).

An account’s services
---------------------

Where the server provisions Twake services, the account’s card holds a
folded :guilabel:`Services` section, read when opened: one row for each
service the account is meant to have, :guilabel:`Mail`,
:guilabel:`Calendar` and :guilabel:`Workplace`, each :guilabel:`Ready`,
:guilabel:`Being set up`, :guilabel:`Not set up` or :guilabel:`Error` with the
server’s reason, and the address of the account’s Workplace instance once it
is ready. Whoever may edit the account finds :guilabel:`Set up again` on a
service that is not ready: the server does that service’s part of the
account’s creation again, and the row shows the state it answers. Nothing
is followed meanwhile: open the card again to see a service that was being
set up.

The section comes with ldap-rest’s ``core/twake/james`` (mail),
``core/twake/calendar`` and ``core/twake/instances`` (Workplace), each
bringing its service; a server with none of them shows no section.

.. _moving-accounts:

Moving several accounts to another organization
-----------------------------------------------

When a team moves under another department, its accounts move together:

#. In the users list, select the accounts (see :doc:`lists`).
#. Click :guilabel:`Move to…` in the action bar.
#. Under :guilabel:`Into the organization`, choose where they go: the
   organizations you administer are offered, as for :guilabel:`Claim…`
   (over a very large tree, type a few characters of the organization’s
   name or path and choose it).
#. Click :guilabel:`Move N entries`.

The accounts move one after the other, the panel counting them. A message
says how many moved, :guilabel:`2 entries moved to Human Resources`, and the
list is read again, each account with its new :guilabel:`Department path`.
The accounts the server refused are listed by identifier, with the reason.

Selected accounts you do not administer are left out, and so are those
waiting in transit, even for a global administrator: they are claimed (see
:doc:`transit`), which offers the organization they are handed over to and
shows the note left with them. The panel says how many were left out.

The move changes the account’s :guilabel:`Department` as the form does: its
groups, its position and its roles stay as they are. Towards an
organization you do not manage, hand the accounts over instead (see
:doc:`transit`). A helpdesk or a reader is not offered :guilabel:`Move to…`.

.. _renaming-an-account:

Renaming an account
-------------------

When an identifier was mistyped, or a person changes name and their
sign-in name must follow:

#. Open the account’s card and click :guilabel:`More`, then
   :guilabel:`Rename…`.
#. Type the :guilabel:`New identifier`: the field starts with the current
   one, said again under it (:guilabel:`Today: <identifier>`), and holds to
   the rule of the creation form.
#. Click :guilabel:`Rename`.

The card opens at the new identifier, and a message says
:guilabel:`<old> is now <new>`. The person signs in with the new
identifier from then on. Their groups, the groups they own, the
delegations naming them and their department stay as they are: the server
points them at the new name before it answers, when it loads
``core/ldap/enterpriseRules``, as the image does; without it, the account
is renamed and what named it keeps the former name. The email address is
not changed: edit it with :guilabel:`Edit` if it must follow.

An identifier already taken is refused under the field
(:guilabel:`alice is already taken`) and nothing changes; so is any other
refusal of the server, the panel staying open for a correction.

When the server renamed the account but could not update every entry
naming it, the panel says so: :guilabel:`Retry` sends the same request,
which finishes the update; :guilabel:`Close` leaves it for later, the card
opening at the new identifier.

:guilabel:`Rename…` is offered to whoever may both edit and delete the
account, as the server judges a rename where the account stays: not to a
helpdesk or a reader, nor on your own account.

Changing an account’s status
----------------------------

On the card, :guilabel:`Change state…` opens a panel that shows the
account's current state and offers the others, each with a line saying what
it is for:

.. list-table::
   :header-rows: 1
   :widths: 25 75

   * - State
     - Use
   * - :guilabel:`Active`
     - The normal state of an account in use.
   * - :guilabel:`Disabled`
     - A suspended account, during a long absence for instance.
   * - :guilabel:`No access`
     - An account kept in the directory but with no access to the services.
   * - :guilabel:`To delete`
     - An account marked for deletion.

When a state's entry in :guilabel:`Account states` has a description, the
panel shows that description instead.

Nothing is written until the button naming the choice is pressed:
:guilabel:`Enable`, :guilabel:`Disable`, :guilabel:`Remove access` or
:guilabel:`Mark for deletion`. :guilabel:`Cancel`, × and :kbd:`Escape` leave
the account as it was. A message then names the account and its new state,
for instance "Ada Lovelace is now Disabled". The change is undone by choosing
the former state again.

The states bear the same names in the panel, on the card's
:guilabel:`Status` field, in the lists and in :guilabel:`Account states`.

.. note::

   What each state actually does (sign-in refused, mailbox kept or not,
   automatic deletion…) depends on the services connected to the directory
   and on their configuration. Ask the operations team.

.. _scheduled-lifecycle:

Scheduling a disable or a deletion
----------------------------------

Where the deployment turns it on, the server acts on an account's dates by
itself, and the console shows what follows only then: it disables the account on its **disable date** and deletes it on
its **deletion date** (moved to :doc:`deleted-items` when the deployment
keeps them), each counted in UTC days. The disable date needs a field of the
deployment's own, :guilabel:`Disable date` in the examples here; both take a
date from today onwards, set from :guilabel:`Edit`, a CSV import (see
:doc:`import`) or the overview.

- The account's card says :guilabel:`Will be disabled on <date>` and
  :guilabel:`Will be deleted on <date>` under its name, for a date still to
  come.
- The overview's :guilabel:`Upcoming` lists, in :guilabel:`To be disabled (N)`
  and :guilabel:`To be deleted (N)`, the accounts of your organizations
  whose date falls within the next 30 days, soonest first; the name opens the
  card. When the server lists only part of them, the count ends with ``+``
  and a line says so. :guilabel:`Nothing is scheduled in your branches` says
  there is none.
- On a row, :guilabel:`Postpone…` asks for a :guilabel:`New date`, from
  today onwards, and writes it; :guilabel:`Cancel` takes the date off the
  account, without asking: the server will then neither disable nor delete
  it, and the date can be set again from :guilabel:`Edit`. Both are offered
  to whoever may change the account, not to a helpdesk or a reader.

Where the deployment declares it, a reminder field says how long before
either date the server announces it: :guilabel:`Deployment default` (the
delays the deployment set, none by default), :guilabel:`No reminder`, or
7, 14 or 30 days before; the card says the same. Neither the console nor the server sends mail: a
reminder is an event, which a service connected to the directory (Twake
Mail, a notification service) may turn into a message. Ask the operations
team who is told, and how.

.. _reset-password:

Resetting a password
--------------------

The helpdesk of the account’s organization may do it too, as well as lift a
lock and change the state (see :doc:`scope`).

#. On the account’s card, click :guilabel:`Reset password`.
#. Either:

   - **leave the field empty** to have the server **generate** a password;
   - or type one in :guilabel:`Set a password`.

#. Leave :guilabel:`Require a change at next sign-in` checked (recommended)
   unless there is a reason not to.
   The console marks the account in the directory (``pwdReset``); whether
   the user is asked for a new password depends on the password policy and
   the identity provider (see :ref:`force-change`).
#. Click :guilabel:`Reset password`.

A generated password is shown **only once**, in the same panel, now titled
:guilabel:`New password — <identifier>`. Click :guilabel:`Copy` beside it,
or select it by hand, and pass it on to the user through a safe channel. It
stays until :guilabel:`Done`, :guilabel:`×` or :kbd:`Escape`; closing it
without having clicked :guilabel:`Copy` first asks
:guilabel:`Close without copying the password?`, answered with
:guilabel:`Close` or :guilabel:`Back`. A typed password ends with the message
:guilabel:`Password changed` instead.

.. _force-change:

Who asks for the change at next sign-in
---------------------------------------

:guilabel:`Require a change at next sign-in` sets ``pwdReset`` on the
account. The user is asked for a new password only when both hold:

- the account's password policy requires it: :guilabel:`Change required
  after a reset` (``pwdMustChange``) under :guilabel:`Changes` (see
  :doc:`password-policies`). Without it the directory ignores ``pwdReset``;
- the identity provider reads the password policy control the directory
  answers the sign-in with. LemonLDAP::NG does once its LDAP password policy
  control is enabled; Dex does not, and signs the user in as usual.

Otherwise, give the user the password through a safe channel and ask them to
change it themselves.

.. _reset-passwords:

Resetting the passwords of several accounts
-------------------------------------------

After an import of accounts created without a password, at the start of a
school year, or when a batch of accounts must get new passwords after an
incident, the passwords are reset together:

#. In the users list, select the accounts (see :doc:`lists`). After a CSV
   import, the list shows :guilabel:`Just imported (N)`: select them there.
#. Click :guilabel:`Reset passwords…` in the action bar. The panel,
   :guilabel:`Reset the passwords of N accounts`, says that a new password is
   generated for each account and shown once.
#. Leave :guilabel:`Require a change at next sign-in` checked (recommended)
   unless there is a reason not to.
   The console marks the account in the directory (``pwdReset``); whether
   the user is asked for a new password depends on the password policy and
   the identity provider (see :ref:`force-change`).
#. Click :guilabel:`Reset N passwords`.

The accounts are reset one after the other, the panel counting them; the
server generates each password. The panel, now :guilabel:`New passwords`,
lists each account’s identifier, full name, email and new password, with:

- :guilabel:`Download as CSV`, which downloads ``passwords.csv``: one row per
  account, the columns ``uid``, ``displayName``, ``mail`` and ``password``
  (the attribute names, whatever the interface's language, for a mail merge
  or a script), UTF-8 with a byte-order mark. The password is written exactly as generated: a
  password starting with ``=``, ``+``, ``-`` or ``@`` is not prefixed with an
  apostrophe, as other cells are, since that would change it; a spreadsheet
  that reads such a cell as a formula shows an error in its place, while the
  file itself holds the right password;
- :guilabel:`Copy`, which copies the table with its headings, one line per
  account, the cells separated by tabs, a name starting with ``=``, ``+``,
  ``-`` or ``@`` prefixed with an apostrophe as in a file (where the browser refuses the clipboard, the table is
  selected, to copy by hand);
- the reminder :guilabel:`These passwords are shown once: keep them safe, and
  once handed out delete the file and clear them from the clipboard history.`

The passwords are shown **only once**. Closing the panel before they were
downloaded or copied asks :guilabel:`Close? The passwords will not be shown
again.`, answered with :guilabel:`Close` or :guilabel:`Back`. The accounts the
server refused are listed under the passwords, by identifier, with the reason;
the others are reset.

Selected accounts whose password you may not set are left out, and the panel
says how many: a local administrator resets the accounts of the organizations
they administer, the global administrator those waiting in transit too
(unlike :guilabel:`Move to…`), and the helpdesk of an organization those of the
organization it helps, for whom :guilabel:`Reset passwords…` is the one
action of the action bar. A reader is not offered it. Neither the console nor
the server sends the passwords by mail: hand them over through a safe channel.

.. _password-rules:

What a password must hold
-------------------------

The directory refuses a password its policy finds too weak. When the
deployment has written what its policy asks (``DM_CONSOLE_PASSWORD_RULES``),
the console says it under :guilabel:`Set a password` and under the new
account's :guilabel:`Password`, in the interface's language, for example:

   The password must be at least 12 characters long and contain at least 1
   special character, 1 uppercase letter, 1 lowercase letter, and 1 number.

A password refused all the same is said the same way:
:guilabel:`Password refused.` followed by those rules, in a message for
:guilabel:`Reset password`, under the :guilabel:`Password` field for a new
account, and against its line for an account of a CSV import (see
:doc:`import`). Without them, the message only says that the password
does not meet the password policy.

.. _unlock-account:

Unlocking an account
--------------------

When the password policy locks accounts out (see :doc:`password-policies`),
an account locked after too many failed sign-ins shows :guilabel:`Locked`
beside its name, and the time of the lock under it. The user cannot sign in,
even with the right password, until the lock ends or is lifted.

#. On the account’s card, click :guilabel:`Unlock`.

The message :guilabel:`<name> is unlocked and can sign in again.` confirms
it, and the card no longer shows the lock. :guilabel:`Unlock` is offered
wherever :guilabel:`Edit` is; the server lifts the lock only for the
administrators of the account's organization, and of the organizations above
it.

If the user no longer knows the password, reset it too (see
:ref:`reset-password`).

An account locked by an administrator or by a provisioning tool, rather than
after failed sign-ins, shows :guilabel:`Locked` and says so, with the time of
the lock when it has one, but no :guilabel:`Unlock`: it is lifted where it
was set. The directory does not record who locked an account; the console
takes a lock for one after failed sign-ins when the account still holds
failed sign-ins.

The overview lists the accounts of your organizations locked now after
failed sign-ins, under :guilabel:`Locked accounts (N)`, latest first, with
their email, organization, the time of the lock and the failed sign-ins;
:guilabel:`No account is locked` says there is none. The name opens the
card; :guilabel:`Unlock`, on the row, lifts the lock as the card's does,
when you may use it. It is shown to the administrators and the helpdesk of
the organizations, not to their readers, and lists only the accounts you
administer or help. An account disabled by an administrator, or whose lock
has run out, is not listed; one locked by a tool, holding no failed
sign-in, is listed without :guilabel:`Unlock`, as on its card. The server
reads 50 accounts at most, those you only read included: when more
matched, the count ends with ``+``, a line says so, and the accounts shown
are the first the server read, not the latest of all.

.. _password-expiry:

When a password expires
-----------------------

When the account's password policy sets how long a password lasts, the
card says :guilabel:`Password expires on <date>`, or
:guilabel:`Password expired`. The administrators who manage the policies
also read :guilabel:`Password policy: <name>`, the policy applied, the
default one included.

The overview lists, under :guilabel:`Passwords expiring soon (N)`, the
accounts of your organizations whose password expires within the warning
period the deployment set (14 days by default), soonest first, with their
email and organization; :guilabel:`No password expires in the next 14 days` says there is
none. A password expired already is not listed: its card says it. The name
opens the card; :guilabel:`Reset password`, on the row, opens the card's
panel, when you may use it. The server reads 50 accounts at most, as for
the locked ones, and gives the soonest of all. Neither the console
nor the server mails the user: a sign-in service reading the password policy
(LemonLDAP::NG, for instance) warns them before their password expires.

Deleting an account
-------------------

On the card, open :guilabel:`More` and click :guilabel:`Delete`. The
confirmation names the account by its full name, email and organization, to
tell two homonyms apart, and lists the groups it will be removed from. Click
:guilabel:`Delete <first name>` to delete it. To stop access without deleting,
follow :guilabel:`set the state to Disabled instead` in the same dialog: it
opens :guilabel:`Change state…` with :guilabel:`Disabled` picked, and deletes
nothing. Several accounts are deleted at once from the list (see
:doc:`lists`).

The account also leaves what named it: the organizations it managed or
administered, the mailboxes delegated to it, the groups and shared mailboxes
it owned. An account created again at the same address starts with none of
these rights.

.. warning::

   As far as the console is concerned, deletion is permanent. Depending on the
   deployment, the account may go to a trash branch of the directory, from
   which the operations team can restore it — this is not the default; a
   restored account has to be given its rights again. When in doubt, prefer the :guilabel:`Disabled` or :guilabel:`To delete` state.
