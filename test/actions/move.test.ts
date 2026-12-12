/**
 * Move to…, mounted: on a selection of the list of accounts or of groups,
 * into an organization the caller writes (src/actions/move.ts, #417).
 */
import { expect } from 'chai';
import type nock from 'nock';

import type { Entry } from '../../src/types';
import { click, gate, panelOf, press, type, until } from '../support/act';
import {
  mountConsole,
  settled,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const france = `ou=France,${sales}`;
const germany = `ou=Germany,${sales}`;
const engineering = `ou=Engineering,${top}`;
const humanResources = `ou=Human Resources,${top}`;
const transit = `ou=Transit,${top}`;

/** An account attached to an organization. */
const account = (uid: string, branch: string): Entry => ({
  dn: `uid=${uid},ou=users,dc=example,dc=com`,
  uid,
  displayName: uid,
  twakeDepartmentLink: branch,
});

/** A group attached to an organization. */
const group = (cn: string, branch: string): Entry => ({
  dn: `cn=${cn},ou=groups,dc=example,dc=com`,
  cn,
  member: [],
  twakeDepartmentLink: branch,
});

/** An organization's children, as the tree's walk reads them. */
const children =
  (dn: string, nodes: Entry[]) =>
  (server: nock.Scope): void => {
    const path = `/api/v1/ldap/organizations/${dn}/subnodes?objectClass=organizationalUnit`;
    server.get(uri => decodeURIComponent(uri) === path).reply(200, nodes);
  };

/** An organization, as the walk reads it. */
const node = (dn: string, path: string): Entry => ({
  dn,
  ou: path.split(' / ').pop(),
  twakeDepartmentPath: path,
});

/** The QA tree: Sales and its two countries, Engineering, HR, Transit. */
const tree = (server: nock.Scope): void => {
  children(top, [
    node(sales, 'Sales'),
    node(engineering, 'Engineering'),
    node(humanResources, 'Human Resources'),
    node(transit, 'Transit'),
  ])(server);
  children(sales, [
    node(france, 'Sales / France'),
    node(germany, 'Sales / Germany'),
  ])(server);
};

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

/** The organizations the select offers. */
const offered = (body: HTMLElement): string[] =>
  Array.from(body.querySelectorAll('#dc-move-target option')).map(
    option => option.textContent ?? ''
  );

/** The submit button of the panel. */
const submitOf = (body: HTMLElement): HTMLButtonElement => {
  const found = body.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!found) throw new Error('no submit');
  return found;
};

/** Choose an organization in the select. */
const choose = (body: HTMLElement, dn: string): void => {
  const select = body.querySelector<HTMLSelectElement>('#dc-move-target');
  if (!select) throw new Error('no select');
  select.value = dn;
  select.dispatchEvent(new Event('change', { bubbles: true }));
};

/**
 * A list, its entries listed whole and those named selected; the panel of
 * Move to… open when it is offered.
 */
const selection = async (
  entity: 'users' | 'groups',
  entries: Record<string, Entry>,
  options: Partial<MountOptions> = {}
): Promise<Mounted & ReturnType<typeof panelOf>> => {
  const mounted = await mountConsole({
    hash: entity,
    answers: tree,
    ...options,
  });
  const { root, server } = mounted;
  server.get(new RegExp(`/api/v1/ldap/${entity}\\?`)).reply(200, entries);
  click(root, '[data-main] [data-list-all]');
  await settled(root);
  for (const id of Object.keys(entries)) click(root, `[data-select="${id}"]`);
  const parts = panelOf(root);
  const index = bulkLabels(root).indexOf(
    options.language === 'fr' ? 'Déplacer vers…' : 'Move to…'
  );
  if (index >= 0) {
    click(root, `[data-main] [data-bulk-action="${index}"]`);
    // The panel, or the toast saying the whole selection was left out.
    await until(() => !parts.panel.hidden || toast(root) !== '');
    await settled(root);
  }
  return { ...mounted, ...parts };
};

/** How many times the list was read. */
const reads = (calls: string[], entity: string): number =>
  calls.filter(call => call.startsWith(`listBounded(${entity}`)).length;

