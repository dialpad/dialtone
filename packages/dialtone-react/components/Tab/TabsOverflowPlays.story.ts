// Play functions for the overflow stories in Tabs.stories.tsx: browser checks for layout, scrolling, focus and where the
// More menu renders, which a simulated DOM can't make. The Storybook test runner plays them in CI.
// The play functions of Tabs.stories.js, as TypeScript.
import { expect, userEvent, waitFor } from 'storybook/test';

interface PlayContext { canvasElement: HTMLElement }

const need = <T>(value: T | null | undefined): T => {
  if (value == null) throw new Error('A play function expected an element that is not in the story');
  return value;
};

// Checks each scroll row in the story: arriving on a tab far down the row, then a keyboard move.
export async function scrollPlay ({ canvasElement }: PlayContext) {
  const doc = canvasElement.ownerDocument;
  const view = need(doc.defaultView);
  // A page that can scroll, scrolled a little, so the checks can tell if the keyboard moves it.
  doc.body.style.minBlockSize = '200vh';
  view.scrollTo(0, 10);
  try {
    for (const viewport of canvasElement.querySelectorAll<HTMLElement>('[data-qa="dt-tab-group-scroll-viewport"]')) {
      const vertical = need(viewport.querySelector('[role="tablist"]')).getAttribute('aria-orientation') === 'vertical';
      const style = view.getComputedStyle(viewport);
      const rtl = !vertical && style.direction === 'rtl';
      const inset = parseFloat(vertical ? style.scrollPaddingBlockStart : style.scrollPaddingInlineStart);
      const position = () => Math.abs(vertical ? viewport.scrollTop : viewport.scrollLeft);
      const max = () => (vertical
        ? viewport.scrollHeight - viewport.clientHeight
        : viewport.scrollWidth - viewport.clientWidth);
      // A tab's distance from the viewport's logical start and end edges.
      const gaps = (tab: Element) => {
        const t = tab.getBoundingClientRect();
        const v = viewport.getBoundingClientRect();
        if (vertical) return { start: t.top - v.top, end: v.bottom - t.bottom };
        if (rtl) return { start: v.right - t.right, end: t.left - v.left };
        return { start: t.left - v.left, end: v.right - t.right };
      };
      // Clear of both fades, unless the row is scrolled all the way toward that edge.
      const clearOfFades = (tab: Element) => {
        const { start, end } = gaps(tab);
        return (position() <= 1 || start >= inset - 1) && (position() >= max() - 1 || end >= inset - 1);
      };

      // The row scrolls: in a flex row it shrinks to fit, and a column never scrolls sideways.
      expect(max()).toBeGreaterThan(0);
      if (vertical) expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);

      const selected = need(viewport.querySelector<HTMLElement>('[aria-selected="true"]'));
      await waitFor(() => expect(clearOfFades(selected)).toBe(true));

      // Focusing may bring the row into view; the keyboard move after it mustn't move the page.
      selected.focus();
      const pageScroll = [view.scrollX, view.scrollY];
      await userEvent.keyboard(vertical ? '{ArrowDown}' : (rtl ? '{ArrowLeft}' : '{ArrowRight}'));
      const focused = need(doc.activeElement);
      expect(focused).not.toBe(selected);
      expect(clearOfFades(focused)).toBe(true);
      expect([view.scrollX, view.scrollY]).toEqual(pageScroll);
    }
  } finally {
    doc.body.style.minBlockSize = '';
    view.scrollTo(0, 0);
  }
}

// overflow="menu": the default More, the trigger recipes and link tabs. More alone (collapsed) is in the playground.
const menuExample = (canvasElement: HTMLElement, name: string) => need(
  canvasElement.querySelector<HTMLElement>(`[data-qa="tabs-menu-${name}"]`),
);
const moreOf = (group: HTMLElement) => need(group.querySelector<HTMLElement>('[data-qa="dt-tab-overflow"]'));
const visibleTabs = (group: HTMLElement) => [...group.querySelectorAll<HTMLElement>('[role="tab"]')]
  .filter(tab => getComputedStyle(tab).visibility !== 'hidden');
// The group's open menu, which renders in the body by default: found through More's aria-controls.
const menuOf = (group: HTMLElement) => group.ownerDocument
  .getElementById(need(moreOf(group).getAttribute('aria-controls')));
