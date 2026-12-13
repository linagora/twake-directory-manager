Lists, search and entries
=========================

Users, groups and reference data are all browsed the same way: a list, which
is searched, then the card of one entry.

Searching
---------

At the top of the list:

- the :guilabel:`Search` box;
- the :guilabel:`in` selector, which narrows the search to one field or runs
  it on :guilabel:`Every field`, the default. One can thus find someone by
  their last name without knowing their identifier.

With the default Twake schemas, the search covers:

- for users: the identifier, employee ID, common name, last name, first name
  and email;
- for groups: the name, description and email.

The list updates as one types.

.. note::

   **Users and groups: three characters at least.** These lists can hold
   thousands of entries; they stay empty until the search holds at least
   three characters (:guilabel:`Type at least 3 characters to search`). The
   :guilabel:`List everything (may be slow)` button shows every entry of the
   scope anyway. Reference data, much shorter, is listed whole straight away.

Reading the list
----------------

The columns are chosen to recognize an entry at a glance: the identifier,
then, depending on the collection, the employee ID, full name, email,
department path, list type and account status.

A deep department path is shortened to its root and its leaf
(``Human resources / … / Payroll``); hovering it shows the whole path.

A click on a row opens the entry’s card. Its first column is a link: with
the keyboard, :kbd:`Tab` reaches it and :kbd:`Enter` opens the card, and a
middle click or :kbd:`Ctrl` + click opens the card in a new tab.

Sorting
-------

The rows come by identifier. A click on a column heading (or :kbd:`Enter` on
it) sorts them by that column, ascending (▲); a second click, descending
(▼). The values are compared as the list shows them, without regard to case
or accents: a state or a type by its name, a department by its path, a date
by its date and a size by its bytes; empty values come last. The order is
kept while you search again, page, or come back from a card.

Filtering
---------

Under the search, filters keep the rows that match:

- :guilabel:`Status` (users): the state of the account (:guilabel:`Active`,
  :guilabel:`Disabled`…);
- :guilabel:`Group type` and :guilabel:`List type` (groups), offered once the
  groups are listed, with the values the listed groups hold;
- the organization (:guilabel:`Department`), typed or picked among those of
  the rows listed, with :guilabel:`Sub-organizations included`, ticked by
  default: unticked, only the entries attached to the organization itself are
  kept.

The counter then says what the filters kept from (:guilabel:`1–8 of 8
(filtered from 120)`), and :guilabel:`Clear filters` puts every row back. A
filter chosen with nothing typed lists the entries as :guilabel:`List without
searching` does. The selection keeps only the rows shown.

.. note::

   Sorting and filtering work on the entries the list has read, in the
   browser: at most the first 1,000 the directory returns. When it returned
   only its first entries, the list says so, and that the sorting and the
   filters apply to those alone: search to narrow the list.

Pages
-----

Below the list:

- :guilabel:`Per page` sets how many rows are shown (25, 50, 100 or 200).
  The choice is remembered;
- the counter (:guilabel:`1–25 of 312`) and the :guilabel:`Previous` and
  :guilabel:`Next` buttons move through the pages.

Exporting the result
--------------------

