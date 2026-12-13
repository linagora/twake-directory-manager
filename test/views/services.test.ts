/**
 * _Services_ on an account's card, mounted (src/console/services.ts,
 * src/components/ServicesSection.ts, #420): offered only by a server that
 * advertises `features.accountServices` and only on an account, folded and
 * read when opened, one row a service, _Set up again_ for whoever writes the
 * account.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import type nock from 'nock';

import type {
  AccountServicesFeature,
  ServiceStatus,
} from '../../src/api/accountServices';
import type { Entry } from '../../src/types';
import { click, gate, until } from '../support/act';
import {
  mountConsole,
  settled,
  type Mounted,
  type MountOptions,
} from '../support/mount';

const FIXTURES = join(__dirname, '..', 'fixtures');
const alice = (
  JSON.parse(
    readFileSync(join(FIXTURES, 'contract/users-alice.json'), 'utf8')
  ) as { body: Entry }
).body;
/** Alice in Human Resources, where Iris is a reader (#424). */
const inHumanResources = (): Entry => ({
  ...alice,
  twakeDepartmentLink: 'ou=Human Resources,ou=organization,dc=example,dc=com',
  twakeDepartmentPath: 'Human Resources',
});

/** What a server with the three integrations says. */
const feature: AccountServicesFeature = {
  enabled: true,
  services: ['mail', 'calendar', 'workplace'],
  endpoints: {
    list: '/api/v1/users/:id/services',
    setup: '/api/v1/users/:id/services/:service/setup',
  },
};

const list = '/api/v1/users/alice/services';

type Answer = [number, unknown];

/**
 * A console on Alice's card, on a server telling her services: the list
 * read answers with the answers given, in order, the last one again once
 * they run out. `reads` counts the reads of the list.
 */
async function mount(
  answers: Answer[],
  options: MountOptions = {}
): Promise<Mounted & { reads: () => number }> {
  let reads = 0;
  const mounted = await mountConsole({
    hash: 'users/alice',
    account: alice,
    accountServices: feature,
    ...options,
    answers: server => {
      server.get(list).reply(() => {
        reads += 1;
        return (answers.length > 1 ? answers.shift() : answers[0]) as Answer;
      });
      options.answers?.(server);
    },
  });
  await settled(mounted.root);
  return { ...mounted, reads: () => reads };
}

/** The section's fold, none when the card has no section. */
const fold = (root: HTMLElement): HTMLDetailsElement | null =>
  root.querySelector<HTMLDetailsElement>('[data-main] [data-services]');

/** Open the section, and wait for what it says once read. */
async function open(root: HTMLElement): Promise<HTMLDetailsElement> {
  const section = fold(root);
  if (!section) throw new Error('no Services section');
  section.open = true;
  await until(
    () =>
      !!section.querySelector('[data-service], [data-services-failure]') ||
      /server sets up no/.test(section.textContent ?? '')
  );
  return section;
}

/** Each row: the service, its state, and what follows them, as read. */
const rows = (root: HTMLElement): string[][] =>
  Array.from(root.querySelectorAll('[data-services] [data-service]')).map(row =>
    [
      row.querySelector('.dc-services-name')?.textContent ?? '',
      row.querySelector('[data-service-state]')?.textContent ?? '',
      row.querySelector('[data-service-url]')?.textContent ?? '',
      row.querySelector('[data-service-message]')?.textContent ?? '',
      row.querySelector('[data-service-setup]')?.textContent ?? '',
    ].map(text => text.trim())
  );

/** The row of one service. */
const row = (root: HTMLElement, service: string): HTMLElement =>
  root.querySelector(
    `[data-services] [data-service="${service}"]`
  ) as HTMLElement;

/** The toast's message, or nothing while it is hidden. */
const toast = (root: HTMLElement): string => {
  const element = root.querySelector<HTMLElement>('[data-toast]');
  return element && !element.hidden ? (element.textContent ?? '') : '';
};

const statuses: ServiceStatus[] = [
  { service: 'mail', state: 'ready' },
  { service: 'calendar', state: 'missing' },
  {
    service: 'workplace',
    state: 'error',
    message: 'workplace did not answer within 5000 ms',
  },
];

