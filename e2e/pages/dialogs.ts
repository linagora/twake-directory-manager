import { expect, type Locator, type Page } from '@playwright/test';

import { scanHere } from '../support/a11y';

/**
 * Reset password, in the side panel: a password to set or none to generate
 * one, then the generated one in the same panel
 */
export class ResetPasswordDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  readonly passwordInput: Locator;
  readonly hint: Locator;
  readonly forceChange: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;
  /** The generated password, read-only */
  readonly generated: Locator;
  readonly generatedHelp: Locator;
  readonly copyButton: Locator;
  readonly doneButton: Locator;
  /** Asked before closing with the password uncopied */
  readonly leavePrompt: Locator;
  readonly leaveBack: Locator;
  readonly leaveClose: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.passwordInput = this.dialog.locator('#dc-new-password');
    this.hint = this.dialog.locator('#dc-new-password-hint');
    this.forceChange = this.dialog.locator('#dc-force-change');
    this.confirmButton = this.dialog.locator('button[type=submit]');
    this.cancelButton = this.dialog.locator('[data-cancel]');
    this.generated = this.dialog.locator('#dc-generated-password');
    this.generatedHelp = this.dialog.locator('#dc-generated-password-help');
    this.copyButton = this.dialog.locator('[data-copy-password]');
    this.doneButton = this.dialog.locator('[data-done]');
    this.leavePrompt = this.dialog.locator('[data-leave]');
    this.leaveBack = this.dialog.locator('[data-leave-back]');
    this.leaveClose = this.dialog.locator('[data-leave-close]');
  }

  async expectOpen(): Promise<void> {
    await expect(this.dialog).toBeVisible();
    await expect(this.passwordInput).toBeVisible();
    await scanHere(this.page);
  }

  /** Close the generated password without copying it, as asked */
  async closeUncopied(): Promise<void> {
    await this.doneButton.click();
    await this.leaveClose.click();
    await expect(this.dialog).toBeHidden();
  }
}

/**
 * Claim…, in the side panel: the organization to take an entry in transit into. A tree small
 * enough to walk is offered in a select; a wider one is searched as the operator types.
 */
export class ClaimDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  /** The select of the organizations, over a small tree */
  readonly target: Locator;
  /** The search over the organizations, over a tree too wide to walk */
  readonly search: Locator;
  /** The plain message of an account that writes in no organization */
  readonly noTarget: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.target = this.dialog.locator('#dc-claim-target');
    this.search = this.dialog.getByRole('combobox');
    this.noTarget = this.dialog.locator('p.dc-empty');
    this.confirmButton = this.dialog.locator('button[type=submit]');
    this.cancelButton = this.dialog.locator('[data-cancel]');
  }

  /** The organizations offered, by their path */
  targets(): Locator {
    return this.target.locator('option');
  }

  async claimInto(path: string): Promise<void> {
    await expect(this.target.or(this.search)).toBeVisible();
    if (await this.target.isVisible()) {
      await this.target.selectOption({ label: path });
    } else {
      await this.search.fill(path);
      await this.dialog
        .getByRole('option', { name: path, exact: true })
        .click();
    }
    await this.confirmButton.click();
    await expect(this.dialog).toBeHidden();
  }
}

/**
 * Move to…, in the side panel, on a list's selection (#417): the
 * organization to move the entries into, as Claim… offers it — a select
 * over a small tree, a search over a wider one — and the progress while
 * they move.
 */
export class MoveDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  /** The select of the organizations, over a small tree */
  readonly target: Locator;
  /** The search over the organizations, over a tree too wide to walk */
  readonly search: Locator;
  /** Who was left out of the selection, when some were */
  readonly leftOut: Locator;
  /** Those refused, each with why, once the moves are done */
  readonly refused: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.target = this.dialog.locator('#dc-move-target');
    this.search = this.dialog.getByRole('combobox');
    this.leftOut = this.dialog.locator('p.dc-hint').first();
    this.refused = this.dialog.locator('.dc-confirm-items li');
    this.confirmButton = this.dialog.locator('button[type=submit]');
    this.cancelButton = this.dialog.locator('[data-cancel]');
  }

  async expectOpen(title: string): Promise<void> {
    await expect(this.title).toHaveText(title);
    await expect(this.target.or(this.search)).toBeVisible();
    await scanHere(this.page);
  }

  /** The organizations offered, by their path */
  targets(): Locator {
    return this.target.locator('option');
  }

  /** Choose the organization by its path, then move */
  async moveInto(path: string): Promise<void> {
    await expect(this.target.or(this.search)).toBeVisible();
    if (await this.target.isVisible()) {
      await this.target.selectOption({ label: path });
    } else {
      await this.search.fill(path);
      await this.dialog
        .getByRole('option', { name: path, exact: true })
        .click();
    }
    await this.confirmButton.click();
  }
}

/**
 * Reset passwords…, in the side panel, on a selection of accounts (#412): the option of a change
 * at next sign-in and the button counting the accounts, then the passwords given, shown once, with
 * Download as CSV, Copy and Done.
 */
