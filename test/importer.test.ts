import { expect } from 'chai';

import { csvCell, detectDelimiter, parseCsv, writeCsv } from '../src/csv';
import { Translator } from '../src/i18n';
import {
  guessMapping,
  lookupResolver,
  pointerResolver,
  prepareRows,
  templateHeaders,
  unmappedRequired,
  type ImportField,
  type PointerLookup,
} from '../src/importer';

/** Attributes laid out like the Twake user schema's. */
const fields: ImportField[] = [
  [
    'employeeNumber',
    { type: 'string', required: true, label: { en: 'Employee ID' } },
  ],
  ['cn', { type: 'string', label: { en: 'Common name', fr: 'Nom commun' } }],
  ['sn', { type: 'string', required: true, label: { en: 'Last name' } }],
  [
    'givenName',
    { type: 'string', required: true, label: { en: 'First name' } },
  ],
  [
    'displayName',
    { type: 'string', required: true, label: { en: 'Full name' } },
  ],
  [
    'personalTitle',
    {
      type: 'pointer',
      branch: ['ou=twakeTitle,ou=nomenclature,dc=example,dc=com'],
      label: { en: 'Title', fr: 'Civilité' },
    },
  ],
  [
    'title',
    {
      type: 'pointer',
      branch: ['ou=positions,dc=example,dc=com'],
      label: { en: 'Position', fr: 'Poste' },
    },
  ],
  [
    'mail',
    {
      type: 'string',
      required: true,
      test: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$',
      hint: 'An email address, e.g. jane.doe@example.org',
      label: { en: 'Email' },
    },
  ],
  [
    'mailAlternateAddress',
    {
      type: 'array',
      items: { type: 'string' },
      label: { en: 'Email aliases' },
    },
  ],
  ['telephoneNumber', { type: 'string', label: { en: 'Phone' } }],
  ['mobile', { type: 'string', label: { en: 'Mobile' } }],
  ['postalAddress', { type: 'string', label: { en: 'Address' } }],
  ['postalCode', { type: 'string', label: { en: 'Zip code' } }],
  ['l', { type: 'string', label: { en: 'Locality' } }],
  ['pwdReset', { type: 'boolean', label: { en: 'Password reset required' } }],
  [
    'twakeDepartmentLink',
    {
      type: 'pointer',
      required: true,
      branch: ['dc=example,dc=com'],
      label: { en: 'Department' },
    },
  ],
  ['twakeDeletionDate', { type: 'date', label: { en: 'Deletion date' } }],
];

const titles = [
  { dn: 'cn=Mr,ou=twakeTitle,ou=nomenclature,dc=example,dc=com', label: 'Mr' },
  {
    dn: 'cn=Mrs,ou=twakeTitle,ou=nomenclature,dc=example,dc=com',
    label: 'Mrs',
  },
];
const departments = [
  { dn: 'ou=Gov,ou=organization,dc=example,dc=com', label: 'Republic / Gov' },
  {
    dn: 'ou=Finance,ou=Gov,ou=organization,dc=example,dc=com',
    label: 'Republic / Gov / Ministry of Finance',
  },
];

