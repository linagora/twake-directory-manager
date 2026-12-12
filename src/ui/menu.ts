/**
 * A menu of buttons worked from the keyboard as well as the mouse.
 *
 * @module twake-directory-manager/ui/menu
 */

/**
 * The More menu, worked from the keyboard as well as the mouse: the button
 * says whether it is open; the arrows, Home and End walk its items, which
 * Tab reaches too; Escape closes it and gives the focus back to the button,
 * and so does leaving it.
 *
 * Used by the card's More menu and the lists' Export all.
 *
 * @param toggle the button that opens it
 * @param menu the element holding the items (`role="menuitem"`), hidden
 *   while closed, a sibling of the button inside one holder
 * @returns what closes the menu, giving the focus back to its button
 */
export function bindMenu(toggle: HTMLElement, menu: HTMLElement): () => void {
  const holder = toggle.parentElement;
  if (!holder) return () => undefined;
  const items = (): HTMLElement[] =>
    Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  // A click elsewhere closes it. Not on the focus leaving it: a browser
  // that does not focus a button it clicks (Safari) would close the menu
  // under the pointer before the click reached the item.
  const outside = (event: Event): void => {
    if (!holder.contains(event.target as Node)) close(false);
  };
  const open = (last = false): void => {
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside);
    const list = items();
    list[last ? list.length - 1 : 0]?.focus();
  };
  const close = (refocus: boolean): void => {
    document.removeEventListener('pointerdown', outside);
    if (menu.hidden) return;
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (refocus) toggle.focus();
  };
  toggle.addEventListener('click', () => (menu.hidden ? open() : close(false)));
  toggle.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open(event.key === 'ArrowUp');
    }
  });
  menu.addEventListener('keydown', event => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const next: Record<string, number> = {
      ArrowDown: (at + 1) % list.length,
      ArrowUp: (at - 1 + list.length) % list.length,
      Home: 0,
      End: list.length - 1,
    };
    if (event.key === 'Escape') {
      // The menu closes, not the page or the panel behind it.
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key in next) {
      event.preventDefault();
      list[next[event.key]]?.focus();
    }
  });
  // Tab past its last item, or back before the button, closes it too.
  holder.addEventListener('focusout', event => {
    const target = event.relatedTarget as Node | null;
    if (target && !holder.contains(target)) close(false);
  });
  return () => close(true);
}
