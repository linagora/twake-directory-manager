/**
 * The image's plugin that serves the deployment's console settings
 * (docker/consoleSettings.mjs): how it reads its variables.
 */
import { expect } from 'chai';

describe('docker/consoleSettings', () => {
  /** The plugin, an ES module of ldap-rest's: imported as one. */
  const plugin = async (): Promise<{
    appList: (value?: string) => unknown[];
    passwordRules: (value?: string) => unknown;
  }> => {
    // Named through a variable: the type checker reads no plain JavaScript.
    const path = '../../docker/consoleSettings.mjs';
    return (await import(path)) as {
      appList: (value?: string) => unknown[];
      passwordRules: (value?: string) => unknown;
    };
  };

  /** What the plugin warned of while `act` ran. */
  const warnings = async (act: () => Promise<void>): Promise<unknown[]> => {
    const warn = console.warn;
    const warned: unknown[] = [];
    console.warn = (...args: unknown[]): void => {
      warned.push(args[0]);
    };
    try {
      await act();
    } finally {
      console.warn = warn;
    }
    return warned;
  };

  it('should publish ldap-rest’s placeholder member, its default when unset (#463)', async () => {
    const path = '../../docker/consoleSettings.mjs';
    const { default: Plugin } = (await import(path)) as {
      default: {
        prototype: {
          getConfigApiData(this: { config?: object }): {
            groupDummyUser: string;
          };
        };
      };
    };
    // As ldap-rest parsed DM_GROUP_DUMMY_USER, and without it
    const served = (config: object): string =>
      Plugin.prototype.getConfigApiData.call({ config }).groupDummyUser;
    expect(
      served({ group_dummy_user: 'uid=fakeUser,ou=users,dc=example,dc=com' })
    ).to.equal('uid=fakeUser,ou=users,dc=example,dc=com');
    expect(served({})).to.equal('cn=fakeuser');
  });

  it('should read DM_CONSOLE_APP_LIST as a JSON array, or none', async () => {
    // Unchecked here: the console checks each application (console/apps).
    const workplace = [
      { name: 'Calendar', link: 'https://calendar.twake.local/' },
      { name: 'Mail', link: 'https://mail.twake.local/' },
    ];
    const { appList } = await plugin();
    const fine = await warnings(async () => {
      expect(appList(undefined)).to.deep.equal([]);
      expect(appList(' ')).to.deep.equal([]);
      expect(appList(JSON.stringify(workplace))).to.deep.equal(workplace);
    });
    expect(fine).to.deep.equal([]);
    const wrong = await warnings(async () => {
      expect(appList('{not json')).to.deep.equal([]);
      expect(appList('{"name": "Mail"}')).to.deep.equal([]);
    });
    expect(wrong).to.have.length(2);
  });

  const rules = {
    en: 'The password must be at least 12 characters long.',
    mn: 'Нууц үг багадаа 12 урттай байх ёстой.',
  };

  it('should read DM_CONSOLE_PASSWORD_RULES by language, or as one text', async () => {
    const { passwordRules } = await plugin();
    const warned = await warnings(async () => {
      expect(passwordRules(undefined)).to.equal('');
      expect(passwordRules(' ')).to.equal('');
      expect(passwordRules(JSON.stringify(rules))).to.deep.equal(rules);
      // Plain words are said in every language.
      expect(passwordRules(` ${rules.en} `)).to.equal(rules.en);
      // A value that is no text is left out, the others kept.
      expect(
        passwordRules('{"en": "Twelve characters", "mn": 12}')
      ).to.deep.equal({ en: 'Twelve characters' });
    });
    expect(warned).to.deep.equal([]);
  });

  it('should say no rules, and warn, for JSON that is no object of texts', async () => {
    // Served as written, braces and quotes would sit under every field.
    const { passwordRules } = await plugin();
    const warned = await warnings(async () => {
      expect(passwordRules('{"en": "Twelve characters"')).to.equal('');
      expect(passwordRules('["Twelve characters"]')).to.equal('');
      expect(passwordRules('"Twelve characters"')).to.equal('');
      // An object, but no text in it.
      expect(passwordRules('{"en": 12}')).to.equal('');
      expect(passwordRules('{}')).to.equal('');
    });
    expect(warned).to.have.length(5);
  });
});
