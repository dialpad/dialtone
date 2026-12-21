import { useRef, useState } from 'react';
import { ARROW_KEYS, EMOJIS_PER_ROW } from '../EmojiPickerConstants';

type EmojiElement = HTMLElement | undefined;

/** Drops the trailing slots left empty by unmounted elements, so `length` counts the elements still rendered. */
function trim<T> (list: (T | undefined)[]) {
  while (list.length && list[list.length - 1] === undefined) list.pop();
}

/**
 * Whether an emoji button can take focus: it is still in the page and not hidden
 */
function _isShown (button: EmojiElement) {
  return Boolean(button?.isConnected) && button!.style.display !== 'none';
}

/**
 * Arrow-key navigation over the emoji grid, by tab and by position, or over the search results when filtering.
 * Vue keeps the elements in refs its template fills; here callback refs register them and unregister them on unmount,
 * so the lists hold only rendered emojis.
 */
export function useKeyboardNavigation () {
  const emojiRefs = useRef<EmojiElement[][]>([]);
  const emojiFilteredRefs = useRef<EmojiElement[]>([]);
  // Read by the focus functions, which effects and handlers call: the caller keeps it in sync with its filter.
  const isFiltering = useRef(false);
  const [hoverFirstEmoji, setHoverFirstEmoji] = useState(true);

  /**
   * The emoji buttons that keyboard navigation moves through, one list per tab with at least one shown emoji.
   * Hidden emojis are left out, so they take no place in a row. While searching, the results are the only list.
   */
  function _navigableLists () {
    const lists = isFiltering.current ? [emojiFilteredRefs.current] : emojiRefs.current;
    return lists
      .map(list => (list ?? []).filter(_isShown) as HTMLElement[])
      .filter(list => list.length);
  }

  /**
   * The number of emojis in a full row, read from the layout, since the row length depends on the picker's width.
   * The first list that wraps gives it: its first row is full. With no list wrapping, or no layout, it falls back
   * to EMOJIS_PER_ROW.
   */
  function _emojisPerRow (lists: HTMLElement[][]) {
    for (const buttons of lists) {
      const firstRowTop = buttons[0].getBoundingClientRect().top;
      const firstRowLength = buttons.findIndex(button => button.getBoundingClientRect().top !== firstRowTop);
      if (firstRowLength > 0) return firstRowLength;
    }
    return EMOJIS_PER_ROW;
  }

  /**
   * Moves the focus from a button to the next one in the direction of the arrow key, wrapping from the last
   * list to the first and back
   */
  function _navigate (key: string, button: EmojiElement) {
    const lists = _navigableLists();
    const indexList = lists.findIndex(list => list.includes(button as HTMLElement));
    if (indexList === -1) return;

    const index = lists[indexList].indexOf(button as HTMLElement);
    const previousList = indexList > 0 ? indexList - 1 : lists.length - 1;
    const nextList = indexList < lists.length - 1 ? indexList + 1 : 0;
    const focusAt = (indexAt: number, indexButton: number) => {
      const target = lists[indexAt]?.[indexButton];
      target?.focus();
      return Boolean(target);
    };

    if (key === ARROW_KEYS.ARROW_LEFT) {
      if (!focusAt(indexList, index - 1)) focusAt(previousList, lists[previousList].length - 1);
      return;
    }

    if (key === ARROW_KEYS.ARROW_RIGHT) {
      if (!focusAt(indexList, index + 1)) focusAt(nextList, 0);
      return;
    }

    const perRow = _emojisPerRow(lists);
    const column = index % perRow;
    const lastRowStart = (list: HTMLElement[]) => list.length - 1 - ((list.length - 1) % perRow);

    if (key === ARROW_KEYS.ARROW_UP) {
      if (focusAt(indexList, index - perRow)) return;
      // From the first row, to the same column of the previous list's last row, or its last emoji
      const previous = lists[previousList];
      focusAt(previousList, Math.min(lastRowStart(previous) + column, previous.length - 1));
      return;
    }

    if (key === ARROW_KEYS.ARROW_DOWN) {
      if (focusAt(indexList, index + perRow)) return;
      // The last row is shorter than this column: go to its last emoji
      if (index < lastRowStart(lists[indexList])) {
        focusAt(indexList, lists[indexList].length - 1);
        return;
      }
      // From the last row, to the same column of the next list's first row, or its last emoji
      focusAt(nextList, Math.min(column, lists[nextList].length - 1));
    }
  }

  /**
   * Focuses a tab's first shown emoji, or the first result while searching. Returns whether one was focused.
   */
  function focusFirstEmoji (indexTab: number) {
    const list = isFiltering.current ? emojiFilteredRefs.current : emojiRefs.current[indexTab];
    const emojiRef = (list ?? []).find(_isShown);
    emojiRef?.focus();
    return Boolean(emojiRef);
  }

  /**
   * Focuses the shown emoji next to a tab's emoji: the next one in its tab, else the previous one, else the
   * closest emoji of a neighboring tab. Returns whether one was focused.
   */
  function focusNeighborEmoji (indexTab: number, indexEmoji: number) {
    const button = emojiRefs.current[indexTab]?.[indexEmoji];
    const lists = _navigableLists();
    const indexList = lists.findIndex(list => list.includes(button as HTMLElement));
    if (indexList === -1) return false;

    const list = lists[indexList];
    const index = list.indexOf(button as HTMLElement);
    const neighbor = list[index + 1] ?? list[index - 1] ?? lists[indexList - 1]?.at(-1) ?? lists[indexList + 1]?.[0];
    neighbor?.focus();
    return Boolean(neighbor);
  }

  /** A callback ref for the emoji at `indexEmoji` of tab `indexTab`; its cleanup unregisters it. */
  const setEmojiRef = (el: HTMLElement, indexTab: number, indexEmoji: number) => {
    if (!emojiRefs.current[indexTab]) {
      emojiRefs.current[indexTab] = [];
    }
    emojiRefs.current[indexTab][indexEmoji] = el;
    return () => {
      const tab = emojiRefs.current[indexTab];
      if (tab?.[indexEmoji] !== el) return;
      tab[indexEmoji] = undefined;
      trim(tab);
      while (emojiRefs.current.length && !emojiRefs.current[emojiRefs.current.length - 1]?.length) {
        emojiRefs.current.pop();
      }
    };
  };

  /** A callback ref for the search result at `index`; its cleanup unregisters it. */
  const setFilteredRef = (el: HTMLElement, index: number) => {
    emojiFilteredRefs.current[index] = el;
    return () => {
      if (emojiFilteredRefs.current[index] !== el) return;
      emojiFilteredRefs.current[index] = undefined;
      trim(emojiFilteredRefs.current);
    };
  };

  function handleArrowNavigationFiltered (key: string, indexEmoji: number) {
    setHoverFirstEmoji(false);
    _navigate(key, emojiFilteredRefs.current[indexEmoji]);
  }

  function handleArrowNavigation (key: string, indexTab: number, indexEmoji: number) {
    _navigate(key, emojiRefs.current[indexTab]?.[indexEmoji]);
  }

  return {
    emojiFilteredRefs,
    isFiltering,
    hoverFirstEmoji,
    setHoverFirstEmoji,
    setEmojiRef,
    setFilteredRef,
    focusFirstEmoji,
    focusNeighborEmoji,
    handleArrowNavigationFiltered,
    handleArrowNavigation,
  };
}
