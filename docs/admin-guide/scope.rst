Global and local administrators
===============================

Where rights come from
----------------------

Administration rights are held by the organizations themselves: every
organization has a :guilabel:`Local administrators` field listing the accounts
allowed to manage it. An account appointed on an organization gets **read**,
**write** and **delete** rights on it, which extend:

- to all its sub-organizations, at every level;
- to every account and every group attached to them.

A **global administrator** is simply an account appointed on the root
organization of the tree: their rights then cover the whole directory.

.. code-block:: text

   Company                  ← global administrators
   ├── Head office
   ├── Human resources      ← local administrator: Ms Smith
   │   ├── Payroll          ← managed by Ms Smith too
   │   └── Recruitment      ← managed by Ms Smith too
   └── Production           ← outside Ms Smith’s scope

What a local administrator sees
-------------------------------

- **The organization tree** starts at their own organization, not at the root
  of the company. An administrator of several separate organizations sees the
  tree — and the :guilabel:`Department` lists of the forms — of only one of
  them; the others stay in the banner, and their entries in the lists.
- **The lists of accounts and groups** hold only the entries attached to
  their organizations. An entry attached elsewhere does not appear, and
  opening it through a direct link shows
  :guilabel:`This entry no longer exists`.
- **Reference data** can be read by every administrator (see
  :doc:`reference-data` for who changes it).
- They can **create** accounts and groups attached to their organizations,
  and sub-organizations under them. The :guilabel:`Department` field of a
  form offers only what is in their scope.
- An organization is judged on its **parent**: a local administrator edits
  and deletes the sub-organizations of their organization, but not the
  organization they are appointed on — that belongs to the administrators
  above it. Likewise, the root organization cannot be edited from the
  console, unless the server grants a branch above it.
- To hand an entry over to an organization they do not manage, they go
  through the transit organization (see :doc:`transit`).

The console does not offer what the scope forbids: no creation button without
the write right, no :guilabel:`Delete` button without the delete right. It
judges an organization as the server does, by its parent: the card of one’s
own organization offers no :guilabel:`Edit` nor :guilabel:`Delete`, and,
below the root, says that it is changed by the administrator above, while
:guilabel:`New organization here` stays. The server checks every operation
anyway, and the console shows the reason of what it refuses.

Reading the scope banner
------------------------

.. list-table::
   :header-rows: 1
   :widths: 40 60

   * - The banner shows
     - What it means
   * - :guilabel:`You administer` followed by one or more organizations
     - The usual case. Each organization is followed by the rights held on
       it; hovering its name shows its full path.
   * - :guilabel:`You are the helpdesk of` followed by one or more
       organizations
     - The account is the helpdesk of those organizations: it may set an
       account's password, lift a lock set after failed sign-ins and switch
       an account between :guilabel:`Active` and :guilabel:`Disabled`, and
       nothing else.
   * - :guilabel:`Read only` followed by one or more organizations
     - The account is a reader of those organizations: it reads and exports,
       and changes nothing.
   * - :guilabel:`You administer no branch`
     - The account is appointed on no organization. It can sign in but can
       do nothing: ask a global administrator.
   * - :guilabel:`Unrestricted access`
     - The server applies no per-organization restriction (a test instance,
       for instance). Every action is offered.
   * - :guilabel:`Your permissions are not described by the server — it checks each action`
     - Every action is offered, and the server accepts or refuses each one
       when it is performed.
   * - :guilabel:`Your permissions could not be read (…) — read-only until they can`
     - An error prevented reading the scope. As a precaution, the console
       offers no write action at all. Reload the page; if the message
       persists, contact the operations team.

Appointing a local administrator
--------------------------------

*This takes the right to change the organization, which is judged on its
parent: a global administrator, or the local administrator of a parent
organization.*

#. Open :guilabel:`Organizations` and select the organization in the tree.
#. Click :guilabel:`Edit`.
#. In the :guilabel:`Local administrators` field, type at least three
   characters of the account’s name or identifier, then pick the account from
   the list (with the mouse, or with the arrow keys and :kbd:`Enter`). Repeat
   to add more.
#. Click :guilabel:`Save`.

To remove an administrator, click the :guilabel:`×` next to their name in the
same field, then save.

.. important::

   The server caches rights for **five minutes**, and the console reads them
   when the page loads. A newly appointed — or removed — administrator may
   have to wait up to five minutes, then reload the page, before their
   rights change.

.. note::

   Global administrators are appointed on the root organization, which cannot
   be edited from the console: the operations team appoints them directly in
   the directory. Such an appointment gives the right to delete any entry of
   the directory.

Appointing a helpdesk or readers
--------------------------------

*This takes the right to change the organization, as for a local
administrator: a global administrator, or the local administrator of a parent
organization.*

#. Open :guilabel:`Organizations`, select the organization and click
   :guilabel:`Edit`.
#. In the :guilabel:`Helpdesk` field, or the :guilabel:`Readers` field, type
   at least three characters of the account’s name or identifier, then pick
   the account from the list. Repeat to add more.
#. Click :guilabel:`Save`.

These fields show only where the deployment turned the roles on.

The helpdesk sets a password, lifts a lock and switches an account between
:guilabel:`Active` and :guilabel:`Disabled`; it cannot edit, delete or create
anything. In the users list, it is offered :guilabel:`Reset passwords…` on a
selection, and no other action (see :ref:`reset-passwords`). A reader reads and exports, and is offered no action. The helpdesk
cannot act on its own account, nor on an account holding a role on an
organization it does not administer: the console then says *This account
holds a role on an organization you do not administer: only its
administrators can change it.*

The roles of an organization apply to its sub-organizations. Rights add up:
a role never lowers what an administrator holds, on that organization or
another. A helpdesk named only reader of a sub-organization is still its
helpdesk there: the banner lists it under :guilabel:`You are the helpdesk of`.

Who administers what
--------------------

*For whoever holds an organization: global and local administrators, the
helpdesk and readers. Each sees what they may read, and nothing above it.*

The :guilabel:`Administrators` page of the sidebar lists who holds a role on
which organization, the sub-organizations of each included:

- one row per account and organization, with the role it gives —
  :guilabel:`Administrator`, :guilabel:`Helpdesk` or :guilabel:`Reader`. Where
  the account holds a stronger role on an organization above, the row gives
  that one, and the role named on the organization itself, for instance
  :guilabel:`Administrator (named Reader here)`;
- an account that cannot sign in (disabled, closed or to be deleted) is marked
  :guilabel:`Account not active`: the role is still written on the
  organization, and should be handed to someone else;
- the box above the table filters by name, identifier, address or
  organization, the :guilabel:`Role` select by role; a click on a column's
  heading sorts by it; :guilabel:`Export (N)` writes the rows shown as a CSV
  file;
- :guilabel:`Delegated groups`, below, lists the groups whose members the
  administrators of other organizations manage, and which organizations.
  Belonging to such a group grants nothing.

On the card of an account, a group or an organization,
:guilabel:`Who administers this`, folded beside :guilabel:`Technical details`,
answers the same question for that entry once opened:

- the organizations holding the entry, from its own up to the top, and who
  holds a role on each: everyone once, under the nearest organization giving
  them their strongest role;
- when the entry also lies in organizations above what the reader may read,
  a sentence says so, without naming their administrators;
- for a group delegating the management of its members, who manages them:
  the administrators named on each organization it names, or on an
  organization below it, each for the members attached under their own
  organization. An administrator named only above gets nothing from the
  delegation, nor does a helpdesk or a reader;
- under :guilabel:`You`, what the reader may do to the entry.