const menuRows = (group: HTMLElement) => [
  ...(menuOf(group)?.querySelectorAll<HTMLElement>('[data-qa="dt-tab-overflow-item"]') ?? []),
];
const openMenuWith = async (group: HTMLElement, key: string) => {
  // More shows once the group has measured its tabs.
  const more = need(group.querySelector<HTMLElement>('[data-qa="dt-tab-group-more"]'));
  await waitFor(() => expect(getComputedStyle(more).visibility).toBe('visible'));
  moreOf(group).focus();
  await userEvent.keyboard(key);
  await waitFor(() => expect(moreOf(group).getAttribute('aria-expanded')).toBe('true'));
};

export async function overflowMenuPlay ({ canvasElement }: PlayContext) {
  const doc = canvasElement.ownerDocument;
  const group = menuExample(canvasElement, 'default');
  const more = moreOf(group);

  // The selected tab, far down the list, is pinned last in the row, with its place in the whole set.
  await waitFor(() => expect(visibleTabs(group).at(-1)?.getAttribute('aria-selected')).toBe('true'));
  expect(visibleTabs(group).at(-1)?.getAttribute('aria-posinset')).toBe('9');

  // Down opens on the first row, Up on the last; Escape returns to More.
  await openMenuWith(group, '{ArrowDown}');
  await waitFor(() => expect(doc.activeElement).toBe(menuRows(group)[0]));
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(doc.activeElement).toBe(more));
  await openMenuWith(group, '{ArrowUp}');
  await waitFor(() => expect(doc.activeElement).toBe(menuRows(group).at(-1)));
  await userEvent.keyboard('{Escape}');

  // A resize that hides the focused tab hands focus to More: it never lands on the page.
  const groupEl = need(group.querySelector<HTMLElement>('[data-qa="dt-tab-group"]'));
  visibleTabs(group)[0].focus();
  groupEl.style.inlineSize = '160px';
  try {
    await waitFor(() => expect(doc.activeElement).toBe(more));
  } finally {
    groupEl.style.inlineSize = '';
  }
}

// A group in a box that clips: by default the menu renders in the body and shows whole; with overflowMenuProps appendTo
// 'parent' it stays in More's wrapper and the box cuts it off. The play opens each menu, checks which rows a pointer
// reaches, and closes it.
const reachableRows = (doc: Document, menu: HTMLElement) => [
  ...menu.querySelectorAll<HTMLElement>('[data-qa="dt-tab-overflow-item"]'),
].filter((row) => {
  const r = row.getBoundingClientRect();
  return row.contains(doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
});

export async function overflowMenuClippedPlay ({ canvasElement }: PlayContext) {
  const doc = canvasElement.ownerDocument;
  const counts: Record<string, { inBox: boolean; rows: number; reachable: number }> = {};
  for (const name of ['body', 'parent', 'column']) {
    const box = need(canvasElement.querySelector<HTMLElement>(`[data-qa="tabs-clip-${name}"]`));
    await openMenuWith(box, '{ArrowDown}');
    const menu = need(menuOf(box));
    await waitFor(() => expect(menuRows(box).length).toBeGreaterThan(0));
    const rows = menuRows(box).length;
    counts[name] = { inBox: box.contains(menu), rows, reachable: reachableRows(doc, menu).length };
    await userEvent.keyboard('{Escape}');
  }
  // In the body every row is in reach; kept in More's wrapper, the box clips the menu.
  expect(counts.parent.inBox).toBe(true);
  expect(counts.parent.reachable).toBeLessThan(counts.parent.rows);
  expect(counts.body.inBox).toBe(false);
  expect(counts.body.reachable).toBe(counts.body.rows);
  expect(counts.column.inBox).toBe(false);
  expect(counts.column.reachable).toBe(counts.column.rows);
}

// A More menu with more rows than fit: by default it gets the Dialtone scrollbar (created after the fade-in), and
// with overflowMenuProps.scrollbar false it keeps the native one. Either way End reaches the last row, scrolled into
// view, and Escape returns focus to More.
export async function overflowMenuLongPlay ({ canvasElement }: PlayContext) {
  const doc = canvasElement.ownerDocument;
  for (const name of ['scrollbar', 'native']) {
    const box = need(canvasElement.querySelector<HTMLElement>(`[data-qa="tabs-long-${name}"]`));
    await openMenuWith(box, '{ArrowDown}');
    await waitFor(() => expect(doc.activeElement).toBe(menuRows(box)[0]));
    // The menu (More's aria-controls) holds the popover's content region, which scrolls.
    const content = need(need(menuOf(box)).querySelector<HTMLElement>('.d-popover__content'));
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
    // A browser without scroll-driven animations (Firefox today) keeps the native scrollbar, as designed.
    if (name === 'scrollbar' && 'ScrollTimeline' in need(doc.defaultView)) {
      await waitFor(() => expect(content.hasAttribute('data-overlayscrollbars')).toBe(true), { timeout: 3000 });
    } else if (name === 'native') {
      expect(content.hasAttribute('data-overlayscrollbars')).toBe(false);
    }

    await userEvent.keyboard('{End}');
    const last = need(menuRows(box).at(-1));
    await waitFor(() => expect(doc.activeElement).toBe(last));
    const row = last.getBoundingClientRect();
    const view = content.getBoundingClientRect();
    expect(row.top >= view.top - 1 && row.bottom <= view.bottom + 1).toBe(true);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(doc.activeElement).toBe(moreOf(box)));
  }
}