describe('CSV import', () => {
  describe('parseCsv', () => {
    it('should find the separator a spreadsheet of any locale used', () => {
      expect(detectDelimiter('a;b;c')).to.equal(';');
      expect(detectDelimiter('a,b,c')).to.equal(',');
      expect(detectDelimiter('a\tb\tc')).to.equal('\t');
      // Separators inside quotes are not counted.
      expect(detectDelimiter('"a;b;c",d,e')).to.equal(',');
    });

    it('should read quotes, byte-order marks and Windows line ends', () => {
      const table = parseCsv(
        '\uFEFFName;Comment\r\n"Doe; Jane";"She said ""hi""\r\nthen left"\r\n\r\nSmith;\r\n'
      );
      expect(table.delimiter).to.equal(';');
      expect(table.headers).to.deep.equal(['Name', 'Comment']);
      expect(table.rows).to.deep.equal([
        ['Doe; Jane', 'She said "hi"\r\nthen left'],
        ['Smith', ''],
      ]);
    });

    it('should read back what it writes', () => {
      const rows = [
        ['Name', 'Formula'],
        ['Doe; Jane', '=1+1'],
      ];
      const table = parseCsv(writeCsv(rows, ';'));
      expect(table.headers).to.deep.equal(rows[0]);
      // The apostrophe that keeps a spreadsheet from running it stays.
      expect(table.rows).to.deep.equal([['Doe; Jane', "'=1+1"]]);
    });

    it('should write a column asked verbatim as it is, quoted only (#412)', () => {
      // A generated password, which an apostrophe would change.
      expect(
        writeCsv(
          [
            ['uid', 'password'],
            ['=carol', '=Ab,3'],
          ],
          ',',
          [1]
        )
      ).to.equal('﻿uid,password\r\n\'=carol,"=Ab,3"\r\n');
    });

    it('should quote a cell holding the separator in use', () => {
      expect(csvCell('a;b', ';')).to.equal('"a;b"');
      expect(csvCell('a;b', ',')).to.equal('a;b');
    });
  });

  describe('guessMapping', () => {
    it('should match the columns of an existing export by their labels', () => {
      // The header row of the files administrators already have.
      const headers = [
        'Employee ID',
        'Common name',
        'Full name',
        'Title of civility',
        'Last name',
        'First name',
        'Email address',
        'Department',
        'Position in the department',
        'Comment',
        'Postal address',
        'Zip code',
        'City',
        'Mobile number',
        'Phone number',
        'Email quota size',
      ];
      expect(guessMapping(headers, fields)).to.deep.equal([
        'employeeNumber',
        'cn',
        'displayName',
        // A label counts for more than an attribute name: `Title` is
        // personalTitle's label and only title's name.
        'personalTitle',
        'sn',
        'givenName',
        // Two columns start with `Email`: neither is guessed.
        '',
        'twakeDepartmentLink',
        'title',
        '',
        'postalAddress',
        'postalCode',
        '',
        'mobile',
        'telephoneNumber',
        '',
      ]);
    });

    it('should take a column two attributes fit equally for the required one', () => {
      // `emailaddress` starts with Email's label and ends with Address's, and
      // the two labels weigh the same: a file is made to fill the required
      // fields, and Email is one.
      expect(
        guessMapping(
          [
            'Employee ID',
            'Last name',
            'First name',
            'Full name',
            'Email address',
            'Department',
            'Phone number',
          ],
          fields
        )
      ).to.deep.equal([
        'employeeNumber',
        'sn',
        'givenName',
        'displayName',
        'mail',
        'twakeDepartmentLink',
        'telephoneNumber',
      ]);
      // Whichever end of the name the email is at.
      const french = fields.map(([name, attr]): ImportField =>
        name === 'postalAddress'
          ? [name, { ...attr, label: { en: 'Address', fr: 'Adresse' } }]
          : [name, attr]
      );
      expect(guessMapping(['Adresse email'], french)).to.deep.equal(['mail']);
      // Two optional attributes still leave the choice to the operator.
      expect(guessMapping(['Mobile phone'], fields)).to.deep.equal(['']);
      // And a label still counts for more than an attribute name: `Mail
      // address` ends with Address's label and only starts with mail's name.
      expect(guessMapping(['Mail address'], fields)).to.deep.equal([
        'postalAddress',
      ]);
    });

    it('should match attribute names and labels in any language or case', () => {
      expect(
        guessMapping(['MAIL', 'civilité', 'nom_commun', 'unknown'], fields)
      ).to.deep.equal(['mail', 'personalTitle', 'cn', '']);
    });

    it('should name the required attributes no column fills', () => {
      const mapping = guessMapping(['Email', 'Last name'], fields);
      expect(unmappedRequired(mapping, fields)).to.deep.equal([
        'employeeNumber',
        'givenName',
        'displayName',
        'twakeDepartmentLink',
      ]);
    });

    it('should head a template with the labels of the language', () => {
      expect(templateHeaders(fields.slice(0, 2), 'fr')).to.deep.equal([
        'Employee ID',
        'Nom commun',
      ]);
    });
  });

  describe('pointerResolver', () => {
    it('should find an entry by its name, its path or its DN', () => {
      const resolve = pointerResolver(departments);
      const finance = departments[1].dn;
      expect(resolve('Republic / Gov / Ministry of Finance').dn).to.equal(
        finance
      );
      // A path is typed with or without spaces around the separator.
      expect(resolve('republic/gov/ministry of finance').dn).to.equal(finance);
      expect(resolve(finance.toUpperCase()).dn).to.equal(finance);
      // The value of its RDN, as a file exported from the directory has it.
      expect(resolve('Finance').dn).to.equal(finance);
      expect(resolve('Health')).to.deep.equal({});
    });

    it('should refuse a name two entries share rather than pick one', () => {
      const resolve = pointerResolver([
        { dn: 'ou=Audit,ou=A,dc=example,dc=com', label: 'Audit' },
        { dn: 'ou=Audit,ou=B,dc=example,dc=com', label: 'Audit' },
      ]);
      expect(resolve('Audit')).to.deep.equal({ ambiguous: true });
    });
  });

  describe('lookupResolver', () => {
    const later = (ms: number): Promise<void> =>
      new Promise(resolve => setTimeout(resolve, ms));

    it('should look each value up once, a few at a time', async () => {
      const calls: string[] = [];
      let inFlight = 0;
      let most = 0;
      const lookup: PointerLookup = {
        read: async value => {
          calls.push(value);
          most = Math.max(most, ++inFlight);
          await later(5);
          inFlight--;
          return { dn: `uid=${value},ou=users`, label: value };
        },
        search: () => Promise.reject(new Error('no search expected')),
      };
      const resolve = await lookupResolver(
        ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'a', 'b'],
        lookup,
        3
      );
      expect(most).to.equal(3);
      expect([...calls].sort()).to.deep.equal([
        'a',
        'b',
        'c',
        'd',
        'e',
        'f',
        'g',
      ]);
      expect(resolve('e')).to.deep.equal({ dn: 'uid=e,ou=users' });
    });

    it('should take no more values once a lookup failed', async () => {
      const calls: string[] = [];
      const lookup: PointerLookup = {
        read: async value => {
          calls.push(value);
          if (value === 'b')
            throw Object.assign(new Error('Forbidden'), { status: 403 });
          await later(20);
          return undefined;
        },
        search: () => Promise.resolve({ options: [], truncated: false }),
      };
      let failure: Error | undefined;
      try {
        await lookupResolver(['a', 'b', 'c', 'd', 'e', 'f'], lookup, 2);
      } catch (err) {
        failure = err as Error;
      }
      expect(failure?.message).to.equal('Forbidden');
      // The lookup still in flight finishes; nothing new is sent after it.
      await later(60);
      expect(calls).to.deep.equal(['a', 'b']);
    });

    it('should still look values up when asked for no concurrency', async () => {
      const lookup: PointerLookup = {
        read: value => Promise.resolve({ dn: `uid=${value}`, label: value }),
        search: () => Promise.resolve({ options: [], truncated: false }),
      };
      const resolve = await lookupResolver(['a'], lookup, 0);
      expect(resolve('a')).to.deep.equal({ dn: 'uid=a' });
    });
  });

  describe('prepareRows', () => {
    const translator = new Translator('en');
    const headers = [
      'Employee ID',
      'Last name',
      'First name',
      'Full name',
      'Title',
      'Email',
      'Email aliases',
      'Department',
      'Password reset required',
      'Deletion date',
    ];
    const mapping = guessMapping(headers, fields);
    const resolvers = {
      personalTitle: pointerResolver(titles),
      twakeDepartmentLink: pointerResolver(departments),
    };
    const prepare = (rows: string[][]) =>
      prepareRows(
        { headers, rows, delimiter: ';' },
        mapping,
        fields,
        resolvers,
        translator
      );

    it('should take off the apostrophe an export put before a value a spreadsheet would run', () => {
      // csvCell writes `+33 1 23` as `'+33 1 23`; read back, it is the value.
      const [guarded, plain] = prepare([
        ['E1', 'Doe', 'Jane', csvCell('=x'), '', 'j@example.org'],
        ['E2', 'Doe', 'John', "'Allo", '', 'k@example.org'],
      ]);
      expect(guarded.values.displayName).to.equal('=x');
      // An apostrophe nothing needed is the value's own.
      expect(plain.values.displayName).to.equal("'Allo");
    });

    it('should space the colon of a format error in French', () => {
      const french = new Translator('fr');
      const [row] = prepareRows(
        {
          headers,
          rows: [['E1', 'Doe', '', '', '', 'not an address']],
          delimiter: ';',
        },
        mapping,
        fields,
        resolvers,
        french
      );
      expect(row.errors).to.include(
        'Email : « not an address » n’est pas valide. An email address, e.g. jane.doe@example.org'
      );
    });

    it('should name the value a format refuses, the hint saying what to type (#374)', () => {
      // Since ldap-rest 2.2.1 a hint reads as help: alone, the refusal read
      // as the help and never said the cell was wrong.
      const hinted: ImportField[] = fields.map(([name, attr]) =>
        name === 'mail'
          ? [
              name,
              {
                ...attr,
                hint: {
                  en: 'An email address, e.g. jane.doe@example.org',
                  fr: 'Une adresse électronique, par ex. jane.doe@example.org',
                  mn: 'Имэйл хаяг, жишээ нь jane.doe@example.org',
                },
                label: { en: 'Email', fr: 'Courriel', mn: 'Имэйл' },
              },
            ]
          : [name, attr]
      );
      const errors = (language: string): string[] =>
        prepareRows(
          {
            headers,
            rows: [['E1', 'Doe', '', '', '', 'bad']],
            delimiter: ';',
          },
          mapping,
          hinted,
          resolvers,
          new Translator(language)
        )[0].errors;
      expect(errors('en')).to.include(
        'Email: “bad” is not valid. An email address, e.g. jane.doe@example.org'
      );
      expect(errors('fr')).to.include(
        'Courriel : « bad » n’est pas valide. Une adresse électronique, par ex. jane.doe@example.org'
      );
      expect(errors('mn')).to.include(
        'Имэйл: «bad» нь зөв утга биш. Имэйл хаяг, жишээ нь jane.doe@example.org'
      );
    });

    it('should name the value of a list a format refuses', () => {
      const checked: ImportField[] = fields.map(([name, attr]) =>
        name === 'mailAlternateAddress'
          ? [
              name,
              {
                ...attr,
                items: {
                  type: 'string',
                  test: '^[^@\\s]+@[^@\\s]+$',
                  hint: 'An email address',
                },
              },
            ]
          : [name, attr]
      );
      const [row] = prepareRows(
        {
          headers,
          rows: [
            [
              'E1',
              'Doe',
              'Jane',
              'Jane Doe',
              '',
              'jane@example.org',
              'j.doe@example.org | nowhere',
            ],
          ],
          delimiter: ';',
        },
        mapping,
        checked,
        resolvers,
        translator
      );
      expect(row.errors).to.include(
        'Email aliases: “nowhere” is not valid. An email address'
      );
    });

    it('should name the pattern a value fails when the schema gives no hint', () => {
      const bare: ImportField[] = fields.map(([name, attr]) =>
        name === 'mail' ? [name, { ...attr, hint: undefined }] : [name, attr]
      );
      const [row] = prepareRows(
        {
          headers,
          rows: [['E1', 'Doe', '', '', '', 'bad']],
          delimiter: ';',
        },
        mapping,
        bare,
        resolvers,
        translator
      );
      expect(row.errors).to.include(
        'Email: “bad” does not match the pattern ^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$'
      );
    });

    it('should build what the form would send', () => {
      const [row] = prepare([
        [
          'E1',
          'Doe',
          'Jane',
          'Jane Doe',
          'mrs',
          'jane@example.org',
          'j.doe@example.org | jd@example.org',
          'Republic / Gov / Ministry of Finance',
          'yes',
          '30/09/2027',
        ],
      ]);
      expect(row.errors).to.deep.equal([]);
      expect(row.line).to.equal(2);
      expect(row.values).to.deep.equal({
        employeeNumber: 'E1',
        sn: 'Doe',
        givenName: 'Jane',
        displayName: 'Jane Doe',
        personalTitle: titles[1].dn,
        mail: 'jane@example.org',
        mailAlternateAddress: ['j.doe@example.org', 'jd@example.org'],
        twakeDepartmentLink: departments[1].dn,
        pwdReset: 'TRUE',
        twakeDeletionDate: '20270930000000Z',
      });
    });

    it('should say everything wrong with a row, in words', () => {
      const [row] = prepare([
        [
          'E2',
          'Doe',
          '',
          'Jane Doe',
          'Sir',
          'not an address',
          '',
          'Health',
          'maybe',
          'soon',
        ],
      ]);
      expect(row.errors).to.deep.equal([
        'Title: “Sir” not found',
        'Email: “not an address” is not valid. An email address, e.g. jane.doe@example.org',
        'Department: “Health” not found',
        'Password reset required: “maybe” is neither yes nor no',
        'Deletion date: “soon” is not a date',
        // Email and Department were refused above: they are not reported a
        // second time as missing.
        'First name is required',
      ]);
    });

    it('should refuse a disable date already past, as the form does (#427)', () => {
      const dated: ImportField[] = [
        ['uid', { type: 'string', required: true, label: { en: 'Login' } }],
        [
          'twakeDisableDate',
          {
            type: 'date',
            role: 'accountDisableDate',
            label: { en: 'Disable date' },
          },
        ],
      ];
      const columns = ['uid', 'twakeDisableDate'];
      const rows = prepareRows(
        {
          headers: columns,
          rows: [
            ['a', '2020-01-01'],
            ['b', '2999-01-01'],
          ],
          delimiter: ';',
        },
        columns,
        dated,
        {},
        translator
      );
      expect(rows[0].errors).to.deep.equal([
        'Disable date: “2020-01-01” is earlier than today',
      ]);
      expect(rows[1].values).to.deep.equal({
        uid: 'b',
        twakeDisableDate: '29990101000000Z',
      });
    });

    it('should refuse a past date on the attribute the server names, role or not', () => {
      const dated: ImportField[] = [
        ['uid', { type: 'string', required: true, label: { en: 'Login' } }],
        ['stopOn', { type: 'date', label: { en: 'Stop on' } }],
      ];
      const columns = ['uid', 'stopOn'];
      const table = {
        headers: columns,
        rows: [['a', '2020-01-01']],
        delimiter: ';',
      };
      const [named] = prepareRows(
        table,
        columns,
        dated,
        {},
        translator,
        undefined,
        {
          disable: 'stopOn',
        }
      );
      expect(named.errors).to.deep.equal([
        'Stop on: “2020-01-01” is earlier than today',
      ]);
      const [unserved] = prepareRows(table, columns, dated, {}, translator);
      expect(unserved.errors).to.deep.equal([]);
    });

    it('should refuse a size or a past expiry, as the server would', () => {
      const ruled: ImportField[] = [
        ['uid', { type: 'string', required: true, label: { en: 'Login' } }],
        [
          'mailQuotaSize',
          {
            type: 'number',
            normalize: 'byteSize',
            label: { en: 'Mailbox size' },
          },
        ],
        [
          'twakeDeletionDate',
          {
            type: 'date',
            role: 'accountExpiry',
            label: { en: 'Deletion date' },
          },
        ],
      ];
      const columns = ['uid', 'mailQuotaSize', 'twakeDeletionDate'];
      const rows = prepareRows(
        {
          headers: columns,
          rows: [
            ['a', 'lots', '2020-01-01'],
            ['b', '4 GB', '2999-01-01'],
            ['c', '4,5 Go', '2999-01-01'],
          ],
          delimiter: ';',
        },
        columns,
        ruled,
        {},
        translator
      );
      expect(rows[0].errors).to.deep.equal([
        'Mailbox size: “lots” is not a size, such as 4 GB',
        'Deletion date: “2020-01-01” is earlier than today',
      ]);
      expect(rows[1].errors).to.deep.equal([]);
      // The server reads bytes: the console sends the count, in either
      // language.
      expect(rows[1].values).to.deep.equal({
        uid: 'b',
        mailQuotaSize: '4000000000',
        twakeDeletionDate: '29990101000000Z',
      });
      expect(rows[2].errors).to.deep.equal([]);
      expect(rows[2].values).to.deep.equal({
        uid: 'c',
        mailQuotaSize: '4500000000',
        twakeDeletionDate: '29990101000000Z',
      });
    });

    it('should refuse a row repeating a unique value of an earlier one', () => {
      const unique: ImportField[] = fields.map(([name, attr]) => {
        if (name === 'mail')
          return [
            name,
            { ...attr, unique: { attributes: ['mailAlternateAddress'] } },
          ];
        if (name === 'mailAlternateAddress')
          return [name, { ...attr, unique: { attributes: ['mail'] } }];
        return [name, attr];
      });
      const row = (id: string, mail: string, alias = ''): string[] => [
        id,
        'Doe',
        'Jane',
        'Jane Doe',
        '',
        mail,
        alias,
        'Republic / Gov',
        '',
        '',
      ];
      const rows = prepareRows(
        {
          headers,
          rows: [
            row('E1', 'jane@example.org'),
            // The same address, in another case: an address is one address.
            row('E2', 'JANE@example.org'),
            // Used as an alias: the namespace is shared.
            row('E3', 'other@example.org', 'jane@example.org'),
            // The identifier names the entry: two rows cannot share it.
            row('E4', 'fourth@example.org'),
            // A refused row does not claim its values.
            row('E5', 'bad', 'kept@example.org'),
            row('E6', 'kept@example.org'),
          ],
          delimiter: ';',
        },
        mapping,
        unique,
        resolvers,
        translator,
        'employeeNumber'
      );
      const again = prepareRows(
        {
          headers,
          rows: [row('E1', 'a@example.org'), row('E1', 'b@example.org')],
          delimiter: ';',
        },
        mapping,
        unique,
        resolvers,
        translator,
        'employeeNumber'
      );
      expect(rows.map(prepared => prepared.errors)).to.deep.equal([
        [],
        ['Email: “JANE@example.org” is already on line 2'],
        ['Email aliases: “jane@example.org” is already on line 2'],
        [],
        [
          'Email: “bad” is not valid. An email address, e.g. jane.doe@example.org',
        ],
        [],
      ]);
      expect(again[1].errors).to.deep.equal([
        'Employee ID: “E1” is already on line 2',
      ]);
    });

    it('should leave out an empty cell rather than send it', () => {
      const [row] = prepare([
        [
          'E3',
          'Doe',
          'Jane',
          'Jane Doe',
          ' ',
          'jane@example.org',
          '',
          'Republic / Gov',
          '',
          '',
        ],
      ]);
      expect(row.errors).to.deep.equal([]);
      expect(row.values).to.not.have.property('personalTitle');
      expect(row.values).to.not.have.property('mailAlternateAddress');
    });
  });
});
