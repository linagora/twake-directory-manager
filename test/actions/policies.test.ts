/**
 * The password policy of an account (#426), mounted: the _Password policy_
 * select of its form and what its card says of its password, for whoever
 * manages the policies and may change the account, and _Apply a password
 * policy…_ on a list's selection (src/actions/forms.ts,
 * src/components/policyField.ts, src/actions/policies.ts).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import type nock from 'nock';

import type { Entry, Scope } from '../../src/types';
import { click, panelOf, until } from '../support/act';
import {
  mountConsole,
  settled,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const FIXTURES = join(__dirname, '..', 'fixtures');
const read = <T>(file: string): T =>
  JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as T;

/** Alice's entry, as the ldap-rest tested answers it: in Sales / France. */
const alice = read<{ body: Entry }>('contract/users-alice.json').body;
const users = 'ou=users,dc=example,dc=com';
const aliceDn = `uid=alice,${users}`;
const policyBase = 'ou=policies,dc=example,dc=com';

/** The policies of the QA stack and one more, as `GET /password-policies` lists them. */
const policies = [
  { dn: `cn=default,${policyBase}`, cn: 'default', isDefault: true },
  { dn: `cn=staff,${policyBase}`, cn: 'staff', isDefault: false },
];

/** An answer for one path, decoded, whatever its query. */
const at =
  (wanted: string) =>
  (uri: string): boolean =>
    decodeURIComponent(uri.split('?')[0]) === wanted;

/** The policy route of an account. */
const assigned = (dn: string): string => `/api/v1/users/${dn}/password-policy`;

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

/**
 * The server's answers: the policies, Alice's password status, the default
 * policy applied and none named on her unless `status` says otherwise, and
 * every policy written, kept in `written`.
 */
const serving =
  (written: unknown[], status: Record<string, unknown> = {}, refused = false) =>
  (server: nock.Scope): void => {
    server.get('/api/v1/password-policies').reply(200, { policies });
    server.get(at(`/api/v1/users/${aliceDn}/password-status`)).reply(200, {
      dn: aliceDn,
      isLocked: false,
      failureCount: 0,
      policy: `cn=default,${policyBase}`,
      assignedPolicy: null,
      ...status,
    });
    server.put(/\/password-policy$/).reply((uri, body) => {
      written.push({ path: decodeURIComponent(uri), body });
      return refused
        ? [400, { error: 'No password policy named staff' }]
        : [200, {}];
    });
    server.put('/api/v1/ldap/users/alice').reply(200, {});
  };

/** The select of the form open, none when it is not offered. */
const select = (root: HTMLElement): HTMLSelectElement | null =>
  panelOf(root).body.querySelector<HTMLSelectElement>(
    '#dc-field-password-policy'
  );

/** Alice's card, its Edit form open and its policy field filled. */
const editAlice = async (
  written: unknown[],
  options: MountOptions = {},
  status: Record<string, unknown> = {}
): Promise<Mounted> => {
  const mounted = await mountConsole({
    hash: 'users/alice',
    account: alice,
    answers: serving(written, status),
    ...options,
  });
  await mounted.idle();
  click(mounted.root, '[data-main] [data-edit]');
  await until(
    () =>
      !!panelOf(mounted.root).body.querySelector('form button[type="submit"]')
  );
  await mounted.idle();
  return mounted;
};

/** Press Save, and wait for the card drawn again. */
const save = async (mounted: Mounted): Promise<void> => {
  const { root } = mounted;
  click(panelOf(root).body, 'form button[type="submit"]');
  await until(() => toast(root) === 'Saved');
  await mounted.idle();
  await settled(root);
};

/** Choose a value in a select, as the reader does. */
const choose = (field: HTMLSelectElement | null, value: string): void => {
  if (!field) throw new Error('no select');
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
};

