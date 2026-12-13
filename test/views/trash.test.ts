/**
 * The Deleted items page, mounted: the trashed entries, Restore into the
 * organization they came from or another, and Delete for good
 * (src/views/trash.ts, #423).
 */
import { expect } from 'chai';
import type nock from 'nock';

import type { TrashedEntry, TrashFeature } from '../../src/api/trash';
import { click, panelOf, until } from '../support/act';
import {
  mountConsole,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const engineering = `ou=Engineering,${top}`;
/** The trash's container for the users' branch (linagora/ldap-rest#883) */
const slot = '0123456789abcdef0123456789abcdef';
/** Alice's id in a route: its DN within the trash, encoded */
const aliceId = encodeURIComponent(`uid=alice,ou=${slot}`);

/** What a server with the trash says of it. */
const feature: TrashFeature = {
  retentionDays: 30,
  membershipRestore: true,
  watchedBases: ['ou=users,dc=example,dc=com', 'ou=groups,dc=example,dc=com'],
  endpoints: {
    list: '/api/v1/trash',
    restore: '/api/v1/trash/:id/restore',
    purge: '/api/v1/trash/:id',
  },
};

const alice: TrashedEntry = {
  id: `uid=alice,ou=${slot}`,
  originalDn: 'uid=alice,ou=users,dc=example,dc=com',
  kind: 'account',
  displayName: 'Alice Moreau',
  mail: 'alice@example.com',
  deletedAt: '2026-12-05T10:00:00.000Z',
  organization: sales,
};
const team: TrashedEntry = {
  id: `cn=sales-team,ou=${slot}`,
  originalDn: 'cn=sales-team,ou=groups,dc=example,dc=com',
  kind: 'group',
  displayName: 'sales-team',
  deletedAt: '2026-12-06T09:00:00.000Z',
  organization: sales,
};

/** The page mounted, the server listing these trashed entries. */
const page = async (
  entries: TrashedEntry[],
  options: MountOptions = {}
): Promise<Mounted> => {
  const { answers, ...rest } = options;
  const mounted = await mountConsole({
    hash: 'deleted-items',
    scope: 'admin',
    trash: feature,
    ...rest,
    answers: (server: nock.Scope) => {
      answers?.(server);
      server.get('/api/v1/trash').reply(200, { entries, truncated: false });
    },
  });
  await until(() => {
    const list = mounted.root.querySelector('[data-main] [data-list]');
    return !!list && !(list.textContent ?? '').includes('…');
  });
  return mounted;
};

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

/** The table's rows, each as the texts of its cells but the actions. */
const rows = (root: HTMLElement): string[][] =>
  Array.from(root.querySelectorAll('[data-main] tbody tr')).map(row =>
    Array.from(row.querySelectorAll('td'))
      .slice(0, -1)
      .map(cell => cell.textContent?.trim() ?? '')
  );

/** The labels of the navigation. */
const navigation = (root: HTMLElement): string[] =>
  Array.from(root.querySelectorAll('.dc-nav-item .dc-nav-label')).map(
    label => label.textContent ?? ''
  );

/** The question asked in the panel: its paragraphs and its button. */
const asked = (root: HTMLElement): { lines: string[]; action: string } => {
  const { body } = panelOf(root);
  return {
    lines: Array.from(body.querySelectorAll('[data-confirm-body] > p')).map(
      p => p.textContent ?? ''
    ),
    action: body.querySelector('[data-confirm]')?.textContent ?? '',
  };
};

describe('views/trash', () => {
  it('should not be offered by a server without the trash', async () => {
    const { root } = await mountConsole({ hash: 'deleted-items' });
    expect(navigation(root)).to.not.include('Deleted items');
    // The address leads to the overview, as a page not offered does.
    expect(root.querySelector('[data-main] h1')?.textContent).to.not.equal(
      'Deleted items'
    );
  });

  it('should not be offered to an account that writes nowhere', async () => {
    const { root } = await mountConsole({
      hash: 'deleted-items',
      scope: 'grace',
      trash: feature,
    });
    expect(navigation(root)).to.not.include('Deleted items');
  });

  it('should list the trashed entries, newest first, with when they go for good', async () => {
    const { root } = await page([alice, team]);
    expect(navigation(root)).to.include('Deleted items');
    expect(root.querySelector('[data-main] h1')?.textContent).to.equal(
      'Deleted items'
    );
    expect(root.querySelector('.dc-view-notice')?.textContent).to.equal(
      'Deleted items are kept here 30 days, then deleted for good.'
    );
    expect(rows(root)).to.deep.equal([
      ['sales-team', 'Group', 'Sales', 'December 6, 2026', 'January 5, 2027'],
      [
        'Alice Moreaualice@example.com',
        'Account',
        'Sales',
        'December 5, 2026',
        'January 4, 2027',
      ],
    ]);
    // No one recorded as the deleter: no column for it.
    expect(
      Array.from(root.querySelectorAll('[data-main] th')).map(
        th => th.textContent
      )
    ).to.not.include('Deleted by');
    expect(
      root
        .querySelector('[data-main] [data-restore]')
        ?.getAttribute('aria-label')
    ).to.equal('Restore sales-team');
  });

  it('should say who deleted an entry when the server recorded it', async () => {
    const { root } = await page([{ ...alice, deletedBy: 'sophie.martin' }]);
    expect(
      Array.from(root.querySelectorAll('[data-main] th')).map(
        th => th.textContent
      )
    ).to.include('Deleted by');
    expect(rows(root)[0][4]).to.equal('sophie.martin');
  });

  it('should say what an entry without organization was, and the branch it left', async () => {
    const { root } = await page([
      {
        id: 'ou=Archive\\, old',
        originalDn: 'ou=Archive\\, old,ou=Legacy,dc=example,dc=com',
        kind: 'organization',
        displayName: 'Archive, old',
        deletedAt: '2026-12-05T10:00:00.000Z',
      },
    ]);
    expect(rows(root)[0].slice(0, 3)).to.deep.equal([
      'Archive, old',
      'Organization',
      'Legacy',
    ]);
  });

  it('should say when nothing waits in the trash', async () => {
    const { root } = await page([]);
    await until(() =>
      (
        root.querySelector('[data-main] [data-list]')?.textContent ?? ''
      ).includes('Nothing deleted')
    );
  });

  it('should restore an entry into its organization, then open it', async () => {
    let sent: unknown;
    const { root, server } = await page([alice], {
      answers: s =>
        s.get(/\/api\/v1\/ldap\/organizations\/.+/).reply(200, { dn: sales }),
    });
    server
      .post(`/api/v1/trash/${aliceId}/restore`, body => {
        sent = body;
        return true;
      })
      .reply(200, { restored: alice.originalDn });
    click(root, '[data-main] [data-restore]');
    await until(() => !!panelOf(root).body.querySelector('[data-confirm]'));
    expect(panelOf(root).title.textContent).to.equal('Restore Alice Moreau?');
    expect(asked(root)).to.deep.equal({
      lines: [
        'Alice Moreau goes back to Sales.',
        'Groups and roles are put back.',
      ],
      action: 'Restore',
    });
    click(panelOf(root).body, '[data-confirm]');
    await until(() => toast(root) !== '');
    expect(toast(root)).to.equal('Restored: Alice Moreau');
    expect(sent).to.deep.equal({});
    await until(() => window.location.hash === '#/users/alice');
  });

  it('should ask where to restore an entry whose organization is not the caller’s any more', async () => {
    let sent: unknown;
    // Sophie writes Sales alone: Engineering is no place she restores into.
    const { root, server } = await page(
      [{ ...alice, organization: engineering }],
      { scope: 'sophie.martin' }
    );
    server
      .post(`/api/v1/trash/${aliceId}/restore`, body => {
        sent = body;
        return true;
      })
      .reply(200, { restored: alice.originalDn });
    click(root, '[data-main] [data-restore]');
    await until(() => !!panelOf(root).body.querySelector('form'));
    const { body } = panelOf(root);
    expect(body.textContent).to.include(
      'Engineering no longer exists, or you no longer manage it: choose where to restore Alice Moreau.'
    );
    expect(
      Array.from(body.querySelectorAll('option')).map(option => option.value)
    ).to.deep.equal([sales]);
    click(body, 'button[type="submit"]');
    await until(() => toast(root) !== '');
    expect(toast(root)).to.equal('Restored: Alice Moreau');
    expect(sent).to.deep.equal({ organization: sales });
  });

  it('should ask where to restore an entry whose organization was deleted', async () => {
    const { root } = await page([alice], {
      answers: s => {
        s.get(`/api/v1/ldap/organizations/${encodeURIComponent(sales)}`).reply(
          404,
          { error: 'not found' }
        );
      },
    });
    click(root, '[data-main] [data-restore]');
    await until(() => !!panelOf(root).body.querySelector('form, .dc-empty'));
    expect(panelOf(root).body.textContent).to.include(
      'Sales no longer exists, or you no longer manage it: choose where to restore Alice Moreau.'
    );
  });

  it('should say which value a live entry took since the deletion', async () => {
    const { root, server } = await page([alice], {
      answers: s =>
        s.get(/\/api\/v1\/ldap\/organizations\/.+/).reply(200, { dn: sales }),
    });
    server.post(`/api/v1/trash/${aliceId}/restore`).reply(409, {
      error: 'unique',
      code: 'unique',
      attribute: 'mail',
      value: 'alice@example.com',
    });
    click(root, '[data-main] [data-restore]');
    await until(() => !!panelOf(root).body.querySelector('[data-confirm]'));
    click(panelOf(root).body, '[data-confirm]');
    await until(() => toast(root) !== '');
    expect(toast(root)).to.equal(
      'alice@example.com has been used by another entry since the deletion: change it on that entry first.'
    );
  });

  it('should say a link the restore finds deleted since, by its field', async () => {
    const { root, server } = await page([alice], {
      answers: s =>
        s.get(/\/api\/v1\/ldap\/organizations\/.+/).reply(200, { dn: sales }),
    });
    // A value given, yet not taken by a live entry (linagora/ldap-rest#946).
    server.post(`/api/v1/trash/${aliceId}/restore`).reply(409, {
      error: 'missingTarget',
      code: 'missingTarget',
      attribute: 'title',
      value: 'cn=Sales Manager,ou=positions,dc=example,dc=com',
    });
    click(root, '[data-main] [data-restore]');
    await until(() => !!panelOf(root).body.querySelector('[data-confirm]'));
    click(panelOf(root).body, '[data-confirm]');
    await until(() => toast(root) !== '');
    expect(toast(root)).to.equal(
      'Cannot restore Alice Moreau: Sales Manager (Position) no longer exists. Restore Sales Manager first if it is in Deleted items.'
    );
  });

  it('should delete an entry for good, asked first', async () => {
    const { root, server } = await page([alice]);
    let purged = false;
    server.delete(`/api/v1/trash/${aliceId}`).reply(() => {
      purged = true;
      return [200, { purged: alice.originalDn }];
    });
    click(root, '[data-main] [data-purge]');
    await until(() => !!panelOf(root).body.querySelector('[data-confirm]'));
    expect(panelOf(root).title.textContent).to.equal(
      'Delete Alice Moreau for good?'
    );
    expect(asked(root)).to.deep.equal({
      lines: ['This cannot be undone.'],
      action: 'Delete for good',
    });
    click(panelOf(root).body, '[data-confirm]');
    await until(() => toast(root) !== '');
    expect(purged).to.be.true;
    expect(toast(root)).to.equal('Deleted for good: Alice Moreau');
  });

  it('should be said in French', async () => {
    const { root } = await page([alice], { language: 'fr' });
    expect(root.querySelector('[data-main] h1')?.textContent).to.equal(
      'Éléments supprimés'
    );
    expect(rows(root)[0][1]).to.equal('Compte');
  });
});
