/**
 * Interface wording, in one language at a time.
 *
 * Every string the console shows goes through here. The catalogue holds only
 * *interface* words — action, column heading, empty state — never the name of
 * an entity or an attribute: those come from the schema, which is the
 * deployment's own vocabulary, and translating them here would put one
 * customer's words in the product.
 *
 * @module twake-directory-manager/i18n
 */

export type Catalogue = Record<string, string>;

const en: Catalogue = {
  'app.title': 'Twake Directory Manager',
  'app.loading': 'Loading…',
  'app.error': 'Something went wrong',
  'app.failed': 'Something went wrong: {cause}',
  'app.retry': 'Retry',
  'app.close': 'Close',
  'app.cancel': 'Cancel',
  'app.save': 'Save',
  'app.create': 'Create',
  'app.edit': 'Edit',
  'app.delete': 'Delete',
  'app.back': 'Back',
  'app.language': 'Language',
  'language.name': 'English',
  'app.logout': 'Sign out',
  'app.apps': 'Applications',
  'app.notFound': 'There is no page at this address.',
  'app.notFoundTitle': 'No such page',
  'app.skipToContent': 'Skip to main content',
  'app.highContrast': 'High contrast',
  'app.languageHint':
    'The interface changes language as soon as one is chosen.',
  'app.toOverview': 'Go to the Overview',

  'nav.dashboard': 'Overview',
  'nav.reference': 'Reference data',

  'scope.title': 'You administer',
  'scope.helpdeskTitle': 'You are the helpdesk of',
  'scope.readerTitle': 'Read only',
  'scope.none': 'You administer no branch',
  'scope.nothing':
    'You administer no branch: there is nothing here for you to manage.',
  'scope.unrestricted': 'Unrestricted access',
  'scope.undescribed':
    'Your permissions are not described by the server — it checks each action',
  'scope.unavailable':
    'Your permissions could not be read ({error}) — read-only until they can',
  'scope.read': 'read',
  'scope.write': 'write',
  'scope.delete': 'delete',
  'scope.helpdesk': 'passwords, unlocking and Active or Disabled',

  'dashboard.welcome': 'Signed in as {user}',
  'dashboard.welcomeNamed': 'Signed in as {name} ({email})',
  'dashboard.noRightsTitle': 'There is nothing for you to manage here',
  'dashboard.noRightsBody':
    'Your account ({name}) does not administer any part of the directory. If you need to manage users or groups, ask your directory administrator to make you a local administrator of your department.',
  'dashboard.noRightsBodyUnknown':
    'Your account does not administer any part of the directory. If you need to manage users or groups, ask your directory administrator to make you a local administrator of your department.',
  'dashboard.entities': 'What you can manage',
  'dashboard.create': 'New {entity}',
  'dashboard.noCreate': 'Creation not allowed here',

  'list.open': 'Open',
  'list.listEverything': 'List without searching',
  'list.imported': 'Just imported ({count})',
  'list.backToSearch': 'Back to search',
  'list.search': 'Search',
  'list.searchIn': 'in',
  'list.searchLabel': 'Search {entity}',
  'list.searchInLabel': 'Search in',
  'list.searchAnywhere': 'Every field',
  'list.searchGuard.one': 'Type at least {count} character to search',
  'list.searchGuard.other': 'Type at least {count} characters to search',
  'list.empty': 'Nothing to show',
  'list.noMatch': 'No entry matches this search',
  'search.label': 'Search the directory',
  'search.results': 'Accounts, groups and organizations found',
  'search.people': 'People',
  'search.seeAll': 'See all in {list}',
  'search.moreOrganizations': 'More organizations match: refine the search.',
  'list.cutTruncated':
    'The directory answered only its first matches: some of {path} may be missing',
  'list.truncated.one':
    'Only {count} entry is shown; there are more. Search to find the others.',
  'list.truncated.other':
    'Only {count} entries are shown; there are more. Search to find the others.',
  'list.tooMany': 'Too many entries to show them all: narrow the search.',
  'list.failed':
    'The list could not be loaded. If the directory holds many entries, narrow the search.',
  'list.error': 'The list could not be loaded',
  'list.refused': 'You may not see these entries',
  'list.count': '{from}–{to} of {total}',
  'list.perPage': 'Per page',
  'list.previous': 'Previous',
  'list.next': 'Next',
  'list.selected': '{count} selected',
  'list.selectionCleared': 'Selection cleared',
  'list.export': 'Export selection',
  'list.exportAll': 'Export all ({count})',
  'list.exportShown': 'Columns shown',
  'list.exportFields': 'All fields',
  'list.exportTruncated.one': 'Only the first entry the server returned',
  'list.exportTruncated.other':
    'Only the first {count} entries the server returned',
  'list.deleteSelected': 'Delete selection',
  'list.selectAll': 'Select all rows on this page',
  'list.selectNamed': 'Select {name}',
  'list.filters': 'Filters',
  'list.filterAll': 'All',
  'list.subOrganizations': 'Sub-organizations included',
  'list.clearFilters': 'Clear filters',
  'list.noFilterMatch': 'No entry matches these filters',
  'list.filteredFrom': '(filtered from {count})',
  'list.truncatedApplies.one':
    'Sorting and filters apply to the first entry read.',
  'list.truncatedApplies.other':
    'Sorting and filters apply to the first {count} entries read.',

  'detail.attributes': 'Details',
  'detail.relations': 'Related entries',
  'detail.emptyRelations': 'No related entry',
  'detail.more.one':
    'And {count} more entry, not listed here: search the lists to find it.',
  'detail.more.other':
    'And {count} more entries, not listed here: search the lists to find them.',
  'detail.moreUncounted':
    'And more entries than the directory lists at once: search the lists to find them.',
  'detail.actions': 'Actions',
  'detail.notFound': 'This entry no longer exists',
  'detail.refused': 'You may not see this entry',
  'detail.dn': 'Distinguished name (DN)',
  'detail.copy': 'Copy',
  'detail.copied': 'Copied',
  'detail.copyFailed': 'Select the DN to copy it',
  'detail.showEmpty': 'Show empty fields ({count})',
  'detail.technical': 'Technical details',
  'detail.bytes': '{count} bytes',
  'detail.moreActions': 'More',
  'detail.group.identity': 'Identity',
  'detail.group.organization': 'Organization',
  'detail.group.contact': 'Contact',
  'detail.group.mailbox': 'Mailbox',
  'detail.group.lifecycle': 'Lifecycle',

  'groups.section': 'Groups',
  'bulk.addToGroups': 'Add to a group…',
  'bulk.addTitle.one': 'Add {count} account to groups',
  'bulk.addTitle.other': 'Add {count} accounts to groups',
  'bulk.added.one': '{count} account added to {groups}',
  'bulk.added.other': '{count} accounts added to {groups}',
  'bulk.alreadyIn.one': '{count} account was in {groups} already',
  'bulk.alreadyIn.other': '{count} accounts were in {groups} already',
  'bulk.changeState': 'Change state…',
  'bulk.stateTitle.one': 'Change state — {count} account',
  'bulk.stateTitle.other': 'Change state — {count} accounts',
  'bulk.progress.one': '{done} of {count} account',
  'bulk.progress.other': '{done} of {count} accounts',
  'bulk.leftOut.one': '{count} account you do not administer is left out.',
  'bulk.leftOut.other': '{count} accounts you do not administer are left out.',
  'bulk.leftOutEntries.one': '{count} entry you do not administer is left out.',
  'bulk.leftOutEntries.other':
    '{count} entries you do not administer are left out.',
  'bulk.leftOutMove.one':
    '{count} entry left out: you do not administer it, or it is in transit.',
  'bulk.leftOutMove.other':
    '{count} entries left out: you do not administer them, or they are in transit.',
  'bulk.stateDone.one': '{count} account is now {state}',
  'bulk.stateDone.other': '{count} accounts are now {state}',
  'bulk.refused.one': '{count} account was refused:',
  'bulk.refused.other': '{count} accounts were refused:',
  'bulk.moveTo': 'Move to…',
  'bulk.move.one': 'Move {count} entry',
  'bulk.move.other': 'Move {count} entries',
  'bulk.moveNone': 'No organization chosen',
  'bulk.moveNoTarget': 'You write in no organization they could go into',
  'bulk.progressEntries.one': '{done} of {count} entry',
  'bulk.progressEntries.other': '{done} of {count} entries',
  'bulk.notMoved.one': '{count} entry was not moved:',
  'bulk.notMoved.other': '{count} entries were not moved:',
  'bulk.moved.one': '{count} entry moved to {organization}',
  'bulk.moved.other': '{count} entries moved to {organization}',
  'groups.add': 'Add to a group…',
  'members.add': 'Add members…',
  'members.title': 'Add members to {group}',
  'members.field': 'Members to add',
  'members.added': '{names} added to {group}',
  'members.remove': 'Remove {member} from {group}',
  'members.export': 'Export members',
  'members.name': 'Name',
  'members.identifier': 'Identifier',
  'members.email': 'Email',
  'members.status': 'Status',
  'members.fullName': 'Full name',
  'members.kind': 'Kind',
  'members.kindAccount': 'Account',
  'members.kindGroup': 'Group',
  'members.unread':
    'Some members could not be read: they are shown by their identifier alone.',
  'groups.title': 'Add {name} to groups',

  'rule.membership': 'Membership',
  'rule.byHand': 'Chosen by hand',
  'rule.fromRule': 'From a rule',
  'rule.toHand':
    'Saved as chosen by hand, it becomes an ordinary group again: it keeps its members, which can then be changed.',
  'rule.match': 'Members are the accounts matching',
  'rule.all': 'all of these conditions',
  'rule.any': 'any of these conditions',
  'rule.fieldOf': 'Field of condition {n}',
  'rule.isWord': 'is',
  'rule.valueOf': '{field}, condition {n}',
  'rule.remove': 'Remove condition {n}',
  'rule.add': 'Add a condition',
  'rule.check': 'Check',
  'rule.mailDomain': 'Mail domain',
  'rule.chooseOrganization': 'Choose an organization',
  'rule.choose': 'Choose…',
  'rule.unlisted': 'Could not be listed: {cause}',
  'rule.incomplete': 'Give each condition a value.',
  'rule.kept':
    'The console cannot show this group’s rule: it keeps it as it is. Chosen by hand turns the group back into an ordinary one.',
  'rule.partial': 'The members outside your organizations are hidden.',
  'rule.matches.one': '{count} account matches',
  'rule.matches.other': '{count} accounts match',
  'rule.more': 'and {count} more',
  'rule.delegation':
    'The server keeps the members: accounts created later that match the rule join the group, and those that stop matching leave it. You may save a rule naming only organizations you administer; any other rule is the global administrator’s to save.',
  'rule.forbidden':
    'You may not save this rule: it would take in accounts outside the organizations you administer. A rule naming no organization is the global administrator’s to save.',
  'rule.handEdit':
    'The members of {group} follow its rule: they cannot be added or removed by hand. Change the rule with Edit.',
  'rule.handEditAway':
    'The members of {group} follow its rule: they cannot be added or removed by hand. Change the rule on the group’s page.',
  'rule.handEditNamed':
    'Its members follow its rule: they cannot be added or removed by hand. Change the rule on the group’s page.',
  'rule.card': 'Members from a rule: {conditions}',
  'rule.cardAny': 'Members from a rule, any of: {conditions}',
  'rule.cardUnread': 'Members from a rule the console cannot read.',
  'rule.is': '{field} is {value}',
  'rule.isWithin': '{field} is {value}, sub-organizations included',
  'rule.included.one': '{count} account always included',
  'rule.included.other': '{count} accounts always included',
  'rule.excluded.one': '{count} account never included',
  'rule.excluded.other': '{count} accounts never included',

  'groups.field': 'Groups to add',
  'groups.search.one': 'Type {count} character of the group’s name',
  'groups.search.other': 'Type {count} characters of the group’s name',
  'groups.confirm': 'Add',
  'groups.added': '{name} added to {groups}',
  'groups.removed': '{name} removed from {group}',
  'groups.remove': 'Remove from {group}',
  'groups.byRule': 'Member through its rule',

  'form.badFormat': '“{value}” is not valid. {hint}',
  'form.badPattern': '“{value}” does not match the pattern {pattern}',
  'form.required': 'Fields marked with * are required',
  'form.draftRestored':
    'Restored after signing in again — check it before saving.',
  'form.draftLost': 'Your draft could not be opened again ({reason})',
  'form.fieldRequired': 'Required',
  'form.optional': 'Optional fields ({count})',
  'form.addValue': 'Press Enter to add a value',
  'form.identifierPreview':
    '{label}: {id} (sign-in name, changed later with Rename…).',
  'form.identifierTaken': 'A number is added to it if it is already taken.',
  'form.removeValue': 'Remove {value}',
  'form.chosen': '{value} added to those chosen',
  'form.chosenOne': 'Chosen: {value}',
  'form.none': '—',
  'form.choose': 'Choose…',
  'form.searchPointer.one': 'Type {count} character to search',
  'form.searchPointer.other': 'Type {count} characters to search',
  'form.searchMember.one':
    'Type {count} character of a name, an email address or an employee ID',
  'form.searchMember.other':
    'Type {count} characters of a name, an email address or an employee ID',
  'form.addDn': 'Press Enter to add this DN',
  'form.addExternal': 'Add {address} as an external member',
  'form.managedDomain':
    '{domain} is a domain of this directory: choose the account instead',
  'form.otherDomain':
    'A shared mailbox at {domain} only takes accounts of {domain}',
  'form.searching': 'Searching…',
  'form.filterPointer': 'Type part of a name, or press ↓ to list them all',
  'form.notLinkedAbove':
    'Only a domain an organization above this one links can be linked here',
  'form.notSize':
    'Expected a size such as 4 GB, 500 MB or 100 KB, or a number of bytes',
  'form.passwordGenerated':
    'Leave empty to generate one: it is shown once the account is created',
  'create.noPassword':
    '{name} created, without a password: use Reset password on the card to give one',
  'import.noPassword.one':
    '{count} account was created without a password: select it under Just imported and choose Reset passwords…',
  'import.noPassword.other':
    '{count} accounts were created without a password: select them under Just imported and choose Reset passwords…',
  'form.sizeHint': 'A size such as 4 GB, 500 MB or 100 KB',
  'form.pastDate': 'Expected a date not earlier than today',
  'form.true': 'Yes',
  'form.false': 'No',
  'import.open': 'Import CSV',
  'import.title': 'Import {entities}',
  'import.intro':
    'Create entries in bulk from a CSV file, as a spreadsheet saves it. Nothing is written before you have seen what each row would do.',
  'import.noteHeader':
    'The first row names the columns. Columns are matched to fields by their name; you can change the match before anything is checked.',
  'import.noteMulti':
    'A field that takes several values takes them in one cell, separated by |.',
  'import.noteReference':
    'A department, a position or a title is written the way it reads in the form: its name, or the whole path of a department.',
  'import.choose': 'Choose a CSV file',
  'import.chooseHint': 'Separated by commas, semicolons or tabs',
  'import.template': 'Download an empty file',
  'import.templateSuffix': 'template',
  'import.emptyFile': 'This file holds no rows to import.',
  'import.read.one': '{count} row read from {file}',
  'import.read.other': '{count} rows read from {file}',
  'import.mappingHelp':
    'Check which field each column fills. A column set to “Ignore” is not imported.',
  'import.column': 'Column',
  'import.example': 'First row',
  'import.attribute': 'Field',
  'import.ignore': 'Ignore',
  'import.unmapped': 'No column fills these required fields: {fields}',
  'import.twice': 'Several columns fill the same field: {fields}',
  'import.otherFile': 'Choose another file',
  'import.check': 'Check the rows',
  'import.checking': 'Checking the rows…',
  'import.ready': 'ready to import',
  'import.invalid': 'with errors, not imported',
  'import.invalidHelp':
    'These rows will be left out. Download them, correct them and import them again.',
  'import.allValid': 'Every row passed the check.',
  'import.serverRules':
    'The server still checks each entry as it creates it — an address already in use, for instance — and refuses those it must.',
  'import.downloadInvalid': 'Download the rows with errors',
  'import.run.one': 'Import {count} entry',
  'import.run.other': 'Import {count} entries',
  'import.line': 'Line',
  'import.problem': 'Problem',
  'import.more': 'And {count} more, in the downloadable file.',
  'import.rejectedSuffix': 'rejected',
  'import.progress.one': '{done} of {total} entry processed',
  'import.progress.other': '{done} of {total} entries processed',
  'import.progressDetail': '{created} created, {failed} refused',
  'import.progressLabel': 'Import progress',
  'import.stop': 'Stop',
  'import.stopping': 'Stopping…',
  'import.created': 'created',
  'import.refused': 'refused by the server',
  'import.notSent': 'not sent, the import was stopped',
  'import.downloadRefused': 'Download the refused rows',
  'import.createdName': 'Name',
  'import.table.mapping': 'Columns of the file and the attribute each fills',
  'import.table.problems': 'Rows with errors',
  'import.table.created': 'Entries created',
  'import.moreCreated':
    'And {count} more: close this panel to see them all in the list.',
  'import.ambiguous': '{field}: “{value}” matches several entries',
  'import.notFound': '{field}: “{value}” not found',
  'import.undecided':
    '{field}: “{value}” is no identifier, and too many entries contain it to rule out another spelling: check it, or use a DN',
  'import.notBoolean': '{field}: “{value}” is neither yes nor no',
  'import.notDate': '{field}: “{value}” is not a date',
  'import.badFormat': '{field}: “{value}” is not valid. {hint}',
  'import.badPattern':
    '{field}: “{value}” does not match the pattern {pattern}',
  'import.pastDate': '{field}: “{value}” is earlier than today',
  'import.notSize': '{field}: “{value}” is not a size, such as 4 GB',
  'import.missing': '{field} is required',
  'import.duplicate': '{field}: “{value}” is already on line {line}',

  'tree.title': 'Organizations',
  'tree.filter': 'Filter',
  'tree.filterLabel': 'Filter organizations',
  'tree.empty': 'Select an organization',
  'tree.addChild': 'New organization here',
  'org.people': 'People ({count})',
  'org.groups': 'Groups ({count})',
  'org.listEveryone': 'List everyone in {name}, sub-organizations included',
  'org.newUserHere': 'New user here',
  'org.newGroupHere': 'New group here',
  'org.nobody': 'No one is attached to {name}.',
  'org.noGroup': 'No group is attached to {name}.',
  'org.noneManaged': 'None you manage is attached to {name}.',
  'tree.addUnder': 'New organization under {name}',
  'tree.expand': 'Expand {name}',
  'tree.collapse': 'Collapse {name}',
  'tree.leaf': '{name} has no sub-organization',
  'tree.noMatch': 'No organization matches “{filter}”',
  'tree.noMatchOpened':
    'No organization matches “{filter}” among the opened branches',
  'tree.firstMatches.one': 'First match only — type more to narrow',
  'tree.firstMatches.other': 'First {count} matches — type more to narrow',
  'tree.unread':
    'Could not read what {name} holds ({reason}). Open it again to retry.',
  'tree.parent': 'Parent organization',

  'status.title': 'Account state',
  'status.change': 'Change state…',
  'status.panelTitle': 'Change state — {name}',
  'status.current': 'Current state: {state}',
  'status.choose': 'New state',
  'status.apply': 'Change state',
  'status.changedFor': '{name} is now {state}',
  'status.action.enabled': 'Enable',
  'status.action.disabled': 'Disable',
  'status.action.noAccess': 'Remove access',
  'status.action.toDelete': 'Mark for deletion',
  'status.help.enabled': 'The normal state of an account in use.',
  'status.help.disabled': 'Suspended, during a long absence for instance.',
  'status.help.noAccess':
    'Kept in the directory, with no access to the services.',
  'status.help.toDelete': 'Marked for deletion.',
  'state.enabled': 'Active',
  'state.disabled': 'Disabled',
  'state.noAccess': 'No access',
  'state.toDelete': 'To delete',

  'lock.badge': 'Locked',
  'lock.since': 'Locked on {date}, after too many failed sign-ins.',
  'lock.administrative':
    'Locked by an administrator or a provisioning tool, not by failed sign-ins: it is lifted where it was set.',
  'lock.administrativeSince':
    'Locked on {date} by an administrator or a provisioning tool, not by failed sign-ins: it is lifted where it was set.',
  'lock.unlock': 'Unlock',
  'lock.unlocked': '{name} is unlocked and can sign in again.',

  'password.title': 'Reset password',
  'password.generateHint': 'Leave empty to generate a password',
  'password.choose': 'Set a password',
  'password.forceChange': 'Require a change at next sign-in',
  'password.forceChangeHint':
    'Asked at sign-in only if the account’s password policy requires a change after a reset, and the identity provider applies it.',
  'password.generatedTitle': 'New password — {name}',
  'password.generatedHelp':
    'Give this password to {name}. It will not be shown again.',
  'password.mustChange': 'They will have to change it when they next sign in.',
  'password.copyFailed': 'Select the password to copy it',
  'password.done': 'Done',
  'password.leaveUncopied': 'Close without copying the password?',
  'form.discardQuestion': 'Discard what you typed?',
  'form.keepEditing': 'Keep editing',
  'form.discard': 'Discard',
  'form.helpOn': 'Help on {label}',
  'password.set': 'Password changed',
  'password.confirmButton': 'Reset password',

  'delete.notEmpty': '{name} is not empty: move or delete its entries first',
  'delete.inUse':
    '{name} is still used by entries ({field}): change them first',
  'delete.title': 'Delete {name}?',
  'delete.irreversible': 'This cannot be undone.',
  'delete.leavesGroups': '{name} will be removed from: {groups}.',
  'delete.groupsUnknown': 'The groups {name} belongs to could not be listed.',
  'delete.preferDisable':
    'To stop access without deleting, set the state to Disabled instead.',
  'delete.button': 'Delete {name}',
  'delete.membersStay.one':
    'Its {count} member stays in the directory; only the group goes.',
  'delete.membersStay.other':
    'Its {count} members stay in the directory; only the group goes.',
  'delete.groupButton': 'Delete group',
  'delete.organizationButton': 'Delete organization',
  'delete.manyTitle.one': 'Delete {count} entry?',
  'delete.manyTitle.other': 'Delete {count} entries?',
  'delete.manyButton.one': 'Delete {count} entry',
  'delete.manyButton.other': 'Delete {count} entries',
  'delete.andMore': 'and {count} more',
  'delete.done': 'Deleted',
  'delete.failed': '{name}: {error}',
  'delete.trashed.one':
    'It can be restored from Deleted items for {count} day.',
  'delete.trashed.other':
    'It can be restored from Deleted items for {count} days.',
  'delete.trashedMany.one':
    'They can be restored from Deleted items for {count} day.',
  'delete.trashedMany.other':
    'They can be restored from Deleted items for {count} days.',

  'nav.trash': 'Deleted items',
  'trash.intro.one':
    'Deleted items are kept here {count} day, then deleted for good.',
  'trash.intro.other':
    'Deleted items are kept here {count} days, then deleted for good.',
  'trash.empty': 'Nothing deleted is waiting here.',
  'trash.truncated':
    'The server lists {count} entries at most: some deleted items are not shown.',
  'trash.column.name': 'Name',
  'trash.column.kind': 'Type',
  'trash.column.from': 'Deleted from',
  'trash.column.deletedAt': 'Deleted on',
  'trash.column.deletedBy': 'Deleted by',
  'trash.column.purgedOn': 'Deleted for good on',
  'trash.column.actions': 'Actions',
  'trash.kind.account': 'Account',
  'trash.kind.group': 'Group',
  'trash.kind.organization': 'Organization',
  'trash.restore': 'Restore',
  'trash.restoreLabel': 'Restore {name}',
  'trash.purge': 'Delete for good',
  'trash.purgeLabel': 'Delete for good: {name}',
  'trash.restoreTitle': 'Restore {name}?',
  'trash.restoreInto': '{name} goes back to {organization}.',
  'trash.restoreBack': '{name} goes back where it was deleted from.',
  'trash.membershipsBack': 'Groups and roles are put back.',
  'trash.membershipsLost':
    'Groups and roles are not put back: add them again after the restore.',
  'trash.restoreButton': 'Restore',
  'trash.chooseOrganization':
    '{organization} no longer exists, or you no longer manage it: choose where to restore {name}.',
  'trash.target': 'Restore into',
  'trash.noTarget': 'You manage no organization to restore it into.',
  'trash.restored': 'Restored: {name}',
  'trash.taken':
    '{value} has been used by another entry since the deletion: change it on that entry first.',
  'trash.placeTaken':
    'Another entry has taken the place of {name} since the deletion.',
  'trash.missingTarget':
    'Cannot restore {name}: {value} ({field}) no longer exists. Restore {value} first if it is in Deleted items.',
  'trash.purgeTitle': 'Delete {name} for good?',
  'trash.purged': 'Deleted for good: {name}',

  'nav.history': 'History',
  'history.title': 'History',
  'history.intro.one':
    'The changes made to the directory, newest first, in the branches you read. Records are kept {count} day.',
  'history.intro.other':
    'The changes made to the directory, newest first, in the branches you read. Records are kept {count} days.',
  'history.filters': 'Filters',
  'history.filter.from': 'From',
  'history.filter.to': 'To',
  'history.filter.actor': 'Changed by',
  'history.filter.actorHint': 'Identifier',
  'history.filter.operation': 'Change',
  'history.filter.type': 'Entry type',
  'history.filter.organization': 'Organization',
  'history.filter.apply': 'Filter',
  'history.operation.created': 'Created',
  'history.operation.changed': 'Changed',
  'history.operation.moved': 'Moved',
  'history.operation.renamed': 'Renamed',
  'history.filter.moved': 'Moved or renamed',
  'history.operation.deleted': 'Deleted',
  'history.operation.restored': 'Restored',
  'history.operation.purged': 'Deleted for good',
  'history.type.account': 'Account',
  'history.type.group': 'Group',
  'history.type.organization': 'Organization',
  'history.automatic': 'Automatic',
  'history.change.value': '{attribute}: {from} → {to}',
  'history.change.added': 'added {values}',
  'history.change.removed': 'removed {values}',
  'history.change.sampled': '{values} ({count} in all)',
  'history.change.list': '{attribute}: {changes}',
  'history.change.secret': '{attribute}: changed (the value is not recorded)',
  'history.change.ruleCut': 'a rule too long to be recorded whole',
  'history.empty': 'No change recorded in the branches you read.',
  'history.emptyFiltered': 'No change matches these filters.',
  'history.none':
    'No change to this entry is recorded in the branches you read.',
  'history.notFollowed':
    'The server could not follow this entry’s History: it may have been moved or deleted meanwhile.',
  'history.orgPartial':
    'Some organizations could not be listed: the filter offers those read.',
  'history.orgUnread':
    'The organizations could not be read: the organization filter is not offered.',
  'history.more': 'Show more',
  'history.export': 'Export CSV',
  'history.fileName': 'history',
  'history.exported.one': '{count} change exported',
  'history.exported.other': '{count} changes exported',
  'history.exportCapped':
    'The file holds the latest {count} changes only: narrow the filters to export the others.',
  'history.column.time': 'Time (UTC)',
  'history.column.who': 'Changed by',
  'history.column.operation': 'Change',
  'history.column.kind': 'Entry type',
  'history.column.entry': 'Entry',
  'history.column.dn': 'DN',
  'history.column.organization': 'Organization',
  'history.column.changes': 'Details',

  'upcoming.title': 'Upcoming',
  'upcoming.window.one':
    'Disables and deletions scheduled in the next {count} day, in your branches.',
  'upcoming.window.other':
    'Disables and deletions scheduled in the next {count} days, in your branches.',
  'upcoming.disable': 'To be disabled ({count})',
  'upcoming.deletion': 'To be deleted ({count})',
  'upcoming.empty': 'Nothing is scheduled in your branches',
  'upcoming.failed': 'The scheduled disables and deletions could not be read.',
  'upcoming.truncated':
    'The server lists {count} accounts at most: some scheduled actions are not shown.',
  'upcoming.column.name': 'Name',
  'upcoming.column.date': 'Date',
  'upcoming.column.actions': 'Actions',
  'upcoming.postpone': 'Postpone…',
  'upcoming.cancel': 'Cancel',
  'upcoming.postponeDisable': 'Postpone the disable of {name}',
  'upcoming.postponeDeletion': 'Postpone the deletion of {name}',
  'upcoming.cancelDisable': 'Cancel the disable of {name}',
  'upcoming.cancelDeletion': 'Cancel the deletion of {name}',
  'upcoming.newDate': 'New date',
  'upcoming.newDateHint': 'A date from today onwards',
  'upcoming.postponeButton': 'Postpone',
  'upcoming.disableMoved': '{name} will be disabled on {date}',
  'upcoming.deletionMoved': '{name} will be deleted on {date}',
  'upcoming.disableCancelled': '{name} will no longer be disabled',
  'upcoming.deletionCancelled': '{name} will no longer be deleted',
  'schedule.disableOn': 'Will be disabled on {date}',
  'schedule.deletionOn': 'Will be deleted on {date}',
  'passwordStatus.expiresOn': 'Password expires on {date}',
  'passwordStatus.expired': 'Password expired',
  'passwordStatus.policy': 'Password policy: {policy}',
  'passwordWatch.locked': 'Locked accounts ({count})',
  'passwordWatch.lockedTitle': 'Locked accounts',
  'passwordWatch.lockedHelp':
    'Locked after too many failed sign-ins. Unlock an account from its row or its card.',
  'passwordWatch.lockedEmpty': 'No account is locked',
  'passwordWatch.lockedFailed': 'The locked accounts could not be read.',
  'passwordWatch.expiring': 'Passwords expiring soon ({count})',
  'passwordWatch.expiringTitle': 'Passwords expiring soon',
  'passwordWatch.expiringHelp.one':
    'Within the next {count} day. Reset a password from the account’s row or its card.',
  'passwordWatch.expiringHelp.other':
    'Within the next {count} days. Reset a password from the account’s row or its card.',
  'passwordWatch.expiringEmpty.one':
    'No password expires in the next {count} day',
  'passwordWatch.expiringEmpty.other':
    'No password expires in the next {count} days',
  'passwordWatch.expiringFailed':
    'The passwords expiring soon could not be read.',
  'passwordWatch.truncated':
    'More accounts matched than were read: some may not be shown.',
  'passwordWatch.unlockNamed': 'Unlock {name}',
  'passwordWatch.resetNamed': 'Reset the password of {name}',
  'passwordWatch.column.name': 'Name',
  'passwordWatch.column.identifier': 'Identifier',
  'passwordWatch.column.mail': 'Mail',
  'passwordWatch.column.organization': 'Organization',
  'passwordWatch.column.lockedAt': 'Locked since',
  'passwordWatch.column.failures': 'Failed sign-ins',
  'passwordWatch.column.expiresAt': 'Expires on',
  'passwordWatch.column.actions': 'Actions',
  'policyField.label': 'Password policy',
  'policyField.default': 'Default policy',
  'policyField.defaultNamed': 'Default policy ({policy})',
  'policyField.saveFailed':
    'Saved; the password policy could not be applied: {reason}',
  'policyField.failed':
    'The password policies could not be read: the account’s is left as it is.',
  'policyField.statusFailed':
    'The account’s password policy could not be read: it is left as it is.',
  'bulk.applyPolicy': 'Apply a password policy…',
  'bulk.policyTitle.one': 'Apply a password policy — {count} account',
  'bulk.policyTitle.other': 'Apply a password policy — {count} accounts',
  'bulk.policyApply': 'Apply',
  'bulk.policyDone.one': 'Policy {policy} applied to {count} account',
  'bulk.policyDone.other': 'Policy {policy} applied to {count} accounts',
  'bulk.defaultPolicyDone.one': 'Default policy applied to {count} account',
  'bulk.defaultPolicyDone.other': 'Default policy applied to {count} accounts',
  'bulk.resetPasswords': 'Reset passwords…',
  'bulk.passwordsTitle.one': 'Reset the password of {count} account',
  'bulk.passwordsTitle.other': 'Reset the passwords of {count} accounts',
  'bulk.passwordsGenerated':
    'A new password is generated for each account and shown once.',
  'bulk.passwordsReset.one': 'Reset {count} password',
  'bulk.passwordsReset.other': 'Reset {count} passwords',
  'bulk.passwordsDone.one': '{count} password reset',
  'bulk.passwordsDone.other': '{count} passwords reset',
  'bulk.passwordsShown': 'New passwords',
  'bulk.passwordsKeep':
    'These passwords are shown once: keep them safe, and once handed out delete the file and clear them from the clipboard history.',
  'bulk.passwordsMustChange':
    'Each account will have to change its password at its next sign-in.',
  'bulk.passwordColumn': 'Password',
  'bulk.passwordsDownload': 'Download as CSV',
  'bulk.passwordsCopyFailed': 'Select the passwords to copy them',
  'bulk.passwordsLeave': 'Close? The passwords will not be shown again.',
  'bulk.notReset.one': '{count} account was not reset:',
  'bulk.notReset.other': '{count} accounts were not reset:',
  'bulk.leftOutPasswords.one':
    '{count} account whose password you may not set is left out.',
  'bulk.leftOutPasswords.other':
    '{count} accounts whose password you may not set are left out.',
  'reminder.default': 'Deployment default',
  'reminder.none': 'No reminder',
  'reminder.days.one': '{count} day before',
  'reminder.days.other': '{count} days before',
  'reminder.daysList': '{days} days before',

  'org.changedAbove':
    '{name} is changed by the administrator above you; you manage what it contains',
  'reference.readOnly':
    'Reference data is kept outside the console: you can read it and use it in forms',
  'group.delegatedMembers':
    'You manage the members from your organizations; the other members are hidden',
  'transit.branch': 'Transit',
  'transit.badge': 'In transit',
  'transit.claim': 'Claim…',
  'transit.claimTitle': 'Claim {name}',
  'rename.action': 'Rename…',
  'rename.title': 'Rename {name}',
  'rename.newIdentifier': 'New identifier',
  'rename.newName': 'New name',
  'rename.today': 'Today: {id}',
  'rename.signIn': '{name} will sign in with the new identifier.',
  'rename.keeps': 'Groups, delegations and department stay as they are.',
  'rename.groupKeeps':
    'Its members and owners stay as they are; the groups and delegations naming it follow the new name.',
  'rename.button': 'Rename',
  'rename.unchanged': 'Type a new value: this one is the current one.',
  'rename.taken': '{value} is already taken',
  'rename.done': '{old} is now {new}',
  'rename.unfinished':
    '{old} is now {new}, but some groups, owners or delegations still name {old}. Retry to finish updating them.',
  'rename.stillUnfinished':
    'Some entries could not be updated yet: retry later.',
  'orgMove.action': 'Move…',
  'orgMove.title': 'Move {name}',
  'orgMove.target': 'Under the organization',
  'orgMove.choose': 'Choose an organization',
  'orgMove.follows':
    'Its people, groups and sub-organizations move with it, and their Department path follows.',
  'orgMove.button': 'Move',
  'orgMove.noTarget': 'You write in no other organization it could go under',
  'orgMove.done': '{name} moved under {organization}',
  'orgMove.unfinished':
    '{name} is moved under {organization}, but some entries under it still show the former path. Retry to finish updating them.',
  'orgMove.unavailable':
    'The server cannot move organizations: it does not load core/ldap/departmentSync, which updates the entries under them.',
  'orgMove.noAnswer':
    'The server did not answer in time: the move of {name} may still be running. Reload the page in a minute to see where it stands, and move it again only if it did not.',
  'transit.target': 'Into the organization',
  'transit.noTarget': 'You write in no organization that could take it',
  'transit.claimed': '{name} moved to {organization}',
  'transit.handOver': 'Hand over',
  'transit.claimButton': 'Claim into {organization}',
  'transit.claimSubmit': 'Claim',
  'transit.search.one':
    'Type {count} character of the organization’s name or path',
  'transit.search.other':
    'Type {count} characters of the organization’s name or path',
  'transit.searchTruncated':
    'Only the first organizations found are shown: type more of the name to find the others',
  'transit.searchFailedBranches':
    'Some of your branches could not be searched: their organizations are missing',
  'transit.handOverTitle': 'Hand {name} over?',
  'transit.handOverLeaves': '{name} leaves {organization} for Transit.',
  'transit.alsoRemove': 'Also remove {name} from:',
  'transit.staysIn': '{name} stays in {groups}, which you do not manage.',
  'transit.stillIn': '; still in {groups}',
  'transit.noLongerIn': '; no longer in {groups}',
  'transit.handOverConfirm':
    'Every administrator will see this entry and may claim it; you will no longer manage it.',
  'transit.handOverConfirmAddressed':
    'Every administrator will see this entry. Any of them may claim it, unless you address it to an organization below: then only its administrators may. You will no longer manage it.',
  'transit.handedOver': '{name} is in transit',
  'transit.handedOverFrom': '{name} ({from}) is in transit',
  'transit.waiting': 'Waiting in transit ({count})',
  'transit.waitingHelp':
    'Handed over between administrators: claim those that belong to you.',
  'transit.waitingHelpReadOnly':
    'Handed over between administrators: no branch you write can take them.',
  'transit.to': 'To',
  'transit.toHint.one':
    'Leave it to any administrator, or type {count} character of an organization’s name or path: only its administrators may then claim the entry',
  'transit.toHint.other':
    'Leave it to any administrator, or type {count} characters of an organization’s name or path: only its administrators may then claim the entry',
  'transit.anyAdministratorTransit': 'Any administrator (Transit)',
  'transit.note': 'Note for the receiving administrator',
  'transit.noteHint': 'Optional, at most {count} characters',
  'transit.handedOverTo': '{name} is in transit for {to}',
  'transit.handedOverFromTo': '{name} ({from}) is in transit for {to}',
  'transit.for': 'For',
  'transit.anyAdministrator': 'Any administrator',
  'transit.forOrganization': 'For {organization}',

  'save.done': 'Saved',
  'create.done': 'Created',
  'create.doneNamed': '{name} created',

  'refusal.unique': '{field} “{value}” is already used by another entry.',
  'refusal.uniqueTrashed':
    '“{value}” belongs to a deleted entry kept in Deleted items: delete that entry for good there to use “{value}” again.',
  'refusal.domain':
    '{field}: {domain} is not a mail domain of this organization. Allowed: {domains}.',
  'refusal.forbidden':
    'You do not administer {name}: this change is not yours to make.',
  'refusal.helpdesk':
    'This account holds a role on an organization you do not administer: only its administrators can change it.',
  'refusal.server': 'The server refused: {message}',
  'refusal.seeField': 'Not saved: see the highlighted field',
  'refusal.password': 'The password does not meet the password policy.',
  'refusal.passwordRules': 'Password refused. {rules}',

  'nav.policies': 'Password policies',
  'policy.new': 'New policy',
  'policy.name': 'Name',
  'policy.default': 'Default',
  'policy.open': 'Open the policy {name}',
  'policy.empty': 'No password policy',
  'policy.column.maxAge': 'Expires after',
  'policy.column.minLength': 'Minimum length',
  'policy.column.lockout': 'Lockout',
  'policy.never': 'Never',
  'policy.noLockout': 'Off',
  'policy.lockoutFor': '{after}, {duration}',
  'policy.untilUnlocked': 'until unlocked',
  'policy.title.new': 'New password policy',
  'policy.title.edit': 'Password policy {name}',
  'policy.group.expiry': 'Expiry',
  'policy.group.quality': 'Quality',
  'policy.group.lockout': 'Lockout',
  'policy.group.changes': 'Changes',
  'policy.group.directory': 'Set in the directory',
  'policy.unitOf': '{field} — unit',
  'policy.unit.days': 'days',
  'policy.unit.hours': 'hours',
  'policy.unit.minutes': 'minutes',
  'policy.unit.seconds': 'seconds',
  'policy.boolean.unset': 'Not set ({value})',
  'policy.boolean.yes': 'Yes',
  'policy.boolean.no': 'No',
  'policy.quality.unset': 'Not set (no check)',
  'policy.quality.0': 'No check',
  'policy.quality.1': 'Check when possible',
  'policy.quality.2': 'Check required',
  'policy.hint.pwdMaxAge': 'Empty or 0: the password never expires',
  'policy.hint.pwdLockoutDuration':
    'Empty or 0: the account stays locked until an administrator unlocks it',
  'policy.hint.pwdCheckModuleArg':
    'Read by the check module slapd loads, ppm for instance: one setting per line',
  'policy.error.name': 'A name is required',
  'policy.error.taken': 'A password policy is already named {name}',
  'policy.error.integer': 'A whole number, 0 or more',
  'policy.created': 'Password policy created',
  'policy.saved': 'Password policy saved',
  'policy.deleted': 'Password policy deleted',
  'policy.deleteTitle': 'Delete the password policy {name}?',
  'policy.deleteButton': 'Delete policy',
  'policy.inUse': '{name} is the default policy, or accounts still use it',
  'policy.lockoutAfter.one': 'After {count} failure',
  'policy.lockoutAfter.other': 'After {count} failures',
  'policy.duration.days.one': '{count} day',
  'policy.duration.days.other': '{count} days',
  'policy.duration.hours.one': '{count} hour',
  'policy.duration.hours.other': '{count} hours',
  'policy.duration.minutes.one': '{count} minute',
  'policy.duration.minutes.other': '{count} minutes',
  'policy.duration.seconds.one': '{count} second',
  'policy.duration.seconds.other': '{count} seconds',
  'policy.attr.pwdMaxAge': 'Password expires after',
  'policy.attr.pwdExpireWarning': 'Warn before expiry',
  'policy.attr.pwdGraceAuthNLimit': 'Sign-ins allowed once expired',
  'policy.attr.pwdGraceExpiry': 'Those sign-ins allowed during',
  'policy.attr.pwdMaxIdle': 'Account unused for',
  'policy.attr.pwdMinAge': 'Minimum time between changes',
  'policy.attr.pwdMinLength': 'Minimum length',
  'policy.attr.pwdMaxLength': 'Maximum length',
  'policy.attr.pwdInHistory': 'Previous passwords refused',
  'policy.attr.pwdCheckQuality': 'Quality check',
  'policy.attr.pwdUseCheckModule': 'Use the check module',
  'policy.attr.pwdCheckModuleArg': 'Check module configuration',
  'policy.attr.pwdLockout': 'Lock accounts out',
  'policy.attr.pwdMaxFailure': 'Failures before lockout',
  'policy.attr.pwdLockoutDuration': 'Lockout lasts',
  'policy.attr.pwdFailureCountInterval': 'Failures forgotten after',
  'policy.attr.pwdMaxRecordedFailure': 'Failures recorded at most',
  'policy.attr.pwdMinDelay': 'Delay after a failure, at first',
  'policy.attr.pwdMaxDelay': 'Delay after a failure, at most',
  'policy.attr.pwdMustChange': 'Change required after a reset',
  'policy.attr.pwdAllowUserChange': 'Users may change their password',
  'policy.attr.pwdSafeModify': 'Current password required to change it',
  'policy.attr.pwdAttribute': 'Applies to',
  'policy.attr.pwdCheckModule': 'Check module',
  'nav.administrators': 'Administrators',
  'administrators.intro':
    'Who holds a role on the organizations you can read. A role covers the organizations below the one naming it.',
  'administrators.empty':
    'No one holds a role on the organizations you can read.',
  'administrators.noMatch': 'No one matches this filter.',
  'administrators.filter': 'Filter administrators',
  'administrators.truncated':
    'Only the first {count} organizations naming someone are listed.',
  'administrators.groupsTruncated':
    'Only the first {count} delegated groups are listed.',
  'administrators.export': 'Export ({count})',
  'administrators.inactive': 'Account not active',
  'administrators.stateUnknown': 'Unknown',
  'administrators.role.admins': 'Administrator',
  'administrators.role.helpdesk': 'Helpdesk',
  'administrators.role.readers': 'Reader',
  'administrators.through': '{role} (named {named} here)',
  'administrators.column.name': 'Name',
  'administrators.column.id': 'Identifier',
  'administrators.column.email': 'Email',
  'administrators.column.role': 'Role',
  'administrators.column.organization': 'Organization',
  'administrators.column.state': 'State',
  'administrators.column.group': 'Group',
  'administrators.column.delegatedTo': 'Members managed from',
  'administrators.groups': 'Delegated groups',
  'administrators.groupsIntro':
    'In these groups, the administrators of the organizations named add and remove their own members. Belonging to such a group grants nothing.',
  // An account's Twake services, on its card (#420)
  'services.title': 'Services',
  'services.name.mail': 'Mail',
  'services.name.calendar': 'Calendar',
  'services.name.workplace': 'Workplace',
  'services.state.ready': 'Ready',
  'services.state.pending': 'Being set up',
  'services.state.missing': 'Not set up',
  'services.state.error': 'Error',
  'services.none': 'The server sets up no service for this account.',
  'services.refused': 'You may not see this account’s services.',
  'services.notFound':
    'The server finds no such account: it may have been renamed or deleted meanwhile.',
  'services.unread': 'The services could not be read ({reason})',
  'services.setup': 'Set up again',
  'services.setupNamed': 'Set up again: {service}',
  'services.setupDone': '{service} was set up again: {state}.',
  'services.setupFailed': '{service} could not be set up ({reason})',
  'services.setupRefused': 'You may not set up this account’s services.',
  'services.setupNotFound':
    '{service} could not be set up: the server finds no such account, or no longer offers this service.',
  'who.title': 'Who administers this',
  'who.chain': 'Organizations holding it, nearest first',
  'who.none':
    'No one holds a role on the organizations holding it that you can read.',
  'who.enclosing':
    'It also lies in organizations above, which you cannot read: their administrators are not named here.',
  'who.unread': 'Some names could not be read: their identifiers are shown.',
  'who.delegated': 'Members managed from other organizations',
  'who.noManager': 'no administrator you can see',
  'who.delegatedIntro':
    'The administrators named on each organization, or on one below it, add and remove the members attached under their own organization.',
  'who.delegatedTruncated':
    'Only the first {count} organizations of a delegated one are listed.',
  'who.you': 'You',
  'who.you.write': 'You can change it.',
  'who.you.delete': 'You can delete it.',
  'who.you.holds': 'You administer what it holds.',
  'who.you.help':
    'As its helpdesk, you can set its password, unlock it and switch it between Active and Disabled.',
  'who.you.members':
    'You can add and remove its members from your own organizations.',
  'who.you.read': 'You can read it, not change it.',
};

