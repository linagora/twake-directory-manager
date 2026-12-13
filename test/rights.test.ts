import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import nock from 'nock';

import { ConsoleApiClient } from '../src/api/ConsoleApiClient';
import { TransitService } from '../src/console/transit';
import type { TransitDeps } from '../src/console/transit';
import { Rights } from '../src/rights';
import type {
  AttachedEntries,
  EntityDescriptor,
  Entry,
  Scope,
} from '../src/types';

/**
 * The rights of each QA persona, read from the scope the real server
 * described: `test/fixtures/scopes/<uid>.json` and `test/fixtures/config.json`
 * are what ldap-rest answered in the QA stack, recorded by
 * `e2e/tests/record-scopes.spec.ts` (`RECORD_SCOPES=1`). The expectations are
 * the admin guide's (docs/admin-guide/scope.rst): a global administrator on
 * the root, local administrators on Sales (Sophie) and Engineering (Eric),
 * accounts administering nothing (Alice, Grace), the helpdesk (Henry) and a
 * reader (Iris) of Human Resources (#424), and a Transit branch every
 * administrator hands entries over through.
 */
const FIXTURES = join(__dirname, 'fixtures');
const read = <T>(file: string): T =>
  JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as T;

const ROOT = 'ou=organization,dc=example,dc=com';
const SALES = `ou=Sales,${ROOT}`;
const FRANCE = `ou=France,${SALES}`;
const ENGINEERING = `ou=Engineering,${ROOT}`;
const BACKEND = `ou=Backend,${ENGINEERING}`;
const TRANSIT = `ou=Transit,${ROOT}`;
const HUMAN_RESOURCES = `ou=Human Resources,${ROOT}`;

