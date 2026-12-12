/**
 * The header's search box in a mounted console (#414): what it asks the
 * server, the `/` shortcut, a match opening its card, See all opening the
 * list on the search, and who is offered the box.
 */
import { expect } from 'chai';
import nock from 'nock';
import type { Entry } from '../../src/types';
import { panelOf, press, type, until } from '../support/act';
import { mountConsole, settled, type Mounted } from '../support/mount';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const usersBase = 'ou=users,dc=example,dc=com';
const groupsBase = 'ou=groups,dc=example,dc=com';

/** An account of the users' branch. */
const account = (uid: string, name: string): Entry => ({
  dn: `uid=${uid},${usersBase}`,
  uid,
  displayName: name,
  mail: `${uid}@example.com`,
});

/** The calls of a method of the client. */
const callsOf = (calls: string[], method: string): string[] =>
  calls.filter(call => call.startsWith(`${method}(`));

/**
 * A console whose server finds Eric Dubois, the group engineering and the
 * organizations Engineering and Engineering / Backend, whatever is typed;
 * the top of the tree is the one given.
 */
const mount = (
  options: {
    hash?: string;
    scope?: 'admin' | 'sophie.martin' | 'alice';
    from?: string;
    accounts?: Record<string, Entry>;
    /** The organizations found, Engineering and Engineering / Backend by default */
    organizations?: Entry[];
    /** Told the address of each read of the groups */
    groupReads?: string[];
  } = {}
): Promise<Mounted> =>
  mountConsole({
    hash: options.hash ?? '',
    scope: options.scope ?? 'admin',
    answers: server => {
      server.get(/\/api\/v1\/ldap\/users\?/).reply(
        200,
        options.accounts ?? {
          'eric.dubois': account('eric.dubois', 'Eric Dubois'),
        }
      );
      server.get(/\/api\/v1\/ldap\/groups\?/).reply(uri => {
        options.groupReads?.push(uri);
        return [200, groups];
      });
      const groups = {
        engineering: {
          dn: `cn=engineering,${groupsBase}`,
          cn: 'engineering',
          mail: 'engineering@example.com',
        },
      };
      const from = options.from ?? top;
      server
        .get('/api/v1/ldap/organizations/top')
        .reply(200, { dn: from, ou: 'organization' });
      server.get(/\/api\/v1\/ldap\/organizations\/[^/]+\/search\?q=/).reply(
        200,
        options.organizations ?? [
          {
            dn: `ou=Engineering,${top}`,
            ou: 'Engineering',
            twakeDepartmentPath: 'Engineering',
          },
          {
            dn: `ou=Backend,ou=Engineering,${top}`,
            ou: 'Backend',
            twakeDepartmentPath: 'Engineering / Backend',
          },
        ]
      );
    },
  });

/** The header's box. */
const box = (root: HTMLElement): HTMLInputElement => {
  const input = root.querySelector<HTMLInputElement>(
    '[data-global-search] [role=combobox]'
  );
  if (!input) throw new Error('no search box');
  return input;
};

/** The options of the drop-down, by their text. */
const options = (root: HTMLElement): string[] =>
  Array.from(root.querySelectorAll('[data-global-search] [role=option]')).map(
    option => option.textContent?.trim().replace(/\s+/g, ' ') ?? ''
  );

/** Type into the header's box and wait for the matches. */
const search = async (root: HTMLElement, text: string): Promise<void> => {
  type(box(root), text);
  await until(() => options(root).length > 0);
};

