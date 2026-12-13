import { expect } from 'chai';
import nock from 'nock';
import { Translator, availableLanguages, languageName } from '../../src/i18n';
import { click, panelOf, until } from '../support/act';
import { mountConsole, settled, type Mounted } from '../support/mount';
import type { Entry, Scope } from '../../src/types';
import { users } from '../fixtures/entities';

describe('Directory console: the shell and the overview', () => {
  afterEach(() => nock.cleanAll());

  describe('the shell and its actions', () => {
    it('should name the states the same way in the panel, the card and the reference list', () => {
      // English said "Enabled" and "To be deleted" in the select, "Active"
      // and "To delete" on the card and in the Account states list.
      const en = new Translator('en');
      expect(en.t('state.enabled')).to.equal('Active');
      expect(en.t('state.toDelete')).to.equal('To delete');
    });

    // A nomenclature entry named as its card names it, to edit it and to
    // delete it: in test/actions/forms.test.ts and deletion.test.ts.

    describe('what the browser remembers', () => {
      const original = Object.getOwnPropertyDescriptor(
        globalThis,
        'localStorage'
      ) as PropertyDescriptor;
      afterEach(() => {
        Object.defineProperty(globalThis, 'localStorage', original);
      });
      it('should start in the language of the last visit, with the reference section as it was left', async () => {
        localStorage.setItem('ldap-rest.console.language', 'fr');
        localStorage.setItem('ldap-rest.console.referenceOpen', '1');
        const { root } = await mountConsole({ hash: '' });
        expect(document.documentElement.lang).to.equal('fr');
        expect(
          root.querySelector<HTMLElement>('#dc-nav-reference')?.hidden
        ).to.equal(false);
        expect(
          root.querySelector('[data-nav=""] .dc-nav-label')?.textContent
        ).to.equal('Vue d’ensemble');
      });

      it('should start in English with the section closed when storage is denied', async () => {
        // A browser that refuses storage (a private window with it blocked)
        // throws on the property itself.
        Object.defineProperty(globalThis, 'localStorage', {
          configurable: true,
          get: () => {
            throw new Error('denied');
          },
        });
        const { root } = await mountConsole({ hash: '' });
        // The browser's language then, which happy-dom fixes at en-US.
        expect(document.documentElement.lang).to.equal('en');
        expect(
          root.querySelector<HTMLElement>('#dc-nav-reference')?.hidden
        ).to.equal(true);
      });
    });

    describe('the frame, drawn into the document', () => {
      /** A console mounted into the page, as the browser would have it. */
      const drawn = (language = 'en') => mountConsole({ language });
      const labels = (list: Element): (string | null | undefined)[] =>
        Array.from(list.querySelectorAll('li > button[data-nav]')).map(
          button => button.querySelector('.dc-nav-label')?.textContent
        );
      /** Choose a language in the sidebar, as the reader does. */
      const choose = (root: HTMLElement, code: string): void => {
        const select = root.querySelector<HTMLSelectElement>(
          'select[data-language]'
        );
        if (!select) throw new Error('no language select');
        select.value = code;
        select.dispatchEvent(new Event('change'));
      };
      /** Go to an address, as a link or a typed hash does, and wait for the page. */
      const go = async (root: HTMLElement, hash: string): Promise<void> => {
        // The browser sends `hashchange` itself, a moment later
        window.location.hash = `#/${hash}`;
        await settled(root);
      };

      it('should offer the entries as a list, the reference data as one of its own', async () => {
        // Announced "navigation, list, 4 items", and the reference data as a
        // list of its own once opened (#219).
        const { root } = await drawn();
        const lists = root.querySelectorAll('.dc-nav ul.dc-nav-list');
        expect(lists).to.have.length(2);
        // What the recorded configuration offers the global administrator
        expect(labels(lists[0])).to.deep.equal([
          'Overview',
          'Users',
          'Groups',
          'Organizations',
          // Who administers what, the server naming role holders (#413)
          'Administrators',
        ]);
        expect(lists[1].closest('#dc-nav-reference')).to.not.equal(null);
        expect(labels(lists[1])).to.include.members([
          'Positions',
          'Password policies',
        ]);
      });

      it('should not scroll a navigation entry that is already visible', async () => {
        // Scrolling it into view on every render moved Chromium's focus
        // starting point, so the first Tab landed after the current entry
        // and skipped the skip link (#334).
        let scrolled = 0;
        const own = Object.prototype.hasOwnProperty.call(
          HTMLElement.prototype,
          'scrollIntoView'
        );
        const original = HTMLElement.prototype.scrollIntoView;
        HTMLElement.prototype.scrollIntoView = function (): void {
          scrolled++;
        };
        try {
          const mounted = await mountConsole({ hash: 'users' });
          expect(scrolled).to.equal(0);
          mounted.unmount();
        } finally {
          if (own) HTMLElement.prototype.scrollIntoView = original;
          else
            delete (HTMLElement.prototype as { scrollIntoView?: unknown })
              .scrollIntoView;
        }
      });

      it('should let the keyboard skip to the main area without changing the address', async () => {
        // The first thing Tab reaches; Enter focuses the main area, and the
        // hash, which the console routes on, is left alone (#215).
        const { root } = await drawn();
        const link = root.querySelector<HTMLElement>(
          'a.dc-skip-link[data-skip]'
        );
        const main = root.querySelector<HTMLElement>(
          'main#dc-main[tabindex="-1"]'
        );
        expect(link?.textContent).to.equal('Skip to main content');
        expect(root.firstElementChild?.firstElementChild).to.equal(link);
        expect(main).to.not.equal(null);
        link?.click();
        expect(document.activeElement).to.equal(main);
        expect(window.location.hash).to.equal('');
      });

      it('should declare the language of the page, and keep the focus on the selector that changed it', async () => {
        // A screen reader reads French with a French voice only when the
        // document says so; chosen by arrow keys, the select keeps the focus
        // and says what it does (#209).
        const { root } = await drawn();
        expect(document.documentElement.lang).to.equal('en');
        const select = root.querySelector<HTMLSelectElement>(
          'select[data-language]'
        );
        expect(select?.getAttribute('aria-describedby')).to.equal(
          'dc-language-hint'
        );
        expect(
          root.querySelector('#dc-language-hint.dc-visually-hidden')
            ?.textContent
        ).to.equal('The interface changes language as soon as one is chosen.');
        choose(root, 'fr');
        expect(document.documentElement.lang).to.equal('fr');
        const fresh = root.querySelector<HTMLSelectElement>(
          'select[data-language]'
        );
        expect(fresh).to.not.equal(select);
        expect(document.activeElement).to.equal(fresh);
        expect(root.querySelector('#dc-language-hint')?.textContent).to.equal(
          'L’interface change de langue dès qu’une langue est choisie.'
        );
      });

      it('should close the reference section in one click after a reference page opened it', async () => {
        // The toggle read what the browser remembered (closed) and stored
        // "open" first; the section, opened by the page shown, stayed open.
        const { root } = await drawn();
        const toggle = root.querySelector<HTMLElement>('[data-nav-toggle]');
        const section = root.querySelector<HTMLElement>('#dc-nav-reference');
        if (!toggle || !section) throw new Error('no reference section');
        expect(section.hidden).to.equal(true);
        // A reference page shown opens its section
        await go(root, 'password-policies');
        expect(toggle.getAttribute('aria-expanded')).to.equal('true');
        toggle.click();
        expect(section.hidden).to.equal(true);
        expect(
          localStorage.getItem('ldap-rest.console.referenceOpen')
        ).to.equal('');
        toggle.click();
        expect(section.hidden).to.equal(false);
        expect(
          localStorage.getItem('ldap-rest.console.referenceOpen')
        ).to.equal('1');
      });

      it('should take Tab on from the lead of a panel step, not back to the panel’s first control', async () => {
        // A lead focused for the screen reader is no control: Tab went to
        // the header's × from it, wherever it stood.
        const { root } = await drawn();
        const panel = root.querySelector<HTMLElement>('[data-panel]');
        const body = root.querySelector<HTMLElement>('[data-panel-body]');
        if (!panel || !body) throw new Error('no panel');
        panel.hidden = false;
        body.innerHTML =
          '<button type="button" id="one">one</button>' +
          '<p tabindex="-1" id="lead">lead</p>' +
          '<button type="button" id="two">two</button>';
        const lead = body.querySelector<HTMLElement>('#lead');
        lead?.focus();
        // The console listens on the document, as the browser delivers it
        const press = (shiftKey: boolean): boolean => {
          const event = new KeyboardEvent('keydown', {
            key: 'Tab',
            shiftKey,
            cancelable: true,
            bubbles: true,
          });
          document.dispatchEvent(event);
          return event.defaultPrevented;
        };
        expect(press(false)).to.equal(true);
        expect(document.activeElement?.id).to.equal('two');
        lead?.focus();
        expect(press(true)).to.equal(true);
        expect(document.activeElement?.id).to.equal('one');
        // From a control, the browser's own Tab, until the last one
        expect(press(false)).to.equal(false);
        body.querySelector<HTMLElement>('#two')?.focus();
        expect(press(false)).to.equal(true);
        expect(
          document.activeElement?.getAttribute('data-panel-close')
        ).to.equal('');
      });

      it('should offer high contrast under the language, remembered and applied at once', async () => {
        // Fields outlined at 1.5:1 and a current place shown by a tint only
        // left low-vision readers to guess (#210).
        const { root } = await drawn();
        const app = root.querySelector('.dc-app');
        const box = root.querySelector<HTMLInputElement>(
          '.dc-sidebar-footer label.dc-contrast input[type="checkbox"][data-contrast]'
        );
        if (!app || !box) throw new Error('no contrast box');
        expect(box.checked).to.equal(false);
        expect(app.classList.contains('dc-contrast-high')).to.equal(false);
        expect(box.parentElement?.textContent?.trim()).to.equal(
          'High contrast'
        );
        box.checked = true;
        box.dispatchEvent(new Event('change'));
        expect(app.classList.contains('dc-contrast-high')).to.equal(true);
        expect(localStorage.getItem('ldap-rest.console.contrast')).to.equal(
          'high'
        );
        // Drawn anew, in another language, the choice holds
        const again = await drawn('fr');
        expect(
          again.root
            .querySelector('.dc-app')
            ?.classList.contains('dc-contrast-high')
        ).to.equal(true);
        expect(
          again.root.querySelector<HTMLInputElement>('[data-contrast]')?.checked
        ).to.equal(true);
        expect(
          again.root.querySelector('.dc-contrast span')?.textContent
        ).to.equal('Contraste élevé');
        const fresh =
          again.root.querySelector<HTMLInputElement>('[data-contrast]');
        if (!fresh) throw new Error('no contrast box');
        fresh.checked = false;
        fresh.dispatchEvent(new Event('change'));
        expect(localStorage.getItem('ldap-rest.console.contrast')).to.equal(
          'standard'
        );
      });

      it('should lay the panel, the toast region and the hidden region over the page', async () => {
        const { root } = await drawn();
        const dialog = root.querySelector('[data-panel] [data-panel-dialog]');
        expect(dialog?.getAttribute('role')).to.equal('dialog');
        expect(dialog?.getAttribute('aria-modal')).to.equal('true');
        expect(dialog?.getAttribute('aria-labelledby')).to.equal(
          'dc-panel-title'
        );
        expect(
          root.querySelector('[data-panel-close]')?.getAttribute('aria-label')
        ).to.equal('Close');
        const toast = root.querySelector('[data-toast-region]');
        expect(toast?.getAttribute('role')).to.equal('status');
        expect(toast?.getAttribute('aria-live')).to.equal('polite');
        expect(
          root.querySelector('[data-toast-region] [data-toast]')
        ).to.not.equal(null);
        const region = root.querySelector(
          '.dc-app > [data-announce].dc-visually-hidden'
        );
        expect(region?.getAttribute('role')).to.equal('status');
        expect(region?.getAttribute('aria-live')).to.equal('polite');
        expect(region?.getAttribute('aria-atomic')).to.equal('true');
      });

      it('should title the tab after the page shown', async () => {
        // Every page, not only a card, so that tabs and history tell them
        // apart (#214).
        document.title = 'Twake Directory Manager';
        const { root } = await drawn();
        expect(document.title).to.equal('Overview — Twake Directory Manager');
        await go(root, 'nowhere');
        expect(document.title).to.equal(
          'No such page — Twake Directory Manager'
        );
        await go(root, 'users');
        expect(document.title).to.equal('Users — Twake Directory Manager');
        choose(root, 'fr');
        await settled(root);
        expect(document.title).to.equal(
          'Utilisateurs — Twake Directory Manager'
        );
      });

      it('should leave the page alone once unmounted', async () => {
        // A console taken off the page listens to nothing any more: a hash
        // changed after it would otherwise draw into a detached container.
        const first = await drawn();
        expect(first.calls[0]).to.equal('discover()');
        // Its listeners on the window and the document, all under signals
        expect(first.signals.length).to.be.greaterThan(4);
        expect(first.signals.every(signal => !signal.aborted)).to.equal(true);
        first.unmount();
        expect(first.signals.every(signal => signal.aborted)).to.equal(true);
        expect(document.body.contains(first.root)).to.equal(false);
        const before = first.calls.length;
        await go(document.body, 'users');
        expect(first.calls.length).to.equal(before);
        // The next console mounts and answers for itself
        const second = await drawn();
        expect(second.root.querySelector('.dc-nav')).to.not.equal(null);
        expect(second.url).to.not.equal(first.url);
      });
    });

    it('should keep an open panel, and what was typed, across a change of language', async () => {
      const { root } = await mountConsole({ hash: '' });
      click(root, '[data-main] [data-new="users"]');
      const { panel, body } = panelOf(root);
      await until(() => !panel.hidden);
      const field = body.querySelector<HTMLInputElement>(
        '#dc-field-displayName'
      );
      if (!field) throw new Error('no identifier field');
      field.value = 'E9901';
      field.dispatchEvent(new Event('input', { bubbles: true }));

      const language = root.querySelector<HTMLSelectElement>('[data-language]');
      if (!language) throw new Error('no language select');
      language.value = 'fr';
      language.dispatchEvent(new Event('change', { bubbles: true }));
      await settled(root);
      expect(panel.hidden).to.be.false;
      expect(
        panel.querySelector<HTMLInputElement>('#dc-field-displayName')?.value
      ).to.equal('E9901');
    });

    describe('the scope banner, by role (#424)', () => {
      /** Each title of the banner, with the branches listed under it. */
      const groups = (root: HTMLElement): Record<string, string[]> => {
        const found: Record<string, string[]> = {};
        for (const label of root.querySelectorAll('.dc-scope-label')) {
          const list = label.nextElementSibling;
          if (list?.getAttribute('aria-labelledby') !== label.id) continue;
          found[label.textContent ?? ''] = Array.from(
            list.querySelectorAll('li'),
            li => (li.textContent ?? '').replace(/\s+/g, ' ').trim()
          );
        }
        return found;
      };

      it('should head a helpdesk’s branch as its helpdesk, with what it may do', async () => {
        const { root } = await mountConsole({ scope: 'henry' });
        expect(groups(root)).to.deep.equal({
          'You are the helpdesk of': [
            'Human Resources passwords, unlocking and Active or Disabled',
          ],
        });
      });

      it('should head a reader’s branch Read only, with no right listed', async () => {
        const { root } = await mountConsole({ scope: 'iris' });
        expect(groups(root)).to.deep.equal({
          'Read only': ['Human Resources'],
        });
      });

      it('should keep an administrator’s title and rights, and a branch with no role as such', async () => {
        const { root } = await mountConsole({ scope: 'sophie.martin' });
        const titles = Object.keys(groups(root));
        expect(titles).to.deep.equal(['You administer']);
        expect(Object.values(groups(root))[0][0]).to.match(
          /read, write, delete$/
        );
        const old = await mountConsole({
          scope: {
            user: 'sophie.martin',
            unrestricted: false,
            described: true,
            branches: [
              {
                dn: 'ou=Sales,ou=organization,dc=example,dc=com',
                name: 'Sales',
                read: true,
                write: true,
                delete: true,
              },
            ],
            entities: [],
          },
        });
        expect(groups(old.root)).to.deep.equal({
          'You administer': ['Sales read, write, delete'],
        });
      });

      it('should say each title in French, and omit the roles not held', async () => {
        localStorage.setItem('ldap-rest.console.language', 'fr');
        try {
          const { root } = await mountConsole({ scope: 'henry' });
          expect(Object.keys(groups(root))).to.deep.equal(['Assistance de']);
        } finally {
          localStorage.removeItem('ldap-rest.console.language');
        }
      });
    });

    it('should name the transit branch in the scope banner, tooltip included', async () => {
      const branch = {
        dn: 'ou=Sales,ou=organization,dc=example,dc=com',
        name: 'Sales',
        path: 'Sales',
        read: true,
        write: true,
      };
      const scope = (transit: string): Scope => ({
        user: 'sophie.martin',
        unrestricted: false,
        described: true,
        branches: [branch],
        entities: [],
        transit,
      });
      const transit = 'ou=Transit,ou=organization,dc=example,dc=com';
      const named = await mountConsole({ scope: scope(transit), hash: '' });
      const link = named.root.querySelector('[data-transit-link]');
      expect(link?.textContent).to.equal('Transit');
      expect(link?.getAttribute('title')).to.equal('Transit');
      // "Transit Transit (1)" said it twice: the label goes (#171), and
      // stays before a branch named otherwise.
      expect(
        Array.from(
          named.root.querySelectorAll('.dc-scope-label'),
          label => label.textContent
        )
      ).to.not.include('Transit');
      named.unmount();

      const mobility = await mountConsole({
        scope: scope('ou=Mobility,ou=organization,dc=example,dc=com'),
        hash: '',
      });
      expect(
        Array.from(
          mobility.root.querySelectorAll('.dc-scope-label'),
          label => label.textContent
        )
      ).to.include('Transit');
      const renamed = mobility.root.querySelector('[data-transit-link]');
      expect(renamed?.textContent).to.equal('Mobility');
      expect(renamed?.getAttribute('title')).to.equal('Mobility');
    });
  });

  describe('an address naming no page', () => {
    const top = 'ou=organization,dc=example,dc=com';
    const alice: Entry = {
      dn: 'uid=alice,ou=users,dc=example,dc=com',
      uid: 'alice',
      displayName: 'Alice Moreau',
      mail: 'alice@example.com',
      twakeDepartmentLink: `ou=Sales,${top}`,
      twakeDepartmentPath: 'Sales',
    };

    /** The console at the address, its server answering the pages it may draw. */
    const page = (hash: string, language = 'en'): Promise<Mounted> =>
      mountConsole({
        hash,
        language,
        answers: server => {
          server
            .get('/api/v1/ldap/organizations/top')
            .reply(200, { dn: top, ou: 'organization' });
          server
            .get(/\/api\/v1\/ldap\/organizations\/[^/]+\/subnodes.*/)
            .reply(200, []);
          server.get(/\/api\/v1\/ldap\/users\?/).reply(200, {});
          server.get(/\/api\/v1\/ldap\/mailboxTypes\?/).reply(200, {});
          server.get('/api/v1/ldap/users/alice').reply(200, alice);
        },
      });

    it('should say there is no page, with a way to the overview', async () => {
      // A mistyped or outdated link drew the overview, as if it had worked.
      for (const [language, text, link] of [
        ['en', 'There is no page at this address.', 'Go to the Overview'],
        ['fr', 'Il n’y a pas de page à cette adresse.', 'Aller à l’accueil'],
        ['mn', 'Энэ хаягт хуудас алга.', 'Нүүр хуудас руу очих'],
      ]) {
        for (const hash of ['passwordPolicies', 'accountStates/active']) {
          const mounted = await page(hash, language);
          expect(mounted.root.textContent).to.include(text).and.include(link);
          expect(mounted.root.querySelector('[data-not-found]')).to.not.equal(
            null
          );
          expect(
            mounted.root.querySelector('[data-nav][aria-current="page"]')
          ).to.equal(null);
          mounted.unmount();
        }
      }
    });

    it('should still open the overview and every page that exists', async () => {
      for (const hash of ['', '', '']) {
        const mounted = await page(hash);
        expect(
          mounted.root.querySelector('[data-main] .dc-dashboard')
        ).to.not.equal(null);
        expect(
          mounted.root
            .querySelector('[data-nav][aria-current="page"]')
            ?.getAttribute('data-nav')
        ).to.equal('');
        mounted.unmount();
      }
      const pages: [string, string, string][] = [
        ['users', '[data-main] [data-list]', 'users'],
        ['users/alice', '[data-main] [data-detail]', 'users'],
        ['mailboxTypes', '[data-main] [data-list]', 'mailboxTypes'],
        ['organizations', '[data-main] .dc-split', 'organizations'],
        ['organizations/ou=Sales', '[data-main] .dc-split', 'organizations'],
        ['password-policies', '[data-main] .dc-view', 'password-policies'],
      ];
      for (const [hash, selector, active] of pages) {
        const mounted = await page(hash);
        expect(mounted.root.querySelector(selector), hash).to.not.equal(null);
        expect(
          mounted.root
            .querySelector('[data-nav][aria-current="page"]')
            ?.getAttribute('data-nav'),
          hash
        ).to.equal(active);
        mounted.unmount();
      }
    });
  });

  describe('the overview, in names', () => {
    const admin = 'uid=admin,ou=users,dc=example,dc=com';
    const alice = 'uid=alice,ou=users,dc=example,dc=com';
    const global: Scope = {
      user: admin,
      unrestricted: false,
      described: true,
      branches: [
        { dn: 'dc=example,dc=com', read: true, write: true, delete: true },
      ],
      entities: [{ name: 'users', base: users.base, create: true }],
    };
    const nobody: Scope = { ...global, user: alice, branches: [] };

    /**
     * A console for this scope, the account read as `read` answers, and its
     * server offering to sign out.
     */
    /** The overview drawn for a scope, the account as its server answers it. */
    const overview = (
      scope: Scope,
      account?: Entry,
      language = 'en',
      policies = true
    ): Promise<Mounted> =>
      mountConsole({ hash: '', scope, account, language, policies });

    /** The main area's markup. */
    const main = (mounted: Mounted): string =>
      mounted.root.querySelector('[data-main]')?.innerHTML ?? '';

    /** What the console asked for the signed-in account. */
    const asked = (mounted: Mounted): string[] =>
      mounted.calls.filter(call => call.startsWith('get('));

    it('should greet the account by its name and address, read as its card is', async () => {
      // "Signed in as uid=admin,ou=users,dc=example,dc=com"
      const ada: Entry = {
        dn: admin,
        uid: 'admin',
        displayName: 'Ada Admin',
        mail: 'admin@example.com',
      };
      const english = await overview(global, ada);
      expect(main(english))
        .to.include('Signed in as Ada Admin (admin@example.com)')
        .and.include('What you can manage')
        .and.include('data-open="users"')
        .and.not.include(admin);
      expect(asked(english)).to.deep.equal(['get(users, admin)']);
      english.unmount();

      const french = await overview(global, ada, 'fr');
      expect(main(french)).to.include(
        'Connecté en tant que Ada Admin (admin@example.com)'
      );
    });

    it('should fall back to the identifier when the account cannot be read', async () => {
      // A department head's own account, attached to the organization above
      // the one they administer: authz-linid1 hides it from them (#157).
      const localScope: Scope = {
        ...global,
        branches: [
          {
            dn: 'ou=sales,ou=organization,dc=example,dc=com',
            read: true,
            write: true,
            delete: true,
          },
        ],
      };
      const local = await overview(localScope);
      expect(main(local))
        .to.include('Signed in as admin<')
        .and.not.include(admin);
      // Its link decides, which the scope does not give: it is still asked
      expect(asked(local)).to.deep.equal(['get(users, admin)']);
      local.unmount();
      // Nor is a DN no entity holds greeted whole
      const outside = await overview({
        ...global,
        user: 'cn=root,dc=example,dc=com',
      });
      expect(main(outside))
        .to.include('Signed in as root<')
        .and.not.include('cn=root');
      expect(asked(outside)).to.deep.equal([]);
      outside.unmount();
      // A user the scope names otherwise than by a DN is shown as it comes
      const plain = await overview({ ...global, user: 'admin@example.com' });
      expect(main(plain)).to.include('Signed in as admin@example.com<');
      plain.unmount();
      // An account with no address is still named
      const nameless = await overview(global, {
        dn: admin,
        displayName: 'Ada',
      });
      expect(main(nameless)).to.include('Signed in as Ada<');
    });

    it('should tell an account administering nothing once, and where to turn', async () => {
      // Three cards, each opening on "nothing to manage", and a green dot
      const none = await overview(nobody, undefined, 'en', false);
      expect(main(none))
        .to.include('There is nothing for you to manage here')
        .and.include(
          'Your account (alice) does not administer any part of the directory.'
        )
        .and.match(
          /<a class="dc-button dc-button-primary" href="[^"]+logout">Sign out<\/a>/
        )
        .and.include('Signed in as alice')
        .and.not.include('What you can manage')
        .and.not.include('dc-card')
        .and.not.include('data-open');
      // The server refuses such an account every read: none is asked
      expect(asked(none)).to.deep.equal([]);
      expect(none.root.querySelector('.dc-scope-none')).to.not.equal(null);
      expect(none.root.innerHTML)
        .to.include('data-nav=""')
        .and.not.include('data-nav="users"')
        .and.not.include('data-nav-toggle');
      none.unmount();

      const local = await overview({
        ...nobody,
        branches: [
          { dn: 'ou=Sales,dc=example,dc=com', read: true, write: true },
        ],
      });
      expect(local.root.querySelector('.dc-scope-none')).to.equal(null);
      expect(local.root.innerHTML)
        .to.include('data-nav="users"')
        .and.include('data-nav="mailboxTypes"');
      expect(main(local))
        .to.include('What you can manage')
        .and.not.include('There is nothing for you to manage here');
    });

    it('should treat a forbidden scope as no branch, not as a failure', async () => {
      const mounted = await mountConsole({
        hash: '',
        answers: server =>
          server.get('/api/v1/authz/scope').reply(403, {
            error: 'Token does not have permission on this branch',
            code: 'forbidden',
          }),
      });
      expect(mounted.root.querySelector('.dc-scope-none')).to.not.equal(null);
      expect(mounted.root.querySelector('.dc-scope-error')).to.equal(null);
      expect(mounted.root.textContent).to.include('You administer no branch');
      expect(mounted.root.innerHTML).to.not.include('data-nav="users"');
      expect(main(mounted)).to.include(
        'There is nothing for you to manage here'
      );
      expect(main(mounted))
        .to.include(
          'Your account does not administer any part of the directory.'
        )
        .and.not.include('Your account ()');
      mounted.unmount();
    });

    it('should name each language in itself', async () => {
      const mounted = await overview(global, undefined, 'fr');
      const options = [
        ...mounted.root.innerHTML.matchAll(
          /<option value="(\w+)" lang="(\w+)"[^>]*>([^<]*)</g
        ),
      ].map(([, value, lang, text]) => [value, lang, text]);
      expect(options).to.deep.equal([
        ['en', 'en', 'English'],
        ['fr', 'fr', 'Français'],
        ['mn', 'mn', 'Монгол'],
      ]);
      for (const code of availableLanguages)
        expect(languageName(code), code).to.not.equal(code);
    });
  });
});
