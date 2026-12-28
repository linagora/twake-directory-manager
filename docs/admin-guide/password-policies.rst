Password policies
=================

A password policy sets how long a password lasts, how strong it must be and
when an account is locked out after failed sign-ins. The directory applies
them: the console only edits them.

The directory is also what hashes the passwords. With OpenLDAP, whoever runs
it sets ``olcPPolicyHashCleartext: TRUE`` on the password policy overlay;
without it, the passwords set from the console are stored in clear.

The :guilabel:`Password policies` page, in the :guilabel:`Reference data`
section of the sidebar, shows them to the
administrators the server lets manage them: in the usual deployment, those of
the organization at the top of the tree, or of the one named for this
(``DM_AUTHZ_GLOBAL_ORGANIZATION``), and of the organizations above it. A
policy applies across the directory, so other administrators do not see the
page.

The list
--------

Each policy is shown with when its passwords expire, their minimum length
and how it locks accounts out. The policy marked :guilabel:`Default` applies
to every account that is not given another one.

Editing a policy
----------------

Select a policy to open it, or :guilabel:`New policy` to create one. The
fields are grouped:

.. list-table::
   :header-rows: 1
   :widths: 25 75

   * - Group
     - What it sets
   * - :guilabel:`Expiry`
     - How long a password lasts, when to warn before it expires, and the
       sign-ins still allowed once it has.
   * - :guilabel:`Quality`
     - Minimum and maximum length, the number of previous passwords that
       cannot be reused, and the quality check. The
       :guilabel:`Check module configuration` holds the settings of the module
       the directory checks passwords with (ppm, for instance), one per line.
       The console does not say these rules to the administrators who type a
       password: the deployment writes them in words (see
       :ref:`password-rules`), and has to keep them in step.
   * - :guilabel:`Lockout`
     - Whether accounts are locked out, after how many failures, and for how
       long. A lock with no end lasts until an administrator lifts it (see
       :ref:`unlock-account`).
   * - :guilabel:`Changes`
     - Whether a password must be changed after an administrator resets it,
       and whether users may change their own.

Each field shows the name of the directory attribute it sets. Durations are
typed with their unit. A field left empty removes the setting: the directory
then applies its own default, which the :guilabel:`Not set` choices name.

Only the settings the directory knows are offered. OpenLDAP 2.4 has no
:guilabel:`Maximum length`, :guilabel:`Account unused for` or delays after a
failure, and only OpenLDAP 2.6 has the check module's settings.

:guilabel:`Applies to` and :guilabel:`Check module` are shown but cannot be
changed: they are set in the directory's configuration.

.. _apply-policy:

Applying a policy to accounts
-----------------------------

The administrators who manage the policies apply one to the accounts they
may change:

- on an account, :guilabel:`Edit` offers :guilabel:`Password policy`, above
  :guilabel:`Save`: :guilabel:`Default policy (<default policy name>)` first,
  chosen when the account names no policy, then the other policies, the
  default one by its name when the account names it, and a policy the
  account names that is no longer listed, by its name. Choose one and :guilabel:`Save`; the card then
  says :guilabel:`Password policy: <name>`.
  :guilabel:`Default policy (<default policy name>)` takes the account back
  to the default one. When the account is saved but the policy is refused,
  :guilabel:`Saved; the password policy could not be applied: <reason>`
  says so;
- on several accounts, select them in the list and click
  :guilabel:`Apply a password policy…` (see :doc:`lists`). The message
  :guilabel:`Policy <name> applied to N accounts` confirms it; the accounts
  the server refuses are listed by identifier, with the reason.

A new account takes the default policy; choose another once it exists.
The form changes nothing unless another choice is made.

A policy cannot be applied to a whole organization: the directory applies
it account by account.

Deleting a policy
-----------------

:guilabel:`Delete`, in the policy, is refused while it is the default policy
or while accounts still use it.

.. note::

   The server must know which policy is the default one when there are
   several: ``DM_PPOLICY_DEFAULT_DN`` names it, and ``DM_PPOLICY_BASE`` the
   branch the policies are kept in. Without them, no policy is marked
   :guilabel:`Default` and new ones are created at the top of the directory.