Next to the counter, :guilabel:`Export all (312)` downloads the whole result
of the list as it stands (every page, after the search and the filters, in
the list's order), as ``users-2026-12-06.csv``. A small menu asks what the file holds:

- :guilabel:`Columns shown`: the columns of the list;
- :guilabel:`All fields`: every field of the entity you may read, in the
  order of the form (the password, the fields your deployment hides and the
  group memberships a list does not carry are never written). The department
  is one column, under its own name, with its whole path.

The headings are the field names the list uses, in the language of the
interface, and the values are written as the list shows them: a state as
``Disabled``, a department as its whole path, no directory name (DN). A field
holding several values has them separated by ``|``, as the import reads them,
and a date is written ``2026-12-31`` (a ``|`` inside a value would split it
again on import). A file exported with :guilabel:`All fields` is recognised by
:guilabel:`Import` without choosing the columns one by one, in English and in
French; in Mongolian the columns are chosen by hand. :guilabel:`Import` takes
off the apostrophe that guards a value starting with ``=``, ``+``, ``-`` or
``@``. The button is disabled while the result is empty. It writes what the
list has read: when the directory answered only its first entries, the menu
says :guilabel:`Only the first N entries the server returned`.

Selecting several entries
-------------------------

The checkboxes at the start of each row select entries; the one in the header
selects every row of the page. The selection is exported in the list's
order. As soon as an entry is selected, an action bar
appears:

:guilabel:`Export selection`
   Downloads a CSV file of the selected entries, with the columns of the
   list. It opens in a spreadsheet. The headings and the values are those of
   :guilabel:`Export all` (see above): the field names of the list, a state
   or a department by its name, several values separated by ``|``.

   As a safety measure, a cell a spreadsheet would read as a formula (starting
   with ``=``, ``+``, ``-`` or ``@``) is prefixed with an apostrophe.

:guilabel:`Add to a group…` (accounts list)
   Opens a search among the groups you administer, those whose members
   follow a rule (see :ref:`rule-groups`) left out. Choose one or more, then
   click :guilabel:`Add`: each selected account joins each group, one already
   in it being left as it is. A group that refuses stays chosen in the panel,
   with the reason; the others are joined.

:guilabel:`Change state…` (accounts list)
   Offers the states an account can take. Once one is chosen and applied, the
   accounts change state one after the other, the panel counting them; those
   the server refuses are then listed with the reason.

   Both are offered to whoever administers accounts. Selected accounts that
   you do not administer, such as those waiting in transit, are left out, and
   the panel says how many. Once the panel is closed, the list is read again
   and the selection cleared, unless every account or group was refused: the
   selection then stays, to try again.

:guilabel:`Apply a password policy…` (accounts list)
   Offered to the administrators who manage the password policies. Choose
   the policy, :guilabel:`Default policy (<default policy name>)` first, then click
   :guilabel:`Apply`: each account gets it, the panel counting them; those the
   server refuses are listed by identifier, with the reason (see
   :ref:`apply-policy`).

:guilabel:`Reset passwords…` (accounts list)
   Offered to the administrators and to the helpdesk, for whom it is the one
   action besides :guilabel:`Export selection`. A password is generated for
   each selected account they may give one to, one after the other; the
   passwords are then shown once, to download as ``passwords.csv`` or copy,
   and those the server refuses are listed by identifier, with the reason
   (see :ref:`reset-passwords`). The other accounts are left out, as above.

:guilabel:`Move to…` (accounts and groups lists)
   Moves the selected entries into one of the organizations you administer,
   one after the other, the panel counting them; those the server refuses
   are then listed by identifier with the reason (see
   :ref:`moving-accounts`). Selected entries you do not administer are left
   out, as above, and so are those waiting in transit, which are claimed,
   even by a global administrator.

:guilabel:`Delete selection`
   Offered only with the delete right. The confirmation lists the first five
   entries and how many more; once confirmed, the entries are deleted one by
   one; when the server refuses some of them, the final
   message says which and why. The others are deleted.

The card of an entry
--------------------

The card shows:

- at the top, the :guilabel:`Back` button (to the list), the entry’s name —
  an account’s full name, with its identifier and its address under it — and
  the **actions** allowed: :guilabel:`Edit`, :guilabel:`Reset password`,
  :guilabel:`Change state…`, then :guilabel:`More`, a menu holding
  :guilabel:`Hand over` and :guilabel:`Delete`;
- the :guilabel:`Details` section, with **every** field of the entry, grouped
  under the headings of the form, or :guilabel:`Identity`,
  :guilabel:`Organization`, :guilabel:`Contact`, :guilabel:`Mailbox` and
  :guilabel:`Lifecycle`. The empty fields are folded under
  :guilabel:`Show empty fields (N)` (shown as ``—`` there), and the entry’s
  directory name (DN), with a :guilabel:`Copy` button, under
  :guilabel:`Technical details`. A value taken from reference data (a
  position, a status) is shown by its name; a mailbox size is shown in GB or
  MB, rounded when needed, the exact number of bytes in its tooltip;
- for accounts and groups, the **related entries**: the groups of an
  account, the members of a group (:guilabel:`No related entry` when there
  are none). A click on one opens its card.

The :guilabel:`Department path` of an account or a group is a link: it opens
the department in the organization tree.

Fields filled automatically (identifier, path, status…) are shown on the card
but never offered for editing. Passwords are never shown.