const fr: Catalogue = {
  'app.title': 'Twake Directory Manager',
  'app.loading': 'Chargement…',
  'app.error': 'Une erreur est survenue',
  'app.failed': 'Une erreur est survenue : {cause}',
  'app.retry': 'Réessayer',
  'app.close': 'Fermer',
  'app.cancel': 'Annuler',
  'app.save': 'Enregistrer',
  'app.create': 'Créer',
  'app.edit': 'Modifier',
  'app.delete': 'Supprimer',
  'app.back': 'Retour',
  'app.language': 'Langue',
  'language.name': 'Français',
  'app.logout': 'Se déconnecter',
  'app.apps': 'Applications',
  'app.notFound': 'Il n’y a pas de page à cette adresse.',
  'app.notFoundTitle': 'Page introuvable',
  'app.skipToContent': 'Aller au contenu principal',
  'app.highContrast': 'Contraste élevé',
  'app.languageHint':
    'L’interface change de langue dès qu’une langue est choisie.',
  'app.toOverview': 'Aller à l’accueil',

  'nav.dashboard': 'Vue d’ensemble',
  'nav.reference': 'Référentiels',

  'scope.title': 'Vous administrez',
  'scope.helpdeskTitle': 'Assistance de',
  'scope.readerTitle': 'Lecture seule',
  'scope.none': 'Vous n’administrez aucune branche',
  'scope.nothing':
    'Vous n’administrez aucune branche : il n’y a rien à gérer ici pour vous.',
  'scope.unrestricted': 'Accès sans restriction',
  'scope.undescribed':
    'Vos droits ne sont pas décrits par le serveur — il vérifie chaque action',
  'scope.unavailable':
    'Vos permissions n’ont pas pu être lues ({error}) — lecture seule tant qu’elles ne le sont pas',
  'scope.read': 'lecture',
  'scope.write': 'écriture',
  'scope.delete': 'suppression',
  'scope.helpdesk': 'mots de passe, déverrouillage et Actif ou Désactivé',

  'dashboard.welcome': 'Connecté en tant que {user}',
  'dashboard.welcomeNamed': 'Connecté en tant que {name} ({email})',
  'dashboard.noRightsTitle': 'Il n’y a rien à gérer ici pour vous',
  'dashboard.noRightsBody':
    'Votre compte ({name}) n’administre aucune partie de l’annuaire. Pour gérer des utilisateurs ou des groupes, demandez à l’administrateur de l’annuaire de vous nommer administrateur local de votre organisation.',
  'dashboard.noRightsBodyUnknown':
    'Votre compte n’administre aucune partie de l’annuaire. Pour gérer des utilisateurs ou des groupes, demandez à l’administrateur de l’annuaire de vous nommer administrateur local de votre organisation.',
  'dashboard.entities': 'Ce que vous pouvez gérer',
  'dashboard.create': 'Créer : {entity}',
  'dashboard.create.users': 'Créer un utilisateur',
  'dashboard.create.groups': 'Créer un groupe',
  'dashboard.create.organizations': 'Créer une organisation',
  'dashboard.create.positions': 'Créer un poste',
  'dashboard.create.titles': 'Créer une civilité',
  'dashboard.create.accountStatuses': 'Créer un état de compte',
  'dashboard.create.listTypes': 'Créer un type de liste',
  'dashboard.create.mailboxTypes': 'Créer un type de groupe',
  'dashboard.create.domains': 'Créer un domaine',
  'dashboard.noCreate': 'Création non autorisée ici',

  'list.open': 'Ouvrir',
  'list.listEverything': 'Lister sans rechercher',
  'list.imported': 'Dernier import ({count})',
  'list.backToSearch': 'Revenir à la recherche',
  'list.search': 'Rechercher',
  'list.searchIn': 'dans',
  'list.searchLabel': 'Rechercher dans {entity}',
  'list.searchInLabel': 'Rechercher dans',
  'list.searchAnywhere': 'Tous les champs',
  'list.searchGuard.one':
    'Saisissez au moins {count} caractère pour rechercher',
  'list.searchGuard.other':
    'Saisissez au moins {count} caractères pour rechercher',
  'list.empty': 'Rien à afficher',
  'list.noMatch': 'Aucune entrée ne correspond',
  'search.label': 'Rechercher dans l’annuaire',
  'search.results': 'Comptes, groupes et organisations trouvés',
  'search.people': 'Personnes',
  'search.seeAll': 'Tout voir dans {list}',
  'search.moreOrganizations':
    'D’autres organisations correspondent : précisez la recherche.',
  'list.cutTruncated':
    'L’annuaire n’a renvoyé que ses premières correspondances : une partie de {path} peut manquer',
  'list.truncated.one':
    'Seule {count} entrée est affichée ; il y en a d’autres. Utilisez la recherche pour les trouver.',
  'list.truncated.other':
    'Seules {count} entrées sont affichées ; il y en a d’autres. Utilisez la recherche pour les trouver.',
  'list.tooMany':
    'Trop d’entrées pour les afficher toutes : affinez la recherche.',
  'list.failed':
    'La liste n’a pas pu être chargée. Si l’annuaire contient beaucoup d’entrées, affinez la recherche.',
  'list.error': 'La liste n’a pas pu être chargée',
  'list.refused': 'Vous n’avez pas accès à ces entrées',
  'list.count': '{from}–{to} sur {total}',
  'list.perPage': 'Par page',
  'list.previous': 'Précédent',
  'list.next': 'Suivant',
  'list.selected.one': '{count} sélectionné',
  'list.selected.other': '{count} sélectionnés',
  'list.selectionCleared': 'Sélection effacée',
  'list.export': 'Exporter la sélection',
  'list.exportAll': 'Tout exporter ({count})',
  'list.exportShown': 'Colonnes affichées',
  'list.exportFields': 'Tous les champs',
  'list.exportTruncated.one':
    'Seule la première entrée renvoyée par le serveur',
  'list.exportTruncated.other':
    'Seules les {count} premières entrées renvoyées par le serveur',
  'list.deleteSelected': 'Supprimer la sélection',
  'list.selectAll': 'Sélectionner toutes les lignes de la page',
  'list.selectNamed': 'Sélectionner {name}',
  'list.filters': 'Filtres',
  'list.filterAll': 'Tous',
  'list.subOrganizations': 'Sous-organisations comprises',
  'list.clearFilters': 'Effacer les filtres',
  'list.noFilterMatch': 'Aucune entrée ne correspond à ces filtres',
  'list.filteredFrom': '(filtrées parmi {count})',
  'list.truncatedApplies.one':
    'Le tri et les filtres ne portent que sur la première entrée lue.',
  'list.truncatedApplies.other':
    'Le tri et les filtres ne portent que sur les {count} premières entrées lues.',

  'detail.attributes': 'Fiche',
  'detail.relations': 'Entrées liées',
  'detail.emptyRelations': 'Aucune entrée liée',
  'detail.more.one':
    'Et {count} autre entrée, non affichée ici : recherchez-la dans les listes.',
  'detail.more.other':
    'Et {count} autres entrées, non affichées ici : recherchez-les dans les listes.',
  'detail.moreUncounted':
    'Et d’autres entrées, plus que l’annuaire n’en liste d’un coup : recherchez-les dans les listes.',
  'detail.actions': 'Actions',
  'detail.notFound': 'Cette entrée n’existe plus',
  'detail.refused': 'Vous n’avez pas accès à cette entrée',
  'detail.dn': 'Nom distinctif (DN)',
  'detail.copy': 'Copier',
  'detail.copied': 'Copié',
  'detail.copyFailed': 'Sélectionnez le DN pour le copier',
  'detail.showEmpty': 'Afficher les champs vides ({count})',
  'detail.technical': 'Détails techniques',
  'detail.bytes': '{count} octets',
  'detail.moreActions': 'Plus',
  'detail.group.identity': 'Identité',
  'detail.group.organization': 'Organisation',
  'detail.group.contact': 'Coordonnées',
  'detail.group.mailbox': 'Boîte aux lettres',
  'detail.group.lifecycle': 'Cycle de vie',

  'groups.section': 'Groupes',
  'bulk.addToGroups': 'Ajouter à un groupe…',
  'bulk.addTitle.one': 'Ajouter {count} compte à des groupes',
  'bulk.addTitle.other': 'Ajouter {count} comptes à des groupes',
  'bulk.added.one': '{count} compte ajouté à {groups}',
  'bulk.added.other': '{count} comptes ajoutés à {groups}',
  'bulk.alreadyIn.one': '{count} compte était déjà dans {groups}',
  'bulk.alreadyIn.other': '{count} comptes étaient déjà dans {groups}',
  'bulk.changeState': 'Changer l’état…',
  'bulk.stateTitle.one': 'Changer l’état — {count} compte',
  'bulk.stateTitle.other': 'Changer l’état — {count} comptes',
  'bulk.progress.one': '{done} sur {count} compte',
  'bulk.progress.other': '{done} sur {count} comptes',
  'bulk.leftOut.one':
    '{count} compte que vous n’administrez pas est laissé de côté.',
  'bulk.leftOut.other':
    '{count} comptes que vous n’administrez pas sont laissés de côté.',
  'bulk.leftOutEntries.one':
    '{count} entrée que vous n’administrez pas est laissée de côté.',
  'bulk.leftOutEntries.other':
    '{count} entrées que vous n’administrez pas sont laissées de côté.',
  'bulk.leftOutMove.one':
    '{count} entrée écartée : vous ne l’administrez pas, ou elle est en transit.',
  'bulk.leftOutMove.other':
    '{count} entrées écartées : vous ne les administrez pas, ou elles sont en transit.',
  'bulk.stateDone.one': '{count} compte est maintenant {state}',
  'bulk.stateDone.other': '{count} comptes sont maintenant {state}',
  'bulk.refused.one': '{count} compte a été refusé :',
  'bulk.refused.other': '{count} comptes ont été refusés :',
  'bulk.moveTo': 'Déplacer vers…',
  'bulk.move.one': 'Déplacer {count} entrée',
  'bulk.move.other': 'Déplacer {count} entrées',
  'bulk.moveNone': 'Aucune organisation choisie',
  'bulk.moveNoTarget':
    'Vous n’écrivez dans aucune organisation où les déplacer',
  'bulk.progressEntries.one': '{done} sur {count} entrée',
  'bulk.progressEntries.other': '{done} sur {count} entrées',
  'bulk.notMoved.one': '{count} entrée n’a pas été déplacée :',
  'bulk.notMoved.other': '{count} entrées n’ont pas été déplacées :',
  'bulk.moved.one': '{count} entrée déplacée vers {organization}',
  'bulk.moved.other': '{count} entrées déplacées vers {organization}',
  'groups.add': 'Ajouter à un groupe…',
  'members.add': 'Ajouter des membres…',
  'members.title': 'Ajouter des membres à {group}',
  'members.field': 'Membres à ajouter',
  'members.added': 'Ajout à {group} : {names}',
  'members.remove': 'Retirer {member} de {group}',
  'members.export': 'Exporter les membres',
  'members.name': 'Nom',
  'members.identifier': 'Identifiant',
  'members.email': 'Adresse e-mail',
  'members.status': 'État',
  'members.fullName': 'Nom complet',
  'members.kind': 'Type',
  'members.kindAccount': 'Compte',
  'members.kindGroup': 'Groupe',
  'members.unread':
    'Certains membres n’ont pas pu être lus : seul leur identifiant est affiché.',
  'groups.title': 'Ajouter {name} à des groupes',

  'rule.membership': 'Appartenance',
  'rule.byHand': 'Choisis à la main',
  'rule.fromRule': 'Selon une règle',
  'rule.toHand':
    'Enregistré choisi à la main, il redevient un groupe ordinaire : il garde ses membres, qui peuvent ensuite être changés.',
  'rule.match': 'Les membres sont les comptes remplissant',
  'rule.all': 'toutes ces conditions',
  'rule.any': 'l’une de ces conditions',
  'rule.fieldOf': 'Champ de la condition {n}',
  'rule.isWord': 'est',
  'rule.valueOf': '{field}, condition {n}',
  'rule.remove': 'Retirer la condition {n}',
  'rule.add': 'Ajouter une condition',
  'rule.check': 'Vérifier',
  'rule.mailDomain': 'Domaine de messagerie',
  'rule.chooseOrganization': 'Choisir une organisation',
  'rule.choose': 'Choisir…',
  'rule.unlisted': 'Liste illisible : {cause}',
  'rule.incomplete': 'Donnez une valeur à chaque condition.',
  'rule.kept':
    'La console ne sait pas afficher la règle de ce groupe : elle la garde telle quelle. Choisis à la main, le groupe redevient un groupe ordinaire.',
  'rule.partial': 'Les membres hors de vos organisations sont masqués.',
  'rule.matches.one': '{count} compte correspond',
  'rule.matches.other': '{count} comptes correspondent',
  'rule.more': 'et {count} de plus',
  'rule.delegation':
    'Le serveur tient les membres à jour : les comptes créés plus tard qui remplissent la règle rejoignent le groupe, ceux qui cessent de la remplir le quittent. Vous pouvez enregistrer une règle ne nommant que des organisations que vous administrez ; toute autre règle revient à l’administrateur global.',
  'rule.forbidden':
    'Vous ne pouvez pas enregistrer cette règle : elle prendrait des comptes hors des organisations que vous administrez. Une règle ne nommant aucune organisation revient à l’administrateur global.',
  'rule.handEdit':
    'Les membres de {group} suivent sa règle : ils ne s’ajoutent ni ne se retirent à la main. Changez la règle par Modifier.',
  'rule.handEditAway':
    'Les membres de {group} suivent sa règle : ils ne s’ajoutent ni ne se retirent à la main. Changez la règle sur la page du groupe.',
  'rule.handEditNamed':
    'Ses membres suivent sa règle : ils ne s’ajoutent ni ne se retirent à la main. Changez la règle sur la page du groupe.',
  'rule.card': 'Membres selon une règle : {conditions}',
  'rule.cardAny': 'Membres selon une règle, l’une de : {conditions}',
  'rule.cardUnread': 'Membres selon une règle que la console ne sait pas lire.',
  'rule.is': '{field} est {value}',
  'rule.isWithin': '{field} est {value}, sous-organisations comprises',
  'rule.included.one': '{count} compte toujours inclus',
  'rule.included.other': '{count} comptes toujours inclus',
  'rule.excluded.one': '{count} compte jamais inclus',
  'rule.excluded.other': '{count} comptes jamais inclus',

  'groups.field': 'Groupes à ajouter',
  'groups.search.one': 'Tapez {count} caractère du nom du groupe',
  'groups.search.other': 'Tapez {count} caractères du nom du groupe',
  'groups.confirm': 'Ajouter',
  'groups.added': '{name} ajouté à {groups}',
  'groups.removed': '{name} retiré de {group}',
  'groups.remove': 'Retirer de {group}',
  'groups.byRule': 'Membre par sa règle',

  'form.badFormat': '« {value} » n’est pas valide. {hint}',
  'form.badPattern': '« {value} » ne correspond pas au motif {pattern}',
  'form.required': 'Les champs marqués d’une * sont obligatoires',
  'form.draftRestored':
    'Restauré après une nouvelle connexion — vérifiez-le avant d’enregistrer.',
  'form.draftLost': 'Votre brouillon n’a pas pu être rouvert ({reason})',
  'form.fieldRequired': 'Obligatoire',
  'form.optional': 'Champs facultatifs ({count})',
  'form.addValue': 'Appuyez sur Entrée pour ajouter une valeur',
  'form.identifierPreview':
    '{label} : {id} (nom de connexion, modifiable ensuite par Renommer…).',
  'form.identifierTaken': 'Un numéro y est ajouté s’il est déjà pris.',
  'form.removeValue': 'Retirer {value}',
  'form.chosen': '{value} ajouté à la sélection',
  'form.chosenOne': 'Choix : {value}',
  'form.none': '—',
  'form.choose': 'Choisir…',
  'form.searchPointer.one': 'Tapez {count} caractère pour chercher',
  'form.searchPointer.other': 'Tapez {count} caractères pour chercher',
  'form.searchMember.one':
    'Tapez {count} caractère d’un nom, d’une adresse électronique ou d’un matricule',
  'form.searchMember.other':
    'Tapez {count} caractères d’un nom, d’une adresse électronique ou d’un matricule',
  'form.addDn': 'Appuyez sur Entrée pour ajouter ce DN',
  'form.addExternal': 'Ajouter {address} comme membre externe',
  'form.managedDomain':
    '{domain} est un domaine de cet annuaire : choisissez plutôt le compte',
  'form.otherDomain':
    'Une boîte partagée de {domain} n’accepte que des comptes de {domain}',
  'form.searching': 'Recherche…',
  'form.filterPointer':
    'Tapez une partie du nom, ou appuyez sur ↓ pour tout afficher',
  'form.notLinkedAbove':
    'Seul un domaine lié par une organisation au-dessus de celle-ci peut être lié ici',
  'form.notSize':
    'Attendu : une taille telle que 4 Go, 500 Mo ou 100 Ko, ou un nombre d’octets',
  'form.passwordGenerated':
    'Laissez vide pour en générer un : il s’affichera une fois le compte créé',
  'create.noPassword':
    '{name} est dans l’annuaire, sans mot de passe : utilisez Réinitialiser le mot de passe sur la fiche pour en donner un',
  'import.noPassword.one':
    '{count} compte a été créé sans mot de passe : sélectionnez-le sous Dernier import et choisissez Réinitialiser les mots de passe…',
  'import.noPassword.other':
    '{count} comptes ont été créés sans mot de passe : sélectionnez-les sous Dernier import et choisissez Réinitialiser les mots de passe…',
  'form.sizeHint': 'Une taille telle que 4 Go, 500 Mo ou 100 Ko',
  'form.pastDate': 'Attendu : aujourd’hui ou une date ultérieure',
  'form.true': 'Oui',
  'form.false': 'Non',
  'import.open': 'Importer un CSV',
  'import.title': 'Importer des {lowerEntities}',
  'import.intro':
    'Créez des entrées en masse depuis un fichier CSV, tel qu’un tableur l’enregistre. Rien n’est écrit avant que vous ayez vu ce que ferait chaque ligne.',
  'import.noteHeader':
    'La première ligne nomme les colonnes. Elles sont associées aux champs par leur nom ; vous pouvez corriger l’association avant toute vérification.',
  'import.noteMulti':
    'Un champ à plusieurs valeurs les reçoit dans une seule cellule, séparées par |.',
  'import.noteReference':
    'Une organisation, un poste ou une civilité s’écrit comme il apparaît dans le formulaire : son nom, ou le chemin complet d’une organisation.',
  'import.choose': 'Choisir un fichier CSV',
  'import.chooseHint':
    'Séparé par des virgules, des points-virgules ou des tabulations',
  'import.template': 'Télécharger un fichier vide',
  'import.templateSuffix': 'modele',
  'import.emptyFile': 'Ce fichier ne contient aucune ligne à importer.',
  'import.read.one': '{count} ligne lue dans {file}',
  'import.read.other': '{count} lignes lues dans {file}',
  'import.mappingHelp':
    'Vérifiez le champ que remplit chaque colonne. Une colonne « Ignorer » n’est pas importée.',
  'import.column': 'Colonne',
  'import.example': 'Première ligne',
  'import.attribute': 'Champ',
  'import.ignore': 'Ignorer',
  'import.unmapped':
    'Aucune colonne ne remplit ces champs obligatoires : {fields}',
  'import.twice': 'Plusieurs colonnes remplissent le même champ : {fields}',
  'import.otherFile': 'Choisir un autre fichier',
  'import.check': 'Vérifier les lignes',
  'import.checking': 'Vérification des lignes…',
  'import.ready.one': 'prête à importer',
  'import.ready.other': 'prêtes à importer',
  'import.invalid.one': 'en erreur, non importée',
  'import.invalid.other': 'en erreur, non importées',
  'import.invalidHelp':
    'Ces lignes seront écartées. Téléchargez-les, corrigez-les et importez-les à nouveau.',
  'import.allValid': 'Toutes les lignes ont passé la vérification.',
  'import.serverRules':
    'Le serveur vérifie encore chaque entrée en la créant — une adresse déjà utilisée, par exemple — et refuse celles qu’il doit refuser.',
  'import.downloadInvalid': 'Télécharger les lignes en erreur',
  'import.run.one': 'Importer {count} entrée',
  'import.run.other': 'Importer {count} entrées',
  'import.line': 'Ligne',
  'import.problem': 'Problème',
  'import.more.one': 'Et {count} autre, dans le fichier téléchargeable.',
  'import.more.other': 'Et {count} autres, dans le fichier téléchargeable.',
  'import.rejectedSuffix': 'rejets',
  'import.progress.one': '{done} sur {total} entrée traitée',
  'import.progress.other': '{done} sur {total} entrées traitées',
  'import.progressDetail': 'créées : {created}, refusées : {failed}',
  'import.progressLabel': 'Progression de l’import',
  'import.stop': 'Arrêter',
  'import.stopping': 'Arrêt en cours…',
  'import.created.one': 'créée',
  'import.created.other': 'créées',
  'import.refused.one': 'refusée par le serveur',
  'import.refused.other': 'refusées par le serveur',
  'import.notSent.one': 'non envoyée, l’import a été arrêté',
  'import.notSent.other': 'non envoyées, l’import a été arrêté',
  'import.downloadRefused': 'Télécharger les lignes refusées',
  'import.createdName': 'Nom',
  'import.table.mapping': 'Colonnes du fichier et attribut que chacune remplit',
  'import.table.problems': 'Lignes en erreur',
  'import.table.created': 'Entrées créées',
  'import.moreCreated':
    'Et {count} de plus : fermez ce panneau pour retrouver l’ensemble dans la liste.',
  'import.ambiguous': '{field} : « {value} » correspond à plusieurs entrées',
  'import.notFound': '{field} : « {value} » introuvable',
  'import.undecided':
    '{field} : « {value} » n’est pas un identifiant, et trop d’entrées le contiennent pour exclure une autre écriture : vérifiez-le, ou utilisez un DN',
  'import.notBoolean': '{field} : « {value} » n’est ni oui ni non',
  'import.notDate': '{field} : « {value} » n’est pas une date',
  'import.badFormat': '{field} : « {value} » n’est pas valide. {hint}',
  'import.badPattern':
    '{field} : « {value} » ne correspond pas au motif {pattern}',
  'import.pastDate': '{field} : « {value} » est antérieure à aujourd’hui',
  'import.notSize':
    '{field} : « {value} » n’est pas une taille, telle que 4 Go',
  'import.missing': '{field} est obligatoire',
  'import.duplicate': '{field} : « {value} » figure déjà ligne {line}',

  'tree.title': 'Organisations',
  'tree.filter': 'Filtrer',
  'tree.filterLabel': 'Filtrer les organisations',
  'tree.empty': 'Sélectionnez une organisation',
  'tree.addChild': 'Nouvelle organisation ici',
  'org.people': 'Personnes ({count})',
  'org.groups': 'Groupes ({count})',
  'org.listEveryone': 'Lister tout {name}, sous-organisations comprises',
  'org.newUserHere': 'Nouvel utilisateur ici',
  'org.newGroupHere': 'Nouveau groupe ici',
  'org.nobody': 'Personne n’est rattaché à {name}.',
  'org.noGroup': 'Aucun groupe n’est rattaché à {name}.',
  'org.noneManaged':
    'Aucune des entrées que vous gérez n’est rattachée à {name}.',
  'tree.addUnder': 'Nouvelle organisation sous {name}',
  'tree.expand': 'Développer {name}',
  'tree.collapse': 'Réduire {name}',
  'tree.leaf': '{name} n’a pas de sous-organisation',
  'tree.noMatch': 'Aucune organisation ne correspond à « {filter} »',
  'tree.noMatchOpened':
    'Aucune organisation ne correspond à « {filter} » parmi les branches ouvertes',
  'tree.firstMatches.one':
    'Première correspondance seulement — précisez le texte pour affiner',
  'tree.firstMatches.other':
    'Les {count} premières correspondances — précisez le texte pour affiner',
  'tree.unread':
    'Impossible de lire le contenu de {name} ({reason}). Rouvrez-la pour réessayer.',
  'tree.parent': 'Organisation parente',

  'status.title': 'État du compte',
  'status.change': 'Changer l’état…',
  'status.panelTitle': 'Changer l’état — {name}',
  'status.current': 'État actuel : {state}',
  'status.choose': 'Nouvel état',
  'status.apply': 'Changer l’état',
  'status.changedFor': '{name} est désormais {state}',
  'status.action.enabled': 'Activer',
  'status.action.disabled': 'Désactiver',
  'status.action.noAccess': 'Retirer l’accès',
  'status.action.toDelete': 'Marquer pour suppression',
  'status.help.enabled': 'État normal d’un compte utilisé.',
  'status.help.disabled': 'Suspendu, pendant une longue absence par exemple.',
  'status.help.noAccess': 'Conservé dans l’annuaire, sans accès aux services.',
  'status.help.toDelete': 'Marqué pour suppression.',
  'state.enabled': 'Actif',
  'state.disabled': 'Désactivé',
  'state.noAccess': 'Sans accès',
  'state.toDelete': 'À supprimer',

  'lock.badge': 'Verrouillé',
  'lock.since': 'Verrouillé le {date}, après trop d’échecs de connexion.',
  'lock.administrative':
    'Verrouillé par un administrateur ou un outil de provisionnement, pas après des échecs de connexion : il se lève là où il a été posé.',
  'lock.administrativeSince':
    'Verrouillé le {date} par un administrateur ou un outil de provisionnement, pas après des échecs de connexion : il se lève là où il a été posé.',
  'lock.unlock': 'Déverrouiller',
  'lock.unlocked':
    'Le compte de {name} est déverrouillé : la connexion est de nouveau possible.',

  'password.title': 'Réinitialiser le mot de passe',
  'password.generateHint': 'Laissez vide pour générer un mot de passe',
  'password.choose': 'Définir un mot de passe',
  'password.forceChange': 'Exiger un changement à la prochaine connexion',
  'password.forceChangeHint':
    'Demandé à la connexion seulement si la politique de mot de passe du compte exige un changement après une réinitialisation, et si le fournisseur d’identité l’applique.',
  'password.generatedTitle': 'Nouveau mot de passe — {name}',
  'password.generatedHelp':
    'Transmettez ce mot de passe à {name}. Il ne sera plus affiché.',
  'password.mustChange': 'Il devra être changé à la prochaine connexion.',
  'password.copyFailed': 'Sélectionnez le mot de passe pour le copier',
  'password.done': 'Terminé',
  'password.leaveUncopied': 'Fermer sans copier le mot de passe ?',
  'form.discardQuestion': 'Abandonner votre saisie ?',
  'form.keepEditing': 'Continuer la saisie',
  'form.discard': 'Abandonner',
  'form.helpOn': 'Aide sur {label}',
  'password.set': 'Mot de passe modifié',
  'password.confirmButton': 'Réinitialiser',

  'delete.notEmpty':
    '{name} n’est pas vide : déplacez ou supprimez d’abord ses entrées',
  'delete.inUse':
    '{name} est encore utilisé par des entrées ({field}) : modifiez-les d’abord',
  'delete.title': 'Supprimer {name} ?',
  'delete.irreversible': 'Cette action est irréversible.',
  'delete.leavesGroups': '{name} sera retiré de : {groups}.',
  'delete.groupsUnknown': 'Les groupes de {name} n’ont pas pu être listés.',
  'delete.preferDisable':
    'Pour couper l’accès sans supprimer, passez plutôt l’état à Désactivé.',
  'delete.button': 'Supprimer {name}',
  'delete.membersStay.one':
    'Son {count} membre reste dans l’annuaire ; seul le groupe disparaît.',
  'delete.membersStay.other':
    'Ses {count} membres restent dans l’annuaire ; seul le groupe disparaît.',
  'delete.groupButton': 'Supprimer le groupe',
  'delete.organizationButton': 'Supprimer l’organisation',
  'delete.manyTitle.one': 'Supprimer {count} entrée ?',
  'delete.manyTitle.other': 'Supprimer {count} entrées ?',
  'delete.manyButton.one': 'Supprimer {count} entrée',
  'delete.manyButton.other': 'Supprimer {count} entrées',
  'delete.andMore': 'et {count} de plus',
  'delete.done': 'Supprimé',
  'delete.failed': '{name} : {error}',
  'delete.trashed.one':
    'Restaurable depuis Éléments supprimés pendant {count} jour.',
  'delete.trashed.other':
    'Restaurable depuis Éléments supprimés pendant {count} jours.',
  'delete.trashedMany.one':
    'Restaurables depuis Éléments supprimés pendant {count} jour.',
  'delete.trashedMany.other':
    'Restaurables depuis Éléments supprimés pendant {count} jours.',

  'nav.trash': 'Éléments supprimés',
  'trash.intro.one':
    'Les éléments supprimés restent ici {count} jour, puis sont supprimés définitivement.',
  'trash.intro.other':
    'Les éléments supprimés restent ici {count} jours, puis sont supprimés définitivement.',
  'trash.empty': 'Aucun élément supprimé en attente.',
  'trash.truncated':
    'Le serveur liste {count} entrées au plus : certains éléments supprimés ne sont pas affichés.',
  'trash.column.name': 'Nom',
  'trash.column.kind': 'Type',
  'trash.column.from': 'Supprimé de',
  'trash.column.deletedAt': 'Supprimé le',
  'trash.column.deletedBy': 'Supprimé par',
  'trash.column.purgedOn': 'Supprimé définitivement le',
  'trash.column.actions': 'Actions',
  'trash.kind.account': 'Compte',
  'trash.kind.group': 'Groupe',
  'trash.kind.organization': 'Organisation',
  'trash.restore': 'Restaurer',
  'trash.restoreLabel': 'Restaurer {name}',
  'trash.purge': 'Supprimer définitivement',
  'trash.purgeLabel': 'Supprimer définitivement {name}',
  'trash.restoreTitle': 'Restaurer {name} ?',
  'trash.restoreInto': '{name} retourne dans {organization}.',
  'trash.restoreBack': '{name} retrouve sa place d’avant la suppression.',
  'trash.membershipsBack': 'Les groupes et les rôles sont rétablis.',
  'trash.membershipsLost':
    'Les groupes et les rôles ne sont pas rétablis : ajoutez-les à nouveau après la restauration.',
  'trash.restoreButton': 'Restaurer',
  'trash.chooseOrganization':
    '{organization} n’existe plus ou vous ne la gérez plus : choisissez où restaurer {name}.',
  'trash.target': 'Restaurer dans',
  'trash.noTarget':
    'Vous ne gérez aucune organisation où faire cette restauration.',
  'trash.restored': 'Restauré : {name}',
  'trash.taken':
    '{value} est utilisé par une autre entrée depuis la suppression : changez-le d’abord sur cette entrée.',
  'trash.placeTaken':
    'Une autre entrée a pris la place de {name} depuis la suppression.',
  'trash.missingTarget':
    'Impossible de restaurer {name} : {value} ({field}) n’existe plus. Restaurez d’abord {value} s’il figure dans Éléments supprimés.',
  'trash.purgeTitle': 'Supprimer définitivement {name} ?',
  'trash.purged': 'Supprimé définitivement : {name}',

  'nav.history': 'Historique',
  'history.title': 'Historique',
  'history.intro.one':
    'Les modifications de l’annuaire, les plus récentes d’abord, dans les branches que vous lisez. Elles sont conservées {count} jour.',
  'history.intro.other':
    'Les modifications de l’annuaire, les plus récentes d’abord, dans les branches que vous lisez. Elles sont conservées {count} jours.',
  'history.filters': 'Filtres',
  'history.filter.from': 'Du',
  'history.filter.to': 'Au',
  'history.filter.actor': 'Modifié par',
  'history.filter.actorHint': 'Identifiant',
  'history.filter.operation': 'Modification',
  'history.filter.type': 'Type d’entrée',
  'history.filter.organization': 'Organisation',
  'history.filter.apply': 'Filtrer',
  'history.operation.created': 'Création',
  'history.operation.changed': 'Modification',
  'history.operation.moved': 'Déplacement',
  'history.operation.renamed': 'Renommage',
  'history.filter.moved': 'Déplacement ou renommage',
  'history.operation.deleted': 'Suppression',
  'history.operation.restored': 'Restauration',
  'history.operation.purged': 'Suppression définitive',
  'history.type.account': 'Compte',
  'history.type.group': 'Groupe',
  'history.type.organization': 'Organisation',
  'history.automatic': 'Automatique',
  'history.change.value': '{attribute} : {from} → {to}',
  'history.change.added': 'ajout de {values}',
  'history.change.removed': 'retrait de {values}',
  'history.change.sampled': '{values} ({count} en tout)',
  'history.change.list': '{attribute} : {changes}',
  'history.change.secret':
    '{attribute} : modifié (la valeur n’est pas enregistrée)',
  'history.change.ruleCut':
    'une règle trop longue pour être enregistrée en entier',
  'history.empty':
    'Aucune modification enregistrée dans les branches que vous lisez.',
  'history.emptyFiltered': 'Aucune modification ne correspond à ces filtres.',
  'history.none':
    'Aucune modification de cette entrée n’est enregistrée dans les branches que vous lisez.',
  'history.notFollowed':
    'Le serveur n’a pas pu suivre l’historique de cette entrée : elle a peut-être été déplacée ou supprimée entre-temps.',
  'history.orgPartial':
    'Certaines organisations n’ont pas pu être listées : le filtre propose celles qui ont été lues.',
  'history.orgUnread':
    'Les organisations n’ont pas pu être lues : le filtre par organisation n’est pas proposé.',
  'history.more': 'Afficher plus',
  'history.export': 'Exporter en CSV',
  'history.fileName': 'historique',
  'history.exported.one': '{count} modification exportée',
  'history.exported.other': '{count} modifications exportées',
  'history.exportCapped':
    'Le fichier ne contient que les {count} modifications les plus récentes : affinez les filtres pour exporter les autres.',
  'history.column.time': 'Date (UTC)',
  'history.column.who': 'Modifié par',
  'history.column.operation': 'Modification',
  'history.column.kind': 'Type d’entrée',
  'history.column.entry': 'Entrée',
  'history.column.dn': 'DN',
  'history.column.organization': 'Organisation',
  'history.column.changes': 'Détails',

  'upcoming.title': 'À venir',
  'upcoming.window.one':
    'Désactivations et suppressions prévues dans le prochain jour, dans vos branches.',
  'upcoming.window.other':
    'Désactivations et suppressions prévues dans les {count} prochains jours, dans vos branches.',
  'upcoming.disable': 'À désactiver ({count})',
  'upcoming.deletion': 'À supprimer ({count})',
  'upcoming.empty': 'Rien n’est prévu dans vos branches',
  'upcoming.failed':
    'Les désactivations et suppressions prévues n’ont pas pu être lues.',
  'upcoming.truncated':
    'Le serveur liste {count} comptes au plus : certaines actions prévues ne sont pas affichées.',
  'upcoming.column.name': 'Nom',
  'upcoming.column.date': 'Date',
  'upcoming.column.actions': 'Actions',
  'upcoming.postpone': 'Reporter…',
  'upcoming.cancel': 'Annuler',
  'upcoming.postponeDisable': 'Reporter la désactivation de {name}',
  'upcoming.postponeDeletion': 'Reporter la suppression de {name}',
  'upcoming.cancelDisable': 'Annuler la désactivation de {name}',
  'upcoming.cancelDeletion': 'Annuler la suppression de {name}',
  'upcoming.newDate': 'Nouvelle date',
  'upcoming.newDateHint': 'Une date à partir d’aujourd’hui',
  'upcoming.postponeButton': 'Reporter',
  'upcoming.disableMoved': '{name} sera désactivé le {date}',
  'upcoming.deletionMoved': '{name} sera supprimé le {date}',
  'upcoming.disableCancelled': '{name} ne sera plus désactivé',
  'upcoming.deletionCancelled': '{name} ne sera plus supprimé',
  'schedule.disableOn': 'Sera désactivé le {date}',
  'schedule.deletionOn': 'Sera supprimé le {date}',
  'passwordStatus.expiresOn': 'Le mot de passe expire le {date}',
  'passwordStatus.expired': 'Mot de passe expiré',
  'passwordStatus.policy': 'Politique de mot de passe : {policy}',
  'passwordWatch.locked': 'Comptes verrouillés ({count})',
  'passwordWatch.lockedTitle': 'Comptes verrouillés',
  'passwordWatch.lockedHelp':
    'Verrouillés après trop d’échecs de connexion. Déverrouillez un compte depuis sa ligne ou sa fiche.',
  'passwordWatch.lockedEmpty': 'Aucun compte n’est verrouillé',
  'passwordWatch.lockedFailed':
    'Les comptes verrouillés n’ont pas pu être lus.',
  'passwordWatch.expiring': 'Mots de passe expirant bientôt ({count})',
  'passwordWatch.expiringTitle': 'Mots de passe expirant bientôt',
  'passwordWatch.expiringHelp.one':
    'Dans le prochain jour. Réinitialisez un mot de passe depuis la ligne du compte ou sa fiche.',
  'passwordWatch.expiringHelp.other':
    'Dans les {count} prochains jours. Réinitialisez un mot de passe depuis la ligne du compte ou sa fiche.',
  'passwordWatch.expiringEmpty.one':
    'Aucun mot de passe n’expire dans le prochain jour',
  'passwordWatch.expiringEmpty.other':
    'Aucun mot de passe n’expire dans les {count} prochains jours',
  'passwordWatch.expiringFailed':
    'Les mots de passe expirant bientôt n’ont pas pu être lus.',
  'passwordWatch.truncated':
    'Plus de comptes correspondaient que n’en ont été lus : certains peuvent ne pas être affichés.',
  'passwordWatch.unlockNamed': 'Déverrouiller {name}',
  'passwordWatch.resetNamed': 'Réinitialiser le mot de passe de {name}',
  'passwordWatch.column.name': 'Nom',
  'passwordWatch.column.identifier': 'Identifiant',
  'passwordWatch.column.mail': 'Courriel',
  'passwordWatch.column.organization': 'Organisation',
  'passwordWatch.column.lockedAt': 'Verrouillé depuis',
  'passwordWatch.column.failures': 'Échecs de connexion',
  'passwordWatch.column.expiresAt': 'Expire le',
  'passwordWatch.column.actions': 'Actions',
  'policyField.label': 'Politique de mot de passe',
  'policyField.default': 'Politique par défaut',
  'policyField.defaultNamed': 'Politique par défaut ({policy})',
  'policyField.saveFailed':
    'Enregistré ; la politique de mot de passe n’a pas pu être appliquée : {reason}',
  'policyField.failed':
    'Les politiques de mot de passe n’ont pas pu être lues : celle du compte reste inchangée.',
  'policyField.statusFailed':
    'La politique de mot de passe du compte n’a pas pu être lue : elle reste inchangée.',
  'bulk.applyPolicy': 'Appliquer une politique de mot de passe…',
  'bulk.policyTitle.one':
    'Appliquer une politique de mot de passe — {count} compte',
  'bulk.policyTitle.other':
    'Appliquer une politique de mot de passe — {count} comptes',
  'bulk.policyApply': 'Appliquer',
  'bulk.policyDone.one': 'Politique {policy} appliquée à {count} compte',
  'bulk.policyDone.other': 'Politique {policy} appliquée à {count} comptes',
  'bulk.defaultPolicyDone.one':
    'Politique par défaut appliquée à {count} compte',
  'bulk.defaultPolicyDone.other':
    'Politique par défaut appliquée à {count} comptes',
  'bulk.resetPasswords': 'Réinitialiser les mots de passe…',
  'bulk.passwordsTitle.one': 'Réinitialiser le mot de passe de {count} compte',
  'bulk.passwordsTitle.other':
    'Réinitialiser les mots de passe de {count} comptes',
  'bulk.passwordsGenerated':
    'Un nouveau mot de passe est généré pour chaque compte et affiché une seule fois.',
  'bulk.passwordsReset.one': 'Réinitialiser {count} mot de passe',
  'bulk.passwordsReset.other': 'Réinitialiser {count} mots de passe',
  'bulk.passwordsDone.one': '{count} mot de passe réinitialisé',
  'bulk.passwordsDone.other': '{count} mots de passe réinitialisés',
  'bulk.passwordsShown': 'Nouveaux mots de passe',
  'bulk.passwordsKeep':
    'Ces mots de passe ne sont affichés qu’une fois : gardez-les en lieu sûr et, une fois remis, supprimez le fichier et effacez-les de l’historique du presse-papiers.',
  'bulk.passwordsMustChange':
    'Chaque compte devra changer son mot de passe à sa prochaine connexion.',
  'bulk.passwordColumn': 'Mot de passe',
  'bulk.passwordsDownload': 'Télécharger en CSV',
  'bulk.passwordsCopyFailed': 'Sélectionnez les mots de passe pour les copier',
  'bulk.passwordsLeave': 'Fermer ? Les mots de passe ne seront plus affichés.',
  'bulk.notReset.one': '{count} compte n’a pas été réinitialisé :',
  'bulk.notReset.other': '{count} comptes n’ont pas été réinitialisés :',
  'bulk.leftOutPasswords.one':
    '{count} compte dont vous ne pouvez pas définir le mot de passe est laissé de côté.',
  'bulk.leftOutPasswords.other':
    '{count} comptes dont vous ne pouvez pas définir le mot de passe sont laissés de côté.',
  'reminder.default': 'Réglage du déploiement',
  'reminder.none': 'Aucun rappel',
  'reminder.days.one': '{count} jour avant',
  'reminder.days.other': '{count} jours avant',
  'reminder.daysList': '{days} jours avant',

  'org.changedAbove':
    '{name} est modifiée par l’administrateur au-dessus de vous ; vous gérez ce qu’elle contient',
  'reference.readOnly':
    'Les référentiels sont tenus hors de la console : vous pouvez les consulter et les utiliser dans les formulaires',
  'group.delegatedMembers':
    'Vous gérez les membres de vos organisations ; les autres membres sont masqués',
  'transit.branch': 'Transit',
  'transit.badge': 'En transit',
  'transit.claim': 'Rattacher…',
  'transit.claimTitle': 'Rattacher {name}',
  'rename.action': 'Renommer…',
  'rename.title': 'Renommer {name}',
  'rename.newIdentifier': 'Nouvel identifiant',
  'rename.newName': 'Nouveau nom',
  'rename.today': 'Actuellement : {id}',
  'rename.signIn': '{name} se connectera avec le nouvel identifiant.',
  'rename.keeps': 'Groupes, délégations et organisation restent inchangés.',
  'rename.groupKeeps':
    'Ses membres et propriétaires restent inchangés ; les groupes et délégations qui le désignent suivent le nouveau nom.',
  'rename.button': 'Renommer',
  'rename.unchanged':
    'Saisissez une nouvelle valeur : celle-ci est l’actuelle.',
  'rename.taken': '{value} est déjà pris',
  'rename.done': '{old} s’appelle désormais {new}',
  'rename.unfinished':
    '{old} s’appelle désormais {new}, mais des groupes, propriétaires ou délégations désignent encore {old}. Réessayez pour finir leur mise à jour.',
  'rename.stillUnfinished':
    'Certaines entrées n’ont pas encore pu être mises à jour : réessayez plus tard.',
  'orgMove.action': 'Déplacer…',
  'orgMove.title': 'Déplacer {name}',
  'orgMove.target': 'Sous l’organisation',
  'orgMove.choose': 'Choisissez une organisation',
  'orgMove.follows':
    'Ses personnes, groupes et sous-organisations la suivent, et leur chemin d’organisation est mis à jour.',
  'orgMove.button': 'Déplacer',
  'orgMove.noTarget':
    'Vous n’écrivez dans aucune autre organisation où la placer',
  'orgMove.done': '{name} déplacée sous {organization}',
  'orgMove.unfinished':
    '{name} est déplacée sous {organization}, mais des entrées qu’elle contient affichent encore l’ancien chemin. Réessayez pour finir leur mise à jour.',
  'orgMove.unavailable':
    'Le serveur ne peut pas déplacer d’organisation : il ne charge pas core/ldap/departmentSync, qui met à jour les entrées qu’elles contiennent.',
  'orgMove.noAnswer':
    'Le serveur n’a pas répondu à temps : le déplacement de {name} est peut-être encore en cours. Rechargez la page dans une minute pour voir où il en est, et ne la déplacez de nouveau que s’il n’a pas eu lieu.',
  'transit.target': 'À l’organisation',
  'transit.noTarget':
    'Vous n’écrivez dans aucune organisation qui puisse l’accueillir',
  'transit.claimed': '{name} est désormais dans {organization}',
  'transit.handOver': 'Mettre en transit',
  'transit.claimButton': 'Rattacher à {organization}',
  'transit.claimSubmit': 'Rattacher',
  'transit.search.one':
    'Tapez {count} caractère du nom ou du chemin de l’organisation',
  'transit.search.other':
    'Tapez {count} caractères du nom ou du chemin de l’organisation',
  'transit.searchTruncated':
    'Seules les premières organisations trouvées sont affichées : précisez le nom pour trouver les autres',
  'transit.searchFailedBranches':
    'Certaines de vos branches n’ont pas pu être interrogées : leurs organisations manquent',
  'transit.handOverTitle': 'Mettre {name} en transit ?',
  'transit.handOverLeaves': '{name} quitte {organization} pour Transit.',
  'transit.alsoRemove': 'Retirer aussi {name} de :',
  'transit.staysIn': '{name} reste dans {groups}, que vous ne gérez pas.',
  'transit.stillIn': ' ; toujours dans {groups}',
  'transit.noLongerIn': ' ; plus dans {groups}',
  'transit.handOverConfirm':
    'Tous les administrateurs verront cette entrée et pourront la rattacher ; vous ne la gérerez plus.',
  'transit.handOverConfirmAddressed':
    'Tous les administrateurs verront cette entrée. Chacun pourra la rattacher, sauf si vous l’adressez ci-dessous à une organisation : seuls ses administrateurs le pourront alors. Vous ne la gérerez plus.',
  'transit.handedOver': '{name} est en transit',
  'transit.handedOverFrom': '{name} ({from}) est en transit',
  'transit.waiting': 'En attente en transit ({count})',
  'transit.waitingHelp':
    'Confiés entre administrateurs : rattachez ceux qui vous reviennent.',
  'transit.waitingHelpReadOnly':
    'Confiés entre administrateurs : aucune branche que vous écrivez ne peut les prendre.',
  'transit.to': 'Pour',
  'transit.toHint.one':
    'Laissez-la à tout administrateur, ou tapez {count} caractère du nom ou du chemin d’une organisation : seuls ses administrateurs pourront alors rattacher l’entrée',
  'transit.toHint.other':
    'Laissez-la à tout administrateur, ou tapez {count} caractères du nom ou du chemin d’une organisation : seuls ses administrateurs pourront alors rattacher l’entrée',
  'transit.anyAdministratorTransit': 'Tout administrateur (Transit)',
  'transit.note': 'Note pour l’administrateur destinataire',
  'transit.noteHint': 'Facultative, {count} caractères au plus',
  'transit.handedOverTo': '{name} est en transit pour {to}',
  'transit.handedOverFromTo': '{name} ({from}) est en transit pour {to}',
  'transit.for': 'Pour',
  'transit.anyAdministrator': 'Tout administrateur',
  'transit.forOrganization': 'Pour {organization}',

  'save.done': 'Enregistré',
  'create.done': 'Créé',
  'create.doneNamed': '{name} est maintenant dans l’annuaire',

  'refusal.unique': '{field} « {value} » : déjà utilisé par une autre entrée.',
  'refusal.uniqueTrashed':
    '« {value} » appartient à une entrée supprimée conservée dans Éléments supprimés : supprimez-la définitivement pour réutiliser « {value} ».',
  'refusal.domain':
    '{field} : {domain} n’est pas un domaine de messagerie de cette organisation. Autorisés : {domains}.',
  'refusal.forbidden':
    'Vous n’administrez pas {name} : cette modification ne vous revient pas.',
  'refusal.helpdesk':
    'Ce compte détient un rôle sur une organisation que vous n’administrez pas : seuls ses administrateurs peuvent le modifier.',
  'refusal.server': 'Le serveur a refusé : {message}',
  'refusal.seeField': 'Non enregistré : voir le champ signalé',
  'refusal.password':
    'Le mot de passe ne respecte pas la politique de mots de passe.',
  'refusal.passwordRules': 'Mot de passe refusé. {rules}',

  'nav.policies': 'Politiques de mot de passe',
  'policy.new': 'Nouvelle politique',
  'policy.name': 'Nom',
  'policy.default': 'Par défaut',
  'policy.open': 'Ouvrir la politique {name}',
  'policy.empty': 'Aucune politique de mot de passe',
  'policy.column.maxAge': 'Expire après',
  'policy.column.minLength': 'Longueur minimale',
  'policy.column.lockout': 'Verrouillage',
  'policy.never': 'Jamais',
  'policy.noLockout': 'Désactivé',
  'policy.lockoutFor': '{after}, {duration}',
  'policy.untilUnlocked': 'jusqu’au déverrouillage',
  'policy.title.new': 'Nouvelle politique de mot de passe',
  'policy.title.edit': 'Politique de mot de passe {name}',
  'policy.group.expiry': 'Expiration',
  'policy.group.quality': 'Qualité',
  'policy.group.lockout': 'Verrouillage',
  'policy.group.changes': 'Changements',
  'policy.group.directory': 'Fixé dans l’annuaire',
  'policy.unitOf': '{field} — unité',
  'policy.unit.days': 'jours',
  'policy.unit.hours': 'heures',
  'policy.unit.minutes': 'minutes',
  'policy.unit.seconds': 'secondes',
  'policy.boolean.unset': 'Non défini ({value})',
  'policy.boolean.yes': 'Oui',
  'policy.boolean.no': 'Non',
  'policy.quality.unset': 'Non défini (aucun contrôle)',
  'policy.quality.0': 'Aucun contrôle',
  'policy.quality.1': 'Contrôle si possible',
  'policy.quality.2': 'Contrôle obligatoire',
  'policy.hint.pwdMaxAge': 'Vide ou 0 : le mot de passe n’expire jamais',
  'policy.hint.pwdLockoutDuration':
    'Vide ou 0 : le compte reste verrouillé jusqu’à ce qu’un administrateur le déverrouille',
  'policy.hint.pwdCheckModuleArg':
    'Lue par le module de contrôle chargé par slapd, ppm par exemple : un réglage par ligne',
  'policy.error.name': 'Un nom est requis',
  'policy.error.taken': 'Une politique de mot de passe s’appelle déjà {name}',
  'policy.error.integer': 'Un nombre entier, 0 ou plus',
  'policy.created': 'Politique de mot de passe créée',
  'policy.saved': 'Politique de mot de passe enregistrée',
  'policy.deleted': 'Politique de mot de passe supprimée',
  'policy.deleteTitle': 'Supprimer la politique de mot de passe {name} ?',
  'policy.deleteButton': 'Supprimer la politique',
  'policy.inUse':
    '{name} est la politique par défaut, ou des comptes l’utilisent encore',
  'policy.lockoutAfter.one': 'Après {count} échec',
  'policy.lockoutAfter.other': 'Après {count} échecs',
  'policy.duration.days.one': '{count} jour',
  'policy.duration.days.other': '{count} jours',
  'policy.duration.hours.one': '{count} heure',
  'policy.duration.hours.other': '{count} heures',
  'policy.duration.minutes.one': '{count} minute',
  'policy.duration.minutes.other': '{count} minutes',
  'policy.duration.seconds.one': '{count} seconde',
  'policy.duration.seconds.other': '{count} secondes',
  'policy.attr.pwdMaxAge': 'Le mot de passe expire après',
  'policy.attr.pwdExpireWarning': 'Avertir avant l’expiration',
  'policy.attr.pwdGraceAuthNLimit': 'Connexions permises après expiration',
  'policy.attr.pwdGraceExpiry': 'Ces connexions permises pendant',
  'policy.attr.pwdMaxIdle': 'Compte inutilisé depuis',
  'policy.attr.pwdMinAge': 'Délai minimal entre deux changements',
  'policy.attr.pwdMinLength': 'Longueur minimale',
  'policy.attr.pwdMaxLength': 'Longueur maximale',
  'policy.attr.pwdInHistory': 'Anciens mots de passe refusés',
  'policy.attr.pwdCheckQuality': 'Contrôle de qualité',
  'policy.attr.pwdUseCheckModule': 'Utiliser le module de contrôle',
  'policy.attr.pwdCheckModuleArg': 'Configuration du module de contrôle',
  'policy.attr.pwdLockout': 'Verrouiller les comptes',
  'policy.attr.pwdMaxFailure': 'Échecs avant verrouillage',
  'policy.attr.pwdLockoutDuration': 'Durée du verrouillage',
  'policy.attr.pwdFailureCountInterval': 'Échecs oubliés après',
  'policy.attr.pwdMaxRecordedFailure': 'Échecs conservés au plus',
  'policy.attr.pwdMinDelay': 'Délai après un échec, au début',
  'policy.attr.pwdMaxDelay': 'Délai après un échec, au plus',
  'policy.attr.pwdMustChange': 'Changement exigé après réinitialisation',
  'policy.attr.pwdAllowUserChange':
    'Les utilisateurs peuvent changer leur mot de passe',
  'policy.attr.pwdSafeModify': 'Mot de passe actuel exigé pour le changer',
  'policy.attr.pwdAttribute': 'S’applique à',
  'policy.attr.pwdCheckModule': 'Module de contrôle',
  'nav.administrators': 'Administrateurs',
  'administrators.intro':
    'Qui détient un rôle sur les organisations que vous pouvez lire. Un rôle couvre les organisations situées sous celle qui le nomme.',
  'administrators.empty':
    'Personne ne détient de rôle sur les organisations que vous pouvez lire.',
  'administrators.noMatch': 'Personne ne correspond à ce filtre.',
  'administrators.filter': 'Filtrer les administrateurs',
  'administrators.truncated':
    'Seules les {count} premières organisations nommant quelqu’un sont listées.',
  'administrators.groupsTruncated':
    'Seuls les {count} premiers groupes délégués sont listés.',
  'administrators.export': 'Exporter ({count})',
  'administrators.inactive': 'Compte inactif',
  'administrators.stateUnknown': 'Inconnu',
  'administrators.role.admins': 'Administrateur',
  'administrators.role.helpdesk': 'Assistance',
  'administrators.role.readers': 'Lecteur',
  'administrators.through': '{role} (nommé {named} ici)',
  'administrators.column.name': 'Nom',
  'administrators.column.id': 'Identifiant',
  'administrators.column.email': 'E-mail',
  'administrators.column.role': 'Rôle',
  'administrators.column.organization': 'Organisation',
  'administrators.column.state': 'État',
  'administrators.column.group': 'Groupe',
  'administrators.column.delegatedTo': 'Membres gérés depuis',
  'administrators.groups': 'Groupes délégués',
  'administrators.groupsIntro':
    'Dans ces groupes, les administrateurs des organisations nommées ajoutent et retirent leurs propres membres. Appartenir à un tel groupe ne donne aucun droit.',
  'services.title': 'Services',
  'services.name.mail': 'Messagerie',
  'services.name.calendar': 'Agenda',
  'services.name.workplace': 'Workplace',
  'services.state.ready': 'Prêt',
  'services.state.pending': 'En cours de mise en place',
  'services.state.missing': 'Non mis en place',
  'services.state.error': 'Erreur',
  'services.none': 'Le serveur ne met en place aucun service pour ce compte.',
  'services.refused': 'Vous n’avez pas accès aux services de ce compte.',
  'services.notFound':
    'Le serveur ne trouve pas ce compte : il a peut-être été renommé ou supprimé entre-temps.',
  'services.unread': 'Les services n’ont pas pu être lus ({reason})',
  'services.setup': 'Remettre en place',
  'services.setupNamed': 'Remettre en place : {service}',
  'services.setupDone': 'Service {service} remis en place : {state}.',
  'services.setupFailed':
    'Le service {service} n’a pas pu être mis en place ({reason})',
  'services.setupRefused':
    'Vous ne pouvez pas mettre en place les services de ce compte.',
  'services.setupNotFound':
    'Le service {service} n’a pas pu être mis en place : le serveur ne trouve pas ce compte, ou ne propose plus ce service.',
  'who.title': 'Qui administre ceci',
  'who.chain':
    'Organisations qui le contiennent, de la plus proche à la plus haute',
  'who.none':
    'Personne ne détient de rôle sur les organisations qui le contiennent et que vous pouvez lire.',
  'who.enclosing':
    'Il se trouve aussi dans des organisations supérieures, que vous ne pouvez pas lire : leurs administrateurs ne sont pas nommés ici.',
  'who.unread':
    'Certains noms n’ont pas pu être lus : leurs identifiants sont affichés.',
  'who.delegated': 'Membres gérés depuis d’autres organisations',
  'who.noManager': 'aucun administrateur visible pour vous',
  'who.delegatedIntro':
    'Les administrateurs nommés sur chaque organisation, ou sur une organisation en dessous, ajoutent et retirent les membres rattachés à leur propre organisation.',
  'who.delegatedTruncated':
    'Seules les {count} premières organisations d’une organisation déléguée sont listées.',
  'who.you': 'Vous',
  'who.you.write': 'Vous pouvez le modifier.',
  'who.you.delete': 'Vous pouvez le supprimer.',
  'who.you.holds': 'Vous administrez ce qu’elle contient.',
  'who.you.help':
    'Au titre de l’assistance, vous pouvez définir son mot de passe, le déverrouiller et le passer d’Actif à Désactivé ou l’inverse.',
  'who.you.members':
    'Vous pouvez ajouter et retirer ses membres issus de vos propres organisations.',
  'who.you.read': 'Vous pouvez le lire, pas le modifier.',
};