describe('actions/policies: an account’s password policy (#426)', () => {
  describe('on its form', () => {
    it('should offer the policies, Default policy first, the applied one chosen', async () => {
      const mounted = await editAlice(
        [],
        {},
        {
          policy: `cn=staff,${policyBase}`,
          assignedPolicy: `cn=staff,${policyBase}`,
        }
      );
      const field = select(mounted.root);
      expect(field?.disabled).to.equal(false);
      expect(
        Array.from(field?.options ?? []).map(option => [
          option.value,
          option.textContent,
        ])
      ).to.deep.equal([
        ['', 'Default policy (default)'],
        ['staff', 'staff'],
      ]);
      expect(field?.value).to.equal('staff');
      // Before the buttons, inside the form: a change is one to discard.
      const form = panelOf(mounted.root).body.querySelector('form');
      expect(form?.contains(field ?? null)).to.equal(true);
      expect(
        field?.closest('[data-policy-field]')?.nextElementSibling?.className
      ).to.equal('dc-form-actions');
    });

    it('should show Default policy for an account naming none, and write nothing unchanged', async () => {
      const written: unknown[] = [];
      const mounted = await editAlice(written);
      expect(
        Array.from(select(mounted.root)?.options ?? []).map(
          option => option.value
        )
      ).to.deep.equal(['', 'staff']);
      expect(select(mounted.root)?.value).to.equal('');
      await save(mounted);
      expect(written).to.deep.equal([]);
    });

    it('should show the default policy by its name for an account naming it, and take it back to none (linagora/ldap-rest#913)', async () => {
      const written: unknown[] = [];
      const mounted = await editAlice(
        written,
        {},
        { assignedPolicy: `cn=default,${policyBase}` }
      );
      const field = select(mounted.root);
      expect(
        Array.from(field?.options ?? []).map(option => [
          option.value,
          option.textContent,
        ])
      ).to.deep.equal([
        ['', 'Default policy (default)'],
        ['default', 'default'],
        ['staff', 'staff'],
      ]);
      expect(field?.value).to.equal('default');
      choose(field, '');
      await save(mounted);
      expect(written).to.deep.equal([
        { path: assigned(aliceDn), body: { policy: null } },
      ]);
    });

    it('should apply the policy chosen once the account is saved', async () => {
      const written: unknown[] = [];
      const mounted = await editAlice(written);
      choose(select(mounted.root), 'staff');
      await save(mounted);
      expect(written).to.deep.equal([
        { path: assigned(aliceDn), body: { policy: 'staff' } },
      ]);
    });

    it('should take the account back to the default policy', async () => {
      const written: unknown[] = [];
      const mounted = await editAlice(
        written,
        {},
        {
          policy: `cn=staff,${policyBase}`,
          assignedPolicy: `cn=staff,${policyBase}`,
        }
      );
      choose(select(mounted.root), '');
      await save(mounted);
      expect(written).to.deep.equal([
        { path: assigned(aliceDn), body: { policy: null } },
      ]);
    });

    it('should not be offered to a local administrator, who cannot read the policies', async () => {
      // Sophie Martin writes Alice's France, and manages no policy.
      const mounted = await editAlice([], {
        scope: 'sophie.martin',
        policies: false,
      });
      expect(
        panelOf(mounted.root).body.querySelector('form button[type="submit"]')
      ).to.not.equal(null);
      expect(select(mounted.root)).to.equal(null);
      expect(
        panelOf(mounted.root).body.querySelector('[data-policy-field]')
      ).to.equal(null);
    });

    it('should keep a policy the list lacks, chosen by its name, and write nothing unchanged', async () => {
      // Removed since, or not readable: not taken for the default one.
      const written: unknown[] = [];
      const mounted = await editAlice(
        written,
        {},
        {
          policy: `cn=legacy,${policyBase}`,
          assignedPolicy: `cn=legacy,${policyBase}`,
        }
      );
      const field = select(mounted.root);
      expect(
        Array.from(field?.options ?? []).map(option => option.value)
      ).to.deep.equal(['', 'staff', 'legacy']);
      expect(field?.value).to.equal('legacy');
      await save(mounted);
      expect(written).to.deep.equal([]);
    });

    it('should name the first default policy alone as Default policy, listing another by its name', async () => {
      const mounted = await editAlice([], {
        answers: server => {
          server.get('/api/v1/password-policies').reply(200, {
            policies: [
              ...policies,
              { dn: `cn=other,${policyBase}`, cn: 'other', isDefault: true },
            ],
          });
          serving([])(server);
        },
      });
      expect(
        Array.from(select(mounted.root)?.options ?? []).map(
          option => option.textContent
        )
      ).to.deep.equal(['Default policy (default)', 'staff', 'other']);
    });

    it('should say the account is saved when its policy is refused, and close the form', async () => {
      const written: unknown[] = [];
      const mounted = await editAlice(written, {
        answers: serving(written, {}, true),
      });
      const { root } = mounted;
      choose(select(root), 'staff');
      click(panelOf(root).body, 'form button[type="submit"]');
      await until(() => toast(root) !== '');
      await mounted.idle();
      expect(toast(root)).to.equal(
        'Saved; the password policy could not be applied: No password policy named staff'
      );
      expect(written.length).to.equal(1);
      await until(() => panelOf(root).panel.hidden);
    });

    it('should say the account’s policy could not be read, and write none', async () => {
      const written: unknown[] = [];
      const mounted = await editAlice(written, {
        answers: server => {
          server
            .get(at(`/api/v1/users/${aliceDn}/password-status`))
            .reply(503, { error: 'down' });
          serving(written)(server);
        },
      });
      expect(
        panelOf(mounted.root).body.querySelector('[data-policy-failed]')
          ?.textContent
      ).to.equal(
        'The account’s password policy could not be read: it is left as it is.'
      );
      await save(mounted);
      expect(written).to.deep.equal([]);
    });

    it('should say the policies could not be read, and write none', async () => {
      const written: unknown[] = [];
      const mounted = await editAlice(written, {
        answers: server => {
          // The scope says the caller manages the policies: they are read
          // for the form alone.
          server.get('/api/v1/password-policies').reply(503, { error: 'down' });
          serving(written)(server);
        },
      });
      expect(
        panelOf(mounted.root).body.querySelector('[data-policy-failed]')
          ?.textContent
      ).to.equal(
        'The password policies could not be read: the account’s is left as it is.'
      );
      await save(mounted);
      expect(written).to.deep.equal([]);
    });
  });

  describe('on its card', () => {
    /** Alice's card, her password status as given. */
    const card = async (
      status: Record<string, unknown>,
      options: MountOptions = {}
    ): Promise<HTMLElement> => {
      const mounted = await mountConsole({
        hash: 'users/alice',
        account: alice,
        answers: serving([], status),
        ...options,
      });
      await mounted.idle();
      return mounted.root;
    };
    const line = (root: HTMLElement, data: string): string | undefined =>
      root.querySelector(`[data-main] [${data}]`)?.textContent ?? undefined;

    it('should say when the password expires, and the policy applied', async () => {
      const expiresAt = '2027-01-12T09:30:00.000Z';
      const root = await card({
        expiresAt,
        isExpired: false,
        policy: `cn=staff,${policyBase}`,
      });
      const said = new Intl.DateTimeFormat('en', {
        dateStyle: 'long',
        timeStyle: 'short',
      }).format(new Date(expiresAt));
      expect(line(root, 'data-password-expiry')).to.equal(
        `Password expires on ${said}`
      );
      expect(line(root, 'data-password-policy')).to.equal(
        'Password policy: staff'
      );
    });

    it('should say a password expired', async () => {
      const root = await card({
        expiresAt: '2026-01-12T09:30:00.000Z',
        isExpired: true,
      });
      expect(line(root, 'data-password-expiry')).to.equal('Password expired');
    });

    it('should say nothing of a password that does not expire', async () => {
      const root = await card({ expiresAt: null });
      expect(line(root, 'data-password-expiry')).to.equal(undefined);
    });

    it('should name the policy only to whoever manages the policies', async () => {
      const root = await card(
        { policy: `cn=staff,${policyBase}`, expiresAt: null },
        { scope: 'sophie.martin', policies: false }
      );
      expect(line(root, 'data-password-policy')).to.equal(undefined);
    });
  });

  describe('Apply a password policy…, on a selection', () => {
    const account = (uid: string, name: string): Entry => ({
      dn: `uid=${uid},${users}`,
      uid,
      displayName: name,
    });

    /** The list of users, these selected, Apply a password policy… pressed. */
    const selection = async (
      refuse: string[] = [],
      options: { scope?: MountOptions['scope']; found?: Entry[] } = {}
    ): Promise<Mounted & { written: string[] }> => {
      const written: string[] = [];
      const found = options.found ?? [
        account('alice', 'Alice Moreau'),
        account('bob', 'Bob Durand'),
      ];
      const mounted = await mountConsole({
        hash: 'users',
        scope: options.scope ?? null,
        answers: server => {
          server.get('/api/v1/password-policies').reply(200, { policies });
          server.put(/\/password-policy$/).reply((uri, body) => {
            const dn = decodeURIComponent(uri).split('/').slice(-2)[0];
            written.push(`${dn} ${JSON.stringify(body)}`);
            return refuse.includes(dn)
              ? [404, { error: `No password policy named staff` }]
              : [200, {}];
          });
        },
      });
      const { root, server } = mounted;
      server
        .get(/\/api\/v1\/ldap\/users\?/)
        .reply(
          200,
          Object.fromEntries(found.map(entry => [String(entry.uid), entry]))
        );
      click(root, '[data-main] [data-list-all]');
      await settled(root);
      for (const entry of found) click(root, `[data-select="${entry.uid}"]`);
      const action = Array.from(
        root.querySelectorAll<HTMLElement>('[data-main] [data-bulk-action]')
      ).find(
        button => button.textContent?.trim() === 'Apply a password policy…'
      );
      if (!action) throw new Error('no Apply a password policy…');
      action.click();
      await until(() => !!panelOf(root).body.querySelector('#dc-bulk-policy'));
      return { ...mounted, written };
    };

    it('should apply the policy to each account, and say so', async () => {
      const mounted = await selection();
      const { root } = mounted;
      const { title, body, panel } = panelOf(root);
      expect(title.textContent).to.equal(
        'Apply a password policy — 2 accounts'
      );
      const field = body.querySelector<HTMLSelectElement>('#dc-bulk-policy');
      expect(
        Array.from(field?.options ?? []).map(o => o.textContent)
      ).to.deep.equal(['Default policy (default)', 'staff']);
      choose(field, 'staff');
      click(body, 'button[type="submit"]');
      await until(() => toast(root) !== '');
      await mounted.idle();
      expect(toast(root)).to.equal('Policy staff applied to 2 accounts');
      expect(mounted.written).to.deep.equal([
        `uid=alice,${users} {"policy":"staff"}`,
        `uid=bob,${users} {"policy":"staff"}`,
      ]);
      await until(() => panel.hidden);
    });

    it('should take the accounts back to the default policy', async () => {
      const mounted = await selection();
      const { root } = mounted;
      click(panelOf(root).body, 'button[type="submit"]');
      await until(() => toast(root) !== '');
      await mounted.idle();
      expect(toast(root)).to.equal('Default policy applied to 2 accounts');
      expect(mounted.written).to.deep.equal([
        `uid=alice,${users} {"policy":null}`,
        `uid=bob,${users} {"policy":null}`,
      ]);
    });

    it('should list the accounts refused by identifier, with why', async () => {
      const mounted = await selection([`uid=bob,${users}`]);
      const { root } = mounted;
      const { body } = panelOf(root);
      choose(body.querySelector<HTMLSelectElement>('#dc-bulk-policy'), 'staff');
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('.dc-confirm-items'));
      await mounted.idle();
      expect(toast(root)).to.equal('Policy staff applied to 1 account');
      expect(body.textContent).to.include('1 account was refused:');
      const refusal = body.querySelector('.dc-confirm-items li')?.textContent;
      expect(refusal).to.match(/^bob: /);
    });

    it('should leave out the accounts the caller does not administer, and apply it to the others', async () => {
      // Eric Dubois administers Engineering, not Sales; here he manages the
      // policies too.
      const eric = {
        ...read<Scope>('scopes/eric.dubois.json'),
        passwordPolicies: true,
      };
      const engineering = 'ou=Engineering,ou=organization,dc=example,dc=com';
      const sales = 'ou=Sales,ou=organization,dc=example,dc=com';
      const mounted = await selection([], {
        scope: eric,
        found: [
          { ...account('alice', 'Alice Moreau'), twakeDepartmentLink: sales },
          {
            ...account('bob', 'Bob Durand'),
            twakeDepartmentLink: engineering,
          },
        ],
      });
      const { root } = mounted;
      const { title, body } = panelOf(root);
      expect(title.textContent).to.equal('Apply a password policy — 1 account');
      expect(body.textContent).to.include(
        '1 account you do not administer is left out.'
      );
      click(body, 'button[type="submit"]');
      await until(() => toast(root) !== '');
      await mounted.idle();
      expect(mounted.written).to.deep.equal([
        `uid=bob,${users} {"policy":null}`,
      ]);
    });

    it('should say nothing applied when every account is refused, and keep the selection', async () => {
      const mounted = await selection([
        `uid=alice,${users}`,
        `uid=bob,${users}`,
      ]);
      const { root } = mounted;
      const { body } = panelOf(root);
      click(body, 'button[type="submit"]');
      await until(() => !!body.querySelector('.dc-confirm-items'));
      await mounted.idle();
      expect(toast(root)).to.equal('');
      expect(body.textContent).to.include('2 accounts were refused:');
      expect(
        body.querySelector('[data-bulk-progress]')?.textContent ?? ''
      ).to.equal('');
      click(body, '[data-close]');
      await mounted.idle();
      expect(
        Array.from(
          root.querySelectorAll<HTMLInputElement>('[data-main] [data-select]')
        ).map(box => box.checked)
      ).to.deep.equal([true, true]);
    });
  });
});
