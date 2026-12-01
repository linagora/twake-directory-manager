/**
 * The image's plugin that serves the deployment's console settings
 * (docker/consoleSettings.mjs): how it reads its variables.
 */
import { expect } from 'chai';

describe('docker/consoleSettings', () => {
  /** The plugin, an ES module of ldap-rest's: imported as one. */
  const plugin = async (): Promise<{
    passwordRules: (value?: string) => unknown;
  }> => {
    // Named through a variable: the type checker reads no plain JavaScript.
    const path = '../../docker/consoleSettings.mjs';
    return (await import(path)) as {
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
    });
    expect(warned).to.have.length(3);
  });
});
