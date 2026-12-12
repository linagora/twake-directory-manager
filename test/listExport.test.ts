import { expect } from 'chai';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseCsv, plainCell } from '../src/csv';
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

/** The accounts' schema as the QA stack serves it, with its real labels. */
const real = JSON.parse(
  readFileSync(
    join(__dirname, '../scripts/qa-environment/schemas/users.json'),
    'utf8'
  )
) as { attributes: EntityDescriptor['schema']['attributes'] };

const staff: EntityDescriptor = {
  ...users,
  schema: { attributes: real.attributes },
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
  employeeNumber: 'E0040',
  cn: 'Frank Müller',
  sn: 'Müller',
  givenName: 'Frank',
  displayName: 'Frank Müller',
  mail: 'frank@example.com',
  mailAlternateAddress: ['f@example.com', 'fm@example.com'],
  telephoneNumber: '+33 1 23 45 67 01',
  mailQuotaSize: '4000000000',
  twakeDeletionDate: '20310115000000Z',
  twakeDepartmentLink:
    'ou=Backend,ou=Engineering,ou=organization,dc=example,dc=com',
  twakeDepartmentPath: 'Engineering / Backend',
  twakeAccountStatus: 'cn=disabled,ou=states,dc=example,dc=com',
  memberOf: ['cn=staff,ou=groups,dc=example,dc=com'],
  userPassword: 'secret',
  objectClass: ['top'],
};

describe('listExport', () => {
  it('should write the list’s columns under the labels of the interface language, a state by its name', () => {
    const columns = [
      'uid',
      'displayName',
      'twakeDepartmentPath',
      'twakeAccountStatus',
    ];
    const table = parseCsv(listCsv(context('fr'), columns, [frank]));
    expect(table.headers).to.deep.equal([
      'Identifiant',
      'Nom complet',
      'Chemin',
      'État',
    ]);
    expect(table.rows).to.deep.equal([
      ['frank', 'Frank Müller', 'Engineering / Backend', 'Disabled'],
    ]);
  });

  it('should write every readable attribute, in schema order, and none a list never answers', () => {
    const columns = exportColumns(staff, ['uid'], 'all');
    expect(columns.slice(0, 4)).to.deep.equal([
      'uid',
      'employeeNumber',
      'twakeDepartmentLink',
      'cn',
    ]);
    // Neither the password, objectClass, the generated path the department
    // says by name, nor the memberships a list does not carry.
    expect(columns).not.to.include.members([
      'userPassword',
      'pwdReset',
      'objectClass',
      'twakeDepartmentPath',
      'memberOf',
    ]);
    expect(columns).to.include.members([
      'telephoneNumber',
      'mailQuotaSize',
      'twakeAccountStatus',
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
    expect(exportCell(context('fr'), frank, 'twakeDeletionDate')).to.equal(
      '2031-01-15'
    );
    expect(exportCell(context(), {}, 'mail')).to.equal('');
  });

  it('should name the organization by its path under the label of its link, and leave no DN', () => {
    expect(exportCell(context(), frank, 'twakeDepartmentLink')).to.equal(
      'Engineering / Backend'
    );
    const csv = listCsv(context(), exportColumns(staff, ['uid'], 'all'), [
      frank,
    ]);
    expect(csv).not.to.contain('dc=example');
    expect(csv).not.to.contain('ou=');
    expect(parseCsv(csv).headers).to.include('Department');
  });

  it('should be matched by the import without manual mapping, in English and in French, with the real labels', () => {
    const fields = importableFields(staff);
    for (const language of ['en', 'fr']) {
      const columns = exportColumns(staff, ['uid'], 'all');
      const { headers } = parseCsv(
        listCsv(context(language), columns, [frank])
      );
      const mapping = guessMapping(headers, fields);
      // Every column the import can fill is matched to its own attribute;
      // the ones it cannot (generated, read only) are left out.
      for (const [index, name] of columns.entries())
        expect(mapping[index], `${language}: ${name}`).to.equal(
          fields.some(([field]) => field === name) ? name : ''
        );
      expect(unmappedRequired(mapping, fields)).to.deep.equal([]);
    }
  });

  it('should come back through the import as it went out', () => {
    // The guard that keeps a spreadsheet from running `+33…` is undone.
    const columns = ['telephoneNumber', 'mailAlternateAddress'];
    const csv = listCsv(context(), columns, [
      { ...frank, mailAlternateAddress: ['a@example.com', 'b@example.com'] },
    ]);
    expect(csv).to.contain("'+33 1 23 45 67 01");
    const table = parseCsv(csv);
    expect(plainCell(table.rows[0][0])).to.equal('+33 1 23 45 67 01');
    expect(table.rows[0][1]).to.equal('a@example.com|b@example.com');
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
