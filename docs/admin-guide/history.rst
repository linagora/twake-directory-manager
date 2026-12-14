History
=======

When the deployment keeps a History, the :guilabel:`History` page, in the
sidebar, lists the changes made to the directory, the most recent first: who
changed what, when, and in which organization. Each person sees the changes
in the branches they read, whatever their role there: global and local
administrators, helpdesks and readers.

The list
--------

Each change names what was done (:guilabel:`Created`, :guilabel:`Changed`,
:guilabel:`Moved`, :guilabel:`Renamed`, :guilabel:`Deleted`,
:guilabel:`Restored`, :guilabel:`Deleted for good`), the entry, with a link
to its card while it exists, whether it is an account, a group or an
organization, when, by whom, and its organization (both ends of a move). A
new name in the same organization is :guilabel:`Renamed`; an entry that
changed organization is :guilabel:`Moved`, renamed or not, its identifier's
line saying a new name. A change the server made on its
own, such as a scheduled deactivation, is by :guilabel:`Automatic`.

Under it, one line per attribute gives the old value and the new one, such as
``Mobile: +33 1 23 45 67 01 → +33 1 23 45 67 02``; a dash stands for no value.
A list of values, such as a group's members, says what was added and what was
removed; the placeholder member the server puts in a group left with none
is left out, as the group's card leaves it out. A password is never
recorded: the line only says it changed. The
attributes the deployment hides from the console are left out, as everywhere
else; a group's rule is said as its card says it, the old rule and the new
one, under :guilabel:`Membership`. The History keeps the first 1024
characters of a value, by default: a longer rule is said to be too long to
be recorded whole.

:guilabel:`Show more` reads the older changes. Records are kept for the
delay the deployment chose, a year by default; the page says it.

Filtering
---------

The filters keep the changes made between two days (:guilabel:`From`,
:guilabel:`To`, both included), by one person (:guilabel:`Changed by`, their
identifier, such as ``sophie.martin``), of one kind (:guilabel:`Change`,
where :guilabel:`Moved or renamed` keeps both), on one kind of entry
(:guilabel:`Entry type`), or in one organization and the organizations under
it. :guilabel:`Filter` applies them,
:guilabel:`Clear filters` takes them off. When the organizations could not all
be read, a note under the filters says so: the choice is then incomplete.

Exporting
---------

:guilabel:`Export CSV` saves the changes the filters keep as a file: the time
(in UTC), the author, the change, the entry and its DN, the organization and
the details, one line per attribute in the same cell. The file holds the
latest 5,000 changes at most; when there are more, the page says so: narrow
the filters, by dates for instance, and export again.

On a card
---------

The card of an account, a group or an organization ends with a folded
:guilabel:`History` section. Opened, it lists the entry's own changes, the
most recent first, under every name the entry had: a renamed or moved entry
keeps its History. :guilabel:`Show more` reads the older ones. The changes
of reference data, such as positions and titles, are on the History page
only.

Turning it on
-------------

The History is off by default: the page and the section are not shown. The
deployment loads ldap-rest's ``core/ldap/onChange`` and ``core/ldap/audit``
plugins and gives them a PostgreSQL database, where ldap-rest creates its own
table::

   DM_EXTRA_PLUGINS=core/ldap/onChange,core/ldap/audit
   DM_AUDIT_ENABLED=true
   DM_AUDIT_POSTGRES_URL=postgres://audit:secret@db.example.com/audit
   DM_AUDIT_RETENTION_DAYS=365

With the Helm chart, set ``audit.enabled=true`` and
``audit.postgres.url``. The History is scoped by ``authzLinid1``, which the
image loads; under another authorization plugin, ldap-rest refuses it.
