import { expect } from 'chai';
import {
  comparableDn,
  completingDomains,
  displayValue,
  dnPath,
  escapeDnValue,
  foldedText,
  formatByteSize,
  parentDn,
  pointerLabel,
  readableByteSize,
  rdnValue,
  splitRdn,
} from '../src/format';
import { mailboxTypes } from './fixtures/entities';

describe('format', () => {
  describe('foldedText', () => {
    it('should read a name the same however it is spelt', () => {
      // What a search compares: the typed text and the offered name alike.
      expect(foldedText('Hélène')).to.equal('helene');
      expect(foldedText('HELENE')).to.equal('helene');
      expect(foldedText('helene')).to.equal('helene');
      expect(foldedText('Réseau Département')).to.equal('reseau departement');
      expect(foldedText('É')).to.equal('e');
    });

    it('should keep what is not a letter as it is', () => {
      // Only the case and the accents go: a hyphen, a dot and a space still
      // tell one name from another.
      expect(foldedText('Sales / Île-de-France')).to.equal(
        'sales / ile-de-france'
      );
    });
  });

  describe('completingDomains', () => {
    const domains = ['example.com', 'études.example.com', 'other.org'];

    it('should offer a domain whatever the case or the accent typed', () => {
      expect(completingDomains(domains, 'EXA')).to.deep.equal([
        'example.com',
        'études.example.com',
      ]);
      expect(completingDomains(domains, 'etud')).to.deep.equal([
        'études.example.com',
      ]);
      expect(completingDomains(domains, 'ÉTUD')).to.deep.equal([
        'études.example.com',
      ]);
    });

    it('should offer nothing for a domain typed whole', () => {
      // There is nothing left to complete, nor a longer domain it is part of.
      expect(completingDomains(domains, 'example.com')).to.deep.equal([]);
      expect(completingDomains(domains, 'ÉTUDES.EXAMPLE.COM')).to.deep.equal(
        []
      );
    });

    it('should offer those the typed text begins before those it is part of', () => {
      expect(
        completingDomains(['a.example.com', 'example.com'], 'exa')
      ).to.deep.equal(['example.com', 'a.example.com']);
    });
  });

  describe('formatByteSize', () => {
    it('should say a size the way it was set', () => {
      // `normalize: byteSize` stores what `parseByteSize` computed, so a quota
      // set as `4GB` reads back as ten digits nobody counts at a glance.
      expect(formatByteSize('2000000000')).to.equal('2 GB');
      expect(formatByteSize('1500000')).to.equal('1.5 MB');
      expect(formatByteSize('999')).to.equal('999 B');
      expect(formatByteSize('0')).to.equal('0 B');
    });

    it('should say it only when the short form is the same number', () => {
      // The form hands what it shows back to the server, which reads it with
      // `parseByteSize`: a rounded size would write a different quota than the
      // one displayed. A value no unit states exactly stays as it is.
      expect(formatByteSize('2000000001')).to.equal('2000000001');
      expect(formatByteSize('1099511627776')).to.equal('1099511627776');
      expect(formatByteSize('not a number')).to.equal('not a number');
    });

    it('should round-trip every value it chooses to format', () => {
      // What ldap-rest's `parseByteSize` (plugins/ldap/enterpriseRules) reads
      // each of these as: decimal units, 1 kB = 1000 bytes. The console no
      // longer lives beside it, so the server's answers are written down here;
      // a change on either side that breaks the round trip fails this table.
      const server: Record<string, number> = {
        '2 GB': 2000000000,
        '2.048 KB': 2048,
        '1.5 MB': 1500000,
        '512 GB': 512000000000,
      };
      for (const raw of ['2000000000', '2048', '1500000', '512000000000']) {
        const shown = formatByteSize(raw);
        expect(server, shown).to.have.property(shown);
        expect(String(server[shown]), shown).to.equal(raw);
      }
    });

    it('should round on the card what no unit says exactly', () => {
      // The card hands nothing back to the server: a gibibyte reads 1.07 GB
      // there rather than ten digits, and says so.
      expect(readableByteSize('1073741824')).to.deep.equal({
        text: '1.07 GB',
        exact: false,
      });
      expect(readableByteSize('15728640')).to.deep.equal({
        text: '15.7 MB',
        exact: false,
      });
      expect(readableByteSize('4000000000')).to.deep.equal({
        text: '4 GB',
        exact: true,
      });
      expect(readableByteSize('999')).to.deep.equal({
        text: '999 B',
        exact: true,
      });
      // Rounded up to a thousand, it reads in the unit above.
      expect(readableByteSize('999999999')).to.deep.equal({
        text: '1 GB',
        exact: false,
      });
      expect(readableByteSize('999999999999')).to.deep.equal({
        text: '1 TB',
        exact: false,
      });
      expect(readableByteSize('999499999')).to.deep.equal({
        text: '999 MB',
        exact: false,
      });
      expect(readableByteSize('1999999999999999')).to.deep.equal({
        text: '2,000 TB',
        exact: false,
      });
      expect(readableByteSize('lots')).to.deep.equal({
        text: 'lots',
        exact: true,
      });
    });

    it("should write a size on the card the reader's way", () => {
      // French writes 1,07 Go: a decimal comma, and octets.
      expect(readableByteSize('1073741824', 'fr')).to.deep.equal({
        text: '1,07 Go',
        exact: false,
      });
      expect(readableByteSize('4500000000', 'fr-FR')).to.deep.equal({
        text: '4,5 Go',
        exact: true,
      });
      expect(readableByteSize('999', 'fr')).to.deep.equal({
        text: '999 o',
        exact: true,
      });
      expect(readableByteSize('lots', 'fr')).to.deep.equal({
        text: 'lots',
        exact: true,
      });
      // A language without symbols of its own keeps the English ones.
      expect(readableByteSize('15728640', 'mn').text).to.equal('15.7 MB');
      // So do the lists, which show what a unit says exactly, and the digits
      // of what none does.
      const size = { type: 'number', normalize: 'byteSize' } as const;
      expect(displayValue(size, '4500000000', undefined, 'fr')).to.equal(
        '4,5 Go'
      );
      expect(displayValue(size, '4500000000')).to.equal('4.5 GB');
      expect(displayValue(size, '1073741824', undefined, 'fr')).to.equal(
        '1073741824'
      );
    });
  });

  describe('pointerLabel', () => {
    const base = 'ou=twakeMailboxType,ou=nomenclature,dc=example,dc=com';

    it('should name the entry a pointer lands on by its schema', () => {
      expect(
        pointerLabel([mailboxTypes], `cn=teamMailbox,${base}`, 'fr')
      ).to.equal('Boîte partagée');
      // An escaped comma belongs to the value, not to the parent's DN.
      expect(
        pointerLabel([mailboxTypes], `cn=team\\,Mailbox,${base}`, 'en')
      ).to.equal(undefined);
      expect(pointerLabel([mailboxTypes], 'cn=teamMailbox', 'en')).to.equal(
        undefined
      );
    });

    it('should read a run of backslashes in linear time', () => {
      // An escape and a plain character could both take a backslash, and a
      // value of backslashes with no comma after them backtracked
      // exponentially: 40 of them held the tab for seconds.
      const value = 'cn=' + '\\'.repeat(42);
      const started = Date.now();
      expect(pointerLabel([mailboxTypes], value, 'en')).to.equal(undefined);
      expect(rdnValue(value)).to.equal('\\'.repeat(21));
      expect(Date.now() - started).to.be.below(250);
    });
  });

  describe('splitRdn', () => {
    it('should split the first RDN from the DN it hangs from', () => {
      expect(splitRdn('cn=Smith\\, John,ou=users,dc=example')).to.deep.equal({
        attribute: 'cn',
        value: 'Smith\\, John',
        parent: 'ou=users,dc=example',
      });
      expect(splitRdn('cn=a\\\\,ou=users')).to.deep.equal({
        attribute: 'cn',
        value: 'a\\\\',
        parent: 'ou=users',
      });
      expect(splitRdn('cn=alone')).to.deep.equal({
        attribute: 'cn',
        value: 'alone',
        parent: undefined,
      });
      // A lone backslash at the end is kept, as the value was written.
      expect(splitRdn('cn=a\\')?.value).to.equal('a\\');
      expect(splitRdn('no rdn')).to.equal(undefined);
      expect(splitRdn('=value')).to.equal(undefined);
    });

    it('should drop the spaces a DN written by hand has, but no escaped one', () => {
      expect(splitRdn(' uid = bob , ou=users', true)).to.deep.equal({
        attribute: 'uid',
        value: 'bob',
        parent: 'ou=users',
      });
      expect(splitRdn('cn=bob\\ , ou=users', true)?.value).to.equal('bob\\ ');
      expect(splitRdn('cn= \\ bob, ou=users', true)?.value).to.equal('\\ bob');
      expect(splitRdn('cn=bob\\\\ , ou=users', true)?.value).to.equal(
        'bob\\\\'
      );
      expect(splitRdn('cn=bob , ou=users')?.value).to.equal('bob ');
    });

    it('should read long runs of spaces and backslashes in linear time', () => {
      // `\s*` before and after a comma took quadratic time over a run of
      // spaces, and the importer's lazy value before them cubic: 2000
      // spaces on each side held the tab for seconds.
      const spaces = ' '.repeat(40000);
      const started = Date.now();
      expect(splitRdn(`cn=${spaces},${spaces}ou=x\ny`, true)?.parent).to.equal(
        'ou=x\ny'
      );
      expect(splitRdn('cn=' + '\\'.repeat(100000))?.parent).to.equal(undefined);
      expect(parentDn(`cn=a,${spaces}\n`)).to.equal(undefined);
      expect(parentDn(`cn=a,${spaces}ou=x`)).to.equal('ou=x');
      expect(comparableDn(`cn=a${spaces}x`)).to.equal(`cn=a${spaces}x`);
      expect(Date.now() - started).to.be.below(250);
    });
  });

  describe('rdnValue', () => {
    it('should read the escapes a DN value holds', () => {
      expect(rdnValue('cn=Smith\\, John,ou=users')).to.equal('Smith, John');
      expect(rdnValue('cn=a\\\\b,ou=users')).to.equal('a\\b');
      expect(rdnValue('cn=alone')).to.equal('alone');
      // An escaped octet is the character it names, not its two digits.
      expect(rdnValue('cn=Smith\\26Jones,ou=users')).to.equal('Smith&Jones');
      expect(rdnValue('cn=Tom\\20Jones,ou=users')).to.equal('Tom Jones');
      // A non-ASCII character is one pair per UTF-8 byte, lower case too.
      expect(rdnValue('cn=Comptabilit\\C3\\A9,ou=users')).to.equal(
        'Comptabilité'
      );
      expect(rdnValue('cn=Comptabilit\\c3\\a9,ou=users')).to.equal(
        'Comptabilité'
      );
      // A pair and a multi-byte character in one run decode together.
      expect(rdnValue('cn=\\26\\C3\\A9,ou=users')).to.equal('&é');
      // A byte order mark is part of the value, not a stream prefix.
      expect(rdnValue('cn=\\EF\\BB\\BFx,ou=users')).to.equal('\uFEFFx');
      // An octet that is no UTF-8 character stands for the replacement one.
      expect(rdnValue('cn=a\\E9b,ou=users')).to.equal('a\uFFFDb');
      // Only a pair of hex digits is an octet; anything else is taken as
      // written, and a backslash at the end is kept.
      expect(rdnValue('cn=a\\2z,ou=users')).to.equal('a2z');
      expect(rdnValue('cn=a\\')).to.equal('a\\');
    });

    it('should read back what escapeDnValue wrote', () => {
      for (const value of [
        'a+b@example.com',
        'Smith, John',
        'Rémi',
        ' ',
        'a\\ ',
        ' lead',
        '#lead',
        'tail ',
      ])
        expect(rdnValue(`cn=${escapeDnValue(value)},ou=users`)).to.equal(value);
    });
  });

  describe('dnPath', () => {
    const top = 'ou=organization,dc=example,dc=com';
    it('should read an organization’s path from its DN, under the top', () => {
      expect(dnPath(`ou=Backend,ou=Engineering,${top}`, top, ' / ')).to.equal(
        'Engineering / Backend'
      );
      expect(
        dnPath(`ou=Sales, OU=Organization,dc=example,dc=com`, top, ' / ')
      ).to.equal('Sales');
      // An escaped comma stays in its name.
      expect(dnPath(`ou=R\\, D,ou=Engineering,${top}`, top, ' > ')).to.equal(
        'Engineering > R, D'
      );
    });

    it('should name an organization by itself outside the tree, and the top by its name', () => {
      expect(dnPath('ou=Elsewhere,dc=example,dc=com', top, ' / ')).to.equal(
        'Elsewhere'
      );
      expect(dnPath(top, top, ' / ')).to.equal('organization');
      expect(dnPath('ou=Sales,ou=x', undefined, ' / ')).to.equal('Sales');
    });
  });

  describe('parentDn and comparableDn', () => {
    it('should keep their reading of a DN', () => {
      expect(parentDn('cn=Smith\\, John,ou=users')).to.equal('ou=users');
      expect(parentDn('cn=a, ou=users')).to.equal('ou=users');
      expect(parentDn('cn=a')).to.equal(undefined);
      expect(parentDn('cn=a,')).to.equal(undefined);
      expect(comparableDn('CN=a , OU=Users,dc=x')).to.equal(
        'cn=a,ou=users,dc=x'
      );
      expect(comparableDn(' cn=a , , dc=x ')).to.equal(' cn=a,,dc=x ');
    });
  });
});
