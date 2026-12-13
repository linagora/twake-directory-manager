/**
 * Reset passwords…, mounted: on a selection of the list of accounts, a
 * password generated for each, shown once in one panel, to download or copy
 * (src/actions/bulkPasswords.ts, #412).
 */
import { expect } from 'chai';

import type { Entry } from '../../src/types';
import { click, gate, panelOf, press, until } from '../support/act';
import {
  mountConsole,
  settled,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const france = `ou=France,${sales}`;
const engineering = `ou=Engineering,${top}`;
const humanResources = `ou=Human Resources,${top}`;

/** An account attached to an organization, with a full name and a mail. */
const account = (uid: string, branch: string, name = uid): Entry => ({
  dn: `uid=${uid},ou=users,dc=example,dc=com`,
  uid,
  displayName: name,
  mail: `${uid}@example.com`,
  twakeDepartmentLink: branch,
});

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

/** The labels of the selection's actions. */
const bulkLabels = (root: HTMLElement): string[] =>
  Array.from(root.querySelectorAll('[data-main] [data-bulk-action]')).map(
    button => button.textContent ?? ''
  );

/** The rows of the passwords shown, cell by cell. */
const shownRows = (body: HTMLElement): string[][] =>
  Array.from(body.querySelectorAll('tbody tr')).map(row =>
    Array.from(row.querySelectorAll('td')).map(cell =>
      (cell.textContent ?? '').trim()
    )
  );

/** The refusals listed, line by line. */
const refusals = (body: HTMLElement): string[] =>
  Array.from(body.querySelectorAll('.dc-confirm-items li')).map(
    item => item.textContent ?? ''
  );

/** Whether the question asked before closing shows. */
const asking = (body: HTMLElement): boolean =>
  body.querySelector<HTMLElement>('[data-leave]')?.hidden === false;

/** Whether a reload would ask first: the browser's question, the page dirty. */
const reloadAsks = (): boolean => {
  const leaving = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(leaving);
  return leaving.defaultPrevented;
};

/** How many times the list was read. */
const reads = (calls: string[]): number =>
  calls.filter(call => call.startsWith('listBounded(users')).length;

/**
 * The list of accounts, its entries listed whole and every one selected;
 * the panel of Reset passwords… open when it is offered.
 */
const selection = async (
  entries: Record<string, Entry>,
  options: Partial<MountOptions> = {}
): Promise<Mounted & ReturnType<typeof panelOf>> => {
  const mounted = await mountConsole({ hash: 'users', ...options });
  const { root, server } = mounted;
  server.get(/\/api\/v1\/ldap\/users\?/).reply(200, entries);
  click(root, '[data-main] [data-list-all]');
  await settled(root);
  for (const id of Object.keys(entries)) click(root, `[data-select="${id}"]`);
  const parts = panelOf(root);
  const index = bulkLabels(root).indexOf(
    options.language === 'fr'
      ? 'Réinitialiser les mots de passe…'
      : 'Reset passwords…'
  );
  if (index >= 0) {
    click(root, `[data-main] [data-bulk-action="${index}"]`);
    // The panel, or the toast saying the whole selection was left out.
    await until(() => !parts.panel.hidden || toast(root) !== '');
    await settled(root);
  }
  return { ...mounted, ...parts };
};

/**
 * Answer each reset with a password of the account's own, `<uid>-pw`,
 * keeping what was sent; `refused` names the accounts answered 403.
 */
const resetting = (
  { server }: Mounted,
  sent: Record<string, unknown>,
  refused: string[] = [],
  forceChange = true
): void => {
  server.post(/\/api\/v1\/ldap\/users\/[^/]+\/password$/).reply((uri, body) => {
    const id = decodeURIComponent(uri.split('/').slice(-2)[0]);
    sent[id] = body;
    return refused.includes(id)
      ? [403, { error: 'Forbidden' }]
      : [
          200,
          { success: true, generated: true, password: `${id}-pw`, forceChange },
        ];
  });
};

describe('actions/bulkPasswords', () => {
  it('should reset each account selected, show the passwords once, and ask before they are closed unkept', async () => {
    const held = gate();
    const mounted = await selection({
      carol: account('carol', sales, 'Carol Petit'),
      dave: account('dave', engineering, 'Dave Martin'),
    });
    const { root, body, title, panel, server, calls } = mounted;
    const sent: Record<string, unknown> = {};
    server
      .post('/api/v1/ldap/users/carol/password')
      .reply(async (_uri, sentBody) => {
        sent.carol = sentBody;
        await held.opened;
        return [
          200,
          { generated: true, password: 'c4rol!', forceChange: true },
        ];
      });
    resetting(mounted, sent);
    expect(title.textContent).to.equal('Reset the passwords of 2 accounts');
    expect(body.textContent).to.include(
      'A new password is generated for each account and shown once.'
    );
    const force = body.querySelector<HTMLInputElement>('#dc-bulk-force-change');
    expect(force?.checked).to.be.true;
    expect(
      body.querySelector('label[for="dc-bulk-force-change"]')?.textContent
    ).to.equal('Require a change at next sign-in');
    // Whether the change is asked is the policy's and the identity provider's doing (#429).
    expect(
      body.querySelector(`#${force?.getAttribute('aria-describedby')}`)
        ?.textContent
    ).to.equal(
      'Asked at sign-in only if the account’s password policy requires a change after a reset, and the identity provider applies it.'
    );
    expect(body.querySelector('button[type="submit"]')?.textContent).to.equal(
      'Reset 2 passwords'
    );
    click(body, 'button[type="submit"]');
    expect(
      body.querySelector('[data-bulk-progress] [role="status"]')?.textContent
    ).to.equal('0 of 2 accounts');
    // Held while it works.
    press('Escape');
    expect(panel.hidden).to.be.false;
    held.open();
    await until(() => !!body.querySelector('[data-download-passwords]'));
    // One request an account, no password sent: the server generates it.
    expect(sent).to.deep.equal({
      carol: { forceChange: true },
      dave: { forceChange: true },
    });
    expect(toast(root)).to.equal('2 passwords reset');
    expect(title.textContent).to.equal('New passwords');
    expect(
      Array.from(body.querySelectorAll('thead th')).map(th => th.textContent)
    ).to.deep.equal(['Identifier', 'Full name', 'Email', 'Password']);
    expect(shownRows(body)).to.deep.equal([
      ['carol', 'Carol Petit', 'carol@example.com', 'c4rol!'],
      ['dave', 'Dave Martin', 'dave@example.com', 'dave-pw'],
    ]);
    expect(body.querySelector('[data-passwords-help]')?.textContent).to.equal(
      'These passwords are shown once: keep them safe, and once handed out delete the file and clear them from the clipboard history. Each account will have to change its password at its next sign-in.'
    );
    // Neither downloaded nor copied: Done asks first, Back keeps them.
    click(body, '[data-done]');
    expect(panel.hidden).to.be.false;
    expect(asking(body)).to.be.true;
    expect(body.querySelector('[data-leave] p')?.textContent).to.equal(
      'Close? The passwords will not be shown again.'
    );
    click(body, '[data-leave-back]');
    expect(asking(body)).to.be.false;
    press('Escape');
    expect(panel.hidden).to.be.false;
    expect(asking(body)).to.be.true;
    // The list waits for the panel, then is read again.
    expect(reads(calls)).to.equal(1);
    click(body, '[data-leave-close]');
    expect(panel.hidden).to.be.true;
    expect(document.body.textContent).to.not.include('c4rol!');
    await until(() => reads(calls) === 2);
  });

  it('should require no change when unticked, and not say one is', async () => {
    const mounted = await selection({ carol: account('carol', sales) });
    const { body } = mounted;
    const sent: Record<string, unknown> = {};
    resetting(mounted, sent, [], false);
    click(body, '#dc-bulk-force-change');
    click(body, 'button[type="submit"]');
    await until(() => !!body.querySelector('[data-download-passwords]'));
    expect(sent).to.deep.equal({ carol: { forceChange: false } });
    expect(body.querySelector('[data-passwords-help]')?.textContent).to.equal(
      'These passwords are shown once: keep them safe, and once handed out delete the file and clear them from the clipboard history.'
    );
  });

  it('should download the passwords as passwords.csv, then close without asking', async () => {
    const mounted = await selection({
      carol: account('carol', sales, 'Petit, Carol'),
      dave: account('dave', sales, 'Dave Martin'),
    });
    const { body, panel, server } = mounted;
    // A generated password may open on a character a spreadsheet reads as a
    // formula: it is written as it is, which an apostrophe would change.
    server
      .post('/api/v1/ldap/users/carol/password')
      .reply(200, { generated: true, password: '=Ab3-x', forceChange: true });
    resetting(mounted, {});
    click(body, 'button[type="submit"]');
    await until(() => !!body.querySelector('[data-download-passwords]'));
    // Shown and kept nowhere yet: a reload asks first.
    expect(reloadAsks()).to.equal(true);
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    let captured: Blob | undefined;
    let name = '';
    URL.createObjectURL = (blob: Blob): string => {
      captured = blob;
      return 'blob:stub';
    };
    URL.revokeObjectURL = () => undefined;
    const clicked = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      name = this.download;
    };
    try {
      click(body, '[data-download-passwords]');
      await until(() => name !== '');
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
      HTMLAnchorElement.prototype.click = clicked;
    }
    expect(name).to.equal('passwords.csv');
    expect(await captured?.text()).to.equal(
      '﻿uid,displayName,mail,password\r\n' +
        'carol,"Petit, Carol",carol@example.com,=Ab3-x\r\n' +
        'dave,Dave Martin,dave@example.com,dave-pw\r\n'
    );
    // Kept: a reload no longer asks, and Done closes at once.
    expect(reloadAsks()).to.equal(false);
    click(body, '[data-done]');
    expect(panel.hidden).to.be.true;
  });

  it('should copy the passwords, one line an account, then close without asking', async () => {
    const written: string[] = [];
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (text: string) => {
          written.push(text);
          return Promise.resolve();
        },
      },
    });
    try {
      const mounted = await selection({
        carol: account('carol', sales, '=Carol\tPetit'),
      });
      const { body, panel } = mounted;
      resetting(mounted, {});
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('[data-copy-passwords]'));
      const copy = body.querySelector<HTMLElement>('[data-copy-passwords]');
      expect(reloadAsks()).to.equal(true);
      copy?.click();
      await until(() => copy?.textContent === 'Copied');
      // A tab in a name would shift the cells, and a name opening on `=`
      // would be evaluated where it is pasted.
      expect(written).to.deep.equal([
        'Identifier\tFull name\tEmail\tPassword\n' +
          "carol\t'=Carol Petit\tcarol@example.com\tcarol-pw",
      ]);
      expect(reloadAsks()).to.equal(false);
      press('Escape');
      expect(panel.hidden).to.be.true;
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
      else delete (navigator as { clipboard?: unknown }).clipboard;
    }
  });

  it('should select the passwords to copy by hand where the clipboard is out of reach, and still ask before closing', async () => {
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });
    try {
      const mounted = await selection({ carol: account('carol', sales) });
      const { body, panel } = mounted;
      resetting(mounted, {});
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('[data-copy-passwords]'));
      click(body, '[data-copy-passwords]');
      expect(body.querySelector('[data-copy-passwords]')?.textContent).to.equal(
        'Select the passwords to copy them'
      );
      expect(window.getSelection()?.toString()).to.include('carol-pw');
      press('Escape');
      expect(panel.hidden).to.be.false;
      expect(asking(body)).to.be.true;
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
      else delete (navigator as { clipboard?: unknown }).clipboard;
    }
  });

  it('should give the passwords a panel of their own once the one opened over them meanwhile is closed', async () => {
    const held = gate();
    const mounted = await selection({ carol: account('carol', sales) });
    const { root, body, panel, title, server, idle } = mounted;
    server.post('/api/v1/ldap/users/carol/password').reply(async () => {
      await held.opened;
      return [200, { generated: true, password: 'c4rol!', forceChange: true }];
    });
    click(body, 'button[type="submit"]');
    // New user, behind the panel, opens its form over it.
    click(root, '[data-main] [data-new]');
    await until(() => title.textContent !== 'Reset the password of 1 account');
    const other = title.textContent;
    held.open();
    await idle();
    expect(title.textContent).to.equal(other);
    expect(body.textContent).to.not.include('c4rol!');
    press('Escape');
    await until(() => title.textContent === 'New passwords');
    expect(panel.hidden).to.be.false;
    expect(shownRows(body)).to.deep.equal([
      ['carol', 'carol', 'carol@example.com', 'c4rol!'],
    ]);
  });

  it('should list by identifier the accounts refused, with why, beside the passwords given', async () => {
    const mounted = await selection({
      carol: account('carol', sales),
      dave: account('dave', sales),
    });
    const { root, body } = mounted;
    resetting(mounted, {}, ['carol']);
    click(body, 'button[type="submit"]');
    await until(() => !!body.querySelector('[data-download-passwords]'));
    expect(toast(root)).to.equal('1 password reset');
    expect(shownRows(body)).to.deep.equal([
      ['dave', 'dave', 'dave@example.com', 'dave-pw'],
    ]);
    expect(body.textContent).to.include('1 account was not reset:');
    expect(refusals(body)).to.deep.equal([
      'carol: The server refused: Forbidden',
    ]);
  });

  it('should list the refusals alone when no account was reset, and read nothing again', async () => {
    const mounted = await selection({ carol: account('carol', sales) });
    const { body, panel, calls } = mounted;
    resetting(mounted, {}, ['carol']);
    click(body, 'button[type="submit"]');
    await until(() => !!body.querySelector('[data-close]'));
    expect(body.querySelector('[data-download-passwords]')).to.equal(null);
    expect(body.textContent).to.include('1 account was not reset:');
    expect(refusals(body)).to.deep.equal([
      'carol: The server refused: Forbidden',
    ]);
    click(body, '[data-close]');
    expect(panel.hidden).to.be.true;
    await settled(mounted.root);
    expect(reads(calls)).to.equal(1);
  });

  it('should leave out, for a local administrator, the accounts of a branch they do not administer', async () => {
    // Sophie Martin administers Sales: Carol of Sales / France is hers, Dave
    // of Engineering is not.
    const mounted = await selection(
      {
        carol: account('carol', france),
        dave: account('dave', engineering),
      },
      { scope: 'sophie.martin' }
    );
    const { body, title, calls } = mounted;
    expect(title.textContent).to.equal('Reset the password of 1 account');
    expect(body.textContent).to.include(
      '1 account whose password you may not set is left out.'
    );
    resetting(mounted, {});
    click(body, 'button[type="submit"]');
    await until(() => !!body.querySelector('[data-download-passwords]'));
    expect(
      calls.filter(call => call.startsWith('resetPassword'))
    ).to.deep.equal(['resetPassword(users, carol, true)']);
    // Said again beside the passwords.
    expect(body.textContent).to.include(
      '1 account whose password you may not set is left out.'
    );
  });

  it('should only say so when no account selected is the caller’s', async () => {
    const { root, panel, calls } = await selection(
      { dave: account('dave', engineering) },
      { scope: 'sophie.martin' }
    );
    expect(panel.hidden).to.be.true;
    expect(toast(root)).to.equal(
      '1 account whose password you may not set is left out.'
    );
    expect(calls.some(call => call.startsWith('resetPassword'))).to.be.false;
  });

  it('should let the helpdesk reset the accounts of the branch they help, and say why one holding a role is refused (#424)', async () => {
    // Henry, the helpdesk of Human Resources: Erin and Frank are his to
    // help, Carol of Sales is not.
    const mounted = await selection(
      {
        erin: account('erin', humanResources),
        frank: account('frank', humanResources),
        carol: account('carol', sales),
      },
      { scope: 'henry' }
    );
    const { root, body, title } = mounted;
    expect(bulkLabels(root)).to.deep.equal(['Reset passwords…']);
    expect(title.textContent).to.equal('Reset the passwords of 2 accounts');
    expect(body.textContent).to.include(
      '1 account whose password you may not set is left out.'
    );
    resetting(mounted, {}, ['frank']);
    click(body, 'button[type="submit"]');
    await until(() => !!body.querySelector('[data-download-passwords]'));
    expect(shownRows(body)).to.deep.equal([
      ['erin', 'erin', 'erin@example.com', 'erin-pw'],
    ]);
    expect(refusals(body)).to.deep.equal([
      'frank: This account holds a role on an organization you do not administer: only its administrators can change it.',
    ]);
  });

  it('should not be offered to a reader (#424)', async () => {
    const { root, panel } = await selection(
      { erin: account('erin', humanResources) },
      { scope: 'iris' }
    );
    expect(bulkLabels(root)).to.deep.equal([]);
    expect(panel.hidden).to.be.true;
  });

  it('should be said in French', async () => {
    const { body, title } = await selection(
      { carol: account('carol', sales), dave: account('dave', sales) },
      { language: 'fr' }
    );
    expect(title.textContent).to.equal(
      'Réinitialiser les mots de passe de 2 comptes'
    );
    expect(body.querySelector('button[type="submit"]')?.textContent).to.equal(
      'Réinitialiser 2 mots de passe'
    );
  });
});
