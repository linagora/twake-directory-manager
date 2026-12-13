Deleted items
=============

When the deployment keeps a trash, deleting an account or a group does not
erase it at once: it is kept for a while, 30 days unless the deployment chose
otherwise, and can be restored until then. The delete question says so:
:guilabel:`It can be restored from Deleted items for 30 days.` Without a
trash, it says :guilabel:`This cannot be undone.`

The :guilabel:`Deleted items` page, in the sidebar, lists what was deleted
from the organizations you administer: an entry is listed to whoever may
change it in the organization it was deleted from. Readers, who change
nothing, do not see the page.

The list
--------

Each row gives the name, whether it was an account, a group or an
organization (when the deployment keeps every deletion), the
organization it was deleted from, when, by whom when the server recorded it,
and the day it will be deleted for good. The most recent deletion comes
first.

Restoring
---------

:guilabel:`Restore` puts the entry back where it was, in its organization,
with its groups and roles when the deployment keeps them (the question says
whether it does). The card of the entry restored then opens.

If its organization was deleted since, or you no longer administer it, the
console asks where to restore it among the organizations you administer.

A restore is refused when the entry's mail address was given to another
entry since the deletion: change it there first. It is refused too when an
entry it points to, such as its position, was deleted since:
:guilabel:`Cannot restore Alice Moreau: Sales Manager (Position) no longer
exists.` Restore that entry first if Deleted items holds it, or create it
again under the same name.

Deleting for good
-----------------

:guilabel:`Delete for good` erases the entry now, without waiting for the
end of the delay. This cannot be undone.

While a deleted account waits in the trash, its mail address stays
reserved: a new account cannot take it. The form says so when it refuses
the address to someone who may restore or delete the old account; delete
the old account for good to use the address again.
