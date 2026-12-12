import { expect } from 'chai';

import { parseCsv } from '../src/csv';
import {
  guessMapping,
  importableFields,
  unmappedRequired,
} from '../src/importer';
import {
  exportCell,
  exportColumns,
  exportFileName,
  listCsv,
  type ExportContext,
} from '../src/listExport';
import type { EntityDescriptor, Entry } from '../src/types';
import { users } from './fixtures/entities';

/** Accounts as the Twake schema has them: labelled, with a state, a size, a date. */
const staff: EntityDescriptor = {
  ...users,
  schema: {
    attributes: {
      ...users.schema.attributes,
      uid: {
        type: 'string',
        role: 'identifier',
        label: { en: 'Identifier', fr: 'Identifiant' },
      },
      cn: {
        type: 'string',
        role: 'displayName',
        label: { en: 'Full name', fr: 'Nom complet' },
      },
      mail: {
        type: 'string',
        role: 'primaryEmail',
        label: { en: 'Email', fr: 'Courriel' },
      },
      mailAlternateAddress: {
        type: 'array',
        role: 'emailAliases',
        items: { type: 'string' },
        label: { en: 'Aliases', fr: 'Alias' },
      },
      telephoneNumber: {
        type: 'string',
        label: { en: 'Phone', fr: 'Téléphone' },
      },
      mailQuotaSize: {
        type: 'string',
        normalize: 'byteSize',
        label: { en: 'Mailbox size', fr: 'Taille de la boîte' },
      },
      accountExpiry: {
        type: 'date',
        label: { en: 'Expires on', fr: 'Expire le' },
      },
      twakeDepartmentLink: {
        type: 'pointer',
        role: 'organizationLink',
        required: true,
        branch: ['ou=organization,dc=example,dc=com'],
        label: { en: 'Department', fr: 'Département' },
      },
      twakeDepartmentPath: {
        type: 'string',
        role: 'organizationPath',
        generated: true,
        label: { en: 'Department path', fr: 'Chemin du département' },
      },
      twakeAccountStatus: {
        type: 'pointer',
        role: 'accountStatus',
        generated: true,
        label: { en: 'Status', fr: 'Statut' },
        states: {
          enabled: 'cn=active,ou=states,dc=example,dc=com',
          disabled: 'cn=disabled,ou=states,dc=example,dc=com',
        },
      },
    },
  },
};

const names: Record<string, string> = {
  'cn=disabled,ou=states,dc=example,dc=com': 'Disabled',
  'cn=active,ou=states,dc=example,dc=com': 'Active',
};

const context = (language = 'en'): ExportContext => ({
  entity: staff,
  language,
  pointerLabel: dn => names[dn],
  organizationRoot: 'ou=organization,dc=example,dc=com',
  pathSeparator: ' / ',
});

const frank: Entry = {
  uid: 'frank',
  cn: 'Frank Müller',
  mail: 'frank@example.com',
  mailAlternateAddress: ['f@example.com', 'fm@example.com'],
  telephoneNumber: '555 1234',
  mailQuotaSize: '4000000000',
  accountExpiry: '20310115000000Z',
  twakeDepartmentLink:
    'ou=Backend,ou=Engineering,ou=organization,dc=example,dc=com',
  twakeDepartmentPath: 'Engineering / Backend',
  twakeAccountStatus: 'cn=disabled,ou=states,dc=example,dc=com',
  userPassword: 'secret',
  objectClass: ['top'],
};

describe('listExport', () => {
  it('should write the list’s columns under the labels of the interface language, a state by its name', () => {
    const columns = ['uid', 'cn', 'twakeDepartmentPath', 'twakeAccountStatus'];
    const table = parseCsv(listCsv(context('fr'), columns, [frank]));
    expect(table.headers).to.deep.equal([
      'Identifiant',
      'Nom complet',
      'Chemin du département',
      'Statut',
    ]);
    expect(table.rows).to.deep.equal([
      ['frank', 'Frank Müller', 'Engineering / Backend', 'Disabled'],
    ]);
  });

  it('should write every readable attribute, in schema order, and none a reader may not see', () => {
    const columns = exportColumns(staff, ['uid'], 'all');
    expect(columns).to.deep.equal([
      'uid',
      'cn',
      'mail',
      'mailAlternateAddress',
      'telephoneNumber',
      'memberOf',
      'twakeDepartmentPath',
      'twakeAccountStatus',
      'mailQuotaSize',
      'accountExpiry',
    ]);
    // Neither the password, nor objectClass, nor the organization's DN
    // the path already says by name.
    expect(columns).not.to.include.members([
      'userPassword',
      'objectClass',
      'twakeDepartmentLink',
    ]);
    expect(exportColumns(staff, ['uid', 'mail'], 'shown')).to.deep.equal([
      'uid',
      'mail',
    ]);
  });

  it('should join the values of a multi-valued attribute with a bar, and write a size and a date as the import reads them', () => {
    expect(exportCell(context(), frank, 'mailAlternateAddress')).to.equal(
      'f@example.com|fm@example.com'
    );
    expect(exportCell(context(), frank, 'mailQuotaSize')).to.equal('4 GB');
    expect(exportCell(context('fr'), frank, 'mailQuotaSize')).to.equal('4 Go');
    expect(exportCell(context('fr'), frank, 'accountExpiry')).to.equal(
      '2031-01-15'
    );
    expect(exportCell(context(), {}, 'mail')).to.equal('');
  });

  it('should name an organization by its path, and leave no DN in the file', () => {
    const dn = 'ou=Backend,ou=Engineering,ou=organization,dc=example,dc=com';
    const withoutPath: EntityDescriptor = {
      ...staff,
      organizationPath: undefined,
    };
    expect(
      exportCell(
        { ...context(), entity: withoutPath },
        frank,
        'twakeDepartmentLink'
      )
    ).to.equal('Engineering / Backend');
    const csv = listCsv(context(), exportColumns(staff, ['uid'], 'all'), [
      { ...frank, memberOf: ['cn=staff,ou=groups,dc=example,dc=com'] },
    ]);
    expect(csv).not.to.contain(dn);
    expect(csv).not.to.contain('dc=example');
    expect(csv).to.contain('staff');
  });

  it('should be matched by the import without manual mapping, in either language', () => {
    const fields = importableFields(staff);
    for (const language of ['en', 'fr']) {
      const columns = exportColumns(staff, ['uid'], 'all');
      const { headers } = parseCsv(
        listCsv(context(language), columns, [frank])
      );
      const mapping = guessMapping(headers, fields);
      // Every column the import can fill is matched to its own attribute;
      // the ones it cannot (generated, read only) are left out.
      for (const [index, name] of columns.entries()) {
        // The department's path fills Department, as the import reads a path.
        const expected =
          name === 'twakeDepartmentPath'
            ? 'twakeDepartmentLink'
            : fields.some(([field]) => field === name)
              ? name
              : '';
        expect(mapping[index], `${language}: ${name}`).to.equal(expected);
      }
      expect(unmappedRequired(mapping, fields)).to.deep.equal([]);
    }
  });

  it('should name the file after the list and the day', () => {
    expect(exportFileName('users', new Date(2026, 11, 6))).to.equal(
      'users-2026-12-06.csv'
    );
    expect(exportFileName('mail domains', new Date(2026, 0, 5))).to.equal(
      'mail-domains-2026-01-05.csv'
    );
  });
});
