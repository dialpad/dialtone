import { act, cleanup, fireEvent, render, waitFor, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { emojisGrouped } from '@dialpad/dialtone-emojis';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DialtoneLocalization } from '../../common/localization';
import { DtEmojiPicker, type DtEmojiPickerProps } from './EmojiPicker';

const MOCK_RECENTLY_USED_EMOJIS = [
  {
    name: 'thumbs up',
    category: 'people',
    shortname: ':thumbsup:',
    shortname_alternates: [':+1:', ':thumbup:'],
    keywords: ['+1', 'hand', 'thumb', 'up', 'uc6'],
    unicode_output: '1f44d',
    unicode_character: '1f44d',
  },
  {
    name: 'thumbs up: medium-light skin tone',
    category: 'people',
    shortname: ':thumbsup_tone2:',
    shortname_alternates: [':+1_tone2:', ':thumbup_tone2:'],
    keywords: ['+1', 'hand', 'medium-light skin tone', 'thumb', 'up', 'uc8'],
    unicode_output: '1f44d-1f3fc',
    unicode_character: '1f44d-1f3fc',
  },
  {
    name: 'thumbs up: dark skin tone',
    category: 'people',
    shortname: ':thumbsup_tone5:',
    shortname_alternates: [':+1_tone5:', ':thumbup_tone5:'],
    keywords: ['+1', 'dark skin tone', 'hand', 'thumb', 'up', 'uc8'],
    unicode_output: '1f44d-1f3ff',
    unicode_character: '1f44d-1f3ff',
  },
  {
    name: 'person: light skin tone',
    category: 'people',
    shortname: ':adult_tone1:',
    shortname_alternates: [':adult_light_skin_tone:'],
    keywords: ['gender-neutral', 'light skin tone', 'uc10'],
    unicode_output: '1f9d1-1f3fb',
    unicode_character: '1f9d1-1f3fb',
  },
  {
    name: 'woman with veil: dark skin tone',
    category: 'people',
    shortname: ':woman_with_veil_tone5:',
    shortname_alternates: [':woman_with_veil_dark_skin_tone:'],
    keywords: ['uc13'],
    unicode_output: '1f470-1f3ff-200d-2640-fe0f',
    unicode_character: '1f470-1f3ff-2640',
  },
];
const MOCK_CUSTOM_EMOJIS = [
  {
    name: 'shipit',
    date_added: 1730918816847,
    added_by: 'Ignacio Ropolo',
    image: 'https://github.githubassets.com/images/icons/emoji/shipit.png',
    unicode_character: '1f44d',
  },
  {
    name: 'thumbs up',
    category: 'people',
    shortname: ':thumbsup:',
    shortname_alternates: [':+1:', ':thumbup:'],
    keywords: ['+1', 'hand', 'thumb', 'up', 'uc6'],
    unicode_output: '1f44d',
    unicode_character: '1f44d',
  },
];
const MOCK_TAB_SET_LABELS = [
  'Most recently used',
  'Smileys and people',
  'Nature',
  'Food',
  'Activity',
  'Travel',
  'Objects',
  'Symbols',
  'Flags',
  'Custom',
];
const MOCK_SKIN_SELECTOR_BUTTON_TOOLTIP_LABEL = 'Change default skin tone';
const MOCK_SEARCH_RESULTS_LABEL = 'Search results';
const MOCK_SEARCH_PLACEHOLDER_LABEL = 'Search...';

const baseProps: DtEmojiPickerProps = {
  skinTone: 'Light',
  recentlyUsedEmojis: MOCK_RECENTLY_USED_EMOJIS,
  customEmojis: MOCK_CUSTOM_EMOJIS,
};

let mockProps: DtEmojiPickerProps = {};