export class BulkPasswordsDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  /** The paragraphs of the panel: who was left out, what happens, the passwords' warning */
  readonly paragraphs: Locator;
  readonly forceChange: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;
  /** The rows of the passwords given: identifier, full name, email, password */
  readonly rows: Locator;
  /** Those not reset, each with why */
  readonly refused: Locator;
  readonly downloadButton: Locator;
  readonly copyButton: Locator;
  readonly doneButton: Locator;
  /** Asked before closing with the passwords neither downloaded nor copied */
  readonly leavePrompt: Locator;
  readonly leaveBack: Locator;
  readonly leaveClose: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.paragraphs = this.dialog.locator('p');
    this.forceChange = this.dialog.locator('#dc-bulk-force-change');
    this.confirmButton = this.dialog.locator('button[type=submit]');
    this.cancelButton = this.dialog.locator('[data-cancel]');
    this.rows = this.dialog.locator('tbody tr');
    this.refused = this.dialog.locator('.dc-confirm-items li');
    this.downloadButton = this.dialog.locator('[data-download-passwords]');
    this.copyButton = this.dialog.locator('[data-copy-passwords]');
    this.doneButton = this.dialog.locator('[data-done]');
    this.leavePrompt = this.dialog.locator('[data-leave]');
    this.leaveBack = this.dialog.locator('[data-leave-back]');
    this.leaveClose = this.dialog.locator('[data-leave-close]');
  }

  async expectOpen(title: string): Promise<void> {
    await expect(this.title).toHaveText(title);
    await expect(this.confirmButton).toBeVisible();
    await scanHere(this.page);
  }

  /** Reset, and wait for the passwords given */
  async reset(): Promise<void> {
    await this.confirmButton.click();
    await expect(this.title).toHaveText('New passwords');
    await expect(this.downloadButton).toBeVisible();
  }

  /** The passwords shown, by account identifier */
  async passwords(): Promise<Map<string, string>> {
    const cells = await this.rows.evaluateAll(rows =>
      rows.map(row =>
        Array.from(row.querySelectorAll('td')).map(
          cell => cell.textContent?.trim() ?? ''
        )
      )
    );
    return new Map(cells.map(row => [row[0], row[3]]));
  }
}

/**
 * The confirmation of what cannot be taken back (a deletion, a hand-over), a centred alert
 * dialog: the question as its heading, what goes with it, Cancel and a button naming the action.
 * Located by the console's `data-*` hooks, whose names do not change with the language.
 */
export class ConfirmDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  /** The paragraphs and the list under the question */
  readonly message: Locator;
  readonly paragraphs: Locator;
  /** The entries of a selection, then "and n more" */
  readonly items: Locator;
  /** The safer way offered instead: set the state to Disabled */
  readonly alternative: Locator;
  /** What to do along with the action: the groups a hand-over leaves */
  readonly choices: Locator;
  readonly choicesLegend: Locator;
  /** A hand-over's To: the search over the organizations (#421) */
  readonly to: Locator;
  /** What To holds: "Any administrator (Transit)", or the organization chosen */
  readonly toChosen: Locator;
  /** A hand-over's note for the receiving administrator */
  readonly note: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('alertdialog');
    this.to = this.dialog.getByRole('combobox', { name: 'To', exact: true });
    this.toChosen = this.dialog.locator('[data-transit-to] [data-chosen]');
    this.note = this.dialog.getByRole('textbox', {
      name: 'Note for the receiving administrator',
    });
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.message = this.dialog.locator('[data-confirm-body]');
    this.paragraphs = this.message.locator('p');
    this.items = this.message.getByRole('listitem');
    this.alternative = this.dialog.locator('[data-confirm-alternative]');
    this.choices = this.dialog.getByRole('checkbox');
    this.choicesLegend = this.dialog.locator('.dc-confirm-choices legend');
    this.confirmButton = this.dialog.locator('[data-confirm]');
    this.cancelButton = this.dialog.locator('[data-cancel]');
  }

  /** Open, asking `title` when given */
  async expectOpen(title?: string): Promise<void> {
    await expect(this.dialog).toBeVisible();
    if (title !== undefined) await expect(this.title).toHaveText(title);
    await scanHere(this.page);
  }

  /** Chooses in To the organization found by its path (#421) */
  async handOverTo(path: string): Promise<void> {
    await this.to.fill(path);
    await this.dialog.getByRole('option', { name: path, exact: true }).click();
    await expect(this.toChosen).toContainText(path);
  }

  /** Confirms, and waits for the dialog to go */
  async confirm(): Promise<void> {
    await this.confirmButton.click();
    await expect(this.dialog).toBeHidden();
  }

  /** Cancels, and waits for the dialog to go */
  async cancel(): Promise<void> {
    await this.cancelButton.click();
    await expect(this.dialog).toBeHidden();
  }
}

/**
 * Add to a group…, in the side panel an account's card opens: a search over the groups the
 * administrator writes, the groups chosen as tokens, and Add
 */
