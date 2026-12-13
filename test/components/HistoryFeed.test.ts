/**
 * The records of the History read page after page, and the folded section
 * of a card (src/components/HistoryFeed.ts, #419): Show more adds under the
 * records shown and takes the focus there, a failure keeps what is shown,
 * a section whose first read failed reads again when opened again.
 */
import { expect } from 'chai';

import type { AuditPage, AuditRecord } from '../../src/api/audit';
import { HistorySection } from '../../src/components/HistoryFeed';
import type { HistoryNaming } from '../../src/components/HistoryList';
import { Translator } from '../../src/i18n';
import { render } from '../../src/shared/html';
import { until } from '../support/act';
import { page } from '../support/dom';

const users = 'ou=users,dc=example,dc=com';

const naming: HistoryNaming = {
  translator: new Translator('en'),
  entities: [],
  pathOf: dn => dn,
};

const record = (mobile: string): AuditRecord => ({
  time: '2026-12-12T10:00:00.000Z',
  actor: 'sophie.martin',
  dn: `uid=alice,${users}`,
  type: 'account',
  operation: 'changed',
  deltas: { mobile: { added: [mobile] } },
});

/** A section drawn, its reads answered in order: a page, or an error. */
function section(answers: (AuditPage | Error)[]): {
  container: HTMLElement;
  asked: (string | undefined)[];
} {
  const asked: (string | undefined)[] = [];
  const container = page();
  const history = new HistorySection({
    naming,
    load: cursor => {
      asked.push(cursor);
      const answer = answers.shift() ?? { records: [] };
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    },
    failure: err => ({ message: `Failed: ${(err as Error).message}` }),
  });
  render(container, history.markup());
  history.bind(container);
  return { container, asked };
}

const fold = (container: HTMLElement): HTMLDetailsElement =>
  container.querySelector('[data-history]') as HTMLDetailsElement;
const body = (container: HTMLElement): string =>
  container.querySelector('[data-history-body]')?.textContent ?? '';
const items = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.querySelectorAll('[data-history-record]'));
const more = (container: HTMLElement): HTMLButtonElement | null =>
  container.querySelector('[data-history-more]');
const failure = (container: HTMLElement): HTMLElement =>
  container.querySelector('[data-history-failure]') as HTMLElement;

describe('HistoryFeed', () => {
  it('should read nothing until opened, then add the next records under those shown', async () => {
    const { container, asked } = section([
      { records: [record('+33 1')], cursor: '41' },
      { records: [record('+33 2')] },
    ]);
    expect(fold(container).open).to.equal(false);
    expect(container.querySelector('summary')?.textContent).to.equal('History');
    expect(asked).to.deep.equal([]);
    fold(container).open = true;
    await until(() => items(container).length === 1);
    expect(asked).to.deep.equal([undefined]);
    expect(body(container)).to.include('Mobile: — → +33 1');
    const first = items(container)[0];
    // Closed and opened again, it reads nothing more
    fold(container).open = false;
    fold(container).open = true;
    expect(asked).to.have.length(1);

    const button = more(container) as HTMLButtonElement;
    button.click();
    // Inert while it reads, the focus left where it was: a second click
    // asks nothing more
    expect(button.getAttribute('aria-disabled')).to.equal('true');
    expect(button.getAttribute('aria-busy')).to.equal('true');
    expect(button.disabled).to.equal(false);
    button.click();
    await until(() => items(container).length === 2);
    expect(asked).to.deep.equal([undefined, '41']);
    // Added, not drawn again: the record shown stays the same element
    expect(items(container)[0]).to.equal(first);
    // The focus on the first record added, the button gone
    expect(document.activeElement).to.equal(items(container)[1]);
    expect(more(container)).to.equal(null);
  });

  it('should keep the records shown when Show more fails, and let it be tried again', async () => {
    const { container, asked } = section([
      { records: [record('+33 1')], cursor: '41' },
      new Error('down'),
      { records: [record('+33 2')], cursor: '40' },
    ]);
    fold(container).open = true;
    await until(() => items(container).length === 1);
    more(container)?.click();
    await until(() => !failure(container).hidden);
    expect(failure(container).textContent).to.equal('Failed: down');
    expect(items(container)).to.have.length(1);
    expect(more(container)?.hasAttribute('aria-disabled')).to.equal(false);
    expect(more(container)?.hasAttribute('aria-busy')).to.equal(false);
    expect(failure(container).getAttribute('role')).to.equal('alert');

    more(container)?.click();
    await until(() => items(container).length === 2);
    expect(asked).to.deep.equal([undefined, '41', '41']);
    expect(failure(container).hidden).to.equal(true);
    expect(more(container)).to.not.equal(null);
  });

  it('should say when nothing is recorded in the branches read', async () => {
    const { container } = section([{ records: [] }]);
    fold(container).open = true;
    await until(() => body(container).includes('No change'));
    expect(body(container)).to.equal(
      'No change to this entry is recorded in the branches you read.'
    );
  });

  it('should say why the first read failed, and read again when opened again', async () => {
    const { container, asked } = section([
      new Error('refused'),
      { records: [record('+33 1')] },
    ]);
    fold(container).open = true;
    await until(() => body(container).includes('Failed'));
    expect(body(container)).to.equal('Failed: refused');
    expect(container.querySelector('.dc-error-block')).to.not.equal(null);
    // Once the section has taken the failure in
    await new Promise(resolve => setTimeout(resolve, 0));
    fold(container).open = false;
    fold(container).open = true;
    await until(() => items(container).length === 1);
    expect(asked).to.have.length(2);
  });
});
