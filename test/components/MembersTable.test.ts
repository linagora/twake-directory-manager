import { expect } from 'chai';

import { MembersTable } from '../../src/components/MembersTable';
import { render } from '../../src/shared/html';
import { Translator } from '../../src/i18n';
import { page } from '../support/dom';

describe('MembersTable', () => {
  const items = Array.from({ length: 60 }, (_, index) => ({
    id: `uid=m${index},ou=users,dc=example,dc=com`,
    label: `m${index}`,
  }));

  it('should draw the page asked last, not one whose answer came late (#416)', async () => {
    // Next twice, before the first page read answers: the buttons still
    // stand on the page that was drawn.
    const answers: (() => void)[] = [];
    const container = page();
    const table = new MembersTable({
      translator: new Translator('en'),
      items,
      label: 'Members',
      group: 'staff',
      read: () => new Promise<void>(resolve => answers.push(resolve)),
      bindRemove: () => undefined,
      onOpen: () => undefined,
    });
    render(container, table.markup());
    table.bind(container);
    const press = (delta: string): void =>
      container
        .querySelector<HTMLElement>(`[data-members-page="${delta}"]`)
        ?.click();
    const shown = (): string[] =>
      Array.from(container.querySelectorAll('[data-member-id]')).map(
        cell => cell.textContent?.trim() ?? ''
      );
    press('1');
    press('1');
    // The first turn answers while the last one still waits: it draws
    // nothing, for the page it read is not the page asked for.
    answers[0]();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(shown()[0]).to.equal('m0');
    answers[1]();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(shown()[0]).to.equal('m50');
    expect(shown()).to.have.length(10);
  });
});
