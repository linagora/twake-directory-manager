/**
 * Tell the console what the deployment decided about it.
 *
 * The console reads everything from ldap-rest's config API, under
 * `features`; this plugin adds `features.console`. What it carries:
 *
 * - `hiddenAttributes`, from DM_CONSOLE_HIDDEN_ATTRIBUTES (comma-separated):
 *   attributes the console leaves out of its forms, cards, lists and CSV
 *   files. The Twake schemas describe attributes nothing in a given
 *   deployment acts on, and an administrator filling one in expects an
 *   effect there is none of.
 *
 * - `fullNameFormat`, from DM_CONSOLE_FULL_NAME_FORMAT: how a form writes a
 *   full name from its parts, `{givenName}` and `{surname}` standing for the
 *   attributes of those schema roles — `{surname} {givenName}` where the
 *   family name comes first. Empty leaves it to the console's own default.
 *
 * - `appList`, from DM_CONSOLE_APP_LIST: the Workplace's applications the
 *   header offers (#392), a JSON array in Twake Calendar's `appList`
 *   format, `[{ "name": "Mail", "link": "https://…", "icon": "https://…" }]`.
 *   Unset, or not a JSON array, offers none; the console leaves out an
 *   entry without a name or whose link or icon is no web address.
 *
 * - `passwordRules`, from DM_CONSOLE_PASSWORD_RULES: what the directory's
 *   password policy asks, in words an administrator reads under every
 *   password field and in place of the directory's refusal, a CSV import's
 *   too. A JSON object by language, `{"en": "…", "mn": "…"}`, or one text
 *   for every language; JSON that is no object of texts gives none.
 *   The console cannot say it itself: an organization's administrators may
 *   not read the policy, and the quality module's rules are not in it.
 *
 * - `groupDummyUser`, ldap-rest's own `--group-dummy-user`
 *   (DM_GROUP_DUMMY_USER): the member its groups plugin puts in a group left
 *   with none, which its groups routes leave out but its audit records. The
 *   console leaves it out of the History (#463). Its groups plugin does not
 *   publish it yet (linagora/ldap-rest#961); read from ldap-rest's
 *   configuration, which parses this option, with its default.
 *
 * The console's own are read from the environment rather than from
 * ldap-rest's configuration, which only parses the options ldap-rest itself
 * declares. Declared all the same (`optionDefinitions`): ldap-rest reports at startup a `DM_*` variable
 * no option reads.
 *
 * Loaded by the image through DM_CONSOLE_PLUGINS, by its path.
 */
import DmPlugin from 'ldap-rest/plugin';

/**
 * DM_CONSOLE_APP_LIST, read: a JSON array, or none.
 *
 * @param {string | undefined} value the variable
 * @returns {unknown[]} the applications, unchecked: the console checks them
 */
export function appList(value) {
  if (!value || !value.trim()) return [];
  try {
    const list = JSON.parse(value);
    if (Array.isArray(list)) return list;
  } catch {
    // Said below, as for a value that parses to something else.
  }
  console.warn(
    'DM_CONSOLE_APP_LIST is not a JSON array: no application offered'
  );
  return [];
}

/**
 * DM_CONSOLE_PASSWORD_RULES, read: the texts by language, or one text.
 *
 * @param {string | undefined} value the variable
 * @returns {string | Record<string, string>} the rules, '' when unset
 */
export function passwordRules(value) {
  const text = (value || '').trim();
  if (!text) return '';
  // Plain words: one text, said in every language. What looks like JSON
  // and is no object of texts would be shown as it is written, braces and
  // quotes included, under every password field.
  if (!/^[[{"]/.test(text)) return text;
  try {
    const texts = JSON.parse(text);
    const said =
      texts && typeof texts === 'object' && !Array.isArray(texts)
        ? Object.entries(texts).filter(([, words]) => typeof words === 'string')
        : [];
    if (said.length) return Object.fromEntries(said);
  } catch {
    // Said below, as for JSON that holds no text.
  }
  console.warn(
    'DM_CONSOLE_PASSWORD_RULES is no JSON object holding a text: no rules said'
  );
  return '';
}

export default class ConsoleSettings extends DmPlugin {
  static optionDefinitions = {
    console_hidden_attributes: {
      type: 'string',
      env: 'DM_CONSOLE_HIDDEN_ATTRIBUTES',
    },
    console_full_name_format: {
      type: 'string',
      env: 'DM_CONSOLE_FULL_NAME_FORMAT',
    },
    console_app_list: { type: 'string', env: 'DM_CONSOLE_APP_LIST' },
    console_password_rules: {
      type: 'string',
      env: 'DM_CONSOLE_PASSWORD_RULES',
    },
  };

  constructor(...args) {
    super(...args);
    this.name = 'consoleSettings';
    this.roles = ['configurable'];
    this.configApiKey = 'console';
  }

  getConfigApiData() {
    return {
      hiddenAttributes: (process.env.DM_CONSOLE_HIDDEN_ATTRIBUTES || '')
        .split(',')
        .map(name => name.trim())
        .filter(Boolean),
      fullNameFormat: process.env.DM_CONSOLE_FULL_NAME_FORMAT || '',
      appList: appList(process.env.DM_CONSOLE_APP_LIST),
      passwordRules: passwordRules(process.env.DM_CONSOLE_PASSWORD_RULES),
      groupDummyUser: this.config?.group_dummy_user || 'cn=fakeuser',
    };
  }
}
