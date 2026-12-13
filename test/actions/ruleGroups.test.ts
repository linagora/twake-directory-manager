/**
 * Groups whose members follow a rule, mounted (#428): _Membership_ in a
 * group's form, the rule it saves, _Check_, the server's refusals; the rule
 * in words on the group's card, without the hand edits the server refuses
 * (src/components/RuleEditor.ts, src/console/ruleGroups.ts).
 */
import { expect } from 'chai';
import type nock from 'nock';

import type { RuleGroupsFeature } from '../../src/api/ruleGroups';
import type { Entry } from '../../src/types';
import { click, panelOf, press, type, until } from '../support/act';
import { mountConsole, settled, type Mounted } from '../support/mount';

const top = 'ou=organization,dc=example,dc=com';
const sales = `ou=Sales,${top}`;
const france = `ou=France,${sales}`;
const engineering = `ou=Engineering,${top}`;
const groupsBase = 'ou=groups,dc=example,dc=com';
const users = 'ou=users,dc=example,dc=com';
const attribute = 'twakeMembershipRule';

/** What ldap-rest 2.13.0 advertises with the QA stack's options. */
const feature: RuleGroupsFeature = {
  enabled: true,
  attribute,
  accounts: 'users',
  recomputeInterval: 86400,
  fields: {
    organization: { attribute: 'twakeDepartmentLink' },
    position: { attribute: 'title' },
    personalTitle: { attribute: 'personalTitle' },
    state: {
      attribute: 'twakeAccountStatus',
      states: ['enabled', 'disabled', 'noAccess', 'toDelete'],
    },
    mailDomain: { attribute: 'mail' },
  },
  limits: { conditions: 20, accounts: 500, value: 1024 },
  endpoints: { preview: '/api/v1/ldap/groups/rule-preview' },
};

/** A rule of Sales and its sub-organizations, of active accounts. */
const salesRule =
  `{"match":"all","conditions":[{"field":"organization","value":"${sales}",` +
  `"subOrganizations":true},{"field":"state","value":"enabled"}]}`;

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

/** The tree Move to… walks, and the department picker's search. */
const tree = (server: nock.Scope): void => {
  children(top, [node(sales, 'Sales'), node(engineering, 'Engineering')])(
    server
  );
  children(sales, [node(france, 'Sales / France')])(server);
  server
    .get('/api/v1/ldap/organizations/top')
    .reply(200, { dn: top, ou: 'organization' });
  server
    .get(/\/api\/v1\/ldap\/organizations\/[^/]+\/search\?q=/)
    .reply(200, [{ dn: sales, ou: 'Sales', twakeDepartmentPath: 'Sales' }]);
};

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

/** Wait for the form to be drawn in the panel. */
const drawn = (root: HTMLElement): Promise<void> =>
  until(() => !!panelOf(root).body.querySelector('form button[type="submit"]'));

/** The section of the form, which must be there. */
const section = (root: HTMLElement): HTMLElement => {
  const found = panelOf(root).body.querySelector<HTMLElement>('[data-rule]');
  if (!found) throw new Error('no Membership');
  return found;
};

/** Choose from a select, as the reader does. */
const choose = (select: HTMLSelectElement | null, value: string): void => {
  if (!select) throw new Error('no select');
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
};

/** Tick a radio or a box. */
const tick = (input: HTMLInputElement | null, checked = true): void => {
  if (!input) throw new Error('no input');
  input.checked = checked;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};

/** The rows of the rule, once drawn. */
const rows = (root: HTMLElement): HTMLElement[] =>
  Array.from(section(root).querySelectorAll<HTMLElement>('[data-rule-row]'));

/** Choose _From a rule_ and wait for its conditions to be offered. */
const fromRule = async (root: HTMLElement): Promise<void> => {
  tick(section(root).querySelector<HTMLInputElement>('#dc-rule-rule'));
  await until(
    () =>
      !!rows(root)[0]?.querySelector(
        `[data-rule-value] option[value="${sales}"]`
      )
  );
};