// Every tab hidden in More, a late tab selected: the menu opens on the selected row, by key or by click, in the body
// or in More's wrapper, with the Dialtone scrollbar or the native one.
export async function overflowMenuAllHiddenPlay ({ canvasElement }: PlayContext) {
  const doc = canvasElement.ownerDocument;
  const view = need(doc.defaultView);
  for (const name of ['body-scrollbar', 'body-native', 'parent-scrollbar', 'parent-native']) {
    const box = need(canvasElement.querySelector<HTMLElement>(`[data-qa="tabs-hidden-${name}"]`));
    for (const how of ['key', 'click']) {
      // More just above the viewport's middle on a page that scrolls, so a page scroll on open would show.
      box.scrollIntoView({ block: 'center' });
      const pageScroll = view.scrollY;
      expect(pageScroll).toBeGreaterThan(0);
      if (how === 'key') {
        await openMenuWith(box, '{ArrowDown}');
      } else {
        const more = need(box.querySelector<HTMLElement>('[data-qa="dt-tab-group-more"]'));
        await waitFor(() => expect(getComputedStyle(more).visibility).toBe('visible'));
        await userEvent.click(need(box.querySelector<HTMLElement>('[data-qa="dt-tab-overflow"]')));
      }
      const selected = need(menuRows(box).find(row => row.getAttribute('aria-checked') === 'true'));
      await waitFor(() => expect(doc.activeElement).toBe(selected));
      // The menu (More's aria-controls) holds the popover's content region, which scrolls.
      const content = need(need(menuOf(box)).querySelector<HTMLElement>('.d-popover__content'));
      expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
      // The Dialtone scrollbar is built a task after the focus move; a browser without scroll-driven animations
      // (Firefox today) keeps the native one, as designed.
      if (name.endsWith('-scrollbar') && 'ScrollTimeline' in view) {
        await waitFor(() => expect(content.hasAttribute('data-overlayscrollbars')).toBe(true), { timeout: 3000 });
      } else if (name.endsWith('-native')) {
        expect(content.hasAttribute('data-overlayscrollbars')).toBe(false);
      }
      // Revealing the row scrolls the menu only: the page stays where it was.
      expect(view.scrollY).toBe(pageScroll);
      await waitFor(() => {
        const row = selected.getBoundingClientRect();
        const bounds = content.getBoundingClientRect();
        expect(row.top >= bounds.top - 1 && row.bottom <= bounds.bottom + 1).toBe(true);
      });
      // The arrow keys continue from the selected row, not from the first.
      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => expect(doc.activeElement).toBe(menuRows(box)[menuRows(box).indexOf(selected) + 1]));

      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(moreOf(box).getAttribute('aria-expanded')).toBe('false'));
    }
  }
}

// overflow="menu" in a column: More at the bottom; its menu opens beside the column, on the inline-end side.
export async function menuVerticalPlay ({ canvasElement }: PlayContext) {
  const group = need(canvasElement.querySelector<HTMLElement>('[data-qa="tabs-menu-vertical"]'));
  const rtl = getComputedStyle(group).direction === 'rtl';
  // The selected tab, far down the list, is pinned last in the column.
  await waitFor(() => expect(visibleTabs(group).at(-1)?.getAttribute('aria-selected')).toBe('true'));

  // Down opens on the first row, beside the column. (Up on More goes back to the column's last tab.)
  await openMenuWith(group, '{ArrowDown}');
  const doc = canvasElement.ownerDocument;
  await waitFor(() => expect(doc.activeElement).toBe(menuRows(group)[0]));
  // Beside the column, clear of its divider (the tablist's inline-end edge), so the pinned tab's indicator shows.
  const list = need(group.querySelector('[role="tablist"]')).getBoundingClientRect();
  const menu = need(menuOf(group)).getBoundingClientRect();
  expect(rtl ? menu.right <= list.left - 1 : menu.left >= list.right + 1).toBe(true);
}
