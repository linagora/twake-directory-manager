import { expect } from 'chai';
import { EntityImport } from '../../src/components/EntityImport';
import { Translator } from '../../src/i18n';
import { users } from '../fixtures/entities';
import { writeCsv } from '../../src/csv';
import { drivenImport } from '../support/importer';

describe('EntityImport', () => {
  /** An import drawn into the page, its file read as the input would. */
  const drawn = (language = 'en') => {
    const root = document.createElement('div');
    document.body.append(root);
    const importer = new EntityImport({
      entity: users,
      translator: new Translator(language),
      pointerOptions: () => Promise.resolve([]),
      create: () => Promise.resolve(),
      onDone: () => undefined,
      onClose: () => undefined,
    });
    importer.render(root);
    /** Choose a file in the input, as the reader does, and let it be read. */
    const read = async (content: string, name = 'x.csv'): Promise<void> => {
      const input = root.querySelector<HTMLInputElement>('[data-import-file]');
      if (!input) throw new Error('no file input');
      Object.defineProperty(input, 'files', {
        configurable: true,
        value: [new File([content], name, { type: 'text/csv' })],
      });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 0));
    };
    return { root, importer, read };
  };

  it('should move the focus to the lead of each step, once', async () => {
    // Each step replaced the panel's content and the focus fell to the page;
    // a screen reader heard nothing of what the step said (#213).
    const { root, read } = drawn();
    expect(root.querySelector('[data-step-lead]')).to.equal(null);
    expect(document.activeElement).to.equal(document.body);
    await read('Identifier,Name\nA1,Ann\n');
    const lead = root.querySelector<HTMLElement>('p[data-step-lead]');
    expect(lead?.textContent).to.include('x.csv');
    expect(lead?.getAttribute('tabindex')).to.equal('-1');
    expect(document.activeElement).to.equal(lead);
    // A column mapped otherwise repaints the step: the select, drawn anew,
    // keeps the focus rather than the lead or the page
    const select = root.querySelector<HTMLSelectElement>(
      '[data-import-map="0"]'
    );
    if (!select) throw new Error('no mapping select');
    select.focus();
    select.dispatchEvent(new Event('change'));
    const fresh = root.querySelector('[data-import-map="0"]');
    expect(fresh).to.not.equal(select);
    expect(document.activeElement).to.equal(fresh);
  });

  it('should give the focus to the file input when another file is asked for', async () => {
    // The file step has no lead; the button pressed is gone with the step.
    const { root, read } = drawn();
    await read('Identifier,Name\nA1,Ann\n');
    const restart = root.querySelector<HTMLElement>('[data-import-restart]');
    if (!restart) throw new Error('no restart button');
    restart.focus();
    restart.click();
    expect(document.activeElement).to.equal(
      root.querySelector('[data-import-file]')
    );
  });

  it('should not take the focus from elsewhere on the page when a step completes', async () => {
    // A file read, or the last row written, while the reader is on the
    // language select: the step is drawn, the focus stays where it is.
    const { root, read } = drawn();
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    elsewhere.focus();
    await read('Identifier,Name\nA1,Ann\n');
    expect(root.querySelector('[data-step-lead]')).to.not.equal(null);
    expect(document.activeElement).to.equal(elsewhere);
  });

  it('should focus the error of an empty file, the second one too', async () => {
    // The second empty file in a row changed nothing the paint could see,
    // and the focus fell to the page with the input it replaced.
    const { root, read } = drawn('fr');
    await read('');
    const lead = root.querySelector<HTMLElement>('p.dc-error[data-step-lead]');
    expect(lead?.textContent).to.equal(
      'Ce fichier ne contient aucune ligne à importer.'
    );
    expect(document.activeElement).to.equal(lead);
    root.querySelector<HTMLElement>('[data-import-file]')?.focus();
    await read('');
    expect(document.activeElement).to.equal(
      root.querySelector('p.dc-error[data-step-lead]')
    );
  });

  it('should say a password refused for its strength in the deployment’s words', async () => {
    const sales = 'ou=Sales,ou=organization,dc=example,dc=com';
    const rules = {
      en: 'At least 12 characters, with a digit.',
      mn: 'Багадаа 12 тэмдэгт, нэг тоотой.',
    };
    const driven = drivenImport({
      entity: users,
      translator: new Translator('mn'),
      passwordRules: rules,
      pointerOptions: () => Promise.resolve([{ dn: sales, label: 'Sales' }]),
      create: () =>
        Promise.reject(
          Object.assign(
            new Error(
              'The directory refused this write to uid=jo,ou=users,dc=example,dc=com: ConstraintViolationError: Password fails quality checking policy Code: 0x13'
            ),
            { status: 400 }
          )
        ),
      onDone: () => undefined,
      onClose: () => undefined,
    });
    const columns = [
      'uid',
      'cn',
      'mail',
      'userPassword',
      'twakeDepartmentLink',
    ];
    await driven.choose(
      writeCsv([columns, ['jo', 'Jo', 'jo@example.com', 'weak', 'Sales']])
    );
    await driven.map(columns);
    await driven.check();
    await driven.run();
    expect(
      driven.root.querySelector('.dc-import-problems .dc-import-message')
        ?.textContent
    ).to.equal(`Нууц үгийг хүлээн аваагүй. ${rules.mn}`);
  });
});