/** Press Save, from the button. */
const save = (root: HTMLElement): void => {
  const button = panelOf(root).body.querySelector<HTMLElement>(
    'form button[type="submit"]'
  );
  if (!button) throw new Error('no Save');
  button.focus();
  button.click();
};

/** The list of groups, its New group form open, named and in Sales. */
const newGroup = async (withFeature = true): Promise<Mounted> => {
  const mounted = await mountConsole({
    hash: 'groups',
    answers: tree,
    ...(withFeature ? { ruleGroups: feature } : {}),
  });
  const { root } = mounted;
  click(root, '[data-main] [data-new]');
  await drawn(root);
  const { body } = panelOf(root);
  type(body.querySelector<HTMLInputElement>('[name="cn"]'), 'sales-active');
  type(
    body.querySelector<HTMLInputElement>('#dc-field-twakeDepartmentLink'),
    'Sal'
  );
  await until(() => !!body.querySelector('[data-candidate="0"]'));
  press('Enter');
  return mounted;
};

/** A group of Sales, as the server reads it. */
const group = (cn: string, extra: Entry = {}): Entry => ({
  dn: `cn=${cn},${groupsBase}`,
  cn,
  twakeDepartmentLink: sales,
  twakeDepartmentPath: 'Sales',
  member: [`uid=alice,${users}`, `uid=bob,${users}`],
  ...extra,
});