describe('DtEmojiPicker Tests', () => {
  let result: RenderResult;
  let skinToneSelectorButton: HTMLElement;
  let skinToneSelectorImg: HTMLElement;
  let skinToneMediumLightButton: HTMLElement;

  const onAddEmoji = vi.fn();
  const onSelectedEmoji = vi.fn();
  const onSkinTone = vi.fn();

  const find = (selector: string) => document.body.querySelector<HTMLElement>(selector);
  const findAll = (selector: string) => Array.from(document.body.querySelectorAll<HTMLElement>(selector));

  const element = () => (
    <DtEmojiPicker
      onAddEmoji={onAddEmoji}
      onSelectedEmoji={onSelectedEmoji}
      onSkinTone={onSkinTone}
      {...baseProps}
      {...mockProps}
    />
  );

  const setChildren = () => {
    skinToneSelectorButton = find('[data-qa="dt-emoji-picker-skin-toggle"]')!;
    skinToneSelectorImg = skinToneSelectorButton.querySelector<HTMLElement>('[data-qa="dt-emoji-picker-skin-image"]')!;
    skinToneMediumLightButton = find('[data-qa="dt-emoji-picker-skin-list"]')!
      .querySelectorAll<HTMLElement>('[data-qa="dt-emoji-picker-skin-option"]')[1];
  };

  const updateWrapper = () => {
    cleanup();
    result = render(element());
    setChildren();
  };

  const setProps = (props: DtEmojiPickerProps) => {
    mockProps = { ...mockProps, ...props };
    result.rerender(element());
  };

  // The search shows its results in the grid's own buttons, so the matches are the buttons that aren't hidden.
  const isVisible = (el: HTMLElement) => !el.closest('[style*="display: none"], .d-d-none');
  const searchResults = () => findAll('[data-qa="filtered-emojis"] [data-qa="dt-emoji-picker-emoji"]').filter(isVisible);
  const emojiImage = (button: HTMLElement) => button.querySelector<HTMLImageElement>(
    '[data-qa="dt-emoji-picker-emoji-image"]',
  )!;
  const groupEmojis = (index: number) => Array.from(
    findAll('[data-qa="dt-emoji-picker-group"]').at(index)!
      .querySelectorAll<HTMLElement>('[data-qa="dt-emoji-picker-emoji"]'),
  );
  const shipitEmojis = () => {
    const [shipit] = MOCK_CUSTOM_EMOJIS;
    return [
      { ...shipit, name: 'shipit one', shortname: ':shipit_one:' },
      { ...shipit, name: 'shipit two', shortname: ':shipit_two:' },
    ];
  };

  const tabs = () => findAll('[data-qa="dt-emoji-picker-tabset"] [data-qa="dt-tab"]');
  const searchInput = () => find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]')!;
  const firstEmoji = () => find('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji"]')!;

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
    mockProps = {};
  });

  describe('Presentation Tests', () => {
    it('Should render the emoji picker', () => {
      expect(find('[data-qa="dt-emoji-picker"]')).not.toBeNull();
    });

    it('Should render the tabset selector', () => {
      expect(find('[data-qa="dt-emoji-picker-tabset"]')).not.toBeNull();
    });

    it('Should render the input search', () => {
      expect(find('[data-qa="dt-emoji-picker-search"]')).not.toBeNull();
    });

    it('Should render the emoji selector', () => {
      expect(find('[data-qa="dt-emoji-picker-selector"]')).not.toBeNull();
    });

    it('Should hide a custom emoji whose image fails to load', () => {
      const image = find(
        '[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"][alt="shipit"]',
      )!;

      fireEvent.error(image);

      expect(image.parentElement!.style.display).toBe('none');
    });

    it('Should keep a failed custom emoji hidden after a search is cleared', async () => {
      const image = find(
        '[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"][alt="shipit"]',
      )!;
      fireEvent.error(image);

      fireEvent.change(searchInput(), { target: { value: 'tube' } });
      fireEvent.change(searchInput(), { target: { value: '' } });
      await act(async () => {});

      expect(image.parentElement!.style.display).toBe('none');
    });

    it('Should move the focus to the next emoji when the focused custom emoji fails to load', () => {
      const customButtons = groupEmojis(-1);

      act(() => customButtons[0].focus());
      fireEvent.error(emojiImage(customButtons[0]));

      expect(document.activeElement).toBe(customButtons[1]);
    });

    it('Should move the focus to the closest shown emoji when no custom emoji is left', () => {
      mockProps = { customEmojis: shipitEmojis() };
      updateWrapper();

      const customButtons = groupEmojis(-1);
      const lastFlag = groupEmojis(-2).at(-1);

      fireEvent.error(emojiImage(customButtons[1]));
      act(() => customButtons[0].focus());
      fireEvent.error(emojiImage(customButtons[0]));

      expect(document.activeElement).toBe(lastFlag);
    });

    it('Should keep a standard emoji whose image fails to load', () => {
      const image = find(
        '[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"][src$="/1f600.png"]',
      )!;

      fireEvent.error(image);

      expect(image.parentElement!.style.display).not.toBe('none');
    });

    it('Should load the emoji images only as they scroll into view', () => {
      const images = findAll('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"]');

      expect(images.length).toBeGreaterThan(0);
      expect(images.every(image => image.getAttribute('loading') === 'lazy')).toBe(true);
    });

    it('Should render the skin selector', () => {
      expect(find('[data-qa="skin-selector"]')).not.toBeNull();
    });

    it('Should render the emoji description', () => {
      expect(find('[data-qa="dt-emoji-picker-description"]')).not.toBeNull();
    });

    it('Should render recently emojis tabset', () => {
      const firstButton = tabs()[0];

      expect(firstButton).toBeDefined();
      expect(firstButton).toHaveAttribute('aria-label', MOCK_TAB_SET_LABELS[0]);
    });

    it('Should render customs emojis tabset', () => {
      const lastButton = tabs()[MOCK_TAB_SET_LABELS.length - 1];

      expect(lastButton).toBeDefined();
      expect(lastButton).toHaveAttribute('aria-label', MOCK_TAB_SET_LABELS[MOCK_TAB_SET_LABELS.length - 1]);
    });

    it('Should render provided search placeholder label', () => {
      expect(searchInput()).not.toBeNull();
      expect(searchInput()).toHaveAttribute('placeholder', MOCK_SEARCH_PLACEHOLDER_LABEL);
    });

    it('Should render correct labels in emojis tabset', () => {
      const firstButton = tabs()[3];

      expect(firstButton).toBeDefined();
      expect(firstButton).toHaveAttribute('aria-label', MOCK_TAB_SET_LABELS[3]);
    });

    it('Should render correct amount of tabs in emoji tabset', () => {
      expect(tabs()).toHaveLength(MOCK_TAB_SET_LABELS.length);
    });

    it('Fixed label should be the first tabset label', () => {
      const fixedLabel = find('[data-qa="dt-emoji-picker-sticky-label"]');

      expect(fixedLabel).not.toBeNull();
      expect(fixedLabel!.textContent?.trim()).toEqual(MOCK_TAB_SET_LABELS[0]);
    });

    it('Should render add emoji button', () => {
      mockProps = { showAddEmojiButton: true };

      updateWrapper();

      const addEmojiButton = find('[data-qa="dt-emoji-picker-footer"] [data-qa="dt-button"]');

      expect(addEmojiButton).not.toBeNull();
      expect(addEmojiButton).toHaveAttribute('aria-label', 'Add emoji');
    });

    describe('Skin tone selector tests', () => {
      it('Should render provided skin selector button tooltip label', () => {
        expect(skinToneSelectorButton).not.toBeNull();
        expect(skinToneSelectorButton).toHaveAttribute('aria-label', MOCK_SKIN_SELECTOR_BUTTON_TOOLTIP_LABEL);
      });

      it('Should render provided skin tone in skin tone selector', () => {
        expect(skinToneSelectorImg).not.toBeNull();
        expect(skinToneSelectorImg).toHaveAttribute('aria-label', ':wave_tone1:');
      });

      it('Should display skin tone selected from selector', async () => {
        const user = userEvent.setup();

        expect(skinToneSelectorImg).toHaveAttribute('aria-label', ':wave_tone1:');

        await user.click(skinToneSelectorButton);
        await user.click(skinToneMediumLightButton);

        expect(skinToneSelectorImg).not.toBeNull();
        expect(skinToneSelectorImg).toHaveAttribute('aria-label', ':wave_tone2:');
      });

      it('Should display skin tone prop if it changes', async () => {
        const user = userEvent.setup();

        expect(skinToneSelectorImg).toHaveAttribute('aria-label', ':wave_tone1:');

        await user.click(skinToneSelectorButton);
        await user.click(skinToneMediumLightButton);

        expect(skinToneSelectorImg).toHaveAttribute('aria-label', ':wave_tone2:');

        setProps({ skinTone: 'Dark' });

        expect(skinToneSelectorImg).not.toBeNull();
        expect(skinToneSelectorImg).toHaveAttribute('aria-label', ':wave_tone5:');
      });
    });

    describe('When recently emojis is not provided', () => {
      let firstButton: HTMLElement;

      beforeEach(() => {
        setProps({ recentlyUsedEmojis: [] });

        firstButton = tabs()[0];
      });

      it('Should not render recently emojis tabset', () => {
        expect(firstButton).toBeDefined();
        expect(firstButton).not.toHaveAttribute('aria-label', MOCK_TAB_SET_LABELS[0]);
        expect(firstButton).toHaveAttribute('aria-label', MOCK_TAB_SET_LABELS[1]);
      });
    });

    describe('When customs emojis is not provided', () => {
      it('Should not render customs emojis tabset', () => {
        // Vue's test also passes tabSetLabels, which isn't a prop: the labels come from the picker's messages.
        mockProps = {
          ...baseProps,
          customEmojis: [],
        };

        updateWrapper();

        const lastButton = tabs()[MOCK_TAB_SET_LABELS.length - 2];

        expect(lastButton).toBeDefined();
        expect(lastButton).not.toHaveAttribute('aria-label', MOCK_TAB_SET_LABELS[MOCK_TAB_SET_LABELS.length - 1]);
        expect(lastButton).toHaveAttribute('aria-label', MOCK_TAB_SET_LABELS[MOCK_TAB_SET_LABELS.length - 2]);
      });
    });
  });

  describe('When the locale is switched', () => {
    afterEach(() => {
      act(() => { new DialtoneLocalization().currentLocale = 'en-US'; });
    });

    it('shows the search placeholder, the tab labels and the skin tone label in the new locale, without remounting', () => {
      const input = searchInput();
      const foodTab = () => tabs()[3];

      expect(input).toHaveAttribute('placeholder', MOCK_SEARCH_PLACEHOLDER_LABEL);
      expect(foodTab()).toHaveAttribute('aria-label', 'Food');

      act(() => { new DialtoneLocalization().currentLocale = 'fr-FR'; });

      expect(searchInput()).toBe(input);
      expect(input).toHaveAttribute('placeholder', 'Rechercher...');
      expect(foodTab()).toHaveAttribute('aria-label', 'Alimentation');
      expect(skinToneSelectorButton).toHaveAttribute('aria-label', 'Modifier la couleur de peau par défaut');
    });

    it('shows the last group\'s heading when the heading index runs past the end', () => {
      let observerCallback: IntersectionObserverCallback | undefined;

      cleanup();
      vi.stubGlobal('IntersectionObserver', class {
        constructor (callback: IntersectionObserverCallback) { observerCallback = callback; }
        observe () {}
        unobserve () {}
        disconnect () {}
      });

      const picker = render(<DtEmojiPicker {...baseProps} />);

      try {
        const within = (selector: string) => picker.container.querySelector<HTMLElement>(selector);
        const stickyLabel = () => within('[data-qa="dt-emoji-picker-sticky-label"]')!;
        const tabLabels = () => Array
          .from(picker.container.querySelectorAll('[data-qa="dt-emoji-picker-tabset"] [data-qa="dt-tab"]'))
          .map(tab => tab.getAttribute('aria-label'));
        const lastIndex = tabLabels().length - 1;
        const target = picker.container.querySelectorAll<HTMLElement>('[data-qa="dt-emoji-picker-group"]')[lastIndex - 1];

        expect(target.dataset.index).toBe(String(lastIndex));

        act(() => {
          observerCallback!([{
            target,
            isIntersecting: false,
            boundingClientRect: { bottom: 0 },
          } as unknown as IntersectionObserverEntry], {} as IntersectionObserver);
        });

        expect(stickyLabel().textContent?.trim()).toBe(tabLabels().at(-1));

        picker.rerender(<DtEmojiPicker {...baseProps} recentlyUsedEmojis={[]} />);

        expect(tabLabels()).toHaveLength(lastIndex);
        expect(stickyLabel().textContent?.trim()).toBe(tabLabels().at(-1));
        expect(stickyLabel().textContent?.trim()).not.toBe(tabLabels()[0]);
      } finally {
        picker.unmount();
        vi.unstubAllGlobals();
      }
    });

    it('shows the sticky category heading in the new locale', () => {
      const stickyLabel = () => find('[data-qa="dt-emoji-picker-sticky-label"]')!;

      expect(stickyLabel().textContent?.trim()).toBe(MOCK_TAB_SET_LABELS[0]);

      act(() => { new DialtoneLocalization().currentLocale = 'fr-FR'; });

      expect(stickyLabel().textContent?.trim()).not.toBe(MOCK_TAB_SET_LABELS[0]);
      expect(stickyLabel().textContent?.trim()).toBe(tabs()[0].getAttribute('aria-label'));
    });

    it('still scrolls to a group when a tab is selected after the switch', async () => {
      act(() => { new DialtoneLocalization().currentLocale = 'fr-FR'; });

      const list = find('#d-emoji-picker-list')!;

      list.scrollTop = 500;

      fireEvent.click(tabs()[3]);
      await act(async () => {});

      expect(list.scrollTop).not.toBe(500);
    });
  });

  describe('Interactivity Tests', () => {
    it('Should emit add-emoji event when add emoji button is clicked', async () => {
      mockProps = { showAddEmojiButton: true };

      updateWrapper();

      const addEmojiButton = find('[data-qa="dt-emoji-picker-footer"] [data-qa="dt-button"]');

      expect(addEmojiButton).not.toBeNull();

      // A pointer click would hover an emoji on its way; Vue's test triggers the click alone.
      fireEvent.click(addEmojiButton!);

      expect(onAddEmoji).toHaveBeenCalled();
    });

    it('Should emit selected-emoji event when emoji is clicked', async () => {
      const user = userEvent.setup();

      expect(firstEmoji()).not.toBeNull();

      await user.click(firstEmoji());

      expect(onSelectedEmoji).toHaveBeenCalled();
    });

    describe('On search', () => {
      it('Fixed label should change on search input', async () => {
        const user = userEvent.setup();

        await user.type(searchInput(), 'tube');

        const fixedLabel = find('[data-qa="dt-emoji-picker-search-results-label"]');

        expect(fixedLabel!.textContent?.trim()).toBe(MOCK_SEARCH_RESULTS_LABEL);
      });

      it('Input search should filter emojis', async () => {
        const user = userEvent.setup();

        expect(find('[data-qa="filtered-emojis"]')).toBeNull();

        await user.type(searchInput(), 'tube');

        expect(find('[data-qa="filtered-emojis"]')).not.toBeNull();
      });

      // Vue's test checks the payload's `keywords` isn't a reactive proxy. React has none, so this checks the payload
      // carries a plain array equal to the package's data.
      it('Search results should not be reactive proxies', async () => {
        const user = userEvent.setup();

        await user.type(searchInput(), 'tube');

        // wait for the debounced search to narrow the results down
        await waitFor(() => {
          expect(searchResults().length).toBeLessThan(50);
        });

        const firstResult = searchResults()[0];

        await user.click(firstResult);

        const payload = onSelectedEmoji.mock.calls.at(-1)![0];
        const source = Object.values(emojisGrouped).flat().find(emoji => emoji.shortname === payload.shortname);

        expect(Array.isArray(payload.keywords)).toBe(true);
        expect(source).toBeDefined();
        expect(payload.keywords).toStrictEqual(source?.keywords);
      });

      it('Should show only the matching emojis right after the first keystroke', () => {
        fireEvent.change(searchInput(), { target: { value: 'tube' } });

        const results = searchResults();
        expect(results.length).toBeGreaterThan(0);
        expect(results.length).toBeLessThan(50);
      });

      it('Should show the search results with the emoji images already in the picker', () => {
        const image = find(
          '[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"][src$="/1f600.png"]',
        )!;

        fireEvent.change(searchInput(), { target: { value: 'grinning face' } });

        const resultImages = searchResults().map(emojiImage);
        expect(resultImages).toContain(image);
      });

      it('Should hide the category headings while searching', () => {
        fireEvent.change(searchInput(), { target: { value: 'tube' } });

        const headings = findAll('[data-qa="dt-emoji-picker-group-label"]');
        expect(headings.length).toBeGreaterThan(0);
        expect(headings.every(heading => !isVisible(heading))).toBe(true);
      });

      it('Should show the emoji categories when a tab is selected during a search', async () => {
        fireEvent.change(searchInput(), { target: { value: 'tube' } });

        fireEvent.click(tabs()[3]);
        await act(async () => {});

        expect(find('[data-qa="dt-emoji-picker-group"]')).not.toBeNull();
        expect(find('[data-qa="filtered-emojis"]')).toBeNull();
      });

      it('Should load the search result images only as they scroll into view', async () => {
        fireEvent.change(searchInput(), { target: { value: 'tube' } });

        await waitFor(() => {
          expect(searchResults().length).toBeLessThan(50);
        });

        const images = searchResults().map(emojiImage);

        expect(images.length).toBeGreaterThan(0);
        expect(images.every(image => image.getAttribute('loading') === 'lazy')).toBe(true);
      });
    });

    it('Should describe the emoji when is hovered', async () => {
      const user = userEvent.setup();
      const emojiData = find('[data-qa="dt-emoji-picker-description"]')!;

      expect(firstEmoji()).not.toBeNull();

      await user.hover(firstEmoji());

      expect(emojiData.textContent?.trim()).toBe('thumbs up');
    });

    describe('On skin tone selector click', () => {
      it('Should open the skin selector', async () => {
        const user = userEvent.setup();
        const skinToneSelector = find('[data-qa="dt-emoji-picker-skin-list"]')!;

        expect(skinToneSelector.getAttribute('style')).toMatch('display: none');

        await user.click(skinToneSelectorButton);

        expect(skinToneSelector.getAttribute('style') ?? '').not.toMatch('display: none');
      });

      it('Should emit skin-tone event with selected skin tone', async () => {
        const user = userEvent.setup();
        const skinToneSelector = find('[data-qa="dt-emoji-picker-skin-list"]')!;
        const skinTone = skinToneSelector.querySelectorAll<HTMLElement>('[data-qa="dt-emoji-picker-skin-option"]')[1];

        await user.click(skinToneSelectorButton);
        await user.click(skinTone);

        expect(onSkinTone).toHaveBeenCalled();
        expect(onSkinTone.mock.calls[0]).toEqual(['MediumLight']);
      });
    });
  });

  describe('Shared emoji lists', () => {
    const firstGroupLabels = (container: HTMLElement) => Array
      .from(container.querySelectorAll('[data-qa="dt-emoji-picker-group"]')[0]
        .querySelectorAll('[data-qa="dt-emoji-picker-emoji"]'))
      .map(button => button.getAttribute('aria-label'));

    it('Two pickers keep their own Recently used emojis', () => {
      const recentA = MOCK_RECENTLY_USED_EMOJIS.slice(0, 2);
      const recentB = MOCK_RECENTLY_USED_EMOJIS.slice(2, 5);
      const pickerA = render(<DtEmojiPicker {...baseProps} recentlyUsedEmojis={recentA} />);
      const pickerB = render(<DtEmojiPicker {...baseProps} recentlyUsedEmojis={recentB} />);

      // force the first picker to re-render after the second one mounted
      pickerA.rerender(<DtEmojiPicker {...baseProps} recentlyUsedEmojis={recentA} skinTone="MediumLight" />);

      expect(firstGroupLabels(pickerA.container)).toEqual(recentA.map(e => e.name));
      expect(firstGroupLabels(pickerB.container)).toEqual(recentB.map(e => e.name));
    });

    it('The package export stays untouched', () => {
      render(<DtEmojiPicker {...baseProps} />);

      expect(Object.keys(emojisGrouped)).not.toContain('Recently used');
      expect(Object.keys(emojisGrouped)).not.toContain('Custom');
    });
  });

  describe('Accessibility Tests', () => {
    it('Input search should be focus on mount', () => {
      expect(searchInput()).toBe(document.activeElement);
    });

    it('Should focus the first available emoji when down keyarrow is pressed', () => {
      fireEvent.keyDown(searchInput(), { key: 'ArrowDown' });

      expect(document.activeElement).toBe(firstEmoji());
    });

    describe('When the picker fits 8 emojis per row', () => {
      const EMOJIS_PER_ROW_IN_LAYOUT = 8;
      let rectSpy: ReturnType<typeof vi.spyOn>;

      beforeEach(() => {
        // jsdom has no layout, so each emoji is placed in rows of 8 within its own list
        rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
          const visibleSiblings = Array.from(this.parentElement!.children)
            .filter(el => (el as HTMLElement).style.display !== 'none');
          const row = Math.floor(visibleSiblings.indexOf(this) / EMOJIS_PER_ROW_IN_LAYOUT);
          return { top: row * 38, left: 0, width: 36, height: 36 } as DOMRect;
        });
      });

      afterEach(() => {
        rectSpy.mockRestore();
      });

      it('Should move the focus straight down with the down arrow', () => {
        const people = groupEmojis(1);

        act(() => people[0].focus());
        fireEvent.keyDown(people[0], { key: 'ArrowDown' });

        expect(document.activeElement).toBe(people[EMOJIS_PER_ROW_IN_LAYOUT]);
      });

      it('Should move the focus straight up with the up arrow', () => {
        const people = groupEmojis(1);

        act(() => people[EMOJIS_PER_ROW_IN_LAYOUT + 2].focus());
        fireEvent.keyDown(people[EMOJIS_PER_ROW_IN_LAYOUT + 2], { key: 'ArrowUp' });

        expect(document.activeElement).toBe(people[2]);
      });

      it('Should move straight down past a hidden emoji', () => {
        const people = groupEmojis(1);
        people[5].style.display = 'none';

        act(() => people[2].focus());
        fireEvent.keyDown(people[2], { key: 'ArrowDown' });

        // The hidden emoji takes no place, so the emoji below is one further along the list
        expect(document.activeElement).toBe(people[EMOJIS_PER_ROW_IN_LAYOUT + 3]);
      });

      it('Should leave hidden emojis out of the row length', () => {
        const people = groupEmojis(1);
        people[0].style.display = 'none';

        act(() => people[1].focus());
        fireEvent.keyDown(people[1], { key: 'ArrowDown' });

        expect(document.activeElement).toBe(people[EMOJIS_PER_ROW_IN_LAYOUT + 1]);
      });
    });

    it('Should jump through all the first emojis of each tab', () => {
      const [
        firstRecentlyUsed, // Thumbs up emoji - Recently used
        firstPeople, // Skull and crossbones - People
        firstNature, // Sun - Nature
        firstFood, // Coffe - Food
        firstActivity, // Soccer ball - Activity
        firstTravel, // Anchor - Travel
        firstObjects, // Keyboard - Objects
        firstSymbols, // Exclamation question mark - Symbols
        firstFlags, // White flag - Flags
        firstCustoms, // shipit - Customs
      ] = findAll('[data-qa="dt-emoji-picker-group"]')
        .map(group => group.querySelector<HTMLElement>('[data-qa="dt-emoji-picker-emoji"]')!);

      fireEvent.keyDown(firstRecentlyUsed, { key: 'Tab' });

      expect(document.activeElement).toBe(firstPeople);

      fireEvent.keyDown(firstPeople, { key: 'Tab' });

      expect(document.activeElement).toBe(firstNature);

      fireEvent.keyDown(firstNature, { key: 'Tab' });

      expect(document.activeElement).toBe(firstFood);

      fireEvent.keyDown(firstFood, { key: 'Tab' });

      expect(document.activeElement).toBe(firstActivity);

      fireEvent.keyDown(firstActivity, { key: 'Tab' });

      expect(document.activeElement).toBe(firstTravel);

      fireEvent.keyDown(firstTravel, { key: 'Tab' });

      expect(document.activeElement).toBe(firstObjects);

      fireEvent.keyDown(firstObjects, { key: 'Tab' });

      expect(document.activeElement).toBe(firstSymbols);

      fireEvent.keyDown(firstSymbols, { key: 'Tab' });

      expect(document.activeElement).toBe(firstFlags);

      fireEvent.keyDown(firstFlags, { key: 'Tab' });

      expect(document.activeElement).toBe(firstCustoms);
    });

    it('Should jump to the first shown custom emoji when the first one failed to load', () => {
      mockProps = { customEmojis: shipitEmojis() };
      updateWrapper();

      const customButtons = groupEmojis(-1);
      const firstFlag = groupEmojis(-2)[0];

      fireEvent.error(emojiImage(customButtons[0]));
      fireEvent.keyDown(firstFlag, { key: 'Tab' });

      expect(document.activeElement).toBe(customButtons[1]);
    });

    it('Should jump to the skin selector when no custom emoji is left in the page', () => {
      const [shipitOne, shipitTwo] = shipitEmojis();
      mockProps = { customEmojis: [shipitOne, shipitTwo] };
      updateWrapper();

      const firstFlag = groupEmojis(-2)[0];
      const skinSelector = find('[data-qa="dt-emoji-picker-skin-toggle"]');

      fireEvent.error(emojiImage(groupEmojis(-1)[0]));
      setProps({ customEmojis: [shipitOne] });
      fireEvent.keyDown(firstFlag, { key: 'Tab' });

      expect(document.activeElement).toBe(skinSelector);
    });

    it('Should jump to skin selector from emoji-selector', () => {
      const firstCustoms = findAll('[data-qa="dt-emoji-picker-group"]').at(-1)!
        .querySelector<HTMLElement>('[data-qa="dt-emoji-picker-emoji"]')!;

      fireEvent.keyDown(firstCustoms, { key: 'Tab' });

      expect(document.activeElement).toBe(skinToneSelectorButton);
    });

    it('Should jump to first tab in tabset from  skin selector', () => {
      fireEvent.keyDown(skinToneSelectorButton, { key: 'Tab' });

      expect(document.activeElement).toBe(tabs()[0]);
    });

    it('Should jump to search input from tabset', () => {
      fireEvent.keyDown(tabs()[0], { key: 'Tab' });

      expect(document.activeElement).toBe(searchInput());
    });

    it('Should jump to the first emoji from tabset if showSearch is false', () => {
      mockProps = { showSearch: false };

      updateWrapper();

      const firstTab = tabs()[0];
      const firstGroupEmoji = findAll('[data-qa="dt-emoji-picker-group"]')[0]
        .querySelector<HTMLElement>('[data-qa="dt-emoji-picker-emoji"]');

      act(() => firstTab.focus());
      fireEvent.keyDown(firstTab, { key: 'Tab' });

      expect(document.activeElement).toBe(firstGroupEmoji);
    });
  });

  describe('React-only Tests', () => {
    it('Should emit close when Escape is pressed in the picker', () => {
      const onClose = vi.fn();
      mockProps = { onClose };

      updateWrapper();

      fireEvent.keyDown(firstEmoji(), { key: 'Escape' });

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('Should show the search results at once on the first keystroke', () => {
      vi.useFakeTimers();
      mockProps = { searchQuery: '' };
      updateWrapper();

      setProps({ searchQuery: 'tube' });

      const results = searchResults();
      expect(results.length).toBeGreaterThan(0);
      expect(results.length).toBeLessThan(10);
      expect(results[0]).toHaveClass('hover-emoji');
    });

    it('Should show the search results after the debounce when a search changes', () => {
      vi.useFakeTimers();
      mockProps = { searchQuery: '' };
      updateWrapper();

      setProps({ searchQuery: 'tube' });
      const tubeResults = searchResults().map(result => result.getAttribute('aria-label'));

      setProps({ searchQuery: 'sun' });

      // Before the debounce, the results are still the previous search's, as in Vue.
      expect(searchResults().map(result => result.getAttribute('aria-label'))).toEqual(tubeResults);

      act(() => { vi.advanceTimersByTime(300); });

      const sunResults = searchResults();
      expect(sunResults.length).toBeGreaterThan(0);
      expect(sunResults.map(result => result.getAttribute('aria-label'))).not.toEqual(tubeResults);
      expect(sunResults[0]).toHaveClass('hover-emoji');
    });

    it('Should highlight the first result again when the previous search returns before the debounce', () => {
      vi.useFakeTimers();
      mockProps = { searchQuery: '' };
      updateWrapper();

      setProps({ searchQuery: 'tube' });
      act(() => { vi.advanceTimersByTime(300); });
      setProps({ searchQuery: '' });
      setProps({ searchQuery: 'tube' });
      act(() => { vi.advanceTimersByTime(300); });

      fireEvent.keyDown(searchInput(), { key: 'Enter' });

      expect(onSelectedEmoji).toHaveBeenCalledTimes(1);
      expect(onSelectedEmoji.mock.calls[0][0]).not.toBeNull();
    });

    it('Should select the tab clicked and clear the search', async () => {
      const user = userEvent.setup();

      await user.type(searchInput(), 'tube');
      await user.click(tabs()[2]);

      expect(searchInput()).toHaveValue('');
      expect(find('[data-qa="filtered-emojis"]')).toBeNull();
      expect(tabs()[2]).toHaveAttribute('aria-selected', 'true');
    });
  });
});
