Managing groups
===============

The :guilabel:`Groups` entry of the sidebar opens the list of the groups in
one’s scope: the groups attached to the organizations one administers. A
group serves as a mailing list, a shared mailbox or a permission group.

Creating a group
----------------

#. In the groups list, click :guilabel:`New group`.
#. Fill in the form (see :ref:`filling-in-a-form`).
#. Click :guilabel:`Create`.

The fields of a group
~~~~~~~~~~~~~~~~~~~~~

With the default Twake schemas:

.. list-table::
   :header-rows: 1
   :widths: 30 70

   * - Field
     - Notes
   * - :guilabel:`Name` \*
     - Written like the part of an email address before the ``@``: letters,
       digits and ``! # $ % & ' * + / = ? ^ _ ` { | } . -``, without two dots
       in a row. The form does not change it once the group is created,
       :guilabel:`Rename…` does (see :ref:`renaming-a-group`).
   * - :guilabel:`Description`
     - Free text.
   * - :guilabel:`Email`
     - The group’s address, for a mailing list. The same rules as for an
       account apply: unique, and in an allowed domain (see
       :ref:`email-address`).
   * - :guilabel:`List type`
     - Who may write to the list: :guilabel:`Open to all`,
       :guilabel:`Members only` or :guilabel:`Owners only`.
   * - :guilabel:`Group type`
     - :guilabel:`Group`, :guilabel:`Distribution list` or
       :guilabel:`Shared mailbox`.
   * - :guilabel:`Members`
     - The accounts belonging to the group, by their directory name (DN).
   * - :guilabel:`Owners`
     - The accounts in charge of the group, by their DN.
   * - :guilabel:`Department` \*
     - The organization the group is attached to; it decides who administers
       the group.

:guilabel:`List type` and :guilabel:`Group type` are found under the
*Mailbox Settings* heading of the form.

Managing members
----------------

The members of a group are listed on its card, under :guilabel:`Members`, as
a table: the name (a group nested in the group says *Group*), the identifier,
the email address and the state of each; a click on a member opens their
card. Over 25 members the table pages as the lists do. :guilabel:`Export
members` downloads them as ``<group>-members.csv``, with the columns
*Identifier*, *Full name*, *Email* and *Kind* (*Account* or *Group*): all the
direct members you see, not only the page shown. If you administer only some
of the members of the group, the table and the file hold those.
Conversely, the card of an account lists, under :guilabel:`Groups`, the
groups it belongs to, each with its type (*sales-team · Shared mailbox*) —
from its ``memberOf`` when the directory maintains it (OpenLDAP's
``memberof`` overlay), otherwise by searching the groups whose ``member``
holds its DN.

An account is added to groups from its own card, without opening each group:

#. Click :guilabel:`Add to a group…` beside the :guilabel:`Groups` heading.
#. Type 3 characters of a group's name, then pick it from the suggestions,
   which give its type and address, with a click or :kbd:`Enter`. Repeat for
   each group.
#. Click :guilabel:`Add`.

Only the groups you administer are offered. The × after a group takes the
account out of it at once; it is shown on the groups you administer only.

Members are designated by their **directory name** (DN), such as
``uid=jdoe,ou=users,dc=example,dc=org``: an account’s identifier preceded by
``uid=`` and followed by the users branch of the directory. The operations
team can confirm the exact form in use.

The group’s card counts its members. If you may change the group, it offers:

- a :guilabel:`×` after each member, which takes them out of the group at
  once;
- :guilabel:`Add members…`, which opens a search: type 3 characters of a
  name, an email address or an employee ID, choose the people found, then
  click :guilabel:`Add`. Those already in the group are not offered.

A group of type :guilabel:`Shared mailbox` takes the accounts of its own
domain only: the search leaves out the others, and says why when it then
offers nobody, as it does for an address typed at another domain.

Members can also be changed in the whole form:

#. Open the group’s card and click :guilabel:`Edit`.
#. In the :guilabel:`Members` field:

   - to **add** a member, type their DN and press :kbd:`Enter`;
   - to **remove** one, click the :guilabel:`×` after it.

#. Click :guilabel:`Save`.

:guilabel:`Owners` is filled the same way.

.. note::

   With the default Twake schemas, :guilabel:`Owners` accepts only DNs placed
   directly under the directory’s base (``uid=jdoe,dc=example,dc=org``), which
   accounts stored under ``ou=users`` are not: the form then refuses the value
   with :guilabel:`Expected the DN of an entry of this directory`.

A deleted account is removed from the groups it belonged to.

.. _rule-groups:

Groups whose members follow a rule
----------------------------------

Where the server keeps groups from rules, the form of a group offers
:guilabel:`Membership`:

- :guilabel:`Chosen by hand`, the default: the members are those added and
  removed as described above;
- :guilabel:`From a rule`: the server chooses the members, and keeps them up
  to date. The :guilabel:`Members` field is then hidden.

A rule is made of conditions, of which the members match
:guilabel:`all` or :guilabel:`any`. Each condition is a field and a value:

.. list-table::
   :header-rows: 1
   :widths: 30 70

   * - Field
     - Value
   * - The organization (:guilabel:`Department` with the Twake schemas)
     - One of the organizations you administer, with
       :guilabel:`Sub-organizations included` ticked to take those below it
       too.
   * - :guilabel:`Position`, :guilabel:`Title`
     - One of the positions or titles of the directory.
   * - The state (:guilabel:`Status`)
     - :guilabel:`Active`, :guilabel:`Disabled`… as the console names them.
   * - :guilabel:`Mail domain`
     - The domain of the account's address, exactly: ``example.com`` does not
       take ``sub.example.com``.

:guilabel:`Add a condition` adds a row, the :guilabel:`×` of a row takes it
out. :guilabel:`Check` asks the server how many accounts the rule selects,
among those you can see, and names the first ones; nothing is saved. A rule
the server refuses is said under it, in the server's words, and the condition
at fault, when the server names one, is highlighted.

Who may save which rule:

- a rule **confined to organizations** — :guilabel:`all` the conditions with
  an organization among them, or :guilabel:`any` of organizations only — is
  saved by whoever administers **every** organization it names;
- any other rule reaches accounts anywhere in the directory, and only the
  global administrator may save it. Anyone else is told
  :guilabel:`You may not save this rule…`.

.. note::

   A rule is a delegation. It takes in the accounts created later that match
   it, wherever they are created; the server writes them as members with its
   own rights, and whoever reads the group reads their names.

The card of such a group says the rule in words, such as
*Members from a rule: Department is Sales, sub-organizations included;
Status is Active*, and lists the members without the :guilabel:`×` nor
:guilabel:`Add members…`: the server refuses to add or remove one by hand.
On an account's card, such a group is said *Member through its rule*,
without its :guilabel:`×`, and :guilabel:`Add to a group…` does not offer
it; a group turned into one since the card was drawn is refused with the
reason, the rule to be changed on the group's page. To change the members,
change the rule with :guilabel:`Edit` on the group's card.
Choosing :guilabel:`Chosen by hand` and saving turns the group back into an
ordinary one: it keeps the members it has, which can then be changed by
hand.

A rule the console cannot show (written through the API in a form it does
not know, or on a field the server no longer offers) is said so on the card
and in the form, which keeps it as it is: the group's other fields are saved
without it, and only :guilabel:`Chosen by hand` changes it.

The accounts a rule may list as *always included* or *never included*,
which only the API sets, are kept when the rule is changed in the console,
and counted on the card.

For the operations team: this needs ldap-rest's ``core/ldap/ruleGroups``
plugin (with ``core/ldap/onChange``), its options
``DM_RULE_GROUP_ATTRIBUTE=twakeMembershipRule`` and
``DM_RULE_GROUP_ACCOUNTS=users``, and the directory schema amended with
ldap-rest's ``twake-membership-rule-schema-amendment.ldif``, which adds the
``twakeMembershipRule`` attribute to the ``twakeGroup`` and
``twakeStaticGroup`` classes. Besides the updates made at each change of an
account, the server recomputes every rule group once a day by default
(``DM_RULE_GROUP_RECOMPUTE_INTERVAL``, in seconds), catching the changes made
by other tools.

.. _renaming-a-group:

Renaming a group
----------------

When a list is renamed (``sales-team`` becomes ``sales-emea``):

#. Open the group’s card and click :guilabel:`More`, then
   :guilabel:`Rename…`.
#. Type the :guilabel:`New name`: the field starts with the current one,
   said again under it, and holds to the rule of the creation form, said
   under it too.
#. Click :guilabel:`Rename`.

The card opens at the new name. Its members and owners stay as they are,
and the groups holding it as a member, and the delegations naming it,
follow the new name: the server rewrites them before it answers, so the
accounts that belonged still list it on their cards. This needs
``core/ldap/enterpriseRules`` on the server, which the image loads; without
it, the group is renamed and what named it keeps the former name. Its email address is
not changed: edit it with :guilabel:`Edit` if it must follow.

A name already taken, or any other refusal, is said under the field and
nothing changes. When the server renamed the group but could not rewrite
every entry naming it, the panel says so and :guilabel:`Retry` finishes
the rewrite. :guilabel:`Rename…` is offered to whoever may both edit and
delete the group, as the server judges a rename: not to a delegated
group's administrator, who manages its members only.

Moving groups to another organization
--------------------------------------

A group’s :guilabel:`Department` is changed in its form, one group at a
time. To move several groups together, with the team they belong to:

#. In the groups list, select the groups (see :doc:`lists`).
#. Click :guilabel:`Move to…` in the action bar.
#. Under :guilabel:`Into the organization`, choose one of the organizations
   you administer.
#. Click :guilabel:`Move N entries`.

The groups move one after the other; a message says how many moved, the list
is read again with their new :guilabel:`Department path`, and those the
server refused are listed by identifier, their name, with the reason. Their
members are not affected. Selected groups you do not administer are left
out, and so are those waiting in transit, which are claimed (see
:doc:`transit`); the panel says how many. Towards an organization you do not
manage, hand the groups over instead (see :doc:`transit`).

Deleting a group
----------------

On the group’s card, open :guilabel:`More`, click :guilabel:`Delete`, then
:guilabel:`Delete group`. The member accounts are not affected, as the
confirmation says.