const mn: Catalogue = {
  'app.title': 'Twake Directory Manager',
  'app.loading': 'Ачаалж байна…',
  'app.error': 'Алдаа гарлаа',
  'app.failed': 'Алдаа гарлаа: {cause}',
  'app.retry': 'Дахин оролдох',
  'app.close': 'Хаах',
  'app.cancel': 'Цуцлах',
  'app.save': 'Хадгалах',
  'app.create': 'Үүсгэх',
  'app.edit': 'Засах',
  'app.delete': 'Устгах',
  'app.back': 'Буцах',
  'app.language': 'Хэл',
  'language.name': 'Монгол',
  'app.logout': 'Гарах',
  'app.apps': 'Програмууд',
  'app.notFound': 'Энэ хаягт хуудас алга.',
  'app.notFoundTitle': 'Хуудас олдсонгүй',
  'app.skipToContent': 'Үндсэн агуулга руу шилжих',
  'app.highContrast': 'Өндөр контраст',
  'app.languageHint': 'Хэл сонгомогц интерфэйс тэр даруй солигдоно.',
  'app.toOverview': 'Нүүр хуудас руу очих',

  'nav.dashboard': 'Тойм',
  'nav.reference': 'Лавлах өгөгдөл',

  'scope.title': 'Таны удирддаг хэсэг',
  'scope.helpdeskTitle': 'Таны дэмжлэг үзүүлдэг хэсэг',
  'scope.readerTitle': 'Зөвхөн унших эрхтэй хэсэг',
  'scope.none': 'Та ямар ч салбар удирдахгүй',
  'scope.nothing': 'Та ямар ч салбар удирдахгүй тул энд удирдах зүйл алга.',
  'scope.unrestricted': 'Хязгааргүй эрх',
  'scope.undescribed':
    'Таны эрхийг сервер тодорхойлоогүй — үйлдэл бүрийг сервер шалгана',
  'scope.unavailable':
    'Таны эрхийг уншиж чадсангүй ({error}) — уншигдах хүртэл зөвхөн унших горимд',
  'scope.read': 'унших',
  'scope.write': 'бичих',
  'scope.delete': 'устгах',
  'scope.helpdesk': 'нууц үг, түгжээ тайлах, Идэвхтэй эсвэл Идэвхгүй',

  'dashboard.welcome': '{user} нэвтэрсэн',
  'dashboard.welcomeNamed': '{name} ({email}) нэвтэрсэн',
  'dashboard.noRightsTitle': 'Энд таны удирдах зүйл алга',
  'dashboard.noRightsBody':
    'Таны бүртгэл ({name}) лавлахын аль ч хэсгийг удирддаггүй. Хэрэглэгч эсвэл бүлэг удирдах шаардлагатай бол лавлахын администратортаа хандаж өөрийн байгууллагын орон нутгийн администратор болгохыг хүснэ үү.',
  'dashboard.noRightsBodyUnknown':
    'Таны бүртгэл лавлахын аль ч хэсгийг удирддаггүй. Хэрэглэгч эсвэл бүлэг удирдах шаардлагатай бол лавлахын администратортаа хандаж өөрийн байгууллагын орон нутгийн администратор болгохыг хүснэ үү.',
  'dashboard.entities': 'Таны удирдах боломжтой зүйлс',
  'dashboard.create': 'Шинэ {entity}',
  'dashboard.noCreate': 'Энд үүсгэх эрхгүй',

  'list.open': 'Нээх',
  'list.listEverything': 'Хайлтгүйгээр жагсаах',
  'list.imported': 'Саяхан импортолсон ({count})',
  'list.backToSearch': 'Хайлт руу буцах',
  'list.search': 'Хайх',
  'list.searchIn': 'Хайх талбар:',
  'list.searchLabel': '{entity} хайх',
  'list.searchInLabel': 'Хайх талбар',
  'list.searchAnywhere': 'Бүх талбар',
  'list.searchGuard': 'Хайхын тулд дор хаяж {count} тэмдэгт оруулна уу',
  'list.empty': 'Харуулах зүйл алга',
  'list.noMatch': 'Энэ хайлтад тохирох бичлэг алга',
  'search.label': 'Лавлахаас хайх',
  'search.results': 'Олдсон бүртгэл, бүлэг, байгууллагууд',
  'search.people': 'Хүмүүс',
  'search.seeAll': '{list} хэсэгт бүгдийг харах',
  'search.moreOrganizations':
    'Өөр байгууллагууд ч таарч байна: хайлтаа нарийвчилна уу.',
  'list.cutTruncated':
    'Лавлах зөвхөн эхний таарцуудыг буцаасан: {path}-ийн зарим нь дутуу байж болно',
  'list.truncated':
    'Зөвхөн {count} бичлэг харагдаж байна; бусад нь бас бий. Тэдгээрийг олохын тулд хайна уу.',
  'list.tooMany':
    'Бүгдийг харуулахад хэт олон бичлэг байна: хайлтаа нарийсгана уу.',
  'list.failed':
    'Жагсаалтыг ачаалж чадсангүй. Лавлахад олон бичлэг байгаа бол хайлтаа нарийсгана уу.',
  'list.error': 'Жагсаалтыг ачаалж чадсангүй',
  'list.refused': 'Танд эдгээр бичлэгийг харах эрх байхгүй',
  'list.count': '{total}-с {from}–{to}',
  'list.perPage': 'Хуудсанд',
  'list.previous': 'Өмнөх',
  'list.next': 'Дараах',
  'list.selected': '{count} сонгосон',
  'list.selectionCleared': 'Сонголт цэвэрлэгдлээ',
  'list.export': 'Сонгосныг экспортлох',
  'list.exportAll': 'Бүгдийг экспортлох ({count})',
  'list.exportShown': 'Харагдаж буй баганууд',
  'list.exportFields': 'Бүх талбар',
  'list.exportTruncated': 'Серверийн буцаасан эхний {count} бичлэг л орно',
  'list.deleteSelected': 'Сонгосныг устгах',
  'list.selectAll': 'Энэ хуудасны бүх мөрийг сонгох',
  'list.selectNamed': '{name}-г сонгох',
  'list.filters': 'Шүүлтүүр',
  'list.filterAll': 'Бүгд',
  'list.subOrganizations': 'Дэд байгууллагуудыг оруулах',
  'list.clearFilters': 'Шүүлтүүрийг арилгах',
  'list.noFilterMatch': 'Эдгээр шүүлтүүрт тохирох бичлэг алга',
  'list.filteredFrom': '({count}-с шүүсэн)',
  'list.truncatedApplies':
    'Эрэмбэлэлт болон шүүлтүүр зөвхөн уншсан эхний {count} бичлэгт хамаарна.',

  'detail.attributes': 'Дэлгэрэнгүй',
  'detail.relations': 'Холбоотой бичлэгүүд',
  'detail.emptyRelations': 'Холбоотой бичлэг алга',
  'detail.more':
    'Өөр {count} бичлэг энд харагдахгүй байна: тэдгээрийг жагсаалтаас хайж олно уу.',
  'detail.moreUncounted':
    'Лавлах нэг удаад жагсаахаас олон бичлэг бий: тэдгээрийг жагсаалтаас хайж олно уу.',
  'detail.actions': 'Үйлдлүүд',
  'detail.notFound': 'Энэ бичлэг байхгүй болсон',
  'detail.refused': 'Танд энэ бичлэгийг харах эрх байхгүй',
  'detail.dn': 'Ялгах нэр (DN)',
  'detail.copy': 'Хуулах',
  'detail.copied': 'Хуулагдлаа',
  'detail.copyFailed': 'DN-ийг сонгоод хуулна уу',
  'detail.showEmpty': 'Хоосон талбаруудыг харуулах ({count})',
  'detail.technical': 'Техникийн мэдээлэл',
  'detail.bytes': '{count} байт',
  'detail.moreActions': 'Бусад',
  'detail.group.identity': 'Хувийн мэдээлэл',
  'detail.group.organization': 'Байгууллага',
  'detail.group.contact': 'Холбоо барих',
  'detail.group.mailbox': 'Шуудангийн хайрцаг',
  'detail.group.lifecycle': 'Амьдралын мөчлөг',

  'groups.section': 'Бүлгүүд',
  'bulk.addToGroups': 'Бүлэгт нэмэх…',
  'bulk.addTitle': '{count} бүртгэлийг бүлэгт нэмэх',
  'bulk.added': '{count} бүртгэл {groups}-д нэмэгдлээ',
  'bulk.alreadyIn': '{count} бүртгэл {groups}-д аль хэдийн байсан',
  'bulk.changeState': 'Төлөв өөрчлөх…',
  'bulk.stateTitle': 'Төлөв өөрчлөх — {count} бүртгэл',
  'bulk.progress': '{count}-с {done} бүртгэл',
  'bulk.leftOut': 'Таны удирдахгүй {count} бүртгэлийг орхилоо.',
  'bulk.leftOutEntries': 'Таны удирдахгүй {count} бүртгэлийг орхилоо.',
  'bulk.leftOutMove':
    'Таны удирдахгүй эсвэл дамжуулалтад байгаа {count} бүртгэлийг орхилоо.',
  'bulk.stateDone': '{count} бүртгэл одоо {state} төлөвтэй боллоо',
  'bulk.refused': '{count} бүртгэлийг татгалзсан:',
  'bulk.moveTo': 'Байгууллага руу шилжүүлэх…',
  'bulk.move': '{count} бүртгэл шилжүүлэх',
  'bulk.moveNone': 'Байгууллага сонгоогүй',
  'bulk.moveNoTarget': 'Тэдгээрийг шилжүүлэх байгууллагад танд бичих эрх алга',
  'bulk.progressEntries': '{count}-с {done} бүртгэл',
  'bulk.notMoved': '{count} бүртгэлийг шилжүүлээгүй:',
  'bulk.moved': '{count} бүртгэлийг {organization} руу шилжүүллээ',
  'groups.add': 'Бүлэгт нэмэх…',
  'members.add': 'Гишүүд нэмэх…',
  'members.title': '{group}-д гишүүд нэмэх',
  'members.field': 'Нэмэх гишүүд',
  'members.added': '{names} {group}-д нэмэгдлээ',
  'members.remove': '{member}-г {group}-ээс хасах',
  'members.export': 'Гишүүдийг экспортлох',
  'members.name': 'Нэр',
  'members.identifier': 'Танигч',
  'members.email': 'Имэйл',
  'members.status': 'Төлөв',
  'members.fullName': 'Бүтэн нэр',
  'members.kind': 'Төрөл',
  'members.kindAccount': 'Бүртгэл',
  'members.kindGroup': 'Бүлэг',
  'members.unread':
    'Зарим гишүүнийг уншиж чадсангүй: зөвхөн танигчаар нь харуулав.',
  'groups.title': '{name}-г бүлгүүдэд нэмэх',

  'rule.membership': 'Гишүүнчлэл',
  'rule.byHand': 'Гараар сонгосон',
  'rule.fromRule': 'Дүрмээр',
  'rule.toHand':
    'Гараар сонгосноор хадгалбал энгийн бүлэг болно: гишүүдээ хадгалах ба дараа нь өөрчилж болно.',
  'rule.match': 'Гишүүд нь дараахыг хангах бүртгэлүүд',
  'rule.all': 'эдгээр бүх нөхцөл',
  'rule.any': 'эдгээрийн аль нэг нөхцөл',
  'rule.fieldOf': '{n}-р нөхцөлийн талбар',
  'rule.isWord': 'нь',
  'rule.valueOf': '{field}, {n}-р нөхцөл',
  'rule.remove': '{n}-р нөхцөлийг хасах',
  'rule.add': 'Нөхцөл нэмэх',
  'rule.check': 'Шалгах',
  'rule.mailDomain': 'Шуудангийн домэйн',
  'rule.chooseOrganization': 'Байгууллага сонгох',
  'rule.choose': 'Сонгох…',
  'rule.unlisted': 'Жагсааж чадсангүй: {cause}',
  'rule.incomplete': 'Нөхцөл бүрт утга өгнө үү.',
  'rule.kept':
    'Консол энэ бүлгийн дүрмийг харуулж чадахгүй: түүнийг хэвээр нь хадгална. Гараар сонговол бүлэг энгийн бүлэг болно.',
  'rule.partial': 'Таны байгууллагуудаас гадуурх гишүүд далдлагдсан.',
  'rule.matches': '{count} бүртгэл тохирч байна',
  'rule.more': 'бас {count}',
  'rule.delegation':
    'Гишүүдийг сервер шинэчилнэ: дүрмийг хангах хожим үүссэн бүртгэлүүд бүлэгт нэгдэж, хангахаа больсон нь гарна. Та зөвхөн өөрийн удирддаг байгууллагуудыг нэрлэсэн дүрмийг хадгалж болно; бусад дүрмийг ерөнхий администратор хадгална.',
  'rule.forbidden':
    'Та энэ дүрмийг хадгалах эрхгүй: таны удирддаггүй байгууллагын бүртгэлүүдийг хамрах болно. Ямар ч байгууллага нэрлээгүй дүрмийг ерөнхий администратор хадгална.',
  'rule.handEdit':
    '{group}-ийн гишүүд дүрмээ дагадаг: тэднийг гараар нэмэх, хасах боломжгүй. Дүрмийг Засах-аар өөрчилнө үү.',
  'rule.handEditAway':
    '{group}-ийн гишүүд дүрмээ дагадаг: тэднийг гараар нэмэх, хасах боломжгүй. Дүрмийг бүлгийн хуудсанд өөрчилнө үү.',
  'rule.handEditNamed':
    'Гишүүд нь бүлгийн дүрмийг дагадаг: тэднийг гараар нэмэх, хасах боломжгүй. Дүрмийг бүлгийн хуудсанд өөрчилнө үү.',
  'rule.card': 'Дүрмээр тодорхойлсон гишүүд: {conditions}',
  'rule.cardAny': 'Дүрмээр тодорхойлсон гишүүд, аль нэг нь: {conditions}',
  'rule.cardUnread': 'Консол уншиж чадахгүй дүрмээр тодорхойлсон гишүүд.',
  'rule.is': '{field} нь {value}',
  'rule.isWithin': '{field} нь {value}, дэд байгууллагуудыг оруулан',
  'rule.included': '{count} бүртгэл үргэлж орно',
  'rule.excluded': '{count} бүртгэл хэзээ ч орохгүй',

  'groups.field': 'Нэмэх бүлгүүд',
  'groups.search': 'Бүлгийн нэрний {count} тэмдэгт оруулна уу',
  'groups.confirm': 'Нэмэх',
  'groups.added': '{name}-г {groups}-д нэмлээ',
  'groups.removed': '{name}-г {group}-ээс хаслаа',
  'groups.remove': '{group}-ээс хасах',
  'groups.byRule': 'Бүлгийн дүрмээр гишүүн',

  'form.badFormat': '«{value}» нь зөв утга биш. {hint}',
  'form.badPattern': '«{value}» нь загварт тохирохгүй: {pattern}',
  'form.required': '* тэмдэгтэй талбарыг заавал бөглөнө',
  'form.draftRestored':
    'Дахин нэвтэрсний дараа сэргээгдлээ — хадгалахаасаа өмнө шалгана уу.',
  'form.draftLost': 'Таны ноорог дахин нээгдсэнгүй ({reason})',
  'form.fieldRequired': 'Заавал бөглөнө',
  'form.optional': 'Заавал бус талбарууд ({count})',
  'form.addValue': 'Утга нэмэхийн тулд Enter дарна уу',
  'form.identifierPreview':
    '{label}: {id} (нэвтрэх нэр, дараа нь «Нэр өөрчлөх…»-ээр өөрчилнө).',
  'form.identifierTaken': 'Аль хэдийн ашиглагдсан бол ард нь дугаар нэмнэ.',
  'form.removeValue': '{value} утгыг хасах',
  'form.chosen': '{value} сонгогдсон утгуудад нэмэгдлээ',
  'form.chosenOne': 'Сонгосон: {value}',
  'form.none': '—',
  'form.choose': 'Сонгох…',
  'form.searchPointer': 'Хайхын тулд {count} тэмдэгт оруулна уу',
  'form.searchMember':
    'Нэр, и-мэйл хаяг эсвэл ажилтны дугаарын {count} тэмдэгт бичнэ үү',
  'form.addDn': 'Энэ DN-ийг нэмэхийн тулд Enter дарна уу',
  'form.addExternal': '{address} хаягийг гадны гишүүнээр нэмэх',
  'form.managedDomain':
    '{domain} нь энэ лавлахын домэйн тул бүртгэлийг нь сонгоно уу',
  'form.otherDomain':
    '{domain} домэйны хамтын шуудангийн хайрцагт зөвхөн {domain} домэйны бүртгэл нэмэх боломжтой',
  'form.searching': 'Хайж байна…',
  'form.filterPointer':
    'Нэрийн хэсгийг бичнэ үү, эсвэл бүгдийг харахын тулд ↓ дарна уу',
  'form.notLinkedAbove':
    'Энд зөвхөн үүнээс дээд байгууллагын холбосон домэйныг холбох боломжтой',
  'form.notSize':
    '4 GB, 500 MB, 100 KB гэх мэт хэмжээ, эсвэл байтын тоо оруулна уу',
  'form.passwordGenerated':
    'Хоосон орхивол нууц үг үүсгэнэ: бүртгэл үүссэний дараа харуулна',
  'create.noPassword':
    '{name} үүссэн, нууц үггүй: картаас «Нууц үг дахин тохируулах»-ыг ашиглана уу',
  'import.noPassword':
    '{count} бүртгэл нууц үггүй үүссэн: Саяхан импортолсон жагсаалтаас сонгоод Нууц үгс дахин тохируулах…-г сонгоно уу',
  'form.sizeHint': '4 GB, 500 MB, 100 KB гэх мэт хэмжээ',
  'form.pastDate': 'Өнөөдөр эсвэл түүнээс хойшх огноо оруулна уу',
  'form.true': 'Тийм',
  'form.false': 'Үгүй',
  'import.open': 'CSV импортлох',
  'import.title': '{entities} импортлох',
  'import.intro':
    'Хүснэгтийн программын хадгалсан CSV файлаас олон бичлэгийг нэг дор үүсгэнэ. Мөр бүр юу хийхийг харахаас өмнө юу ч бичигдэхгүй.',
  'import.noteHeader':
    'Эхний мөр баганын нэрсийг агуулна. Баганыг нэрээр нь талбартай тааруулна; шалгахаас өмнө тааруулалтыг өөрчилж болно.',
  'import.noteMulti':
    'Олон утга авдаг талбарын утгуудыг нэг нүдэнд | тэмдэгтээр тусгаарлан бичнэ.',
  'import.noteReference':
    'Байгууллага, албан тушаал, цолыг маягт дээр харагддагаар нь бичнэ: нэрээр нь, эсвэл байгууллагын бүтэн замаар.',
  'import.choose': 'CSV файл сонгох',
  'import.chooseHint': 'Таслал, цэг таслал эсвэл табаар тусгаарласан',
  'import.template': 'Хоосон файл татах',
  'import.templateSuffix': 'загвар',
  'import.emptyFile': 'Энэ файлд импортлох мөр алга.',
  'import.read': '{file} файлаас {count} мөр уншлаа',
  'import.mappingHelp':
    'Багана бүр аль талбарыг бөглөхийг шалгана уу. «Алгасах» гэж тохируулсан багана импортлогдохгүй.',
  'import.column': 'Багана',
  'import.example': 'Эхний мөр',
  'import.attribute': 'Талбар',
  'import.ignore': 'Алгасах',
  'import.unmapped':
    'Эдгээр заавал бөглөх талбарыг ямар ч багана бөглөхгүй: {fields}',
  'import.twice': 'Нэг талбарыг хэд хэдэн багана бөглөж байна: {fields}',
  'import.otherFile': 'Өөр файл сонгох',
  'import.check': 'Мөрүүдийг шалгах',
  'import.checking': 'Мөрүүдийг шалгаж байна…',
  'import.ready': 'импортлоход бэлэн',
  'import.invalid': 'алдаатай, импортлохгүй',
  'import.invalidHelp':
    'Эдгээр мөрийг орхино. Тэдгээрийг татаж, засаад дахин импортлоно уу.',
  'import.allValid': 'Бүх мөр шалгалтад тэнцлээ.',
  'import.serverRules':
    'Сервер бичлэг бүрийг үүсгэхдээ дахин шалгаж — жишээ нь аль хэдийн ашиглагдаж буй хаяг — шаардлагатай бол татгалзана.',
  'import.downloadInvalid': 'Алдаатай мөрүүдийг татах',
  'import.run': '{count} бичлэг импортлох',
  'import.line': 'Мөр',
  'import.problem': 'Асуудал',
  'import.more': 'Өөр {count} нь татах файлд байна.',
  'import.rejectedSuffix': 'татгалзсан',
  'import.progress': '{total}-с {done} бичлэг боловсруулсан',
  'import.progressDetail': '{created} үүсгэсэн, {failed} татгалзсан',
  'import.progressLabel': 'Импортын явц',
  'import.stop': 'Зогсоох',
  'import.stopping': 'Зогсоож байна…',
  'import.created': 'үүсгэсэн',
  'import.refused': 'сервер татгалзсан',
  'import.notSent': 'илгээгээгүй, импортыг зогсоосон',
  'import.downloadRefused': 'Татгалзсан мөрүүдийг татах',
  'import.createdName': 'Нэр',
  'import.table.mapping': 'Файлын баганууд ба тус бүрийн бөглөх атрибут',
  'import.table.problems': 'Алдаатай мөрүүд',
  'import.table.created': 'Үүсгэсэн бичилтүүд',
  'import.moreCreated':
    'Өөр {count} байна: бүгдийг жагсаалтаас харахын тулд энэ самбарыг хаана уу.',
  'import.ambiguous': '{field}: «{value}» хэд хэдэн бичлэгт тохирч байна',
  'import.notFound': '{field}: «{value}» олдсонгүй',
  'import.undecided':
    '{field}: «{value}» нь танигч биш бөгөөд үүнийг агуулсан бичлэг хэт олон тул өөр бичлэгийг үгүйсгэх боломжгүй: шалгана уу, эсвэл DN ашиглана уу',
  'import.notBoolean': '{field}: «{value}» нь тийм ч биш, үгүй ч биш',
  'import.notDate': '{field}: «{value}» нь огноо биш',
  'import.badFormat': '{field}: «{value}» нь зөв утга биш. {hint}',
  'import.badPattern': '{field}: «{value}» нь загварт тохирохгүй: {pattern}',
  'import.pastDate': '{field}: «{value}» нь өнөөдрөөс өмнөх огноо',
  'import.notSize': '{field}: «{value}» нь 4 GB гэх мэт хэмжээ биш',
  'import.missing': '{field} заавал бөглөнө',
  'import.duplicate': '{field}: «{value}» {line}-р мөрөнд аль хэдийн байна',

  'tree.title': 'Байгууллагууд',
  'tree.filter': 'Шүүх',
  'tree.filterLabel': 'Байгууллага шүүх',
  'tree.empty': 'Байгууллага сонгоно уу',
  'tree.addChild': 'Энд шинэ байгууллага',
  'org.people': 'Хүмүүс ({count})',
  'org.groups': 'Бүлгүүд ({count})',
  'org.listEveryone':
    '{name}-ийн бүх хүнийг, дэд байгууллагуудыг оруулан жагсаах',
  'org.newUserHere': 'Энд шинэ хэрэглэгч',
  'org.newGroupHere': 'Энд шинэ бүлэг',
  'org.nobody': '{name}-д хэн ч хавсаргагдаагүй.',
  'org.noGroup': '{name}-д нэг ч бүлэг хавсаргагдаагүй.',
  'org.noneManaged':
    'Таны удирддаг бичлэгүүдээс {name}-д хавсаргагдсан нь алга.',
  'tree.addUnder': '{name} дор шинэ байгууллага',
  'tree.expand': '{name}-г дэлгэх',
  'tree.collapse': '{name}-г хураах',
  'tree.leaf': '{name} дэд байгууллагагүй',
  'tree.noMatch': '«{filter}»-д тохирох байгууллага алга',
  'tree.noMatchOpened':
    'Нээсэн салбаруудад «{filter}»-д тохирох байгууллага алга',
  'tree.firstMatches':
    'Эхний {count} тохирол — нарийсгахын тулд үргэлжлүүлэн бичнэ үү',
  'tree.unread':
    '{name}-ийн агуулгыг уншиж чадсангүй ({reason}). Дахин нээж үзнэ үү.',
  'tree.parent': 'Дээд байгууллага',

  'status.title': 'Бүртгэлийн төлөв',
  'status.change': 'Төлөв өөрчлөх…',
  'status.panelTitle': 'Төлөв өөрчлөх — {name}',
  'status.current': 'Одоогийн төлөв: {state}',
  'status.choose': 'Шинэ төлөв',
  'status.apply': 'Төлөв өөрчлөх',
  'status.changedFor': '{name} одоо {state} төлөвтэй',
  'status.action.enabled': 'Идэвхжүүлэх',
  'status.action.disabled': 'Идэвхгүй болгох',
  'status.action.noAccess': 'Хандалтыг хасах',
  'status.action.toDelete': 'Устгахаар тэмдэглэх',
  'status.help.enabled': 'Ашиглагдаж буй бүртгэлийн хэвийн төлөв.',
  'status.help.disabled':
    'Түр зогсоосон, жишээ нь удаан хугацааны чөлөөний үед.',
  'status.help.noAccess': 'Лавлахад хадгалагдсан, үйлчилгээнд хандах эрхгүй.',
  'status.help.toDelete': 'Устгахаар тэмдэглэсэн.',
  'state.enabled': 'Идэвхтэй',
  'state.disabled': 'Идэвхгүй',
  'state.noAccess': 'Хандах эрхгүй',
  'state.toDelete': 'Устгагдах',

  'lock.badge': 'Түгжигдсэн',
  'lock.since': 'Олон удаа амжилтгүй нэвтэрсэн тул түгжигдсэн ({date}).',
  'lock.administrative':
    'Администратор эсвэл бүртгэлийн хэрэгсэл түгжсэн, амжилтгүй нэвтрэлтээс болоогүй: түгжсэн газраа тайлна.',
  'lock.administrativeSince':
    'Администратор эсвэл бүртгэлийн хэрэгсэл түгжсэн ({date}), амжилтгүй нэвтрэлтээс болоогүй: түгжсэн газраа тайлна.',
  'lock.unlock': 'Түгжээ тайлах',
  'lock.unlocked': '{name}-ийн түгжээг тайлсан, дахин нэвтрэх боломжтой.',

  'password.title': 'Нууц үг дахин тохируулах',
  'password.generateHint': 'Нууц үг үүсгэхийн тулд талбарыг хоосон орхино уу',
  'password.choose': 'Нууц үг тохируулах',
  'password.forceChange': 'Дараагийн нэвтрэлтэд солихыг шаардах',
  'password.forceChangeHint':
    'Бүртгэлийн нууц үгийн бодлого дахин тохируулсны дараа солихыг шаарддаг бөгөөд танилт баталгаажуулагч үүнийг мөрддөг үед л нэвтрэхэд шаардана.',
  'password.generatedTitle': 'Шинэ нууц үг — {name}',
  'password.generatedHelp':
    'Энэ нууц үгийг {name}-д өгнө үү. Дахин харагдахгүй.',
  'password.mustChange': 'Дараагийн нэвтрэлтэд солих шаардлагатай.',
  'password.copyFailed': 'Нууц үгийг сонгоод хуулна уу',
  'password.done': 'Болсон',
  'password.leaveUncopied': 'Нууц үгийг хуулалгүй хаах уу?',
  'form.discardQuestion': 'Оруулсан мэдээллээ хаях уу?',
  'form.keepEditing': 'Үргэлжлүүлэх',
  'form.discard': 'Хаях',
  'form.helpOn': '{label} тусламж',
  'password.set': 'Нууц үг солигдлоо',
  'password.confirmButton': 'Дахин тохируулах',

  'delete.notEmpty':
    '{name} хоосон биш: эхлээд доторх бичлэгүүдийг зөөх эсвэл устгана уу',
  'delete.inUse':
    '{name} бичлэгүүдэд ашиглагдсаар байна ({field}): эхлээд тэдгээрийг өөрчилнө үү',
  'delete.title': '{name}-г устгах уу?',
  'delete.irreversible': 'Үүнийг буцаах боломжгүй.',
  'delete.leavesGroups': '{name}-г дараах бүлгүүдээс хасна: {groups}.',
  'delete.groupsUnknown': '{name} хэрэглэгчийн бүлгүүдийг жагсааж чадсангүй.',
  'delete.preferDisable':
    'Устгалгүйгээр хандалтыг зогсоохын тулд төлөвийг Идэвхгүй болгоно уу.',
  'delete.button': '{name}-г устгах',
  'delete.membersStay':
    'Түүний {count} гишүүн лавлахад үлдэнэ; зөвхөн бүлэг устна.',
  'delete.groupButton': 'Бүлгийг устгах',
  'delete.organizationButton': 'Байгууллагыг устгах',
  'delete.manyTitle': '{count} бичлэг устгах уу?',
  'delete.manyButton': '{count} бичлэг устгах',
  'delete.andMore': 'болон өөр {count}',
  'delete.done': 'Устгагдлаа',
  'delete.failed': '{name}: {error}',
  'delete.trashed':
    'Устгасан зүйлс хэсгээс {count} хоногийн дотор сэргээх боломжтой.',
  'delete.trashedMany':
    'Устгасан зүйлс хэсгээс {count} хоногийн дотор сэргээх боломжтой.',

  'nav.trash': 'Устгасан зүйлс',
  'trash.intro':
    'Устгасан зүйлс энд {count} хоног хадгалагдаад бүрмөсөн устгагдана.',
  'trash.empty': 'Хүлээгдэж буй устгасан зүйл алга.',
  'trash.truncated':
    'Сервер хамгийн ихдээ {count} бичлэг жагсаадаг: зарим устгасан зүйлс харагдахгүй байна.',
  'trash.column.name': 'Нэр',
  'trash.column.kind': 'Төрөл',
  'trash.column.from': 'Хаанаас устгасан',
  'trash.column.deletedAt': 'Устгасан огноо',
  'trash.column.deletedBy': 'Устгасан',
  'trash.column.purgedOn': 'Бүрмөсөн устгах огноо',
  'trash.column.actions': 'Үйлдэл',
  'trash.kind.account': 'Бүртгэл',
  'trash.kind.group': 'Бүлэг',
  'trash.kind.organization': 'Байгууллага',
  'trash.restore': 'Сэргээх',
  'trash.restoreLabel': '{name}-г сэргээх',
  'trash.purge': 'Бүрмөсөн устгах',
  'trash.purgeLabel': '{name}-г бүрмөсөн устгах',
  'trash.restoreTitle': '{name}-г сэргээх үү?',
  'trash.restoreInto': '{name} {organization} руу буцна.',
  'trash.restoreBack': '{name} устгагдсан газраа буцна.',
  'trash.membershipsBack': 'Бүлэг, үүргүүд нь сэргээгдэнэ.',
  'trash.membershipsLost':
    'Бүлэг, үүргүүд нь сэргээгдэхгүй: сэргээсний дараа дахин нэмнэ үү.',
  'trash.restoreButton': 'Сэргээх',
  'trash.chooseOrganization':
    '{organization} байхгүй болсон эсвэл та үүнийг удирдахаа больсон: {name}-г хаана сэргээхээ сонгоно уу.',
  'trash.target': 'Сэргээх байгууллага',
  'trash.noTarget': 'Танд сэргээх байгууллага алга.',
  'trash.restored': 'Сэргээсэн: {name}',
  'trash.taken':
    '{value}-г устгасны дараа өөр бичлэг ашиглаж байна: эхлээд үүнийг өөрчилнө үү.',
  'trash.placeTaken': 'Устгасны дараа {name}-ийн байрыг өөр бичлэг эзэлсэн.',
  'trash.missingTarget':
    '{name}-г сэргээх боломжгүй: {value} ({field}) байхгүй болсон. Хэрэв Устгасан зүйлс хэсэгт байгаа бол эхлээд {value}-г сэргээнэ үү.',
  'trash.purgeTitle': '{name}-г бүрмөсөн устгах уу?',
  'trash.purged': 'Бүрмөсөн устгасан: {name}',

  'nav.history': 'Түүх',
  'history.title': 'Түүх',
  'history.intro':
    'Таны унших салбаруудад лавлахад хийсэн өөрчлөлтүүд, хамгийн сүүлийнх нь эхэндээ. Бичлэгүүд {count} хоног хадгалагдана.',
  'history.filters': 'Шүүлтүүр',
  'history.filter.from': 'Эхлэх',
  'history.filter.to': 'Дуусах',
  'history.filter.actor': 'Өөрчилсөн',
  'history.filter.actorHint': 'Танигч',
  'history.filter.operation': 'Өөрчлөлт',
  'history.filter.type': 'Бичлэгийн төрөл',
  'history.filter.organization': 'Байгууллага',
  'history.filter.apply': 'Шүүх',
  'history.operation.created': 'Үүсгэсэн',
  'history.operation.changed': 'Өөрчилсөн',
  'history.operation.moved': 'Зөөсөн',
  'history.operation.renamed': 'Нэр өөрчилсөн',
  'history.filter.moved': 'Зөөсөн эсвэл нэр өөрчилсөн',
  'history.operation.deleted': 'Устгасан',
  'history.operation.restored': 'Сэргээсэн',
  'history.operation.purged': 'Бүрмөсөн устгасан',
  'history.type.account': 'Бүртгэл',
  'history.type.group': 'Бүлэг',
  'history.type.organization': 'Байгууллага',
  'history.automatic': 'Автомат',
  'history.change.value': '{attribute}: {from} → {to}',
  'history.change.added': '{values} нэмсэн',
  'history.change.removed': '{values} хассан',
  'history.change.sampled': '{values} (нийт {count})',
  'history.change.list': '{attribute}: {changes}',
  'history.change.secret': '{attribute}: өөрчилсөн (утга нь бүртгэгдээгүй)',
  'history.change.ruleCut': 'бүтнээр нь бүртгэхэд хэт урт дүрэм',
  'history.empty': 'Таны унших салбаруудад бүртгэгдсэн өөрчлөлт алга.',
  'history.emptyFiltered': 'Эдгээр шүүлтүүрт тохирох өөрчлөлт алга.',
  'history.none':
    'Таны унших салбаруудад энэ бичлэгийн бүртгэгдсэн өөрчлөлт алга.',
  'history.notFollowed':
    'Сервер энэ бичлэгийн түүхийг дагаж чадсангүй: бичлэгийг энэ хооронд зөөсөн эсвэл устгасан байж магадгүй.',
  'history.orgPartial':
    'Зарим байгууллагыг жагсааж чадсангүй: шүүлтүүр уншсан байгууллагуудыг санал болгож байна.',
  'history.orgUnread':
    'Байгууллагуудыг уншиж чадсангүй: байгууллагаар шүүх боломжгүй.',
  'history.more': 'Цааш харах',
  'history.export': 'CSV болгон экспортлох',
  'history.fileName': 'history',
  'history.exported': '{count} өөрчлөлт экспортлогдлоо',
  'history.exportCapped':
    'Файлд зөвхөн хамгийн сүүлийн {count} өөрчлөлт багтсан: бусдыг экспортлохын тулд шүүлтүүрээ нарийсгана уу.',
  'history.column.time': 'Огноо (UTC)',
  'history.column.who': 'Өөрчилсөн',
  'history.column.operation': 'Өөрчлөлт',
  'history.column.kind': 'Бичлэгийн төрөл',
  'history.column.entry': 'Бичлэг',
  'history.column.dn': 'DN',
  'history.column.organization': 'Байгууллага',
  'history.column.changes': 'Дэлгэрэнгүй',

  'upcoming.title': 'Ойрын хугацаанд',
  'upcoming.window':
    'Таны салбаруудад ирэх {count} хоногт товлогдсон идэвхгүй болгох, устгах үйлдлүүд.',
  'upcoming.disable': 'Идэвхгүй болгох ({count})',
  'upcoming.deletion': 'Устгах ({count})',
  'upcoming.empty': 'Таны салбаруудад товлогдсон зүйл алга',
  'upcoming.failed':
    'Товлогдсон идэвхгүй болгох, устгах үйлдлүүдийг уншиж чадсангүй.',
  'upcoming.truncated':
    'Сервер хамгийн ихдээ {count} бүртгэл жагсаадаг: товлогдсон зарим үйлдэл харагдахгүй байна.',
  'upcoming.column.name': 'Нэр',
  'upcoming.column.date': 'Огноо',
  'upcoming.column.actions': 'Үйлдэл',
  'upcoming.postpone': 'Хойшлуулах…',
  'upcoming.cancel': 'Цуцлах',
  'upcoming.postponeDisable': '{name}-ийн идэвхгүй болгохыг хойшлуулах',
  'upcoming.postponeDeletion': '{name}-ийн устгалыг хойшлуулах',
  'upcoming.cancelDisable': '{name}-ийн идэвхгүй болгохыг цуцлах',
  'upcoming.cancelDeletion': '{name}-ийн устгалыг цуцлах',
  'upcoming.newDate': 'Шинэ огноо',
  'upcoming.newDateHint': 'Өнөөдөр эсвэл түүнээс хойшхи огноо',
  'upcoming.postponeButton': 'Хойшлуулах',
  'upcoming.disableMoved': '{name} {date}-нд идэвхгүй болно',
  'upcoming.deletionMoved': '{name} {date}-нд устгагдана',
  'upcoming.disableCancelled': '{name} идэвхгүй болохгүй',
  'upcoming.deletionCancelled': '{name} устгагдахгүй',
  'schedule.disableOn': '{date}-нд идэвхгүй болно',
  'schedule.deletionOn': '{date}-нд устгагдана',
  'passwordStatus.expiresOn': 'Нууц үг {date}-нд дуусна',
  'passwordStatus.expired': 'Нууц үгийн хугацаа дууссан',
  'passwordStatus.policy': 'Нууц үгийн бодлого: {policy}',
  'passwordWatch.locked': 'Түгжигдсэн бүртгэлүүд ({count})',
  'passwordWatch.lockedTitle': 'Түгжигдсэн бүртгэлүүд',
  'passwordWatch.lockedHelp':
    'Олон удаа амжилтгүй нэвтэрсэн тул түгжигдсэн. Бүртгэлийн түгжээг мөрөөс нь эсвэл карт дээрээс тайлна.',
  'passwordWatch.lockedEmpty': 'Түгжигдсэн бүртгэл алга',
  'passwordWatch.lockedFailed': 'Түгжигдсэн бүртгэлүүдийг уншиж чадсангүй.',
  'passwordWatch.expiring': 'Удахгүй дуусах нууц үгс ({count})',
  'passwordWatch.expiringTitle': 'Удахгүй дуусах нууц үгс',
  'passwordWatch.expiringHelp':
    'Ойрын {count} хоногт. Нууц үгийг бүртгэлийн мөрөөс эсвэл карт дээрээс шинэчилнэ.',
  'passwordWatch.expiringEmpty': 'Ойрын {count} хоногт дуусах нууц үг алга',
  'passwordWatch.expiringFailed': 'Удахгүй дуусах нууц үгсийг уншиж чадсангүй.',
  'passwordWatch.truncated':
    'Уншсанаас олон бүртгэл тохирсон: заримыг нь харуулаагүй байж магадгүй.',
  'passwordWatch.unlockNamed': '{name}-ийн түгжээг тайлах',
  'passwordWatch.resetNamed': '{name}-ийн нууц үгийг дахин тохируулах',
  'passwordWatch.column.name': 'Нэр',
  'passwordWatch.column.identifier': 'Танигч',
  'passwordWatch.column.mail': 'Имэйл',
  'passwordWatch.column.organization': 'Байгууллага',
  'passwordWatch.column.lockedAt': 'Түгжигдсэн огноо',
  'passwordWatch.column.failures': 'Амжилтгүй нэвтрэлт',
  'passwordWatch.column.expiresAt': 'Дуусах огноо',
  'passwordWatch.column.actions': 'Үйлдэл',
  'policyField.label': 'Нууц үгийн бодлого',
  'policyField.default': 'Үндсэн бодлого',
  'policyField.defaultNamed': 'Үндсэн бодлого ({policy})',
  'policyField.saveFailed':
    'Хадгалсан; нууц үгийн бодлогыг хэрэглэж чадсангүй: {reason}',
  'policyField.failed':
    'Нууц үгийн бодлогуудыг уншиж чадсангүй: бүртгэлийн бодлого өөрчлөгдөхгүй.',
  'policyField.statusFailed':
    'Бүртгэлийн нууц үгийн бодлогыг уншиж чадсангүй: өөрчлөгдөхгүй.',
  'bulk.applyPolicy': 'Нууц үгийн бодлого хэрэглэх…',
  'bulk.policyTitle': 'Нууц үгийн бодлого хэрэглэх — {count} бүртгэл',
  'bulk.policyApply': 'Хэрэглэх',
  'bulk.policyDone': '{policy} бодлогыг {count} бүртгэлд хэрэглэлээ',
  'bulk.defaultPolicyDone': 'Үндсэн бодлогыг {count} бүртгэлд хэрэглэлээ',
  'bulk.resetPasswords': 'Нууц үгс дахин тохируулах…',
  'bulk.passwordsTitle': '{count} бүртгэлийн нууц үг дахин тохируулах',
  'bulk.passwordsGenerated':
    'Бүртгэл бүрт шинэ нууц үг үүсгэж, зөвхөн нэг удаа харуулна.',
  'bulk.passwordsReset': '{count} нууц үг дахин тохируулах',
  'bulk.passwordsDone': '{count} нууц үг дахин тохирууллаа',
  'bulk.passwordsShown': 'Шинэ нууц үгс',
  'bulk.passwordsKeep':
    'Эдгээр нууц үг зөвхөн нэг удаа харагдана: аюулгүй хадгалж, хүлээлгэн өгсний дараа файлыг устгаж, санах ойн түүхээс арилгана уу.',
  'bulk.passwordsMustChange':
    'Бүртгэл бүр дараагийн нэвтрэлтээрээ нууц үгээ солих шаардлагатай.',
  'bulk.passwordColumn': 'Нууц үг',
  'bulk.passwordsDownload': 'CSV-ээр татах',
  'bulk.passwordsCopyFailed': 'Нууц үгсийг сонгоод хуулна уу',
  'bulk.passwordsLeave': 'Хаах уу? Нууц үгс дахин харагдахгүй.',
  'bulk.notReset': '{count} бүртгэлийг дахин тохируулаагүй:',
  'bulk.leftOutPasswords':
    'Таны нууц үгийг нь тохируулж болохгүй {count} бүртгэлийг орхилоо.',
  'reminder.default': 'Үндсэн тохиргоо',
  'reminder.none': 'Сануулахгүй',
  'reminder.days': '{count} хоногийн өмнө',
  'reminder.daysList': '{days} хоногийн өмнө',

  'org.changedAbove':
    '{name}-ийг таны дээд администратор өөрчилнө; та түүний доторхыг удирдана',
  'reference.readOnly':
    'Лавлах өгөгдлийг консолоос гадуур хөтөлдөг: та үзэж, маягтад ашиглаж болно',
  'group.delegatedMembers':
    'Та өөрийн байгууллагуудын гишүүдийг удирдана; бусад гишүүд далдлагдсан',
  'transit.branch': 'Дамжуулалт',
  'transit.badge': 'Дамжуулалтад',
  'transit.claim': 'Авах…',
  'transit.claimTitle': '{name}-г авах',
  'rename.action': 'Нэр өөрчлөх…',
  'rename.title': '{name}-ийн нэрийг өөрчлөх',
  'rename.newIdentifier': 'Шинэ нэвтрэх нэр',
  'rename.newName': 'Шинэ нэр',
  'rename.today': 'Одоогийн: {id}',
  'rename.signIn': '{name} шинэ нэвтрэх нэрээр нэвтэрнэ.',
  'rename.keeps': 'Бүлэг, эрх шилжүүлэлт болон байгууллага хэвээр үлдэнэ.',
  'rename.groupKeeps':
    'Гишүүд болон эзэмшигчид хэвээр үлдэнэ; түүнийг заасан бүлэг, эрх шилжүүлэлт шинэ нэрийг дагана.',
  'rename.button': 'Нэр өөрчлөх',
  'rename.unchanged': 'Шинэ утга оруулна уу: энэ нь одоогийнх.',
  'rename.taken': '{value} аль хэдийн ашиглагдсан',
  'rename.done': '{old} одоо {new} боллоо',
  'rename.unfinished':
    '{old} одоо {new} боллоо, гэхдээ зарим бүлэг, эзэмшигч эсвэл эрх шилжүүлэлт {old}-г заасаар байна. Шинэчлэлтийг дуусгахын тулд дахин оролдоно уу.',
  'rename.stillUnfinished':
    'Зарим бичлэгийг шинэчилж чадаагүй байна: дараа дахин оролдоно уу.',
  'orgMove.action': 'Шилжүүлэх…',
  'orgMove.title': '{name}-г шилжүүлэх',
  'orgMove.target': 'Байгууллагын доор',
  'orgMove.choose': 'Байгууллага сонгоно уу',
  'orgMove.follows':
    'Түүний хүмүүс, бүлгүүд болон дэд байгууллагууд хамт шилжиж, байгууллагын зам нь шинэчлэгдэнэ.',
  'orgMove.button': 'Шилжүүлэх',
  'orgMove.noTarget': 'Үүнийг байршуулах өөр байгууллагад танд бичих эрх алга',
  'orgMove.done': '{name}-г {organization}-ийн доор шилжүүллээ',
  'orgMove.unfinished':
    '{name}-г {organization}-ийн доор шилжүүллээ, гэхдээ доторх зарим бичлэг хуучин замыг харуулсаар байна. Шинэчлэлтийг дуусгахын тулд дахин оролдоно уу.',
  'orgMove.unavailable':
    'Сервер байгууллага шилжүүлж чадахгүй: доторх бичлэгүүдийг шинэчилдэг core/ldap/departmentSync-г ачаалаагүй байна.',
  'orgMove.noAnswer':
    'Сервер цагтаа хариу өгсөнгүй: {name}-г шилжүүлэх ажил үргэлжилсээр байж магадгүй. Хаана хүрснийг харахын тулд нэг минутын дараа хуудсыг дахин ачаална уу, шилжээгүй бол л дахин шилжүүлээрэй.',
  'transit.target': 'Байгууллага руу',
  'transit.noTarget': 'Үүнийг хүлээн авах байгууллагад танд бичих эрх алга',
  'transit.claimed': '{name}-г {organization} руу шилжүүллээ',
  'transit.handOver': 'Шилжүүлэх',
  'transit.claimButton': '{organization} руу авах',
  'transit.claimSubmit': 'Авах',
  'transit.search': 'Байгууллагын нэр эсвэл замын {count} тэмдэгт оруулна уу',
  'transit.searchTruncated':
    'Зөвхөн эхний олдсон байгууллагууд харагдаж байна: бусдыг олохын тулд нэрийг илүү дэлгэрэнгүй бичнэ үү',
  'transit.searchFailedBranches':
    'Таны зарим салбарт хайлт хийж чадсангүй: тэдгээрийн байгууллагууд дутуу байна',
  'transit.handOverTitle': '{name}-г шилжүүлэх үү?',
  'transit.handOverLeaves':
    '{name} {organization}-с гарч дамжуулалтад шилжинэ.',
  'transit.alsoRemove': '{name}-ийг мөн дараахаас хасах:',
  'transit.staysIn': '{name} нь таны удирддаггүй {groups}-д үлдэнэ.',
  'transit.stillIn': '; {groups}-д хэвээр',
  'transit.noLongerIn': '; {groups}-д байхаа больсон',
  'transit.handOverConfirm':
    'Бүх администратор энэ бичлэгийг харж, авах боломжтой болно; та үүнийг цаашид удирдахгүй.',
  'transit.handOverConfirmAddressed':
    'Бүх администратор энэ бичлэгийг харна. Доор байгууллагад хаяглаагүй бол аль ч администратор авах боломжтой; хаягласан бол зөвхөн тухайн байгууллагын администраторууд авна. Та үүнийг цаашид удирдахгүй.',
  'transit.handedOver': '{name} дамжуулалтад байна',
  'transit.handedOverFrom': '{name} ({from}) дамжуулалтад байна',
  'transit.waiting': 'Дамжуулалтад хүлээгдэж буй ({count})',
  'transit.waitingHelp':
    'Администраторуудын хооронд шилжүүлсэн: өөрт хамаарахыг нь авна уу.',
  'transit.waitingHelpReadOnly':
    'Администраторуудын хооронд шилжүүлсэн: таны бичих эрхтэй салбар тэднийг авч чадахгүй.',
  'transit.to': 'Хэнд',
  'transit.toHint':
    'Аль ч администраторт үлдээх, эсвэл байгууллагын нэр эсвэл замын {count} тэмдэгт оруулна уу: зөвхөн түүний администраторууд уг бичлэгийг авах боломжтой болно',
  'transit.anyAdministratorTransit': 'Аль ч администратор (Дамжуулалт)',
  'transit.note': 'Хүлээн авах администраторт өгөх тэмдэглэл',
  'transit.noteHint': 'Заавал биш, дээд тал нь {count} тэмдэгт',
  'transit.handedOverTo': '{name} {to}-д зориулж дамжуулалтад байна',
  'transit.handedOverFromTo':
    '{name} ({from}) {to}-д зориулж дамжуулалтад байна',
  'transit.for': 'Хэнд',
  'transit.anyAdministrator': 'Аль ч администратор',
  'transit.forOrganization': '{organization}-д зориулсан',

  'save.done': 'Хадгалагдлаа',
  'create.done': 'Үүсгэгдлээ',
  'create.doneNamed': '{name} үүсгэгдлээ',

  'refusal.unique': '{field} «{value}» өөр бичлэгт ашиглагдаж байна.',
  'refusal.uniqueTrashed':
    '«{value}» Устгасан зүйлс хэсэгт хадгалагдаж буй устгасан бичлэгт хамаарна: «{value}»-г дахин ашиглахын тулд тэр бичлэгийг тэндээс бүрмөсөн устгана уу.',
  'refusal.domain':
    '{field}: {domain} энэ байгууллагын шуудангийн домэйн биш. Зөвшөөрөгдсөн: {domains}.',
  'refusal.forbidden':
    'Та {name}-г удирддаггүй тул энэ өөрчлөлтийг хийх боломжгүй.',
  'refusal.helpdesk':
    'Энэ бүртгэл таны удирддаггүй байгууллагад үүрэгтэй тул зөвхөн тухайн байгууллагын администраторууд үүнийг өөрчилж болно.',
  'refusal.server': 'Сервер татгалзсан: {message}',
  'refusal.seeField': 'Хадгалагдсангүй: тэмдэглэсэн талбарыг харна уу',
  'refusal.password': 'Нууц үг нууц үгийн бодлогод нийцэхгүй байна.',
  'refusal.passwordRules': 'Нууц үгийг хүлээн аваагүй. {rules}',

  'nav.policies': 'Нууц үгийн бодлого',
  'policy.new': 'Шинэ бодлого',
  'policy.name': 'Нэр',
  'policy.default': 'Үндсэн',
  'policy.open': '{name} бодлогыг нээх',
  'policy.empty': 'Нууц үгийн бодлого алга',
  'policy.column.maxAge': 'Хүчинтэй хугацаа',
  'policy.column.minLength': 'Хамгийн бага урт',
  'policy.column.lockout': 'Түгжээ',
  'policy.never': 'Хэзээ ч үгүй',
  'policy.noLockout': 'Идэвхгүй',
  'policy.lockoutFor': '{after}, {duration}',
  'policy.untilUnlocked': 'тайлах хүртэл',
  'policy.title.new': 'Шинэ нууц үгийн бодлого',
  'policy.title.edit': '{name} нууц үгийн бодлого',
  'policy.group.expiry': 'Хугацаа',
  'policy.group.quality': 'Чанар',
  'policy.group.lockout': 'Түгжээ',
  'policy.group.changes': 'Солилт',
  'policy.group.directory': 'Лавлахад тогтоосон',
  'policy.unitOf': '{field} — нэгж',
  'policy.unit.days': 'хоног',
  'policy.unit.hours': 'цаг',
  'policy.unit.minutes': 'минут',
  'policy.unit.seconds': 'секунд',
  'policy.boolean.unset': 'Тохируулаагүй ({value})',
  'policy.boolean.yes': 'Тийм',
  'policy.boolean.no': 'Үгүй',
  'policy.quality.unset': 'Тохируулаагүй (шалгахгүй)',
  'policy.quality.0': 'Шалгахгүй',
  'policy.quality.1': 'Боломжтой үед шалгах',
  'policy.quality.2': 'Заавал шалгах',
  'policy.hint.pwdMaxAge':
    'Хоосон эсвэл 0: нууц үгийн хугацаа хэзээ ч дуусахгүй',
  'policy.hint.pwdLockoutDuration':
    'Хоосон эсвэл 0: администратор тайлах хүртэл бүртгэл түгжээтэй хэвээр',
  'policy.hint.pwdCheckModuleArg':
    'slapd-ийн ачаалсан шалгах модуль (жишээ нь ppm) уншина: мөр бүрт нэг тохиргоо',
  'policy.error.name': 'Нэр шаардлагатай',
  'policy.error.taken': '{name} нэртэй нууц үгийн бодлого аль хэдийн байна',
  'policy.error.integer': '0 буюу түүнээс их бүхэл тоо',
  'policy.created': 'Нууц үгийн бодлого үүсгэгдлээ',
  'policy.saved': 'Нууц үгийн бодлого хадгалагдлаа',
  'policy.deleted': 'Нууц үгийн бодлого устгагдлаа',
  'policy.deleteTitle': '{name} нууц үгийн бодлогыг устгах уу?',
  'policy.deleteButton': 'Бодлогыг устгах',
  'policy.inUse':
    '{name} нь үндсэн бодлого, эсвэл бүртгэлүүд үүнийг ашигласаар байна',
  'policy.lockoutAfter': '{count} удаа алдсаны дараа',
  'policy.duration.days': '{count} хоног',
  'policy.duration.hours': '{count} цаг',
  'policy.duration.minutes': '{count} минут',
  'policy.duration.seconds': '{count} секунд',
  'policy.attr.pwdMaxAge': 'Нууц үгийн хүчинтэй хугацаа',
  'policy.attr.pwdExpireWarning': 'Хугацаа дуусахаас өмнө анхааруулах',
  'policy.attr.pwdGraceAuthNLimit': 'Хугацаа дууссаны дараах нэвтрэх боломж',
  'policy.attr.pwdGraceExpiry': 'Эдгээр нэвтрэлтийг зөвшөөрөх хугацаа',
  'policy.attr.pwdMaxIdle': 'Бүртгэлийг ашиглаагүй хугацаа',
  'policy.attr.pwdMinAge': 'Солих хоорондын хамгийн бага хугацаа',
  'policy.attr.pwdMinLength': 'Хамгийн бага урт',
  'policy.attr.pwdMaxLength': 'Хамгийн их урт',
  'policy.attr.pwdInHistory': 'Татгалзах өмнөх нууц үгийн тоо',
  'policy.attr.pwdCheckQuality': 'Чанарын шалгалт',
  'policy.attr.pwdUseCheckModule': 'Шалгах модулийг ашиглах',
  'policy.attr.pwdCheckModuleArg': 'Шалгах модулийн тохиргоо',
  'policy.attr.pwdLockout': 'Бүртгэлийг түгжих',
  'policy.attr.pwdMaxFailure': 'Түгжихээс өмнөх алдааны тоо',
  'policy.attr.pwdLockoutDuration': 'Түгжээний хугацаа',
  'policy.attr.pwdFailureCountInterval': 'Алдааг мартах хугацаа',
  'policy.attr.pwdMaxRecordedFailure': 'Хадгалах алдааны дээд тоо',
  'policy.attr.pwdMinDelay': 'Алдааны дараах эхний саатал',
  'policy.attr.pwdMaxDelay': 'Алдааны дараах дээд саатал',
  'policy.attr.pwdMustChange': 'Дахин тохируулсны дараа солихыг шаардах',
  'policy.attr.pwdAllowUserChange': 'Хэрэглэгч нууц үгээ солих боломжтой',
  'policy.attr.pwdSafeModify': 'Солихдоо одоогийн нууц үгийг шаардах',
  'policy.attr.pwdAttribute': 'Хамаарах шинж',
  'policy.attr.pwdCheckModule': 'Шалгах модуль',
  'nav.administrators': 'Администраторууд',
  'administrators.intro':
    'Таны унших боломжтой байгууллагуудад хэн үүрэг хүлээдэг вэ. Үүрэг нь түүнийг томилсон байгууллагын доорх байгууллагуудыг хамарна.',
  'administrators.empty':
    'Таны унших боломжтой байгууллагуудад хэн ч үүрэг хүлээгээгүй байна.',
  'administrators.noMatch': 'Энэ шүүлтүүрт тохирох хүн алга.',
  'administrators.filter': 'Администраторуудыг шүүх',
  'administrators.truncated':
    'Хэн нэгнийг томилсон эхний {count} байгууллагыг л жагсаав.',
  'administrators.groupsTruncated':
    'Эхний {count} томилогдсон бүлгийг л жагсаав.',
  'administrators.export': 'Экспортлох ({count})',
  'administrators.inactive': 'Идэвхгүй бүртгэл',
  'administrators.stateUnknown': 'Тодорхойгүй',
  'administrators.role.admins': 'Администратор',
  'administrators.role.helpdesk': 'Дэмжлэг үзүүлэгч',
  'administrators.role.readers': 'Уншигч',
  'administrators.through': '{role} (энд {named} гэж томилсон)',
  'administrators.column.name': 'Нэр',
  'administrators.column.id': 'Танигч',
  'administrators.column.email': 'Имэйл',
  'administrators.column.role': 'Үүрэг',
  'administrators.column.organization': 'Байгууллага',
  'administrators.column.state': 'Төлөв',
  'administrators.column.group': 'Бүлэг',
  'administrators.column.delegatedTo': 'Гишүүдийг удирдах байгууллага',
  'administrators.groups': 'Томилогдсон бүлгүүд',
  'administrators.groupsIntro':
    'Эдгээр бүлэгт нэрлэгдсэн байгууллагуудын администраторууд өөрсдийн гишүүдийг нэмж, хасдаг. Ийм бүлэгт харьяалагдах нь ямар ч эрх олгохгүй.',
  'services.title': 'Үйлчилгээ',
  'services.name.mail': 'Шуудан',
  'services.name.calendar': 'Хуанли',
  'services.name.workplace': 'Workplace',
  'services.state.ready': 'Бэлэн',
  'services.state.pending': 'Тохируулж байна',
  'services.state.missing': 'Тохируулаагүй',
  'services.state.error': 'Алдаа',
  'services.none': 'Сервер энэ бүртгэлд ямар ч үйлчилгээ тохируулдаггүй.',
  'services.refused': 'Танд энэ бүртгэлийн үйлчилгээг харах эрх байхгүй.',
  'services.notFound':
    'Сервер энэ бүртгэлийг олсонгүй: энэ хооронд нэрийг нь өөрчилсөн эсвэл устгасан байж магадгүй.',
  'services.unread': 'Үйлчилгээг уншиж чадсангүй ({reason})',
  'services.setup': 'Дахин тохируулах',
  'services.setupNamed': 'Дахин тохируулах: {service}',
  'services.setupDone': '{service}-г дахин тохирууллаа: {state}.',
  'services.setupFailed': '{service}-г тохируулж чадсангүй ({reason})',
  'services.setupRefused':
    'Танд энэ бүртгэлийн үйлчилгээг тохируулах эрх байхгүй.',
  'services.setupNotFound':
    '{service}-г тохируулж чадсангүй: сервер энэ бүртгэлийг олсонгүй, эсвэл энэ үйлчилгээг санал болгохоо больсон.',
  'who.title': 'Үүнийг хэн удирддаг',
  'who.chain': 'Үүнийг агуулсан байгууллагууд, хамгийн ойроос нь',
  'who.none':
    'Үүнийг агуулсан, таны унших боломжтой байгууллагуудад хэн ч үүрэг хүлээгээгүй байна.',
  'who.enclosing':
    'Энэ нь таны унших боломжгүй дээд байгууллагуудад ч багтдаг: тэдгээрийн администраторуудыг энд нэрлээгүй.',
  'who.unread': 'Зарим нэрийг уншиж чадсангүй: тэдгээрийн танигчийг харуулав.',
  'who.delegated': 'Бусад байгууллагаас удирддаг гишүүд',
  'who.noManager': 'таны харах боломжтой администратор алга',
  'who.delegatedIntro':
    'Байгууллага бүр эсвэл түүний доорх байгууллагад томилогдсон администраторууд өөрийн байгууллагад харьяалагдах гишүүдийг нэмж, хасдаг.',
  'who.delegatedTruncated':
    'Томилогдсон байгууллагын эхний {count} байгууллагыг л жагсаав.',
  'who.you': 'Та',
  'who.you.write': 'Та үүнийг өөрчилж болно.',
  'who.you.delete': 'Та үүнийг устгаж болно.',
  'who.you.holds': 'Та түүний агуулгыг удирддаг.',
  'who.you.help':
    'Дэмжлэг үзүүлэгчийн хувьд та нууц үгийг нь тохируулж, түгжээг нь тайлж, Идэвхтэй ба Идэвхгүй төлөвийн хооронд шилжүүлж болно.',
  'who.you.members':
    'Та өөрийн байгууллагуудаас түүний гишүүдийг нэмж, хасаж болно.',
  'who.you.read': 'Та үүнийг уншиж болно, өөрчилж болохгүй.',
};