describe('actions/move', () => {
  it('should move each account selected to the organization chosen, and read the list again', async () => {
    const held = gate();
    const moved: string[] = [];
    const mounted = await selection('users', {
      carol: account('carol', sales),
      dave: account('dave', engineering),
    });
    const { root, body, title, panel, server, calls } = mounted;
    server
      .post(/\/api\/v1\/ldap\/users\/[^/]+\/move$/)
      .reply(async (uri, sent) => {
        const id = uri.split('/').slice(-2)[0];
        moved.push(`${id} ${(sent as { targetOrgDn: string }).targetOrgDn}`);
        if (id === 'carol') await held.opened;
        return [200, {}];
      });
    expect(title.textContent).to.equal('Move 2 entries');
    // Claim…'s organizations: the transit branch is no choice.
    expect(offered(body)).to.deep.equal([
      'organization',
      'Sales',
      'Engineering',
      'Human Resources',
      'Sales / France',
      'Sales / Germany',
    ]);
    expect(
      body.querySelector('label[for="dc-move-target"]')?.textContent
    ).to.equal('Into the organization');
    expect(submitOf(body).textContent).to.equal('Move 2 entries');
    choose(body, humanResources);
    click(body, 'button[type="submit"]');
    expect(submitOf(body).disabled).to.be.true;
    expect(
      body.querySelector('[data-bulk-progress] [role="status"]')?.textContent
    ).to.equal('0 of 2 entries');
    // Held while it works.
    press('Escape');
    expect(panel.hidden).to.be.false;
    held.open();
    await until(() => toast(root) !== '');
    expect(moved).to.deep.equal([
      `carol ${humanResources}`,
      `dave ${humanResources}`,
    ]);
    expect(toast(root)).to.equal('2 entries moved to Human Resources');
    await until(() => panel.hidden);
    // The list read again, with their new Department path, the selection
    // gone.
    await until(() => reads(calls, 'users') === 2);
    await settled(root);
    expect(root.querySelector<HTMLElement>('[data-main] .dc-bulk')?.hidden).to
      .be.true;
  });

  it('should offer a local administrator only their organizations, and leave out what is not theirs', async () => {
    const { body, title } = await selection(
      'users',
      {
        carol: account('carol', france),
        // Engineering and the transit branch are not Sophie's.
        dave: account('dave', engineering),
        erin: account('erin', transit),
      },
      { scope: 'sophie.martin' }
    );
    expect(title.textContent).to.equal('Move 1 entry');
    expect(offered(body)).to.deep.equal([
      'Sales',
      'Sales / France',
      'Sales / Germany',
    ]);
    expect(body.textContent).to.include(
      '2 entries left out: you do not administer them, or they are in transit.'
    );
  });

  it('should leave out, for the global administrator too, an entry waiting in transit', async () => {
    // It is claimed, with whom it is for and the note (#421), not moved.
    const mounted = await selection('users', {
      carol: account('carol', sales),
      grace: account('grace', transit),
    });
    const { root, body, title, server, calls } = mounted;
    expect(title.textContent).to.equal('Move 1 entry');
    expect(body.textContent).to.include(
      '1 entry left out: you do not administer it, or it is in transit.'
    );
    server.post('/api/v1/ldap/users/carol/move').reply(200, {});
    choose(body, humanResources);
    click(body, 'button[type="submit"]');
    await until(() => toast(root) !== '');
    expect(calls.filter(call => call.startsWith('move('))).to.deep.equal([
      `move(users, carol, ${humanResources})`,
    ]);
    expect(toast(root)).to.equal('1 entry moved to Human Resources');
  });

  it('should only say so when every entry selected waits in transit', async () => {
    const { root, panel, calls } = await selection('users', {
      grace: account('grace', transit),
    });
    expect(panel.hidden).to.be.true;
    expect(toast(root)).to.equal(
      '1 entry left out: you do not administer it, or it is in transit.'
    );
    expect(calls.some(call => call.startsWith('move('))).to.be.false;
  });

  it('should list by identifier the entries refused, with why', async () => {
    const mounted = await selection('users', {
      carol: account('carol', sales),
      dave: account('dave', sales),
    });
    const { root, body, panel, server, calls } = mounted;
    server
      .post('/api/v1/ldap/users/carol/move')
      .reply(403, { error: 'Forbidden' });
    server.post('/api/v1/ldap/users/dave/move').reply(200, {});
    choose(body, france);
    click(body, 'button[type="submit"]');
    await until(() => !!body.querySelector('[data-close]'));
    expect(toast(root)).to.equal('1 entry moved to Sales / France');
    expect(body.textContent).to.include('1 entry was not moved:');
    const refused = body.querySelectorAll('.dc-confirm-items li');
    expect(refused).to.have.length(1);
    expect(refused[0].textContent).to.equal(
      'carol: The server refused: Forbidden'
    );
    expect(reads(calls, 'users')).to.equal(1);
    click(body, '[data-close]');
    expect(panel.hidden).to.be.true;
    await until(() => reads(calls, 'users') === 2);
  });

  it('should close once every entry moved, though the console failed after', async () => {
    // The last count drawn fails: every entry was reached, none is said
    // not moved.
    const { root, body, panel, server, calls } = await selection('users', {
      carol: account('carol', sales),
      dave: account('dave', sales),
    });
    server.post('/api/v1/ldap/users/carol/move').reply(200, {});
    server.post('/api/v1/ldap/users/dave/move').reply(() => {
      const progress = body.querySelector<HTMLElement>('[data-bulk-progress]');
      if (progress)
        progress.querySelector = (): never => {
          throw new Error('drawn wrong');
        };
      return [200, {}];
    });
    choose(body, france);
    click(body, 'button[type="submit"]');
    await until(() => toast(root) !== '');
    expect(toast(root)).to.equal('2 entries moved to Sales / France');
    await until(() => panel.hidden);
    // Settled, as changed: the list is read again.
    await until(() => reads(calls, 'users') === 2);
  });

  it('should name no organization in a refusal of rights, which does not say which one', async () => {
    // The organization left or the one chosen: either may be refused.
    const { body, server } = await selection('users', {
      carol: account('carol', sales),
    });
    server.post('/api/v1/ldap/users/carol/move').reply(403, {
      error: 'Permission denied on this branch',
      code: 'forbidden',
    });
    choose(body, france);
    click(body, 'button[type="submit"]');
    await until(() => !!body.querySelector('[data-close]'));
    expect(
      Array.from(body.querySelectorAll('.dc-confirm-items li')).map(
        item => item.textContent
      )
    ).to.deep.equal([
      'carol: The server refused: Permission denied on this branch',
    ]);
  });

  it('should say when there is nowhere to move to, and settle once closed', async () => {
    // A server that names no top organization, and no scope: no tree.
    const { root, body, panel } = await selection(
      'users',
      { carol: account('carol', sales) },
      { scope: null, answers: () => undefined }
    );
    expect(body.querySelector('.dc-empty')?.textContent).to.equal(
      'You write in no organization they could go into'
    );
    press('Escape');
    expect(panel.hidden).to.be.true;
    // Settled: the selection stays, and the action opens again.
    await settled(root);
    const index = bulkLabels(root).indexOf('Move to…');
    click(root, `[data-main] [data-bulk-action="${index}"]`);
    await until(() => !panel.hidden);
  });

  it('should move a group selected the same way', async () => {
    const { root, body, title, server, calls } = await selection('groups', {
      sales: group('sales', sales),
    });
    expect(title.textContent).to.equal('Move 1 entry');
    server
      .post('/api/v1/ldap/groups/sales/move', { targetOrgDn: humanResources })
      .reply(200, {});
    choose(body, humanResources);
    click(body, 'button[type="submit"]');
    await until(() => toast(root) !== '');
    expect(calls).to.include(`move(groups, sales, ${humanResources})`);
    expect(toast(root)).to.equal('1 entry moved to Human Resources');
  });

  it('should be said in French', async () => {
    const { body, title } = await selection(
      'users',
      { carol: account('carol', sales), dave: account('dave', sales) },
      { language: 'fr' }
    );
    expect(title.textContent).to.equal('Déplacer 2 entrées');
    expect(submitOf(body).textContent).to.equal('Déplacer 2 entrées');
  });

  for (const scope of ['henry', 'iris'] as const)
    it(`should not be offered to ${scope}, who writes nothing (#424)`, async () => {
      const { root, panel } = await selection(
        'users',
        { erin: account('erin', humanResources) },
        { scope }
      );
      expect(bulkLabels(root)).to.not.include('Move to…');
      expect(panel.hidden).to.be.true;
    });

  it('should search the organizations of a tree too wide to list', async () => {
    const wide = Array.from({ length: 60 }, (_, index) =>
      node(`ou=unit-${index},${top}`, `unit-${index}`)
    );
    const { root, body, server, calls } = await selection(
      'users',
      { carol: account('carol', sales) },
      {
        answers: (server: nock.Scope): void => {
          const path = `/api/v1/ldap/organizations/${top}/search?q=uni`;
          server
            .get(uri => decodeURIComponent(uri) === path)
            .reply(200, [node(transit, 'Transit'), wide[7]]);
          children(top, [...wide, node(transit, 'Transit')])(server);
        },
      }
    );
    expect(body.querySelector('#dc-move-target')).to.equal(null);
    expect(submitOf(body).disabled).to.be.true;
    expect(body.querySelector('[data-none]')?.textContent).to.equal(
      'No organization chosen'
    );
    const input = body.querySelector<HTMLInputElement>('[role="combobox"]');
    const results = body.querySelector<HTMLElement>('[role="listbox"]');
    type(input, 'uni');
    await until(() => !!results?.querySelector('[role="option"]')?.textContent);
    // The transit branch the server found is no choice.
    expect(
      Array.from(results?.querySelectorAll('[role="option"]') ?? []).map(
        option => option.textContent
      )
    ).to.deep.equal(['unit-7']);
    press('Enter');
    expect(submitOf(body).disabled).to.be.false;
    server
      .post('/api/v1/ldap/users/carol/move', { targetOrgDn: wide[7].dn })
      .reply(200, {});
    click(body, 'button[type="submit"]');
    await until(() => toast(root) !== '');
    expect(calls).to.include(`move(users, carol, ${String(wide[7].dn)})`);
    expect(toast(root)).to.equal('1 entry moved to unit-7');
  });
});