describe('views/services (#420)', () => {
  it('should leave the section out where the server does not advertise it', async () => {
    const { root } = await mountConsole({
      hash: 'users/alice',
      account: alice,
    });
    expect(root.querySelector('[data-main] [data-detail] h2')).to.not.equal(
      null
    );
    expect(fold(root)).to.equal(null);
  });

  it('should leave it out of a server that advertises no list route', async () => {
    const { root } = await mount([[200, statuses]], {
      accountServices: { ...feature, endpoints: {} },
    });
    expect(root.querySelector('[data-main] [data-detail] h2')).to.not.equal(
      null
    );
    expect(fold(root)).to.equal(null);
  });

  it('should show each service, folded, read when opened', async () => {
    const { root, reads } = await mount([[200, statuses]]);
    expect(fold(root)?.open).to.equal(false);
    expect(fold(root)?.querySelector('summary')?.textContent).to.equal(
      'Services'
    );
    expect(reads()).to.equal(0);
    await open(root);
    expect(reads()).to.equal(1);
    expect(rows(root)).to.deep.equal([
      ['Mail', 'Ready', '', '', ''],
      ['Calendar', 'Not set up', '', '', 'Set up again'],
      [
        'Workplace',
        'Error',
        '',
        'workplace did not answer within 5000 ms',
        'Set up again',
      ],
    ]);
    expect(
      row(root, 'calendar')
        .querySelector('[data-service-setup]')
        ?.getAttribute('aria-label')
    ).to.equal('Set up again: Calendar');
  });

  it('should name a service being set up, and say when there is none', async () => {
    const { root } = await mount([
      [200, [{ service: 'mail', state: 'pending' }]],
    ]);
    await open(root);
    expect(rows(root)).to.deep.equal([
      ['Mail', 'Being set up', '', '', 'Set up again'],
    ]);
    const none = await mount([[200, []]]);
    const section = await open(none.root);
    expect(section.textContent).to.include(
      'The server sets up no service for this account.'
    );
  });

  it('should link the instance only at an http(s) address, in a new tab', async () => {
    const { root } = await mount([
      [
        200,
        [
          {
            service: 'workplace',
            state: 'ready',
            url: 'https://alice.example.org',
          },
          { service: 'calendar', state: 'ready', url: 'javascript:alert(1)' },
        ],
      ],
    ]);
    await open(root);
    const link = row(root, 'workplace').querySelector('a[data-service-url]');
    expect(link?.getAttribute('href')).to.equal('https://alice.example.org');
    expect(link?.getAttribute('target')).to.equal('_blank');
    expect(link?.getAttribute('rel')).to.equal('noopener');
    const calendar = row(root, 'calendar');
    expect(calendar.querySelector('a')).to.equal(null);
    expect(calendar.querySelector('[data-service-url]')?.textContent).to.equal(
      'javascript:alert(1)'
    );
  });

  it('should set a service up again for whoever writes the account', async () => {
    const held = gate();
    let setups = 0;
    const { root } = await mount([[200, statuses]], {
      answers: (server: nock.Scope) => {
        server
          .post('/api/v1/users/alice/services/calendar/setup')
          .reply(async () => {
            setups += 1;
            await held.opened;
            return [200, { service: 'calendar', state: 'ready' }];
          });
      },
    });
    await open(root);
    click(row(root, 'calendar'), '[data-service-setup]');
    const button = row(root, 'calendar').querySelector(
      '[data-service-setup]'
    ) as HTMLButtonElement;
    expect(button.getAttribute('aria-disabled')).to.equal('true');
    expect(button.getAttribute('aria-busy')).to.equal('true');
    expect(button.disabled).to.equal(false);
    // Inert meanwhile: a second click sends nothing
    button.click();
    await until(() => setups === 1);
    held.open();
    await until(() => toast(root) !== '');
    expect(setups).to.equal(1);
    expect(toast(root)).to.equal('Calendar was set up again: Ready.');
    expect(rows(root)[1]).to.deep.equal(['Calendar', 'Ready', '', '', '']);
    // The button gone, the focus on the row
    expect(document.activeElement).to.equal(row(root, 'calendar'));
  });

  it('should leave the focus where it went while the setup ran', async () => {
    const held = gate();
    const { root } = await mount([[200, statuses]], {
      answers: (server: nock.Scope) => {
        server
          .post('/api/v1/users/alice/services/calendar/setup')
          .reply(async () => {
            await held.opened;
            return [200, { service: 'calendar', state: 'missing' }];
          });
      },
    });
    await open(root);
    click(row(root, 'calendar'), '[data-service-setup]');
    // The reader goes on elsewhere, to Edit, which opens a panel
    const edit = root.querySelector<HTMLElement>('[data-main] [data-edit]');
    edit?.focus();
    expect(document.activeElement).to.equal(edit);
    held.open();
    await until(() => toast(root) !== '');
    expect(toast(root)).to.equal('Calendar was set up again: Not set up.');
    expect(document.activeElement).to.equal(edit);
  });

  it('should say a setup the service failed, with its reason', async () => {
    const { root } = await mount([[200, statuses]], {
      answers: (server: nock.Scope) => {
        server.post('/api/v1/users/alice/services/workplace/setup').reply(200, {
          service: 'workplace',
          state: 'error',
          message: 'The provider refused the instance',
        });
      },
    });
    await open(root);
    click(row(root, 'workplace'), '[data-service-setup]');
    await until(() => toast(root) !== '');
    expect(toast(root)).to.equal(
      'Workplace could not be set up (The provider refused the instance)'
    );
    expect(rows(root)[2]).to.deep.equal([
      'Workplace',
      'Error',
      '',
      'The provider refused the instance',
      'Set up again',
    ]);
  });

  for (const [status, error, said] of [
    [403, 'Forbidden', 'You may not set up this account’s services.'],
    // The server's words: it answers 400 for an account not meant to have
    // the service, and for a name it does not know
    [
      400,
      'alice gets no calendar',
      'Calendar could not be set up (alice gets no calendar)',
    ],
    [
      404,
      'No account alice',
      'Calendar could not be set up: the server finds no such account, or no longer offers this service.',
    ],
    [502, 'Bad gateway', 'Calendar could not be set up (Bad gateway)'],
  ] as const)
    it(`should say a setup the server refused with a ${status}, the row as it was`, async () => {
      const { root } = await mount([[200, statuses]], {
        answers: (server: nock.Scope) => {
          server
            .post('/api/v1/users/alice/services/calendar/setup')
            .reply(status, { error });
        },
      });
      await open(root);
      click(row(root, 'calendar'), '[data-service-setup]');
      await until(() => toast(root) !== '');
      expect(toast(root)).to.equal(said);
      expect(rows(root)[1]).to.deep.equal([
        'Calendar',
        'Not set up',
        '',
        '',
        'Set up again',
      ]);
      const button = row(root, 'calendar').querySelector(
        '[data-service-setup]'
      );
      expect(button?.hasAttribute('aria-disabled')).to.equal(false);
      expect(button?.hasAttribute('aria-busy')).to.equal(false);
    });

  it('should offer a reader of the account no setup', async () => {
    // Iris, a reader of Human Resources, as recorded
    const { root } = await mount([[200, statuses]], {
      scope: 'iris',
      account: inHumanResources(),
    });
    await open(root);
    expect(rows(root).map(cells => cells.slice(0, 2))).to.deep.equal([
      ['Mail', 'Ready'],
      ['Calendar', 'Not set up'],
      ['Workplace', 'Error'],
    ]);
    expect(root.querySelector('[data-service-setup]')).to.equal(null);
  });

  it('should offer no setup where the server advertises no setup route', async () => {
    const { root } = await mount([[200, statuses]], {
      accountServices: {
        ...feature,
        endpoints: { list: feature.endpoints?.list },
      },
    });
    await open(root);
    expect(rows(root)).to.have.length(3);
    expect(root.querySelector('[data-service-setup]')).to.equal(null);
  });

  it('should say a failed read in the section, the card drawn, and read again when reopened', async () => {
    const { root, reads } = await mount([
      [500, { error: 'James is down' }],
      [200, statuses],
    ]);
    const section = await open(root);
    expect(
      section.querySelector('[data-services-failure].dc-error-block')
        ?.textContent
    ).to.equal('The services could not be read (James is down)');
    expect(root.querySelector('[data-main] [data-detail] h2')).to.not.equal(
      null
    );
    section.open = false;
    await new Promise(resolve => setTimeout(resolve, 0));
    section.open = true;
    await until(() => rows(root).length === 3);
    expect(reads()).to.equal(2);
  });

  for (const [status, said] of [
    [403, 'You may not see this account’s services.'],
    [
      404,
      'The server finds no such account: it may have been renamed or deleted meanwhile.',
    ],
  ] as const)
    it(`should say a read refused with a ${status}`, async () => {
      const { root } = await mount([[status, { error: 'No account alice' }]]);
      const section = await open(root);
      expect(
        section.querySelector('[data-services-failure]')?.textContent
      ).to.equal(said);
    });

  it('should leave it out of reference data and of groups', async () => {
    const position = await mount([[200, statuses]], {
      hash: 'positions/Administrator',
      answers: (server: nock.Scope) => {
        server.get('/api/v1/ldap/positions/Administrator').reply(200, {
          dn: 'cn=Administrator,ou=positions,dc=example,dc=com',
          cn: 'Administrator',
        });
      },
    });
    await until(
      () =>
        !!position.root.querySelector(
          '[data-main] [data-detail] .dc-detail-title'
        )
    );
    expect(fold(position.root)).to.equal(null);
    const group = await mount([[200, statuses]], {
      hash: 'groups/staff',
      answers: (server: nock.Scope) => {
        server.get('/api/v1/ldap/groups/staff').reply(200, {
          dn: 'cn=staff,ou=groups,dc=example,dc=com',
          cn: 'staff',
          member: [],
        });
      },
    });
    await until(
      () =>
        !!group.root.querySelector('[data-main] [data-detail] .dc-detail-title')
    );
    expect(fold(group.root)).to.equal(null);
  });
});