describe('Rights, from the scopes the QA server describes', () => {
  const baseUrl = 'http://rights.test';
  let entities: EntityDescriptor[];
  let users: EntityDescriptor;
  let groups: EntityDescriptor;
  let organizations: EntityDescriptor;
  let domains: EntityDescriptor;
  let positions: EntityDescriptor;

  before(async () => {
    nock(baseUrl).get('/api/v1/config').reply(200, read('config.json'));
    entities = await new ConsoleApiClient(baseUrl).discover();
    const named = (key: string): EntityDescriptor => {
      const found = entities.find(entity => entity.key === key);
      if (!found) throw new Error(`no entity ${key} in config.json`);
      return found;
    };
    users = named('users');
    groups = named('groups');
    organizations = named('organizations');
    domains = named('domains');
    positions = named('positions');
  });
  after(() => nock.cleanAll());

  /** The persona's rights; the policies as asking for them would answer. */
  const of = (uid: string, policiesReadable = false): Rights =>
    new Rights(read<Scope>(`scopes/${uid}.json`), null, policiesReadable);
  /** An account attached to an organization. */
  const person = (uid: string, organization: string): Entry => ({
    dn: `uid=${uid},ou=users,dc=example,dc=com`,
    [users.organizationLink as string]: organization,
  });

  it('should give the global administrator the whole tree, the transit branch included', () => {
    const admin = of('admin', true);
    expect(admin.restricted).to.equal(true);
    expect(admin.administersNothing()).to.equal(false);
    expect(admin.canWrite()).to.equal(true);
    expect(admin.canDelete()).to.equal(true);
    expect(admin.canCreate(users)).to.equal(true);
    expect(admin.canCreate(organizations)).to.equal(true);
    // Allowed at the root: no parent to pick.
    expect(admin.creationParents(organizations)).to.deep.equal([]);
    expect(admin.organizationRights(SALES)).to.deep.equal({
      write: true,
      delete: true,
    });
    expect(admin.organizationRights(BACKEND)).to.deep.equal({
      write: true,
      delete: true,
    });
    // Written from above: the transit branch is theirs to change.
    expect(admin.organizationRights(TRANSIT)).to.deep.equal({
      write: true,
      delete: true,
    });
    // The top of the tree is nobody's to change from the console.
    expect(admin.organizationRights(ROOT)).to.deep.equal({
      write: false,
      delete: false,
    });
    expect(admin.createsUnder(SALES)).to.equal(true);
    // Written from above, the transit branch could be grown; the card's
    // `createsHere` is what keeps a creation out of it (entries are handed
    // over into it, not created there).
    expect(admin.createsUnder(TRANSIT)).to.equal(true);
    expect(admin.writes(users, person('x', FRANCE))).to.equal(true);
    expect(admin.writes(users, person('x', TRANSIT))).to.equal(true);
    expect(admin.deletes(users, person('x', FRANCE))).to.equal(true);
    expect(admin.deletes(users, person('x', TRANSIT))).to.equal(true);
    expect(admin.transitOf(users, person('x', TRANSIT))).to.deep.equal({
      inTransit: true,
      claim: true,
      handOver: false,
      rights: { write: true, delete: true },
    });
    expect(admin.transitOf(users, person('x', FRANCE)).handOver).to.equal(true);
    expect(admin.claimRoots().map(root => root.dn)).to.deep.equal([ROOT]);
    expect(admin.transit).to.equal(TRANSIT);
    expect(admin.user).to.equal('uid=admin,ou=users,dc=example,dc=com');
    // Appointed on the root, they link any mail domain.
    expect(admin.inheritsDomains(organizations)).to.equal(false);
    // Mail domains are a global write branch; the other reference data is
    // read only, for everyone.
    expect(admin.changesReference(domains)).to.equal(true);
    expect(admin.readsReferenceOnly(domains)).to.equal(false);
    expect(admin.changesReference(positions)).to.equal(false);
    expect(admin.readsReferenceOnly(positions)).to.equal(true);
    expect(admin.policiesTold).to.equal(true);
    expect(admin.readsWhole(BACKEND)).to.equal(true);
    expect(admin.administersExactly(ROOT)).to.equal(true);
    expect(admin.administersExactly(SALES)).to.equal(false);
    expect(admin.summary.kind).to.equal('branches');
  });

  for (const [uid, own, child, other] of [
    ['sophie.martin', SALES, FRANCE, ENGINEERING],
    ['eric.dubois', ENGINEERING, BACKEND, SALES],
  ] as const) {
    it(`should keep ${uid} to their organization, judged by its parent`, () => {
      const local = of(uid);
      expect(local.administersNothing()).to.equal(false);
      expect(local.canWrite()).to.equal(true);
      expect(local.canDelete()).to.equal(true);
      expect(local.canCreate(users)).to.equal(true);
      // Not at the root, but under their own organization.
      expect(local.canCreate(organizations)).to.equal(true);
      expect(local.creationParents(organizations).map(p => p.dn)).to.deep.equal(
        [own]
      );
      expect(local.createsUnder(child)).to.equal(true);
      expect(local.createsUnder(other)).to.equal(false);
      expect(local.createsUnder(TRANSIT)).to.equal(false);
      // Their organization is judged by its parent, which is not theirs;
      // what it holds is theirs to change and delete.
      expect(local.organizationRights(own)).to.deep.equal({
        write: false,
        delete: false,
      });
      expect(local.organizationRights(child)).to.deep.equal({
        write: true,
        delete: true,
      });
      expect(local.organizationRights(other)).to.deep.equal({
        write: false,
        delete: false,
      });
      expect(local.organizationRights(TRANSIT)).to.deep.equal({
        write: false,
        delete: false,
      });
      expect(local.administersExactly(own)).to.equal(true);
      expect(local.administersExactly(child)).to.equal(false);
      expect(local.writes(users, person('x', child))).to.equal(true);
      expect(local.writes(users, person('x', other))).to.equal(false);
      expect(local.deletes(users, person('x', child))).to.equal(true);
      expect(local.deletes(users, person('x', other))).to.equal(false);
      // An entry in transit can be claimed, and changed by nobody local.
      expect(local.transitOf(users, person('x', TRANSIT))).to.deep.equal({
        inTransit: true,
        claim: true,
        handOver: false,
        rights: { write: false, delete: false },
      });
      expect(local.writes(users, person('x', TRANSIT))).to.equal(false);
      expect(local.deletes(users, person('x', TRANSIT))).to.equal(false);
      // Their own entries can be handed over, not another's.
      expect(local.transitOf(users, person('x', child)).handOver).to.equal(
        true
      );
      expect(local.transitOf(users, person('x', other)).handOver).to.equal(
        false
      );
      expect(local.claimRoots().map(root => root.dn)).to.deep.equal([own]);
      // Domains come from above; reference data is read only; no policies.
      expect(local.inheritsDomains(organizations)).to.equal(true);
      expect(local.changesReference(domains)).to.equal(false);
      expect(local.readsReferenceOnly(domains)).to.equal(true);
      expect(local.policiesTold).to.equal(false);
      expect(local.readsWhole(child)).to.equal(true);
      expect(local.readsWhole(TRANSIT)).to.equal(true);
      expect(local.readsWhole(other)).to.equal(false);
    });
  }

  for (const uid of ['alice', 'grace']) {
    it(`should offer ${uid}, who administers nothing, nothing`, () => {
      const none = of(uid);
      expect(none.administersNothing()).to.equal(true);
      expect(none.canWrite()).to.equal(false);
      expect(none.canDelete()).to.equal(false);
      expect(none.canCreate(users)).to.equal(false);
      expect(none.canCreate(organizations)).to.equal(false);
      expect(none.organizationRights(SALES)).to.deep.equal({
        write: false,
        delete: false,
      });
      expect(none.writes(users, person('x', FRANCE))).to.equal(false);
      expect(none.deletes(users, person('x', FRANCE))).to.equal(false);
      expect(none.transitOf(users, person('x', TRANSIT)).claim).to.equal(false);
      expect(none.claimRoots()).to.deep.equal([]);
      expect(none.changesReference(domains)).to.equal(false);
      expect(none.summary.kind).to.equal('nothing');
    });
  }

  it('should judge a deletion on the entry itself, and reference data by deleting anywhere', () => {
    const admin = of('admin');
    const position = { dn: 'cn=x,ou=positions,dc=example,dc=com' };
    // Reference data hangs outside the tree: the scope says nothing of the
    // branch holding it, so deleting anywhere is what is asked.
    expect(admin.deletes(positions, position)).to.equal(true);
    expect(of('sophie.martin').deletes(positions, position)).to.equal(true);
    // An account with no organization link is judged on its parent, which
    // the global administrator's branch does not hold.
    expect(
      admin.deletes(users, { dn: 'uid=x,ou=users,dc=example,dc=com' })
    ).to.equal(false);
    // Without a transit branch, the link or the parent is taken.
    const base = read<Scope>('scopes/sophie.martin.json');
    const noTransit = new Rights(
      {
        ...base,
        transit: null,
        branches: [
          ...base.branches,
          { dn: 'ou=users,dc=example,dc=com', delete: true },
        ],
      },
      null,
      false
    );
    expect(
      noTransit.deletes(users, { dn: 'uid=x,ou=users,dc=example,dc=com' })
    ).to.equal(true);
  });

  it('should make the helpdesk of a branch help its accounts, and nothing more (#424)', () => {
    // Henry, the helpdesk of Human Resources, as the server reports him:
    // read, no write, the role `helpdesk`.
    const henry = of('henry');
    const erin = person('erin', HUMAN_RESOURCES);
    expect(henry.administersNothing()).to.equal(false);
    expect(henry.helps(users, erin)).to.equal(true);
    expect(henry.writes(users, erin)).to.equal(false);
    expect(henry.deletes(users, erin)).to.equal(false);
    expect(henry.canWrite()).to.equal(false);
    expect(henry.canDelete()).to.equal(false);
    expect(henry.canCreate(users)).to.equal(false);
    expect(henry.canCreate(organizations)).to.equal(false);
    expect(henry.organizationRights(HUMAN_RESOURCES)).to.deep.equal({
      write: false,
      delete: false,
    });
    // His own account, which the server refuses him; elsewhere, in transit,
    // or on what is no account: no help
    expect(henry.helps(users, person('henry', HUMAN_RESOURCES))).to.equal(
      false
    );
    expect(henry.helps(users, person('alice', FRANCE))).to.equal(false);
    expect(henry.helps(users, person('grace', TRANSIT))).to.equal(false);
    expect(
      henry.helps(groups, {
        dn: 'cn=team,ou=groups,dc=example,dc=com',
        [groups.organizationLink as string]: HUMAN_RESOURCES,
      })
    ).to.equal(false);
  });

  it('should let a reader read a branch, and help and write nothing (#424)', () => {
    // Iris, a reader of Human Resources, as the server reports her
    const iris = of('iris');
    const erin = person('erin', HUMAN_RESOURCES);
    expect(iris.administersNothing()).to.equal(false);
    expect(iris.readsWhole(HUMAN_RESOURCES)).to.equal(true);
    expect(iris.readsWhole(SALES)).to.equal(false);
    expect(iris.helps(users, erin)).to.equal(false);
    expect(iris.writes(users, erin)).to.equal(false);
    expect(iris.deletes(users, erin)).to.equal(false);
    expect(iris.canWrite()).to.equal(false);
    expect(iris.canDelete()).to.equal(false);
    expect(iris.canCreate(users)).to.equal(false);
  });

  it('should let move a selection only who writes the entries, a helpdesk and a reader nothing (#417)', () => {
    const team = (cn: string, organization: string): Entry => ({
      dn: `cn=${cn},ou=groups,dc=example,dc=com`,
      [groups.organizationLink as string]: organization,
    });
    // The global administrator moves accounts and groups anywhere, but
    // not what waits in transit, which he writes from above yet claims:
    // Claim… carries whom it is for and the note (#421).
    const admin = of('admin');
    expect(admin.movesSelection(users)).to.equal(true);
    expect(admin.movesSelection(groups)).to.equal(true);
    expect(admin.moves(users, person('carol', FRANCE))).to.equal(true);
    expect(admin.writes(users, person('dave', TRANSIT))).to.equal(true);
    expect(admin.moves(users, person('dave', TRANSIT))).to.equal(false);
    expect(admin.moves(groups, team('old', TRANSIT))).to.equal(false);
    expect(admin.moves(groups, team('team', HUMAN_RESOURCES))).to.equal(true);
    // Organizations are moved in the tree, reference data hangs from none.
    expect(admin.movesSelection(organizations)).to.equal(false);
    expect(admin.movesSelection(positions)).to.equal(false);
    // An entry not read whole names no DN to move.
    expect(
      admin.moves(users, {
        [users.organizationLink as string]: FRANCE,
      })
    ).to.equal(false);

    // Sophie, of Sales: the entries of her branches only.
    const sophie = of('sophie.martin');
    expect(sophie.movesSelection(users)).to.equal(true);
    expect(sophie.moves(users, person('carol', SALES))).to.equal(true);
    expect(sophie.moves(users, person('carol', FRANCE))).to.equal(true);
    expect(sophie.moves(groups, team('sales', FRANCE))).to.equal(true);
    expect(sophie.moves(users, person('eric', ENGINEERING))).to.equal(false);
    expect(sophie.moves(users, person('erin', HUMAN_RESOURCES))).to.equal(
      false
    );
    // In transit, an entry is claimed first.
    expect(sophie.moves(users, person('dave', TRANSIT))).to.equal(false);
    // What she may move into: her branch, which the walk opens.
    expect(sophie.claimRoots().map(root => root.dn)).to.deep.equal([SALES]);

    // The helpdesk and the reader of Human Resources write nothing there.
    for (const uid of ['henry', 'iris']) {
      const rights = of(uid);
      expect(rights.movesSelection(users), uid).to.equal(false);
      expect(rights.movesSelection(groups), uid).to.equal(false);
      expect(
        rights.moves(users, person('erin', HUMAN_RESOURCES)),
        uid
      ).to.equal(false);
      expect(rights.moves(groups, team('hr', HUMAN_RESOURCES)), uid).to.equal(
        false
      );
    }
  });

  it('should let rename an account or a group whoever may edit and delete it, where the server renames (#410)', () => {
    const team = (cn: string, organization: string): Entry => ({
      dn: `cn=${cn},ou=groups,dc=example,dc=com`,
      [groups.organizationLink as string]: organization,
    });
    // The recorded server publishes the rename of users and groups.
    expect(users.renames).to.equal(true);
    expect(groups.renames).to.equal(true);
    const admin = of('admin');
    expect(admin.renames(users, person('carol', FRANCE))).to.equal(true);
    expect(admin.renames(groups, team('sales', FRANCE))).to.equal(true);
    // Reference data is kept outside the console, organizations not renamed.
    expect(
      admin.renames(positions, {
        dn: 'cn=Engineer,ou=positions,dc=example,dc=com',
      })
    ).to.equal(false);
    expect(admin.renames(organizations, { dn: SALES })).to.equal(false);
    // An entry not read whole names no DN to rename.
    expect(
      admin.renames(users, { [users.organizationLink as string]: FRANCE })
    ).to.equal(false);
    // A server that publishes no rename gets none offered.
    expect(
      admin.renames({ ...users, renames: false }, person('carol', FRANCE))
    ).to.equal(false);

    const sophie = of('sophie.martin');
    expect(sophie.renames(users, person('carol', FRANCE))).to.equal(true);
    expect(sophie.renames(groups, team('sales', SALES))).to.equal(true);
    expect(sophie.renames(users, person('eric', ENGINEERING))).to.equal(false);
    // In transit, an entry is claimed first.
    expect(sophie.renames(users, person('dave', TRANSIT))).to.equal(false);
    // A delegated group's administrator manages its members, not its name.
    expect(sophie.renames(groups, team('all-staff', HUMAN_RESOURCES))).to.equal(
      false
    );
    // The helpdesk and the reader of Human Resources change no name.
    for (const uid of ['henry', 'iris'])
      expect(
        of(uid).renames(users, person('erin', HUMAN_RESOURCES)),
        uid
      ).to.equal(false);
    // ldap-rest judges a rename as a delete where the entry stands: writing
    // Sales without deleting there renames nothing.
    const recorded = read<Scope>('scopes/sophie.martin.json');
    const writer = new Rights(
      {
        ...recorded,
        branches: recorded.branches.map(branch => ({
          ...branch,
          delete: false,
        })),
      },
      null,
      false
    );
    expect(writer.writes(users, person('carol', FRANCE))).to.equal(true);
    expect(writer.renames(users, person('carol', FRANCE))).to.equal(false);
    expect(writer.renames(groups, team('sales', SALES))).to.equal(false);
    // Nor one's own account, which the session names by its DN.
    expect(admin.renames(users, person('admin', SALES))).to.equal(false);
    expect(sophie.renames(users, person('sophie.martin', SALES))).to.equal(
      false
    );
  });

  it('should let move an organization where Delete is offered, never the top nor the transit branch (#410)', () => {
    const admin = of('admin');
    expect(admin.movesOrganization(SALES, ROOT)).to.equal(true);
    expect(admin.movesOrganization(FRANCE, ROOT)).to.equal(true);
    expect(admin.movesOrganization(ROOT, ROOT)).to.equal(false);
    expect(admin.movesOrganization(TRANSIT, ROOT)).to.equal(false);
    expect(admin.movesOrganization(`ou=Box,${TRANSIT}`, ROOT)).to.equal(false);
    // Out of the tree, nothing moves.
    expect(
      admin.movesOrganization('ou=people,dc=example,dc=com', ROOT)
    ).to.equal(false);
    // Sophie moves what lies under Sales, not Sales itself: the server asks
    // for delete on the organization it leaves.
    const sophie = of('sophie.martin');
    expect(sophie.movesOrganization(FRANCE, ROOT)).to.equal(true);
    expect(sophie.movesOrganization(SALES, ROOT)).to.equal(false);
    expect(sophie.movesOrganization(BACKEND, ROOT)).to.equal(false);
    // Readers and the helpdesk move nothing.
    for (const uid of ['henry', 'iris'])
      expect(
        of(uid).movesOrganization(`ou=Payroll,${HUMAN_RESOURCES}`, ROOT),
        uid
      ).to.equal(false);
  });

  it('should judge the helpdesk on the narrowest branch holding the account (#424)', () => {
    // Combinations the QA stack does not seed, as the server reports them:
    // an administrator of Sales named helpdesk of France is `admin` there,
    // and a helpdesk of Sales administering France is `admin` of France.
    const base = read<Scope>('scopes/sophie.martin.json');
    const as = (branches: Scope['branches']): Rights =>
      new Rights({ ...base, branches }, null, false);
    const alice = person('alice', FRANCE);
    const above = as([
      { dn: SALES, read: true, write: true, delete: true, role: 'admin' },
      { dn: FRANCE, read: true, write: true, delete: true, role: 'admin' },
    ]);
    expect(above.helps(users, alice)).to.equal(false);
    expect(above.writes(users, alice)).to.equal(true);
    const below = as([
      { dn: SALES, read: true, write: false, delete: false, role: 'helpdesk' },
      { dn: FRANCE, read: true, write: true, delete: true, role: 'admin' },
    ]);
    expect(below.helps(users, alice)).to.equal(false);
    expect(below.writes(users, alice)).to.equal(true);
    expect(below.helps(users, person('bob', SALES))).to.equal(true);

    // A helpdesk of Sales named reader of France: the server lets that
    // helpdesk act on France's accounts it does not write, and reports France
    // `helpdesk` (linagora/ldap-rest#905). The console reads the role the
    // scope gives the narrowest branch, and no longer works it out from the
    // enclosing ones: a child reported `reader` is read only.
    const raised = as([
      { dn: SALES, read: true, write: false, delete: false, role: 'helpdesk' },
      { dn: FRANCE, read: true, write: false, delete: false, role: 'helpdesk' },
    ]);
    expect(raised.helps(users, alice)).to.equal(true);
    expect(raised.writes(users, alice)).to.equal(false);
    const readOnly = as([
      { dn: SALES, read: true, write: false, delete: false, role: 'helpdesk' },
      { dn: FRANCE, read: true, write: false, delete: false, role: 'reader' },
    ]);
    expect(readOnly.helps(users, alice)).to.equal(false);
    expect(readOnly.helps(users, person('bob', SALES))).to.equal(true);
    // A reader of both helps nowhere.
    const reader = as([
      { dn: SALES, read: true, write: false, delete: false, role: 'reader' },
      { dn: FRANCE, read: true, write: false, delete: false, role: 'reader' },
    ]);
    expect(reader.helps(users, alice)).to.equal(false);
    // A helpdesk of the child only does not help above it.
    const child = as([
      { dn: SALES, read: true, write: false, delete: false, role: 'reader' },
      { dn: FRANCE, read: true, write: false, delete: false, role: 'helpdesk' },
    ]);
    expect(child.helps(users, alice)).to.equal(true);
    expect(child.helps(users, person('bob', SALES))).to.equal(false);

    // The administrator of the account's branch, as recorded, needs no
    // help; nor does whoever a server restricts in nothing; and a server
    // before the roles names none.
    expect(of('sophie.martin').helps(users, alice)).to.equal(false);
    expect(new Rights(null, null, false).helps(users, alice)).to.equal(false);
    const before = as([{ dn: SALES, read: true, write: false, delete: false }]);
    expect(before.helps(users, alice)).to.equal(false);
  });

  it('should show the locked accounts and the expiring passwords to administrators and the helpdesk, not to readers (#426)', () => {
    // The global administrator, a local one, the helpdesk of Human Resources
    expect(of('admin', true).watchesPasswords()).to.equal(true);
    expect(of('eric.dubois').watchesPasswords()).to.equal(true);
    expect(of('henry').watchesPasswords()).to.equal(true);
    // A reader lifts no lock and sets no password; an account administering
    // nothing sees no list either.
    expect(of('iris').watchesPasswords()).to.equal(false);
    expect(of('alice').watchesPasswords()).to.equal(false);
    // A server that restricts nothing shows them; one whose scope could not
    // be read, or refused it, does not.
    expect(new Rights(null, null, false).watchesPasswords()).to.equal(true);
    expect(new Rights(null, 'down', false).watchesPasswords()).to.equal(false);
    expect(
      new Rights(
        read<Scope>('scopes/admin.json'),
        null,
        true,
        true
      ).watchesPasswords()
    ).to.equal(false);
    // An administrator whose scope names no role: an authorization without roles
    const admin = read<Scope>('scopes/eric.dubois.json');
    for (const branch of admin.branches) delete branch.role;
    expect(new Rights(admin, null, false).watchesPasswords()).to.equal(true);
  });

  it('should show who administers what to whoever holds a branch, when the server names role holders (#413, #422)', () => {
    // Administrators, the helpdesk and a reader alike
    for (const uid of [
      'admin',
      'sophie.martin',
      'eric.dubois',
      'henry',
      'iris',
    ])
      expect(of(uid).seesAdministrators(), uid).to.equal(true);
    // An account holding no branch is refused the route
    expect(of('alice').seesAdministrators()).to.equal(false);
    expect(of('grace').seesAdministrators()).to.equal(false);
    // A server restricting nothing, a scope unread or refused, one no model
    // describes: no plugin there names role holders
    expect(new Rights(null, null, false).seesAdministrators()).to.equal(false);
    expect(
      new Rights(
        read<Scope>('scopes/admin.json'),
        'down',
        false
      ).seesAdministrators()
    ).to.equal(false);
    expect(
      new Rights(
        read<Scope>('scopes/admin.json'),
        null,
        false,
        true
      ).seesAdministrators()
    ).to.equal(false);
    const undescribed = read<Scope>('scopes/admin.json');
    undescribed.described = false;
    expect(new Rights(undescribed, null, false).seesAdministrators()).to.equal(
      false
    );
    // Branches without a role: a plugin naming no role holders
    const roleless = read<Scope>('scopes/eric.dubois.json');
    for (const branch of roleless.branches) delete branch.role;
    expect(new Rights(roleless, null, false).seesAdministrators()).to.equal(
      false
    );
  });

  it('should offer Reset passwords… to administrators and the helpdesk, and narrow it to the accounts they may give a password to (#412)', () => {
    const erin = person('erin', HUMAN_RESOURCES);
    const alice = person('alice', FRANCE);
    const dave = person('dave', ENGINEERING);
    // The global administrator: every account
    const admin = of('admin', true);
    expect(admin.resetsPasswords(users)).to.equal(true);
    for (const account of [erin, alice, dave])
      expect(admin.setsPassword(users, account)).to.equal(true);
    // A local administrator: their branch's accounts, the others left out
    const sophie = of('sophie.martin');
    expect(sophie.resetsPasswords(users)).to.equal(true);
    expect(sophie.setsPassword(users, alice)).to.equal(true);
    expect(sophie.setsPassword(users, dave)).to.equal(false);
    expect(sophie.setsPassword(users, erin)).to.equal(false);
    // The helpdesk: the accounts of the branch they help, not their own
    const henry = of('henry');
    expect(henry.resetsPasswords(users)).to.equal(true);
    expect(henry.setsPassword(users, erin)).to.equal(true);
    expect(henry.setsPassword(users, alice)).to.equal(false);
    expect(
      henry.setsPassword(users, person('henry', HUMAN_RESOURCES))
    ).to.equal(false);
    // A reader: nothing
    const iris = of('iris');
    expect(iris.resetsPasswords(users)).to.equal(false);
    expect(iris.setsPassword(users, erin)).to.equal(false);
    // No password on the entity, or no DN to judge the account by
    expect(admin.resetsPasswords(groups)).to.equal(false);
    expect(admin.setsPassword(users, { uid: 'erin' })).to.equal(false);
  });

  it('should leave the policies to whoever reads them (#426)', () => {
    // The select of an account's form and the bulk action ask this, with
    // the right to change the account: neither for a local administrator.
    expect(of('admin', true).managesPolicies()).to.equal(true);
    expect(of('eric.dubois').managesPolicies()).to.equal(false);
    expect(of('henry').managesPolicies()).to.equal(false);
  });

  it('should offer a claim on what waits in transit to whoever writes a branch', () => {
    const waiting = { dn: 'uid=x,ou=users,dc=example,dc=com', label: 'x' };
    expect(of('sophie.martin').claimable(waiting, users)).to.equal(true);
    expect(of('admin').claimable(waiting, users)).to.equal(true);
    expect(of('alice').claimable(waiting, users)).to.equal(false);
    // Only for an entity attached to the tree.
    expect(of('sophie.martin').claimable(waiting, positions)).to.equal(false);
  });

  describe('an entry handed over to an organization (#421)', () => {
    /** Waiting in transit, handed over to an organization, with a note. */
    const addressed = (target: string, note = 'Moves on 5 January'): Entry => ({
      ...person('x', TRANSIT),
      twakeTransitTarget: target,
      twakeTransitNote: note,
    });
    /** The same, as a row listing what waits in transit. */
    const row = (target?: string) => ({
      dn: 'uid=x,ou=users,dc=example,dc=com',
      label: 'x',
      ...(target ? { transitTarget: target } : {}),
    });

    it('should name the attributes the server keeps the address in', () => {
      expect(of('eric.dubois').transitAddress).to.deep.equal({
        target: 'twakeTransitTarget',
        note: 'twakeTransitNote',
        noteMaxLength: 500,
        // The QA stack lets any sender search the whole tree (#906).
        targetBases: [ROOT],
      });
      // Nothing for whom the scope restricts nothing, nor without a transit
      // branch: nothing is handed over.
      expect(new Rights(null, null, false).transitAddress).to.equal(undefined);
      const noTransit = {
        ...read<Scope>('scopes/eric.dubois.json'),
        transit: null,
      };
      expect(new Rights(noTransit, null, false).transitAddress).to.equal(
        undefined
      );
    });

    it('should let only who writes the organization, or above it, claim it', () => {
      const entry = addressed(BACKEND);
      const eric = of('eric.dubois').transitOf(users, entry);
      expect(eric).to.deep.include({
        inTransit: true,
        claim: true,
        target: BACKEND,
        note: 'Moves on 5 January',
      });
      // The global administrator writes above it.
      expect(of('admin').transitOf(users, entry).claim).to.equal(true);
      // Sophie writes Sales: she reads whom it is for, and does not claim it.
      expect(of('sophie.martin').transitOf(users, entry)).to.deep.include({
        claim: false,
        target: BACKEND,
      });
      // The reader of Human Resources writes nothing.
      expect(
        of('iris').transitOf(users, addressed(HUMAN_RESOURCES)).claim
      ).to.equal(false);
      // As a row of the Overview.
      expect(of('eric.dubois').claimable(row(BACKEND), users)).to.equal(true);
      expect(of('sophie.martin').claimable(row(BACKEND), users)).to.equal(
        false
      );
      expect(of('sophie.martin').claimable(row(), users)).to.equal(true);
    });

    it('should not read an address the server does not keep', () => {
      const older = {
        ...read<Scope>('scopes/sophie.martin.json'),
        transitAddress: null,
      };
      const state = new Rights(older, null, false).transitOf(
        users,
        addressed(BACKEND)
      );
      expect(state.claim).to.equal(true);
      expect(state.target).to.equal(undefined);
    });

    it('should count on the banner what the caller may claim', () => {
      /** The banner's count, for a caller and what waits in transit. */
      const counted = (uid: string, ...targets: (string | undefined)[]) => {
        const service = new TransitService({
          rights: () => of(uid),
          entities: () => [users],
          link: () => null,
        } as unknown as TransitDeps);
        service.count({
          entries: targets.map(target => ({ ...row(target), entity: 'users' })),
          truncated: false,
        } as unknown as AttachedEntries);
        return service.label();
      };
      const all = [undefined, ENGINEERING, BACKEND, FRANCE];
      // Eric: what is for anyone, or for Engineering and below.
      expect(counted('eric.dubois', ...all)).to.match(/\(3\)$/);
      expect(counted('sophie.martin', ENGINEERING)).to.equal('Transit');
      expect(counted('sophie.martin', FRANCE)).to.match(/\(1\)$/);
      // Above every organization, the global administrator counts them all.
      expect(counted('admin', ...all)).to.match(/\(4\)$/);
      // A reader and a helpdesk write nothing: they claim none.
      expect(counted('iris', ...all)).to.equal('Transit');
      expect(counted('henry', ...all)).to.equal('Transit');
      const eric = of('eric.dubois');
      expect(eric.addressedToMe(row(BACKEND))).to.equal(true);
      expect(eric.addressedToMe(row())).to.equal(false);
    });
  });

  it('should offer member management on a group the scope delegates', () => {
    const staffDn = `cn=all-staff,ou=groups,dc=example,dc=com`;
    const staff: Entry = {
      dn: staffDn,
      cn: 'all-staff',
      twakeDepartmentLink: [ROOT],
    };
    const scope = read<Scope>('scopes/sophie.martin.json');
    scope.delegatedGroups = [{ dn: staffDn, manageMembers: true }];
    const delegated = new Rights(scope, null, false);
    expect(delegated.writes(groups, staff)).to.equal(false);
    expect(delegated.managesMembers(groups, staff)).to.equal(true);

    scope.delegatedGroups = [{ dn: staffDn, manageMembers: false }];
    expect(delegated.managesMembers(groups, staff)).to.equal(false);

    scope.delegatedGroups = [];
    expect(delegated.managesMembers(groups, staff)).to.equal(false);

    // A group the caller writes is managed as before, even when the server
    // does not list it as delegated.
    const own: Entry = {
      dn: `cn=sales-team,ou=groups,dc=example,dc=com`,
      cn: 'sales-team',
      twakeDepartmentLink: [SALES],
    };
    expect(delegated.writes(groups, own)).to.equal(true);
    expect(delegated.managesMembers(groups, own)).to.equal(true);
  });

  it('should restrict nothing when the server describes no scope, or cannot describe it', () => {
    const base = read<Scope>('scopes/alice.json');
    const unrestricted = new Rights(
      { ...base, unrestricted: true },
      null,
      true
    );
    expect(unrestricted.restricted).to.equal(false);
    expect(unrestricted.canWrite()).to.equal(true);
    expect(unrestricted.administersNothing()).to.equal(false);
    expect(unrestricted.summary.kind).to.equal('unrestricted');
    // Named by a server that restricts nothing, the transit branch is none.
    expect(unrestricted.transit).to.equal(undefined);
    const undescribed = new Rights({ ...base, described: false }, null, false);
    expect(undescribed.restricted).to.equal(false);
    expect(undescribed.canCreate(users)).to.equal(true);
    expect(undescribed.policiesTold).to.equal(undefined);
    expect(undescribed.summary.kind).to.equal('undescribed');
  });

  it('should restrict nothing without a scope, and withhold every write when it could not be read', () => {
    const unrestricted = new Rights(null, null, true);
    expect(unrestricted.restricted).to.equal(false);
    expect(unrestricted.canWrite()).to.equal(true);
    expect(unrestricted.canCreate(users)).to.equal(true);
    expect(unrestricted.organizationRights(SALES)).to.deep.equal({
      write: true,
      delete: true,
    });
    expect(unrestricted.transit).to.equal(undefined);
    expect(unrestricted.readsWhole(SALES)).to.equal(true);
    expect(unrestricted.deletes(users, person('x', FRANCE))).to.equal(true);
    expect(unrestricted.summary.kind).to.equal('unrestricted');

    const failed = new Rights(null, 'Gateway Timeout', false);
    expect(failed.canWrite()).to.equal(false);
    expect(failed.canCreate(users)).to.equal(false);
    expect(failed.canDelete()).to.equal(false);
    expect(failed.deletes(users, person('x', FRANCE))).to.equal(false);
    expect(failed.readsReferenceOnly(domains)).to.equal(false);
    expect(failed.writesWithin(SALES)).to.equal(false);
    expect(failed.readsWhole(SALES)).to.equal(false);
    expect(failed.summary).to.deep.equal({
      kind: 'error',
      error: 'Gateway Timeout',
    });

    const forbidden = new Rights(
      null,
      'Token does not have permission on this branch',
      false,
      true
    );
    expect(forbidden.restricted).to.equal(true);
    expect(forbidden.administersNothing()).to.equal(true);
    expect(forbidden.canWrite()).to.equal(false);
    expect(forbidden.canDelete()).to.equal(false);
    expect(forbidden.readsWhole(SALES)).to.equal(false);
    expect(forbidden.summary).to.deep.equal({ kind: 'nothing' });

    // The flag alone says no: a Rights built without the message (it is
    // exported) withholds every right too.
    const silent = new Rights(null, null, false, true);
    expect(silent.canWrite()).to.equal(false);
    expect(silent.canDelete()).to.equal(false);
    expect(silent.canCreate(users)).to.equal(false);
    expect(silent.readsWhole(SALES)).to.equal(false);
    expect(silent.writesWithin(SALES)).to.equal(false);
    expect(silent.organizationRights(SALES)).to.deep.equal({
      write: false,
      delete: false,
    });
  });
});