// Exported for the test that keeps the catalogues complete.
export const catalogues: Record<string, Catalogue> = { en, fr, mn };

/** Languages the console ships with. */
export const availableLanguages = Object.keys(catalogues);

/**
 * What a language is called in itself, the way a reader looks for theirs:
 * "Монгол" says something to whoever reads it, "mn" to almost nobody. Each
 * catalogue names its own language, so a new one brings its name with it.
 *
 * @param code a language the console ships with
 * @returns its name, or the code itself when its catalogue gives none
 */
export function languageName(code: string): string {
  return catalogues[code]?.['language.name'] || code;
}

export class Translator {
  private catalogue: Catalogue;
  private readonly plurals: Intl.PluralRules;
  private readonly numbers: Intl.NumberFormat;
  readonly language: string;

  /**
   * @param requested language tag, or undefined to follow the browser
   */
  constructor(requested?: string) {
    const wanted =
      requested ||
      (typeof navigator !== 'undefined' ? navigator.language : 'en') ||
      'en';
    const short = wanted.split('-')[0].toLowerCase();
    this.language = catalogues[short] ? short : 'en';
    this.catalogue = catalogues[this.language];
    this.plurals = new Intl.PluralRules(this.language);
    this.numbers = new Intl.NumberFormat(this.language);
  }