export class AddToGroupsDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  readonly search: Locator;
  /** "Type 3 characters of the group's name", under the search */
  readonly hint: Locator;
  /** The suggestions: "sales-team — Shared mailbox — sales@example.com" */
  readonly options: Locator;
  /** What stands for the suggestions: "Searching…", "No entry matches this search" */
  readonly note: Locator;
  /** The groups chosen, as tokens */
  readonly chosen: Locator;
  /** Why a group chosen was not joined */
  readonly error: Locator;
  readonly addButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.search = this.dialog.getByRole('combobox');
    this.hint = this.dialog.locator('#dc-group-hint');
    this.options = this.dialog.getByRole('option');
    this.note = this.dialog.locator('.dc-picker-note');
    this.chosen = this.dialog.locator('[data-chosen] li');
    this.error = this.dialog.locator('[data-error]');
    this.addButton = this.dialog.locator('[data-add]');
    this.cancelButton = this.dialog.locator('[data-cancel]');
  }

  async expectOpen(title?: string): Promise<void> {
    await expect(this.dialog).toBeVisible();
    await expect(this.search).toBeVisible();
    if (title !== undefined) await expect(this.title).toHaveText(title);
    await scanHere(this.page);
  }

  /** The suggestion of a group, by its name */
  option(group: string): Locator {
    return this.options.filter({
      hasText: new RegExp(
        `^\\s*${group.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( —|\\s*$)`
      ),
    });
  }

  /** Searches a group by its name and picks it from the suggestions */
  async choose(group: string): Promise<void> {
    await this.search.fill(group);
    await this.option(group).click();
    await expect(this.chosen.filter({ hasText: group })).toBeVisible();
  }
}

/** Postpone…, from a row of Upcoming on the Overview (#427): another day for the date */
export class PostponeDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  readonly date: Locator;
  readonly hint: Locator;
  readonly error: Locator;
  readonly postponeButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.date = this.dialog.getByLabel('New date', { exact: true });
    this.hint = this.dialog.locator('#dc-upcoming-date-hint');
    this.error = this.dialog.locator('[data-error]');
    this.postponeButton = this.dialog.getByRole('button', {
      name: 'Postpone',
      exact: true,
    });
    this.cancelButton = this.dialog.locator('[data-cancel]');
  }

  async expectOpen(title?: string): Promise<void> {
    await expect(this.dialog).toBeVisible();
    if (title) await expect(this.title).toHaveText(title);
    await expect(this.date).toBeVisible();
    await scanHere(this.page);
  }
}

/**
 * Rename…, in the panel, on an account's or a group's card (#410): the new identifier (_New
 * identifier_, _New name_ for a group), what is refused said under it, and, when the server left
 * references behind, Retry.
 */
export class RenameDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  readonly field: Locator;
  /** _Today: <identifier>_ */
  readonly today: Locator;
  /** What is refused, under the field */
  readonly error: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.field = this.dialog.locator('#dc-rename-id');
    this.today = this.dialog.locator('#dc-rename-today');
    this.error = this.dialog.locator('#dc-rename-error');
    this.confirmButton = this.dialog.locator('button[type=submit]');
    this.cancelButton = this.dialog.locator('[data-cancel]');
  }

  async expectOpen(title: string): Promise<void> {
    await expect(this.title).toHaveText(title);
    await expect(this.field).toBeVisible();
    await scanHere(this.page);
  }

  /** Type the new identifier, then Rename */
  async renameTo(id: string): Promise<void> {
    await this.field.fill(id);
    await this.confirmButton.click();
  }
}

/**
 * Move…, in the panel, on an organization's card (#410): the organization it goes under, a
 * select over a small tree, a search over a wider one.
 */
export class OrganizationMoveDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly title: Locator;
  /** The select of the organizations, over a small tree */
  readonly target: Locator;
  /** The search over the organizations, over a tree too wide to walk */
  readonly search: Locator;
  readonly error: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.target = this.dialog.locator('#dc-org-move-target');
    this.search = this.dialog.locator('#dc-group-search');
    this.error = this.dialog.locator('#dc-org-move-error');
    this.confirmButton = this.dialog.locator('button[type=submit]');
    this.cancelButton = this.dialog.locator('[data-cancel]');
  }

  async expectOpen(title: string): Promise<void> {
    await expect(this.title).toHaveText(title);
    await expect(this.target.or(this.search)).toBeVisible();
    await scanHere(this.page);
  }

  /** The organizations the select offers, by their path, _Choose an organization_ left out */
  targets(): Locator {
    return this.target.locator('option:not([value=""])');
  }

  /** Choose the organization by its path, then Move */
  async moveUnder(path: string): Promise<void> {
    await expect(this.target.or(this.search)).toBeVisible();
    if (await this.target.isVisible()) {
      await this.target.selectOption({ label: path });
    } else {
      await this.search.fill(path);
      await this.dialog
        .getByRole('option', { name: path, exact: true })
        .click();
    }
    await this.confirmButton.click();
  }
}