describe('groups whose members follow a rule (#428)', () => {
  describe('the form of a group', () => {
    it('should offer no Membership where the server keeps no rule group', async () => {
      const { root } = await newGroup(false);
      expect(panelOf(root).body.querySelector('[data-rule]')).to.equal(null);
    });

    it('should offer Membership, by hand first, and never the rule as a raw field', async () => {
      const { root } = await newGroup();
      const membership = section(root);
      expect(membership.querySelector('legend')?.textContent).to.equal(
        'Membership'
      );
      expect(
        membership.querySelector<HTMLInputElement>('#dc-rule-hand')?.checked
      ).to.equal(true);
      expect(
        membership.querySelector<HTMLElement>('[data-rule-body]')?.hidden
      ).to.equal(true);
      expect(
        panelOf(root).body.querySelector(`[data-field="${attribute}"]`)
      ).to.equal(null);
      const members = panelOf(root).body.querySelector<HTMLElement>(
        '[data-field="member"]'
      );
      expect(members?.hidden).to.equal(false);

      await fromRule(root);
      expect(members?.hidden).to.equal(true);
      // The fields the server advertises, by the accounts' labels.
      expect(
        Array.from(
          rows(root)[0].querySelectorAll('[data-rule-field] option')
        ).map(option => option.textContent)
      ).to.deep.equal([
        'Department',
        'Position',
        'Title',
        'Status',
        'Mail domain',
      ]);
      // The organizations the caller writes, as Move to… offers them.
      expect(
        Array.from(
          rows(root)[0].querySelectorAll('[data-rule-value] option')
        ).map(option => option.textContent)
      ).to.deep.equal([
        'Choose an organization',
        'organization',
        'Sales',
        'Engineering',
        'Sales / France',
      ]);
      expect(
        rows(root)[0].querySelector<HTMLInputElement>('[data-rule-sub]')
          ?.checked
      ).to.equal(true);
      expect(section(root).textContent).to.include(
        'accounts created later that match the rule join the group'
      );
    });

    it('should save the rule as the server documents it, without members', async () => {
      let sent: Record<string, unknown> | undefined;
      const { root, server } = await newGroup();
      server
        .post('/api/v1/ldap/groups', (body: Record<string, unknown>) => {
          sent = body;
          return true;
        })
        .reply(200, { success: true });
      server
        .get('/api/v1/ldap/groups/sales-active')
        .reply(200, group('sales-active', { [attribute]: salesRule }));
      await fromRule(root);
      choose(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-value]'),
        sales
      );
      click(section(root), '[data-rule-add]');
      await until(() => rows(root).length === 2);
      choose(
        rows(root)[1].querySelector<HTMLSelectElement>('[data-rule-field]'),
        'state'
      );
      expect(
        Array.from(
          rows(root)[1].querySelectorAll('[data-rule-value] option')
        ).map(option => option.textContent)
      ).to.deep.equal([
        'Choose…',
        'Active',
        'Disabled',
        'No access',
        'To delete',
      ]);
      choose(
        rows(root)[1].querySelector<HTMLSelectElement>('[data-rule-value]'),
        'enabled'
      );
      save(root);
      await until(() => window.location.hash === '#/groups/sales-active');
      expect(sent?.[attribute]).to.equal(salesRule);
      expect(sent).to.not.have.property('member');
      expect(sent?.cn).to.equal('sales-active');
    });

    it('should offer the positions as the account form does, say a list it could not read, and take a condition out', async () => {
      const positions = 'ou=positions,dc=example,dc=com';
      const { root, server } = await newGroup();
      server.get(/\/api\/v1\/ldap\/positions(\?.*)?$/).reply(200, {
        'Sales Manager': {
          dn: `cn=Sales Manager,${positions}`,
          cn: 'Sales Manager',
          objectClass: ['top', 'twakePosition'],
        },
      });
      server
        .get(/\/api\/v1\/ldap\/titles(\?.*)?$/)
        .reply(500, { error: 'boom' });
      await fromRule(root);
      click(section(root), '[data-rule-add]');
      click(section(root), '[data-rule-add]');
      await until(() => rows(root).length === 3);
      choose(
        rows(root)[1].querySelector<HTMLSelectElement>('[data-rule-field]'),
        'position'
      );
      expect(
        Array.from(
          rows(root)[1].querySelectorAll('[data-rule-value] option')
        ).map(option => option.textContent)
      ).to.deep.equal(['Choose…', 'Sales Manager']);
      choose(
        rows(root)[2].querySelector<HTMLSelectElement>('[data-rule-field]'),
        'personalTitle'
      );
      expect(rows(root)[2].textContent).to.include('Could not be listed');
      const remove =
        rows(root)[2].querySelector<HTMLElement>('[data-rule-remove]');
      expect(remove?.getAttribute('aria-label')).to.equal('Remove condition 3');
      remove?.click();
      expect(rows(root)).to.have.length(2);
      expect(document.activeElement).to.equal(
        rows(root)[1].querySelector('[data-rule-field]')
      );
    });

    it('should save nothing while a condition has no value, and say so', async () => {
      const { root, calls } = await newGroup();
      await fromRule(root);
      save(root);
      await until(
        () =>
          !section(root).querySelector<HTMLElement>('[data-rule-error]')?.hidden
      );
      expect(
        section(root).querySelector('[data-rule-error]')?.textContent
      ).to.equal('Give each condition a value.');
      const value = rows(root)[0].querySelector('[data-rule-value]');
      expect(value?.getAttribute('aria-invalid')).to.equal('true');
      expect(value?.getAttribute('aria-describedby')).to.equal('dc-rule-error');
      expect(document.activeElement).to.equal(value);
      expect(calls.filter(call => call.startsWith('create('))).to.deep.equal(
        []
      );
    });

    it('should count and name the accounts the rule selects, on Check', async () => {
      let asked: unknown;
      const { root, server } = await newGroup();
      server
        .post(feature.endpoints!.preview!, (body: unknown) => {
          asked = body;
          return true;
        })
        .reply(200, {
          count: 7,
          entries: [
            {
              dn: `uid=alice,${users}`,
              id: 'alice',
              displayName: 'Alice Moreau',
            },
            { dn: `uid=bob,${users}`, id: 'bob' },
          ],
        });
      await fromRule(root);
      choose(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-field]'),
        'mailDomain'
      );
      type(
        rows(root)[0].querySelector<HTMLInputElement>('[data-rule-value]'),
        'example.com'
      );
      click(section(root), '[data-rule-check]');
      await until(() => !!section(root).querySelector('[data-rule-count]'));
      expect(asked).to.deep.equal({
        rule: {
          match: 'all',
          conditions: [{ field: 'mailDomain', value: 'example.com' }],
        },
        limit: 5,
      });
      expect(
        section(root).querySelector('[data-rule-count]')?.textContent
      ).to.equal('7 accounts match');
      expect(
        Array.from(section(root).querySelectorAll('[data-rule-names] li')).map(
          item => item.textContent
        )
      ).to.deep.equal(['Alice Moreau', 'bob', 'and 5 more']);
    });

    it('should show the server’s refusal of a rule as it comes, on Check and on Save', async () => {
      const message = 'Invalid membership rule: "nowhere" is not a domain name';
      const refusal = {
        error: message,
        code: 'invalidRule',
        condition: 1,
        field: 'mailDomain',
        value: 'nowhere',
      };
      const { root, server } = await newGroup();
      server.post(feature.endpoints!.preview!).reply(400, refusal);
      server.post('/api/v1/ldap/groups').reply(400, refusal);
      await fromRule(root);
      choose(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-field]'),
        'mailDomain'
      );
      type(
        rows(root)[0].querySelector<HTMLInputElement>('[data-rule-value]'),
        'nowhere'
      );
      const error = (): string => {
        const found =
          section(root).querySelector<HTMLElement>('[data-rule-error]');
        return found && !found.hidden ? (found.textContent ?? '') : '';
      };
      click(section(root), '[data-rule-check]');
      await until(() => error() === message);
      // A change takes the refusal and the count back.
      type(
        rows(root)[0].querySelector<HTMLInputElement>('[data-rule-value]'),
        'nowhere'
      );
      save(root);
      await until(() => toast(root) === 'Not saved: see the highlighted field');
      expect(error()).to.equal(message);
      expect(panelOf(root).panel.hidden).to.equal(false);
    });

    it('should mark the condition the server refuses, on Check and on Save', async () => {
      const message = `Invalid membership rule: ${engineering} does not exist`;
      const refusal = {
        error: message,
        code: 'invalidRule',
        condition: 2,
        field: 'organization',
        value: engineering,
      };
      const { root, server } = await newGroup();
      server.post(feature.endpoints!.preview!).reply(400, refusal);
      server.post('/api/v1/ldap/groups').reply(400, refusal);
      await fromRule(root);
      click(section(root), '[data-rule-add]');
      await until(() => rows(root).length === 2);
      const value = (index: number): HTMLSelectElement | null =>
        rows(root)[index].querySelector<HTMLSelectElement>('[data-rule-value]');
      await until(
        () => !!value(1)?.querySelector(`option[value="${engineering}"]`)
      );
      choose(value(0), sales);
      choose(value(1), engineering);
      const marked = (): boolean[] =>
        [0, 1].map(
          index => value(index)?.getAttribute('aria-invalid') === 'true'
        );
      click(section(root), '[data-rule-check]');
      await until(() => marked()[1]);
      expect(marked()).to.deep.equal([false, true]);
      expect(value(1)?.getAttribute('aria-describedby')).to.equal(
        'dc-rule-error'
      );
      expect(document.activeElement).to.equal(value(1));
      value(0)?.focus();
      save(root);
      await until(() => toast(root) === 'Not saved: see the highlighted field');
      expect(
        section(root).querySelector('[data-rule-error]')?.textContent
      ).to.equal(message);
      expect(marked()).to.deep.equal([false, true]);
      expect(document.activeElement).to.equal(value(1));
      // The condition corrected, the refusal was of the rule as it was sent.
      choose(value(1), sales);
      expect(marked()).to.deep.equal([false, false]);
      expect(value(1)?.hasAttribute('aria-describedby')).to.equal(false);
      expect(
        section(root).querySelector<HTMLElement>('[data-rule-error]')?.hidden
      ).to.equal(true);
    });

    it('should say under the rule one that selects no account', async () => {
      const message =
        'No account matches the rule, and a group cannot be empty without --group-dummy-user';
      const { root, server } = await newGroup();
      server
        .post('/api/v1/ldap/groups')
        .reply(400, { error: message, code: 'ruleMatchesNone' });
      await fromRule(root);
      choose(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-value]'),
        sales
      );
      save(root);
      await until(() => toast(root) === 'Not saved: see the highlighted field');
      expect(
        section(root).querySelector('[data-rule-error]')?.textContent
      ).to.equal(message);
      expect(section(root).querySelector('[aria-invalid]')).to.equal(null);
    });

    it('should show under the rule a refusal of its attribute, as it comes', async () => {
      // A deployment declaring the attribute computed: the server refuses it.
      const message = `Attribute "${attribute}" is computed by the server and cannot be set`;
      const { root, server } = await newGroup();
      server
        .post('/api/v1/ldap/groups')
        .reply(400, { error: message, code: 'generated', attribute });
      await fromRule(root);
      choose(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-value]'),
        sales
      );
      save(root);
      await until(() => toast(root) === 'Not saved: see the highlighted field');
      expect(
        section(root).querySelector('[data-rule-error]')?.textContent
      ).to.equal(message);
    });

    it('should say a refused rule is beyond what the caller may save', async () => {
      const { root, server } = await newGroup();
      server.post('/api/v1/ldap/groups').reply(403, {
        error: 'Permission denied on this branch',
        code: 'forbidden',
      });
      await fromRule(root);
      choose(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-field]'),
        'state'
      );
      choose(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-value]'),
        'enabled'
      );
      save(root);
      await until(() => toast(root) === 'Not saved: see the highlighted field');
      expect(
        section(root).querySelector('[data-rule-error]')?.textContent
      ).to.match(/^You may not save this rule/);
    });
  });

  describe('a rule group’s card and form', () => {
    /** The card of a group, as the server reads it. */
    const shown = (entry: Entry, served = feature): Promise<Mounted> =>
      mountConsole({
        hash: `groups/${String(entry.cn)}`,
        ruleGroups: served,
        answers: server => {
          tree(server);
          server
            .get(`/api/v1/ldap/groups/${String(entry.cn)}`)
            .reply(200, entry);
        },
      });
    const card = (root: HTMLElement): string =>
      root.querySelector('[data-main] [data-detail]')?.innerHTML ?? '';

    it('should say the rule in words, and offer no hand edit of the members', async () => {
      const { root } = await shown(
        group('sales-active', { [attribute]: salesRule })
      );
      expect(
        root.querySelector('[data-main] [data-notice]')?.textContent
      ).to.equal(
        'Members from a rule: Department is Sales, sub-organizations included; Status is Active'
      );
      expect(card(root)).to.not.include('data-add-members');
      expect(card(root)).to.not.include('Remove bob from sales-active');
      // Nor the rule as a raw attribute.
      expect(card(root)).to.not.include('Membership rule');
    });

    it('should say a rule of any condition, the accounts it names by hand, and one it cannot read', async () => {
      const any =
        `{"match":"any","conditions":[{"field":"organization","value":"${france}"},` +
        '{"field":"mailDomain","value":"example.com"}],' +
        `"include":["uid=carol,${users}"],"exclude":["uid=bob,${users}","uid=dave,${users}"]}`;
      const first = await shown(group('anyone', { [attribute]: any }));
      expect(
        first.root.querySelector('[data-main] [data-notice]')?.textContent
      ).to.equal(
        'Members from a rule, any of: Department is Sales / France; Mail domain is example.com. 1 account always included, 2 accounts never included.'
      );
      first.unmount();
      const second = await shown(group('broken', { [attribute]: '{"match":' }));
      expect(
        second.root.querySelector('[data-main] [data-notice]')?.textContent
      ).to.equal('Members from a rule the console cannot read.');
      expect(card(second.root)).to.not.include('data-add-members');
    });

    it('should keep a rule it cannot show, and save the rest of the group', async () => {
      const { fields } = feature;
      // Read, but on a field the server no longer offers; and not read at all.
      const cases: [Entry, RuleGroupsFeature][] = [
        [
          group('titled', {
            [attribute]:
              '{"match":"all","conditions":[{"field":"personalTitle","value":"x"}]}',
            description: 'A',
          }),
          {
            ...feature,
            fields: { organization: fields?.organization },
          },
        ],
        [
          group('broken', { [attribute]: '{"match":', description: 'A' }),
          feature,
        ],
      ];
      for (const [entry, served] of cases) {
        const cn = String(entry.cn);
        const { root, server, calls, unmount } = await shown(entry, served);
        expect(
          root.querySelector('[data-main] [data-notice]')?.textContent
        ).to.equal('Members from a rule the console cannot read.');
        server.put(`/api/v1/ldap/groups/${cn}`).reply(200, {});
        click(root, '[data-main] [data-edit]');
        await drawn(root);
        expect(
          section(root).querySelector<HTMLInputElement>('#dc-rule-rule')
            ?.checked
        ).to.equal(true);
        expect(
          section(root).querySelector('[data-rule-kept]')?.textContent
        ).to.equal(
          'The console cannot show this group’s rule: it keeps it as it is. Chosen by hand turns the group back into an ordinary one.'
        );
        expect(rows(root)).to.deep.equal([]);
        type(
          panelOf(root).body.querySelector<HTMLInputElement>(
            '[name="description"]'
          ),
          'B'
        );
        save(root);
        await until(() => toast(root) === 'Saved');
        expect(calls.filter(call => call.startsWith('update('))[0]).to.include(
          `, ${JSON.stringify({ description: 'B' })}, [],`
        );
        unmount();
      }
    });

    it('should take a mail domain as the server stores it, in lower case', async () => {
      let sent: { replace?: Record<string, string> } | undefined;
      const domain =
        '{"match":"all","conditions":[{"field":"mailDomain","value":"example.com"}]}';
      const { root, server, calls, unmount } = await shown(
        group('mailed', { [attribute]: domain, description: 'A' })
      );
      server.put('/api/v1/ldap/groups/mailed').reply(200, {});
      click(root, '[data-main] [data-edit]');
      await drawn(root);
      await until(() => rows(root).length === 1);
      const value =
        rows(root)[0].querySelector<HTMLInputElement>('[data-rule-value]');
      expect(value?.getAttribute('autocapitalize')).to.equal('none');
      // Typed otherwise, the same domain: not a change of the rule.
      type(value, ' Example.COM ');
      type(
        panelOf(root).body.querySelector<HTMLInputElement>(
          '[name="description"]'
        ),
        'B'
      );
      save(root);
      await until(() => toast(root) === 'Saved');
      expect(calls.filter(call => call.startsWith('update('))[0]).to.include(
        `, ${JSON.stringify({ description: 'B' })}, [],`
      );
      unmount();

      const again = await shown(
        group('mailed', { [attribute]: domain, description: 'A' })
      );
      again.server
        .put('/api/v1/ldap/groups/mailed', (body: typeof sent) => {
          sent = body;
          return true;
        })
        .reply(200, {});
      click(again.root, '[data-main] [data-edit]');
      await drawn(again.root);
      await until(() => rows(again.root).length === 1);
      type(
        rows(again.root)[0].querySelector<HTMLInputElement>(
          '[data-rule-value]'
        ),
        'Other.ORG'
      );
      save(again.root);
      await until(() => toast(again.root) === 'Saved');
      expect(sent?.replace?.[attribute]).to.equal(
        '{"match":"all","conditions":[{"field":"mailDomain","value":"other.org"}]}'
      );
    });

    it('should choose a stored organization written in another case', async () => {
      const upper = `{"match":"all","conditions":[{"field":"organization","value":"${sales.toUpperCase()}"}]}`;
      const { root } = await shown(group('upper', { [attribute]: upper }));
      click(root, '[data-main] [data-edit]');
      await drawn(root);
      await until(
        () =>
          !!rows(root)[0]?.querySelector(
            `[data-rule-value] option[value="${sales}"]`
          )
      );
      expect(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-value]')
          ?.value
      ).to.equal(sales);
    });

    it('should tell a delegated administrator that the members outside their organizations are hidden', async () => {
      const { root } = await mountConsole({
        hash: 'groups/sales-active',
        ruleGroups: feature,
        scope: {
          user: `uid=sophie,${users}`,
          unrestricted: false,
          described: true,
          branches: [{ dn: groupsBase, read: true, write: false }],
          entities: [],
          delegatedGroups: [
            { dn: `cn=sales-active,${groupsBase}`, manageMembers: true },
          ],
        },
        answers: server => {
          server
            .get('/api/v1/ldap/groups/sales-active')
            .reply(200, group('sales-active', { [attribute]: salesRule }));
        },
      });
      expect(
        root.querySelector('[data-main] [data-notice]')?.textContent
      ).to.equal(
        'Members from a rule: Department is Sales, sub-organizations included; Status is Active The members outside your organizations are hidden.'
      );
      expect(card(root)).to.not.include('Remove bob from sales-active');
    });

    it('should keep the × and Add members… of a group chosen by hand', async () => {
      const { root } = await shown(group('staff'));
      expect(root.querySelector('[data-main] [data-notice]')).to.equal(null);
      expect(card(root)).to.include('data-add-members');
      expect(card(root)).to.include('Remove bob from staff');
    });

    it('should open its form on the rule, and send it again only once changed', async () => {
      const { root, server, calls, idle } = await shown(
        group('sales-active', { [attribute]: salesRule, description: 'A' })
      );
      server.put('/api/v1/ldap/groups/sales-active').reply(200, {});
      click(root, '[data-main] [data-edit]');
      await drawn(root);
      await until(() => rows(root).length === 2);
      expect(
        section(root).querySelector<HTMLInputElement>('#dc-rule-rule')?.checked
      ).to.equal(true);
      expect(
        rows(root)[0].querySelector<HTMLSelectElement>('[data-rule-value]')
          ?.value
      ).to.equal(sales);
      expect(
        rows(root)[1].querySelector<HTMLSelectElement>('[data-rule-value]')
          ?.value
      ).to.equal('enabled');
      type(
        panelOf(root).body.querySelector<HTMLInputElement>(
          '[name="description"]'
        ),
        'B'
      );
      save(root);
      await until(() => toast(root) === 'Saved');
      await idle();
      await settled(root);
      expect(calls.filter(call => call.startsWith('update('))[0]).to.include(
        `, ${JSON.stringify({ description: 'B' })}, [],`
      );
    });

    it('should search the organizations of a tree too wide to list, keeping the lists it holds', async () => {
      let sent: { replace?: Record<string, string> } | undefined;
      const wide = Array.from({ length: 60 }, (_, index) =>
        node(`ou=unit-${index},${top}`, `unit-${index}`)
      );
      const kept =
        `{"match":"all","conditions":[{"field":"organization","value":"${sales}"}],` +
        `"include":["uid=carol,${users}"]}`;
      const { root, server } = await mountConsole({
        hash: 'groups/units',
        ruleGroups: feature,
        answers: server => {
          const path = `/api/v1/ldap/organizations/${top}/search?q=uni`;
          server
            .get(uri => decodeURIComponent(uri) === path)
            .reply(200, [wide[7]]);
          children(top, wide)(server);
          server
            .get('/api/v1/ldap/groups/units')
            .reply(200, group('units', { [attribute]: kept }));
        },
      });
      server
        .put('/api/v1/ldap/groups/units', (body: typeof sent) => {
          sent = body;
          return true;
        })
        .reply(200, {});
      click(root, '[data-main] [data-edit]');
      await drawn(root);
      await until(
        () => !!rows(root)[0]?.querySelector('#dc-rule-organization-1-search')
      );
      const row = rows(root)[0];
      expect(row.querySelector('[data-chosen]')?.textContent).to.include(
        'Sales'
      );
      type(
        row.querySelector<HTMLInputElement>('#dc-rule-organization-1-search'),
        'uni'
      );
      await until(() => !!row.querySelector('[role="option"]'));
      press('Enter');
      tick(row.querySelector<HTMLInputElement>('[data-rule-sub]'), false);
      save(root);
      await until(() => toast(root) === 'Saved');
      expect(sent?.replace?.[attribute]).to.equal(
        `{"match":"all","conditions":[{"field":"organization","value":"${String(wide[7].dn)}"}],` +
          `"include":["uid=carol,${users}"]}`
      );
    });

    it('should say an empty organization under its picker, keeping the picker’s hint', async () => {
      const wide = Array.from({ length: 60 }, (_, index) =>
        node(`ou=unit-${index},${top}`, `unit-${index}`)
      );
      const { root } = await mountConsole({
        hash: 'groups/units',
        ruleGroups: feature,
        answers: server => {
          const path = `/api/v1/ldap/organizations/${top}/search?q=uni`;
          server
            .get(uri => decodeURIComponent(uri) === path)
            .reply(200, [wide[7]]);
          children(top, wide)(server);
          server.put('/api/v1/ldap/groups/units').reply(200, {});
          server.get('/api/v1/ldap/groups/units').reply(
            200,
            group('units', {
              [attribute]: `{"match":"all","conditions":[{"field":"organization","value":"${sales}"}]}`,
            })
          );
        },
      });
      click(root, '[data-main] [data-edit]');
      await drawn(root);
      await until(
        () => !!rows(root)[0]?.querySelector('#dc-rule-organization-1-search')
      );
      click(section(root), '[data-rule-add]');
      await until(
        () => !!rows(root)[1]?.querySelector('#dc-rule-organization-2-search')
      );
      const search = rows(root)[1].querySelector<HTMLInputElement>(
        '#dc-rule-organization-2-search'
      );
      save(root);
      await until(() => search?.getAttribute('aria-invalid') === 'true');
      expect(search?.getAttribute('aria-describedby')).to.equal(
        'dc-rule-organization-2-hint dc-rule-error'
      );
      expect(document.activeElement).to.equal(search);
      // A value chosen and saved, the refusal is cleared, the hint kept.
      type(search, 'uni');
      await until(() => !!rows(root)[1].querySelector('[role="option"]'));
      press('Enter');
      const chosen = rows(root)[1].querySelector<HTMLInputElement>(
        '#dc-rule-organization-2-search'
      );
      expect(chosen).to.equal(search);
      save(root);
      await until(() => toast(root) === 'Saved');
      expect(search?.hasAttribute('aria-invalid')).to.equal(false);
      expect(search?.getAttribute('aria-describedby')).to.equal(
        'dc-rule-organization-2-hint'
      );
    });

    it('should turn back into a group chosen by hand, its members kept', async () => {
      let sent: unknown;
      const { root, server } = await shown(
        group('sales-active', { [attribute]: salesRule })
      );
      server
        .put('/api/v1/ldap/groups/sales-active', (body: unknown) => {
          sent = body;
          return true;
        })
        .reply(200, {});
      click(root, '[data-main] [data-edit]');
      await drawn(root);
      const members = panelOf(root).body.querySelector<HTMLElement>(
        '[data-field="member"]'
      );
      expect(members?.hidden).to.equal(true);
      const hand =
        section(root).querySelector<HTMLInputElement>('#dc-rule-hand');
      expect(hand?.getAttribute('aria-describedby')).to.equal(
        'dc-rule-to-hand'
      );
      expect(
        section(root).querySelector('#dc-rule-to-hand')?.textContent
      ).to.match(/^Saved as chosen by hand/);
      tick(hand);
      expect(members?.hidden).to.equal(false);
      save(root);
      await until(() => toast(root) === 'Saved');
      expect(sent).to.deep.equal({ delete: [attribute] });
    });
  });
});
