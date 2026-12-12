A tour of the interface
=======================

The screen is made of four permanent areas.

.. code-block:: text

   ┌────────────────┬─────────────────────────────────────────────┐
   │ Sidebar        │ Banner: scope    [Search…]       [Sign out] │
   │                ├─────────────────────────────────────────────┤
   │ Overview       │                                             │
   │ Users          │                                             │
   │ Groups         │              Work area                      │
   │ Organizations  │   (overview, list, entry, tree…)            │
   │ Reference data▾│                                             │
   │                │                                             │
   │ Language [en]  │                                             │
   └────────────────┴─────────────────────────────────────────────┘

The sidebar
-----------

It leads to everything the console can manage:

- :guilabel:`Overview`, the home page;
- the everyday collections: :guilabel:`Users`, :guilabel:`Groups`,
  :guilabel:`Organizations`;
- the :guilabel:`Reference data` section, closed by default, which gathers the
  lists of values (positions, titles, account states, mail domains…). A click
  on its heading opens it, and the console remembers the choice. It also
  opens by itself when one of its pages is shown;
- at the bottom, the :guilabel:`Language` selector (``en`` or ``fr``). The
  whole interface changes language, field labels included; the choice is
  remembered by the browser.

The entry of the page being shown is highlighted.

The banner
----------

At the top of the screen, the banner always shows **what one administers**:
each organization of the scope, followed by the rights held on it (``read``,
``write``, ``delete``). Hovering an organization shows its full path. When
the deployment uses a transit organization, it is shown there too, as a link
(see :doc:`transit`).

The :guilabel:`Sign out` button sits at the right of the banner (see
:doc:`signing-in`).

.. _search-the-directory:

Searching the directory
-----------------------

The :guilabel:`Search the directory` box, in the banner, looks for a text in
the accounts, the groups and the organizations at once: there is no need to
know which of them “Moreau” is. :kbd:`/`, pressed anywhere but in a field,
takes the cursor there.

From three characters, a list opens under the box, with up to five results
under each heading, :guilabel:`People`, :guilabel:`Groups` and
:guilabel:`Organizations`: a person's full name and address, a group's name
and address (or its organization's path), an organization's name and path.
People and groups are the first the directory finds, not a selection of
the best: when there are more, :guilabel:`See all in Users` (or
:guilabel:`Groups`) opens that list on the same search. Organizations are
the first five by path; when more match, :guilabel:`More organizations
match: refine the search.` says so. A heading with nothing found is left out;
:guilabel:`No entry matches this search` says that nothing was found at all.

A click on a result, or :kbd:`Enter` on the one the arrow keys reached,
opens its card. :kbd:`Escape` closes the list and, when :kbd:`/` brought the
cursor there, gives it back to where it was; a click elsewhere closes it too.

Like the lists, the search finds only what one may read: a local
administrator finds the accounts, groups and organizations of their own
organizations. If one kind cannot be searched, its heading says why, and the
others still show what they found. Team mailboxes are found under
:guilabel:`Groups` when the deployment keeps them as groups; reference data
is not searched here: open its lists.

The overview
------------

This is the home page. It recalls the account one is signed in with
(:guilabel:`Signed in as …`).

When entries wait in the transit organization, it first shows
:guilabel:`Waiting in transit (N)`: one row per entry, with
:guilabel:`Claim…` to take it into one’s own organizations (see
:doc:`transit`). Nothing is shown when nothing waits.

Where the deployment schedules disables and deletions, :guilabel:`Upcoming`
follows: the accounts of one’s organizations to be disabled or deleted
within the next 30 days, with :guilabel:`Postpone…` and :guilabel:`Cancel`
where the server allows them (see :ref:`scheduled-lifecycle`). When the server cannot list them, the
section says so, and the rest of the page is unchanged.

The administrators and the helpdesk of an organization then find
:guilabel:`Locked accounts (N)`, the accounts locked after failed sign-ins
(see :ref:`unlock-account`), and :guilabel:`Passwords expiring soon (N)`,
those whose password expires within the deployment's warning period (see
:ref:`password-expiry`), each with its organization. Each name opens the
card; :guilabel:`Unlock` and :guilabel:`Reset password` are on the rows
they may use. A reader sees neither.

It then shows, under :guilabel:`What you can manage`, a card for each
collection:

- :guilabel:`Open` shows the list;
- :guilabel:`New user` (or group, organization) opens the creation form
  directly;
- :guilabel:`Creation not allowed here` replaces that button when the scope
  does not allow creating that kind of entry.

The reference data is listed below, as links.

Forms: side panel or dialog
---------------------------

Creations and edits open over the work area:

- a long form (an account, for instance) opens in a **side panel**, on the
  right, whose buttons stay within reach;
- a short form (claiming an entry in transit, for instance) opens in a
  **dialog** in the middle of the screen.

A creation form ends with :guilabel:`Create`, an edit form with
:guilabel:`Save`. The :guilabel:`×` or the :guilabel:`Cancel` button close
the form without saving anything.

.. _filling-in-a-form:

Filling in a form
~~~~~~~~~~~~~~~~~

Every form works the same way:

- fields marked with ``*`` are required. When creating an entry with many
  fields (an account, for instance), the optional ones are folded under
  :guilabel:`Optional fields`, below the required ones, the mail settings
  and the password: click it to fill them. It opens by itself when one of them holds a value in the wrong
  format;
- fields are grouped by topic, under a heading;
- a hint under a field gives the expected format. When saving, the values are
  checked before anything is sent to the server: an empty required field or a
  value in the wrong format is flagged in red under the field;
- a field taking **several values** (aliases, phone numbers…) is filled one
  value at a time: type the value, then press :kbd:`Enter`. Each value becomes
  a token, which its :guilabel:`×` removes;
- a field pointing into **reference data** (title, position, department…) is
  a drop-down list (:guilabel:`Choose…`);
- a field pointing at **accounts** (delegates, managers, local
  administrators) is a search box: type at least three
  characters of the name or identifier, then pick from the list with the
  mouse, or with the arrow keys and :kbd:`Enter`;
- a yes/no field offers :guilabel:`Yes`, :guilabel:`No` or ``—`` (not set); a
  date field opens a date picker.

Fields the server computes (identifier, path, status…) are not in the form.
The identifier of an entry cannot be changed once it is created.

When the server refuses to save (an address already in use, for instance),
the form stays open and a message gives the reason: correct it and save again.

Messages
--------

The outcome of each action shows in a short message at the bottom of the
screen (:guilabel:`Saved`, :guilabel:`Jane Doe created`, :guilabel:`Deleted`…). A
refusal from the server shows the same way, in red, with the reason the
server gave.

Deletions and hand-overs ask for a confirmation in a dialog of the console,
in its language. It names the entry and says what goes with it; its button
names the action (:guilabel:`Delete Jane`, :guilabel:`Delete group`,
:guilabel:`Hand over`…). :guilabel:`Cancel` has the focus, and
:kbd:`Escape` cancels.

Appearance
----------

The console follows the system’s light or dark setting. On a narrow screen (a
phone, a tablet held upright), the sidebar becomes a row of entries that
scrolls sideways, with the :guilabel:`Language` selector under it.