describe('Directory console: the search of the header', () => {
  afterEach(() => nock.cleanAll());

  it('should search the accounts, the groups and the organizations at once, and open a match', async () => {
    const groupReads: string[] = [];
    const { root, calls } = await mount({ groupReads });
    await search(root, 'eng');
    // As the lists search, in every field but the department path, one more
    // than shown; the organizations from the caller's top, five of them.
    const lists = callsOf(calls, 'listBounded');
    expect(lists).to.have.length(2);
    expect(lists[0]).to.match(/^listBounded\(users, eng, [^)]*uid[^)]*, 6\)$/);
    expect(lists[0]).to.not.include('twakeDepartmentPath');
    expect(lists[1]).to.match(
      /^listBounded\(groups, eng, [^)]*cn[^)]*, 6, \[cn, mail, twakeDepartmentPath\]\)$/
    );
    // The groups are read whole by the server: asked for what is shown
    // only, not for their members.
    const searched = groupReads.find(uri => uri.includes('match=eng'));
    expect(
      new URL(searched ?? '', 'http://x').searchParams.get('attributes')
    ).to.equal('cn,mail,twakeDepartmentPath');
    expect(callsOf(calls, 'organizationSearchRead')).to.deep.equal([
      `organizationSearchRead(eng, ${top}, 5)`,
    ]);
    const headings = Array.from(
      root.querySelectorAll('[data-global-search] .dc-global-search-heading')
    ).map(heading => heading.textContent);
    expect(headings).to.deep.equal(['People', 'Groups', 'Organizations']);
    expect(options(root)).to.deep.equal([
      'Eric Dubois eric.dubois@example.com',
      'engineering engineering@example.com',
      // In the order of their paths.
      'Engineering',
      'Backend Engineering / Backend',
    ]);
    // Enter opens the active match, the first.
    expect(press('Enter')).to.equal(true);
    await settled(root);
    expect(window.location.hash).to.equal('#/users/eric.dubois');
    expect(box(root).value).to.equal('');
  });

  it('should search the organizations from the top the server gives a local administrator', async () => {
    const { root, calls } = await mount({
      scope: 'sophie.martin',
      from: sales,
    });
    await search(root, 'eng');
    expect(callsOf(calls, 'organizationSearchRead')).to.deep.equal([
      `organizationSearchRead(eng, ${sales}, 5)`,
    ]);
    // The top is read once, not at each search.
    const read = callsOf(calls, 'organizationTop').length;
    await search(root, 'back');
    expect(callsOf(calls, 'organizationSearchRead')).to.have.length(2);
    expect(callsOf(calls, 'organizationTop')).to.have.length(read);
  });

  it('should take / to the box, except in a field, and give the focus back on Escape', async () => {
    const { root } = await mount({ hash: 'users' });
    const nav = root.querySelector<HTMLElement>('[data-nav="users"]');
    nav?.focus();
    expect(press('/')).to.equal(true);
    expect(document.activeElement).to.equal(box(root));
    expect(press('Escape')).to.equal(true);
    expect(document.activeElement).to.equal(nav);
    // Typed into the list's own search, it is a character like another.
    const field = root.querySelector<HTMLInputElement>(
      '[data-main] [data-search]'
    );
    field?.focus();
    expect(press('/')).to.equal(false);
    expect(document.activeElement).to.equal(field);
  });

  it('should open the list on the search with See all, from that list too', async () => {
    const accounts: Record<string, Entry> = {};
    for (let i = 1; i <= 6; i++)
      accounts[`eng${i}`] = account(`eng${i}`, `Eng ${i}`);
    const { root, calls } = await mount({ hash: 'users', accounts });
    await search(root, 'eng');
    expect(options(root)).to.include('See all in Users');
    const all = Array.from(
      root.querySelectorAll<HTMLElement>('[data-global-search] [role=option]')
    ).find(option => option.textContent?.includes('See all in Users'));
    all?.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    );
    // Already on the list: drawn again, on the search.
    await until(
      () =>
        root.querySelector<HTMLInputElement>('[data-main] [data-search]')
          ?.value === 'eng'
    );
    await settled(root);
    expect(window.location.hash).to.equal('#/users');
    expect(
      callsOf(calls, 'listBounded').filter(call => call.endsWith(', 1000)'))
    ).to.have.length(1);
  });

  it('should draw no box for an account administering nothing', async () => {
    const { root } = await mount({ scope: 'alice' });
    expect(root.querySelector('[data-global-search]')).to.equal(null);
    expect(press('/')).to.equal(false);
  });

  it('should keep its text out of the header until a search is typed', async () => {
    const { root } = await mount();
    const header = root.querySelector('.dc-header');
    const results = root.querySelector<HTMLElement>(
      '[data-global-search] [role=listbox]'
    );
    expect(results?.hidden).to.equal(true);
    expect(results?.textContent).to.equal('');
    expect(
      header?.querySelector('[role=combobox]')?.getAttribute('aria-label')
    ).to.equal('Search the directory');
  });

  it('should say when more organizations match than shown', async () => {
    const organizations = [
      'Alpha',
      'Bravo',
      'Charlie',
      'Delta',
      'Echo',
      'Foxtrot',
    ].map(name => ({
      dn: `ou=${name},${top}`,
      ou: name,
      twakeDepartmentPath: name,
    }));
    const { root } = await mount({ organizations });
    await search(root, 'eng');
    const section = Array.from(
      root.querySelectorAll('[data-global-search] [role=group]')
    ).find(
      group =>
        group.querySelector('.dc-global-search-heading')?.textContent ===
        'Organizations'
    );
    expect(section?.querySelectorAll('[role=option]')).to.have.length(5);
    expect(section?.querySelector('[data-search-more]')?.textContent).to.equal(
      'More organizations match: refine the search.'
    );
    // Not on a kind with a list to see the others in.
    expect(root.querySelectorAll('[data-search-more]')).to.have.length(1);
  });

  it('should leave / to the panel while it is open', async () => {
    const { root } = await mount({ hash: 'users' });
    root.querySelector<HTMLElement>('[data-main] [data-new]')?.click();
    const { panel } = panelOf(root);
    await until(() => !panel.hidden);
    const close = root.querySelector<HTMLElement>('[data-panel-close]');
    close?.focus();
    expect(document.activeElement).to.equal(close);
    expect(press('/')).to.equal(false);
    expect(document.activeElement).to.equal(close);
    expect(panel.hidden).to.equal(false);
  });
});
