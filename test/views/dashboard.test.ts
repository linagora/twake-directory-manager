/**
 * The Overview's _Upcoming_, mounted: what the server will disable or delete
 * within a month, two lists, Postpone… and Cancel for whoever writes the
 * account, judged by the organization the listing carries, and nothing
 * anywhere on a server whose task does not run (src/views/dashboard.ts,
 * #427).
 */
import { expect } from 'chai';
import type nock from 'nock';

import type { LifecycleFeature, UpcomingEntry } from '../../src/api/lifecycle';
import { formatDate } from '../../src/format';
import { click, panelOf, type, until } from '../support/act';
import {
  mountConsole,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const users = 'ou=users,dc=example,dc=com';
const top = 'ou=organization,dc=example,dc=com';

/** What ldap-rest 2.10.0 says of its lifecycle task, the task on. */
const feature: LifecycleFeature = {
  enabled: true,
  intervalSeconds: 3600,
  reminderDays: [],
  entities: {
    users: {
      status: 'twakeAccountStatus',
      disableDate: 'twakeDisableDate',
      deletionDate: 'twakeDeletionDate',
    },
  },
  endpoints: { upcoming: '/api/v1/lifecycle/upcoming' },
};

/** A day from today, as the directory stores it. */
const inDays = (days: number): string => {
  const date = new Date(Date.now() + days * 86_400_000);
  return `${date.toISOString().slice(0, 10).replace(/-/g, '')}000000Z`;
};
/** The same day, as the console says it. */
const said = (stored: string): string => formatDate(stored, 'en');

/**
 * Alice, in Sales / France, and carol, in Engineering / Backend, which
 * eric.dubois administers, each with the organization link the listing
 * carries from linagora/ldap-rest#909.
 */
const upcoming: UpcomingEntry[] = [
  {
    dn: `uid=alice,${users}`,
    id: 'alice',
    entity: 'user',
    displayName: 'Alice Moreau',
    disableOn: inDays(10),
    twakeDepartmentLink: `ou=France,ou=Sales,${top}`,
  },
  {
    dn: `uid=carol,${users}`,
    id: 'carol',
    entity: 'user',
    displayName: 'Carol Nguyen',
    disableOn: inDays(3),
    deletionDate: inDays(20),
    twakeDepartmentLink: `ou=Backend,ou=Engineering,${top}`,
  },
];
/** The same, as ldap-rest 2.10.0 lists them: no organization. */
const unlinked: UpcomingEntry[] = upcoming.map(
  ({ twakeDepartmentLink: _link, ...item }) => item
);

/**
 * The Overview mounted, the server listing these accounts.
 *
 * @param answer the upcoming answer, or a status the server fails with
 */
const overview = async (
  answer: { upcoming: UpcomingEntry[]; truncated?: boolean } | number = {
    upcoming,
  },
  options: MountOptions = {}
): Promise<Mounted> => {
  const { answers, ...rest } = options;
  const mounted = await mountConsole({
    scope: 'admin',
    lifecycle: feature,
    ...rest,
    answers: (server: nock.Scope) => {
      answers?.(server);
      const listed = server.get('/api/v1/lifecycle/upcoming').query({
        days: '30',
      });
      if (typeof answer === 'number')
        listed.reply(answer, { error: 'no authorization plugin' });
      else listed.reply(200, { days: 30, truncated: false, ...answer });
    },
  });
  await until(
    () =>
      !!section(mounted.root)?.querySelector(
        'table, [data-upcoming-empty], [data-upcoming-failed]'
      )
  );
  return mounted;
};

/** The Upcoming section, none when it is not drawn. */
const section = (root: HTMLElement): HTMLElement | null =>
  root.querySelector<HTMLElement>('[data-upcoming-section]');

/** The headings of its lists, and their rows: the name and the date. */
const lists = (root: HTMLElement): [string, string[][]][] =>
  Array.from(section(root)?.querySelectorAll('h3') ?? []).map(heading => [
    heading.textContent ?? '',
    Array.from(
      heading.nextElementSibling?.querySelectorAll('tbody tr') ?? []
    ).map(row =>
      Array.from(row.querySelectorAll('td'))
        .slice(0, 2)
        .map(cell => cell.textContent?.trim() ?? '')
    ),
  ]);

/** The names of the buttons of its rows. */
const buttons = (root: HTMLElement): string[] =>
  Array.from(section(root)?.querySelectorAll('tbody button') ?? []).map(
    button => button.getAttribute('aria-label') ?? ''
  );

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

describe('views/dashboard: Upcoming', () => {
  it('should be absent, and nothing asked, on a server without the plugin', async () => {
    const { root, idle } = await mountConsole({ scope: 'admin' });
    await idle();
    expect(root.querySelector('[data-main] .dc-dashboard')).to.not.equal(null);
    expect(section(root)).to.equal(null);
    expect(root.querySelector('[data-upcoming]')).to.equal(null);
  });

  it('should be absent, and nothing asked, when the server has the plugin but its task off', async () => {
    const { root, idle } = await mountConsole({
      scope: 'admin',
      lifecycle: { ...feature, enabled: false },
    });
    await idle();
    expect(root.querySelector('[data-main] .dc-dashboard')).to.not.equal(null);
    expect(section(root)).to.equal(null);
    expect(root.querySelector('[data-upcoming]')).to.equal(null);
  });

  it('should list what will be disabled, then deleted, by date, each name leading to its card', async () => {
    const { root } = await overview();
    const shown = section(root);
    expect(shown?.querySelector('h2')?.textContent).to.equal('Upcoming');
    expect(lists(root)).to.deep.equal([
      [
        'To be disabled (2)',
        [
          ['Carol Nguyen', said(inDays(3))],
          ['Alice Moreau', said(inDays(10))],
        ],
      ],
      ['To be deleted (1)', [['Carol Nguyen', said(inDays(20))]]],
    ]);
    expect(
      Array.from(shown?.querySelectorAll('tbody a') ?? []).map(link =>
        link.getAttribute('href')
      )
    ).to.deep.equal(['#/users/carol', '#/users/alice', '#/users/carol']);
    // Above what the caller manages, below what waits in transit.
    const headings = Array.from(root.querySelectorAll('[data-main] h2')).map(
      heading => heading.textContent
    );
    expect(headings.indexOf('Upcoming')).to.be.lessThan(
      headings.indexOf('What you can manage')
    );
  });

  it('should say when nothing is scheduled', async () => {
    const { root } = await overview({ upcoming: [] });
    expect(
      section(root)?.querySelector('[data-upcoming-empty]')?.textContent
    ).to.equal('Nothing is scheduled in your branches');
    expect(lists(root)).to.deep.equal([]);
  });

  it('should say an answer cut short, as the other lists do', async () => {
    const { root } = await overview({
      upcoming: upcoming.slice(0, 1),
      truncated: true,
    });
    expect(lists(root).map(([heading]) => heading)).to.deep.equal([
      'To be disabled (1+)',
    ]);
    expect(section(root)?.textContent).to.include(
      'The server lists 1 accounts at most: some scheduled actions are not shown.'
    );
  });

  it('should say the section could not be read, and nothing else breaks', async () => {
    // ldap-rest answers 503 without an authorization plugin filtering searches.
    const { root } = await overview(503);
    expect(
      section(root)?.querySelector('[data-upcoming-failed]')?.textContent
    ).to.equal('The scheduled disables and deletions could not be read.');
    expect(root.querySelector('[data-toast].dc-toast-error')).to.satisfy(
      (element: HTMLElement | null) => !element || element.hidden
    );
    expect(root.querySelector('[data-main]')?.textContent).to.include(
      'What you can manage'
    );
  });

  it('should offer Postpone… and Cancel on the accounts the caller writes only', async () => {
    const { root } = await overview(
      { upcoming: [...upcoming] },
      { scope: 'eric.dubois' }
    );
    // Carol is Engineering's; alice, Sales', is not. Nothing was read for it:
    // nock fails any request it was not told of.
    expect(buttons(root)).to.deep.equal([
      'Postpone the disable of Carol Nguyen',
      'Cancel the disable of Carol Nguyen',
      'Postpone the deletion of Carol Nguyen',
      'Cancel the deletion of Carol Nguyen',
    ]);
    // Shown and visible: the label is within the name.
    expect(
      Array.from(section(root)?.querySelectorAll('tbody button') ?? []).map(
        button => button.textContent
      )
    ).to.deep.equal(['Postpone…', 'Cancel', 'Postpone…', 'Cancel']);
  });

  it('should offer nothing on a listing without the organization, the name leading to the card', async () => {
    // ldap-rest 2.10.0: whether the caller writes the account is not known
    // without reading it, which the list does not do for each row.
    for (const scope of ['admin', 'eric.dubois'] as const) {
      const { root, unmount } = await overview(
        { upcoming: unlinked },
        { scope }
      );
      expect(
        lists(root).map(([heading]) => heading),
        scope
      ).to.deep.equal(['To be disabled (2)', 'To be deleted (1)']);
      expect(buttons(root), scope).to.deep.equal([]);
      expect(section(root)?.querySelector('th:nth-child(3)'), scope).to.equal(
        null
      );
      expect(
        section(root)?.querySelector('tbody a')?.getAttribute('href')
      ).to.equal('#/users/carol');
      unmount();
    }
  });

  it('should offer an entry in the transit branch to the global administrator only', async () => {
    // linagora/ldap-rest#909 carries the organization link: here, the
    // transit branch, which a local administrator does not write.
    const handed: UpcomingEntry = {
      dn: `uid=bob,${users}`,
      id: 'bob',
      entity: 'user',
      displayName: 'Bob Stone',
      deletionDate: inDays(5),
      twakeDepartmentLink: `ou=Transit,${top}`,
    };
    for (const scope of ['sophie.martin', 'eric.dubois', 'admin'] as const) {
      const { root, unmount } = await overview(
        { upcoming: [handed] },
        { scope }
      );
      expect(buttons(root), scope).to.deep.equal(
        scope === 'admin'
          ? [
              'Postpone the deletion of Bob Stone',
              'Cancel the deletion of Bob Stone',
            ]
          : []
      );
      unmount();
    }
  });

  it('should order the dates by day, whichever way the server writes them', async () => {
    const mixed: UpcomingEntry[] = [
      {
        ...upcoming[0],
        id: 'late',
        displayName: 'Late',
        disableOn: '20261231000000Z',
      },
      {
        ...upcoming[0],
        id: 'soon',
        displayName: 'Soon',
        disableOn: '2026-12-20',
      },
      {
        ...upcoming[0],
        id: 'mid',
        displayName: 'Mid',
        disableOn: '20261225000000Z',
      },
    ];
    const { root } = await overview({ upcoming: mixed });
    expect(lists(root)[0][1].map(([name]) => name)).to.deep.equal([
      'Soon',
      'Mid',
      'Late',
    ]);
  });

  it('should offer nothing to a helpdesk or a reader, who change no date', async () => {
    /** Erin, in Human Resources, whose helpdesk is henry and a reader iris. */
    const erinDue: UpcomingEntry = {
      dn: `uid=erin,${users}`,
      id: 'erin',
      entity: 'user',
      displayName: 'Erin Walsh',
      deletionDate: inDays(5),
      twakeDepartmentLink: `ou=Human Resources,${top}`,
    };
    for (const scope of ['henry', 'iris'] as const) {
      const { root, unmount } = await overview(
        { upcoming: [erinDue] },
        { scope }
      );
      expect(lists(root)).to.deep.equal([
        ['To be deleted (1)', [['Erin Walsh', said(inDays(5))]]],
      ]);
      expect(buttons(root), scope).to.deep.equal([]);
      unmount();
    }
  });

  it('should move a date with Postpone…, from today onwards', async () => {
    const sent: unknown[] = [];
    const { root } = await overview(
      { upcoming: upcoming.slice(0, 1) },
      {
        answers: server => {
          server
            .put('/api/v1/ldap/users/alice', body => {
              sent.push(body);
              return true;
            })
            .reply(200, {});
        },
      }
    );
    click(root, '[data-postpone="0"]');
    const { title, body } = panelOf(root);
    expect(title.textContent).to.equal('Postpone the disable of Alice Moreau');
    const input = body.querySelector<HTMLInputElement>('#dc-upcoming-date');
    expect(input?.type).to.equal('date');
    expect(input?.value).to.equal(
      `${inDays(10).slice(0, 4)}-${inDays(10).slice(4, 6)}-${inDays(10).slice(6, 8)}`
    );

    type(input, '2020-01-15');
    click(body, 'button[type="submit"]');
    expect(body.querySelector('[data-error]')?.textContent).to.equal(
      'Expected a date not earlier than today'
    );
    expect(input?.getAttribute('aria-invalid')).to.equal('true');
    expect(sent).to.deep.equal([]);

    type(input, '2999-01-15');
    click(body, 'button[type="submit"]');
    await until(() => sent.length > 0 && toast(root) !== '');
    expect(sent).to.deep.equal([
      { replace: { twakeDisableDate: '29990115000000Z' } },
    ]);
    expect(toast(root)).to.equal(
      `Alice Moreau will be disabled on ${said('29990115000000Z')}`
    );
  });

  it('should take a date off the account with Cancel, asked nothing', async () => {
    const sent: unknown[] = [];
    const { root } = await overview(
      { upcoming: upcoming.slice(1) },
      {
        answers: server => {
          server
            .put('/api/v1/ldap/users/carol', body => {
              sent.push(body);
              return true;
            })
            .reply(200, {});
        },
      }
    );
    // Carol's deletion: the second date of the lists.
    click(root, '[data-unschedule="1"]');
    await until(() => sent.length > 0 && toast(root) !== '');
    expect(sent).to.deep.equal([{ delete: ['twakeDeletionDate'] }]);
    expect(toast(root)).to.equal('Carol Nguyen will no longer be deleted');
  });

  it('should say a refused write, and leave the dates as they were', async () => {
    const { root } = await overview(
      { upcoming: upcoming.slice(0, 1) },
      {
        answers: server => {
          server
            .put('/api/v1/ldap/users/alice')
            .reply(403, { error: 'You do not administer Sales' });
        },
      }
    );
    click(root, '[data-unschedule="0"]');
    await until(() => toast(root) !== '');
    // In the console's words for a refusal, as an error.
    expect(root.querySelector('[data-toast].dc-toast-error')).to.not.equal(
      null
    );
    expect(lists(root)[0][1]).to.deep.equal([
      ['Alice Moreau', said(inDays(10))],
    ]);
  });
});