  /**
   * Translate a key, substituting `{name}` placeholders.
   *
   * An unknown key returns itself rather than an empty string: a missing
   * translation should be visible, not invisible.
   *
   * A numeric `count` picks the form of the sentence that agrees with it:
   * `key.one`, `key.other`, or whichever category the language's own rules
   * name — French puts 0 with 1, English does not. A catalogue holds the
   * forms its language tells apart and the plain key otherwise, so a
   * language whose nouns do not change after a number writes it once.
   * Numbers are written the reader's way, `1,200` or `1 200`.
   *
   * @param key catalogue key
   * @param values placeholder values
   * @returns the translated string
   */
  t(key: string, values: Record<string, string | number> = {}): string {
    const template = this.template(key, values.count);
    return template.replace(/\{(\w+)\}/g, (match, name: string) => {
      if (!(name in values)) return match;
      const value = values[name];
      return typeof value === 'number'
        ? this.numbers.format(value)
        : String(value);
    });
  }

  /** The form of a key that agrees with a count, when it has several. */
  private template(key: string, count: string | number | undefined): string {
    if (typeof count === 'number') {
      const form =
        this.catalogue[`${key}.${this.plurals.select(count)}`] ??
        this.catalogue[`${key}.other`];
      if (form !== undefined) return form;
    }
    return this.catalogue[key] ?? key;
  }
}
