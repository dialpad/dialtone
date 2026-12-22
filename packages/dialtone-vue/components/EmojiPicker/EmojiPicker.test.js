import { flushPromises, mount } from '@vue/test-utils';
import { isProxy, nextTick } from 'vue';
import { emojisGrouped } from '@dialpad/dialtone-emojis';
import { DialtoneLocalization } from '@/localization';
import { getEmojiData } from '@/common/emoji';
import DtEmojiPicker from './EmojiPicker.vue';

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
// The package's lists the picker showed in the Dark skin tone, in tab order.
const DARK_LISTS = ['PeopleDark', 'Nature', 'Food', 'ActivityDark', 'Travel', 'ObjectsDark', 'Symbols', 'Flags'];

const baseProps = {
  skinTone: 'Light',
  recentlyUsedEmojis: MOCK_RECENTLY_USED_EMOJIS,
  customEmojis: MOCK_CUSTOM_EMOJIS,
};

let mockProps = {};

describe('DtEmojiPicker Tests', () => {
  let wrapper;
  const searchResults = () => wrapper.findAll('[data-qa="filtered-emojis"] [data-qa="dt-emoji-picker-emoji"]')
    .filter(button => button.isVisible());
  let skinToneSelectorButton, skinToneSelectorImg, skinToneMediumLightButton;

  const updateWrapper = () => {
    wrapper = mount(DtEmojiPicker, {
      props: { ...baseProps, ...mockProps },
      attachTo: document.body,
    });

    skinToneSelectorButton = wrapper.find('[data-qa="dt-emoji-picker-skin-toggle"]');
    skinToneSelectorImg = skinToneSelectorButton.find('[data-qa="dt-emoji-picker-skin-image"]');
    skinToneMediumLightButton = wrapper.find('[data-qa="dt-emoji-picker-skin-list"]').findAll('[data-qa="dt-emoji-picker-skin-option"]').at(1);
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
  });

  describe('Presentation Tests', () => {
    it('Should render the emoji picker', () => {
      expect(wrapper.find('[data-qa="dt-emoji-picker"]').exists()).toBe(true);
    });

    it('Should render the tabset selector', () => {
      expect(wrapper.find('[data-qa="dt-emoji-picker-tabset"]').exists()).toBe(true);
    });

    it('Should render the input search', () => {
      expect(wrapper.find('[data-qa="dt-emoji-picker-search"]').exists()).toBe(true);
    });

    it('Should render the emoji selector', () => {
      expect(wrapper.find('[data-qa="dt-emoji-picker-selector"]').exists()).toBe(true);
    });

    it('Should hide a custom emoji whose image fails to load', async () => {
      const image = wrapper.find('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"][alt="shipit"]');
      await image.trigger('error');
      expect(image.element.parentNode.style.display).toBe('none');
    });

    it('Should keep a failed custom emoji hidden after a search is cleared', async () => {
      const image = wrapper.find('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"][alt="shipit"]');
      await image.trigger('error');

      const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');
      await searchInput.setValue('tube');
      await searchInput.setValue('');
      await flushPromises();

      expect(image.element.parentNode.style.display).toBe('none');
    });

    it('Should move the focus to the next emoji when the focused custom emoji fails to load', async () => {
      const customButtons = wrapper.findAll('[data-qa="dt-emoji-picker-group"]').at(-1).findAll('[data-qa="dt-emoji-picker-emoji"]');

      customButtons.at(0).element.focus();
      await customButtons.at(0).find('[data-qa="dt-emoji-picker-emoji-image"]').trigger('error');

      expect(document.activeElement).toBe(customButtons.at(1).element);
    });

    it('Should move the focus to the closest shown emoji when no custom emoji is left', async () => {
      const [shipit] = MOCK_CUSTOM_EMOJIS;
      mockProps = {
        customEmojis: [
          { ...shipit, name: 'shipit one', shortname: ':shipit_one:' },
          { ...shipit, name: 'shipit two', shortname: ':shipit_two:' },
        ],
      };
      updateWrapper();

      const groups = wrapper.findAll('[data-qa="dt-emoji-picker-group"]');
      const customButtons = groups.at(-1).findAll('[data-qa="dt-emoji-picker-emoji"]');
      const lastFlag = groups.at(-2).findAll('[data-qa="dt-emoji-picker-emoji"]').at(-1);

      await customButtons.at(1).find('[data-qa="dt-emoji-picker-emoji-image"]').trigger('error');
      customButtons.at(0).element.focus();
      await customButtons.at(0).find('[data-qa="dt-emoji-picker-emoji-image"]').trigger('error');

      expect(document.activeElement).toBe(lastFlag.element);
    });

    it('Should keep a standard emoji whose image fails to load', async () => {
      const image = wrapper.find('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"][src$="/1f600.png"]');
      await image.trigger('error');
      expect(image.element.parentNode.style.display).not.toBe('none');
    });

    it('Should load the emoji images only as they scroll into view', () => {
      const images = wrapper.findAll('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"]');

      expect(images.length).toBeGreaterThan(0);
      expect(images.every(image => image.attributes('loading') === 'lazy')).toBe(true);
    });

    it('Should render the skin selector', () => {
      expect(wrapper.find('[data-qa="skin-selector"]').exists()).toBe(true);
    });

    it('Should render the emoji description', () => {
      expect(wrapper.find('[data-qa="dt-emoji-picker-description"]').exists()).toBe(true);
    });

    it('Should render recently emojis tabset', () => {
      const firstButton = wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(0);

      expect(firstButton.exists()).toBe(true);
      expect(firstButton.attributes('aria-label')).toBe(MOCK_TAB_SET_LABELS[0]);
    });

    it('Should render customs emojis tabset', () => {
      const lastButton = wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(MOCK_TAB_SET_LABELS.length - 1);

      expect(lastButton.exists()).toBe(true);
      expect(lastButton.attributes('aria-label')).toBe(MOCK_TAB_SET_LABELS[MOCK_TAB_SET_LABELS.length - 1]);
    });

    it('Should render provided search placeholder label', () => {
      const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');

      expect(searchInput.exists()).toBe(true);
      expect(searchInput.attributes('placeholder')).toBe(MOCK_SEARCH_PLACEHOLDER_LABEL);
    });

    it('Should render correct labels in emojis tabset', () => {
      const firstButton = wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(3);

      expect(firstButton.exists()).toBe(true);
      expect(firstButton.attributes('aria-label')).toBe(MOCK_TAB_SET_LABELS[3]);
    });

    it('Should render correct amount of tabs in emoji tabset', () => {
      const TabsCount = wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').length;

      expect(TabsCount).toBe(MOCK_TAB_SET_LABELS.length);
    });

    it('Fixed label should be the first tabset label', () => {
      const fixedLabel = wrapper.find('[data-qa="dt-emoji-picker-sticky-label"]');

      expect(fixedLabel.exists()).toBe(true);
      expect(fixedLabel.text()).toEqual(MOCK_TAB_SET_LABELS[0]);
    });

    it('Should render add emoji button', () => {
      mockProps = { showAddEmojiButton: true };

      updateWrapper();

      const addEmojiButton = wrapper.find('[data-qa="dt-emoji-picker-footer"] [data-qa="dt-button"]');

      expect(addEmojiButton.exists()).toBe(true);
      expect(addEmojiButton.attributes('aria-label')).toBe('Add emoji');
    });

    describe('Skin tone selector tests', () => {
      it('Should render provided skin selector button tooltip label', () => {
        expect(skinToneSelectorButton.exists()).toBe(true);
        expect(skinToneSelectorButton.attributes('aria-label')).toBe(MOCK_SKIN_SELECTOR_BUTTON_TOOLTIP_LABEL);
      });

      it('Should render provided skin tone in skin tone selector', () => {
        expect(skinToneSelectorImg.exists()).toBe(true);
        expect(skinToneSelectorImg.attributes('aria-label')).toBe(':wave_tone1:');
      });

      it('Should display skin tone selected from selector', async () => {
        expect(skinToneSelectorImg.exists()).toBe(true);
        expect(skinToneSelectorImg.attributes('aria-label')).toBe(':wave_tone1:');

        await skinToneSelectorButton.trigger('click');
        await wrapper.vm.$nextTick();
        await skinToneMediumLightButton.trigger('click');
        await wrapper.vm.$nextTick();

        expect(skinToneSelectorImg.exists()).toBe(true);
        expect(skinToneSelectorImg.attributes('aria-label')).toBe(':wave_tone2:');
      });

      it('Should display skin tone prop if it changes', async () => {
        expect(skinToneSelectorImg.exists()).toBe(true);
        expect(skinToneSelectorImg.attributes('aria-label')).toBe(':wave_tone1:');

        await skinToneSelectorButton.trigger('click');
        await wrapper.vm.$nextTick();
        await skinToneMediumLightButton.trigger('click');
        await wrapper.vm.$nextTick();

        expect(skinToneSelectorImg.exists()).toBe(true);
        expect(skinToneSelectorImg.attributes('aria-label')).toBe(':wave_tone2:');

        await wrapper.setProps({ skinTone: 'Dark' });

        expect(skinToneSelectorImg.exists()).toBe(true);
        expect(skinToneSelectorImg.attributes('aria-label')).toBe(':wave_tone5:');
      });
    });

    describe('When recently emojis is not provided', () => {
      let firstButton;

      beforeEach(async () => {
        await wrapper.setProps({
          recentlyUsedEmojis: [],
        });

        firstButton = wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(0);
      });

      it('Should not render recently emojis tabset', async () => {
        expect(firstButton.exists()).toBe(true);
        expect(firstButton.attributes('aria-label')).not.toBe(MOCK_TAB_SET_LABELS[0]);
        expect(firstButton.attributes('aria-label')).toBe(MOCK_TAB_SET_LABELS[1]);
      });
    });

    describe('When customs emojis is not provided', () => {
      it('Should not render customs emojis tabset', () => {
        mockProps = {
          ...baseProps,
          customEmojis: [],
          tabSetLabels: [
            'Most recently used',
            'Smileys and people',
            'Nature',
            'Food',
            'Activity',
            'Travel',
            'Objects',
            'Symbols',
            'Flags',
          ],
        };

        updateWrapper();

        const lastButton = wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(MOCK_TAB_SET_LABELS.length - 2);

        expect(lastButton.exists()).toBe(true);
        expect(lastButton.attributes('aria-label')).not.toBe(MOCK_TAB_SET_LABELS[MOCK_TAB_SET_LABELS.length - 1]);
        expect(lastButton.attributes('aria-label')).toBe(MOCK_TAB_SET_LABELS[MOCK_TAB_SET_LABELS.length - 2]);
      });
    });
  });

  describe('When the locale is switched', () => {
    afterEach(() => {
      new DialtoneLocalization().currentLocale = 'en-US';
    });

    it('shows the search placeholder, the tab labels and the skin tone label in the new locale, without remounting', async () => {
      const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');
      const foodTab = () => wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(3);

      expect(searchInput.attributes('placeholder')).toBe(MOCK_SEARCH_PLACEHOLDER_LABEL);
      expect(foodTab().attributes('aria-label')).toBe('Food');

      new DialtoneLocalization().currentLocale = 'fr-FR';
      await nextTick();

      expect(searchInput.attributes('placeholder')).toBe('Rechercher...');
      expect(foodTab().attributes('aria-label')).toBe('Alimentation');
      expect(skinToneSelectorButton.attributes('aria-label')).toBe('Modifier la couleur de peau par défaut');
    });

    it('shows the last group\'s heading when the heading index runs past the end', async () => {
      let observerCallback;

      vi.stubGlobal('IntersectionObserver', class {
        constructor (callback) { observerCallback = callback; }
        observe () {}
        unobserve () {}
        disconnect () {}
      });

      const picker = mount(DtEmojiPicker, {
        props: { ...baseProps },
        attachTo: document.body,
      });

      try {
        const stickyLabel = () => picker.find('[data-qa="dt-emoji-picker-sticky-label"]');
        const tabLabels = () => picker.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]')
          .map(tab => tab.attributes('aria-label'));
        const lastIndex = tabLabels().length - 1;
        const target = picker.findAll('[data-qa="dt-emoji-picker-group"]').at(lastIndex - 1).element;

        expect(target.dataset.index).toBe(String(lastIndex));

        observerCallback([{
          target,
          isIntersecting: false,
          boundingClientRect: { bottom: 0 },
        }]);
        await nextTick();

        expect(stickyLabel().text()).toBe(tabLabels().at(-1));

        await picker.setProps({ recentlyUsedEmojis: [] });

        expect(tabLabels()).toHaveLength(lastIndex);
        expect(stickyLabel().text()).toBe(tabLabels().at(-1));
        expect(stickyLabel().text()).not.toBe(tabLabels()[0]);
      } finally {
        picker.unmount();
        vi.unstubAllGlobals();
      }
    });

    it('shows the sticky category heading in the new locale', async () => {
      const stickyLabel = () => wrapper.find('[data-qa="dt-emoji-picker-sticky-label"]');

      expect(stickyLabel().text()).toBe(MOCK_TAB_SET_LABELS[0]);

      new DialtoneLocalization().currentLocale = 'fr-FR';
      await nextTick();

      expect(stickyLabel().text()).not.toBe(MOCK_TAB_SET_LABELS[0]);
      expect(stickyLabel().text()).toBe(
        wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(0).attributes('aria-label'),
      );
    });

    it('still scrolls to a group when a tab is selected after the switch', async () => {
      new DialtoneLocalization().currentLocale = 'fr-FR';
      await nextTick();

      const list = wrapper.find('#d-emoji-picker-list').element;

      list.scrollTop = 500;

      const foodTab = wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(3);

      await foodTab.trigger('click');
      await nextTick();
      await nextTick();

      expect(list.scrollTop).not.toBe(500);
    });
  });

  describe('Interactivity Tests', () => {
    it('Should emit add-emoji event when add emoji button is clicked', async () => {
      mockProps = { showAddEmojiButton: true };

      updateWrapper();

      const addEmojiButton = wrapper.find('[data-qa="dt-emoji-picker-footer"] [data-qa="dt-button"]');

      expect(addEmojiButton.exists()).toBe(true);

      await addEmojiButton.trigger('click');
      await wrapper.vm.$nextTick();

      expect(wrapper.emitted('add-emoji')).toBeTruthy();
    });

    it('Should emit selected-emoji event when emoji is clicked', async () => {
      const emoji = wrapper.find('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji"]');

      expect(emoji.exists()).toBe(true);

      await emoji.trigger('click');
      await wrapper.vm.$nextTick();

      expect(wrapper.emitted('selected-emoji')).toBeTruthy();
    });

    it('Should emit the emoji with the same fields as @dialpad/dialtone-emojis, in the skin tone', async () => {
      const firstPeople = wrapper.findAll('[data-qa="dt-emoji-picker-group"]')[1].find('[data-qa="dt-emoji-picker-emoji"]');

      await firstPeople.trigger('click');

      expect(wrapper.emitted('selected-emoji').at(-1)[0]).toStrictEqual({
        ...emojisGrouped.PeopleLight[0],
        shift_key: false,
      });
    });

    it('Should emit copies of the emoji\'s arrays, not the shared emoji data\'s', async () => {
      const firstPeople = wrapper.findAll('[data-qa="dt-emoji-picker-group"]')[1].find('[data-qa="dt-emoji-picker-emoji"]');

      await firstPeople.trigger('click');

      const payload = wrapper.emitted('selected-emoji').at(-1)[0];
      const shared = getEmojiData()[payload.unicode_character];

      expect(payload.keywords).toEqual(shared.keywords);
      expect(payload.keywords).not.toBe(shared.keywords);
      expect(payload.shortname_alternates).toEqual(shared.shortname_alternates);
      expect(payload.shortname_alternates).not.toBe(shared.shortname_alternates);
    });

    describe('On search', () => {
      it('Should search the emojis in the skin tone', async () => {
        const picker = mount(DtEmojiPicker, {
          props: { skinTone: 'Dark', recentlyUsedEmojis: [], customEmojis: [] },
          attachTo: document.body,
        });

        try {
          const expected = DARK_LISTS
            .flatMap(list => emojisGrouped[list])
            .filter(emoji => emoji.name.includes('thumb') || emoji.keywords.some(keyword => keyword.includes('thumb')))
            .map(emoji => emoji.name);

          await picker.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]').setValue('thumb');

          await vi.waitFor(() => {
            expect(picker.findAll('[data-qa="filtered-emojis"] [data-qa="dt-emoji-picker-emoji"]')
              .filter(button => button.isVisible())
              .map(button => button.attributes('aria-label'))).toEqual(expected);
          });
          expect(expected).toContain('thumbs up: dark skin tone');
          expect(expected).not.toContain('thumbs up');
        } finally {
          picker.unmount();
        }
      });

      it('Fixed label should change on search input', async () => {
        const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');

        searchInput.setValue('tube');

        await searchInput.trigger('input');
        await wrapper.vm.$nextTick();

        const fixedLabel = wrapper.find('[data-qa="dt-emoji-picker-search-results-label"]');

        expect(fixedLabel.text()).toBe(MOCK_SEARCH_RESULTS_LABEL);
      });

      it('Input search should filter emojis', async () => {
        const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');

        expect(wrapper.find('[data-qa="filtered-emojis"]').exists()).toBe(false);

        searchInput.setValue('tube');

        await wrapper.vm.$nextTick();

        expect(wrapper.find('[data-qa="filtered-emojis"]').exists()).toBe(true);
      });

      it('Should show only the matching emojis right after the first keystroke', async () => {
        await wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]').setValue('tube');
        await wrapper.vm.$nextTick();

        const results = searchResults();
        expect(results.length).toBeGreaterThan(0);
        expect(results.length).toBeLessThan(50);
      });

      it('Should show the search results with the emoji images already in the picker', async () => {
        const image = wrapper.find('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji-image"][src$="/1f600.png"]').element;

        await wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]').setValue('grinning face');

        const resultImages = searchResults().map(result => result.find('[data-qa="dt-emoji-picker-emoji-image"]').element);
        expect(resultImages).toContain(image);
      });

      it('Should hide the category headings while searching', async () => {
        await wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]').setValue('tube');

        const headings = wrapper.findAll('[data-qa="dt-emoji-picker-group-label"]');
        expect(headings.length).toBeGreaterThan(0);
        expect(headings.every(heading => !heading.isVisible())).toBe(true);
      });

      it('Should show the emoji categories when a tab is selected during a search', async () => {
        await wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]').setValue('tube');

        await wrapper.find('[data-qa="dt-emoji-picker-tabset"]').findAll('[data-qa="dt-tab"]').at(3).trigger('click');
        await flushPromises();

        expect(wrapper.find('[data-qa="dt-emoji-picker-group"]').exists()).toBe(true);
        expect(wrapper.find('[data-qa="filtered-emojis"]').exists()).toBe(false);
      });

      it('Search results should not be reactive proxies', async () => {
        const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');

        await searchInput.setValue('tube');

        // wait for the debounced search to narrow the results down
        await vi.waitFor(() => {
          expect(searchResults().length)
            .toBeLessThan(50);
        });

        const firstResult = searchResults().at(0);

        await firstResult.trigger('click');

        const payload = wrapper.emitted('selected-emoji').at(-1)[0];

        expect(Array.isArray(payload.keywords)).toBe(true);
        expect(isProxy(payload.keywords)).toBe(false);
      });

      it('Should emit a copy of the first result on Enter, so changing one payload leaves the next alone', async () => {
        const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');

        await searchInput.setValue('tube');

        await vi.waitFor(() => {
          expect(searchResults().length)
            .toBeLessThan(50);
        });

        await searchInput.trigger('keydown', { key: 'Enter' });
        const first = wrapper.emitted('selected-emoji').at(-1)[0];
        first.added_by_handler = true;

        await searchInput.trigger('keydown', { key: 'Enter' });
        const second = wrapper.emitted('selected-emoji').at(-1)[0];

        expect(second.shortname).toBe(first.shortname);
        expect(second).not.toBe(first);
        expect(second).not.toHaveProperty('added_by_handler');
      });

      it('Should load the search result images only as they scroll into view', async () => {
        await wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]').setValue('tube');

        await vi.waitFor(() => {
          expect(searchResults().length)
            .toBeLessThan(50);
        });

        const images = searchResults().map(result => result.find('[data-qa="dt-emoji-picker-emoji-image"]'));

        expect(images.length).toBeGreaterThan(0);
        expect(images.every(image => image.attributes('loading') === 'lazy')).toBe(true);
      });
    });

    it('Should describe the emoji when is hovered', async () => {
      const emoji = wrapper.find('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji"]');
      const emojiData = wrapper.find('[data-qa="dt-emoji-picker-description"]');

      expect(emoji.exists()).toBe(true);

      await emoji.trigger('mouseover');
      await wrapper.vm.$nextTick();

      expect(emojiData.text()).toBe('thumbs up');
    });

    describe('On skin tone selector click', () => {
      it('Should open the skin selector', async () => {
        const skinToneSelectorButton = wrapper.find('[data-qa="dt-emoji-picker-skin-toggle"]');
        const skinToneSelector = wrapper.find('[data-qa="dt-emoji-picker-skin-list"]');

        expect(skinToneSelector.attributes('style')).toMatch('display: none');

        await skinToneSelectorButton.trigger('click');
        await wrapper.vm.$nextTick();

        expect(skinToneSelector.attributes('style')).not.toMatch('display: none');
      });

      it('Should emit skin-tone event with selected skin tone', async () => {
        const skinToneSelectorButton = wrapper.find('[data-qa="dt-emoji-picker-skin-toggle"]');
        const skinToneSelector = wrapper.find('[data-qa="dt-emoji-picker-skin-list"]');
        const skinTone = skinToneSelector.findAll('[data-qa="dt-emoji-picker-skin-option"]').at(1);

        await skinToneSelectorButton.trigger('click');
        await wrapper.vm.$nextTick();
        await skinTone.trigger('click');
        await wrapper.vm.$nextTick();

        expect(wrapper.emitted('skin-tone')).toBeTruthy();
        expect(wrapper.emitted('skin-tone')[0]).toEqual(['MediumLight']);
      });
    });
  });

  describe('Shared emoji lists', () => {
    const firstGroupLabels = (picker) => picker
      .findAll('[data-qa="dt-emoji-picker-group"]')[0]
      .findAll('[data-qa="dt-emoji-picker-emoji"]')
      .map(button => button.attributes('aria-label'));

    it('Two pickers keep their own Recently used emojis', async () => {
      const recentA = MOCK_RECENTLY_USED_EMOJIS.slice(0, 2);
      const recentB = MOCK_RECENTLY_USED_EMOJIS.slice(2, 5);
      const pickerA = mount(DtEmojiPicker, {
        props: { ...baseProps, recentlyUsedEmojis: recentA },
        attachTo: document.body,
      });
      let pickerB;

      try {
        pickerB = mount(DtEmojiPicker, {
          props: { ...baseProps, recentlyUsedEmojis: recentB },
          attachTo: document.body,
        });

        // force the first picker to re-render after the second one mounted
        await pickerA.setProps({ skinTone: 'MediumLight' });

        expect(firstGroupLabels(pickerA)).toEqual(recentA.map(e => e.name));
        expect(firstGroupLabels(pickerB)).toEqual(recentB.map(e => e.name));
      } finally {
        pickerA.unmount();
        pickerB?.unmount();
      }
    });

    it('Shows each category\'s emojis in the skin tone, as the package did', () => {
      const picker = mount(DtEmojiPicker, {
        props: { skinTone: 'Dark', recentlyUsedEmojis: [], customEmojis: [] },
        attachTo: document.body,
      });

      try {
        const groupLabels = picker.findAll('[data-qa="dt-emoji-picker-group"]').map(group => group
          .findAll('[data-qa="dt-emoji-picker-emoji"]')
          .map(button => button.attributes('aria-label')));

        expect(groupLabels).toEqual(DARK_LISTS.map(list => emojisGrouped[list].map(emoji => emoji.name)));
        // People, Activity and Objects have skin tones
        [0, 3, 5].forEach((index) => {
          expect(groupLabels[index]).not.toEqual(emojisGrouped[DARK_LISTS[index].replace('Dark', 'Default')].map(emoji => emoji.name));
        });
      } finally {
        picker.unmount();
      }
    });

    it('The package export stays untouched', () => {
      const picker = mount(DtEmojiPicker, {
        props: { ...baseProps },
        attachTo: document.body,
      });

      try {
        expect(Object.keys(emojisGrouped)).not.toContain('Recently used');
        expect(Object.keys(emojisGrouped)).not.toContain('Custom');
      } finally {
        picker.unmount();
      }
    });
  });

  describe('Accessibility Tests', () => {
    it('Input search should be focus on mount', () => {
      const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');

      expect(searchInput.element).toBe(document.activeElement);
    });

    it('Should focus the first available emoji when down keyarrow is pressed', async () => {
      const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');
      const emoji = wrapper.find('[data-qa="dt-emoji-picker-selector"] [data-qa="dt-emoji-picker-emoji"]');

      await searchInput.trigger('keydown.down');

      expect(document.activeElement).toBe(emoji.element);
    });

    describe('When the picker fits 8 emojis per row', () => {
      const EMOJIS_PER_ROW_IN_LAYOUT = 8;

      beforeEach(() => {
        // jsdom has no layout, so each emoji is placed in rows of 8 within its own list
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
          const visibleSiblings = [...this.parentElement.children].filter(el => el.style.display !== 'none');
          const row = Math.floor(visibleSiblings.indexOf(this) / EMOJIS_PER_ROW_IN_LAYOUT);
          return { top: row * 38, left: 0, width: 36, height: 36 };
        });
      });

      afterEach(() => {
        vi.restoreAllMocks();
      });

      it('Should move the focus straight down with the down arrow', async () => {
        const people = wrapper.findAll('[data-qa="dt-emoji-picker-group"]').at(1).findAll('[data-qa="dt-emoji-picker-emoji"]');

        people.at(0).element.focus();
        await people.at(0).trigger('keydown', { key: 'ArrowDown' });

        expect(document.activeElement).toBe(people.at(EMOJIS_PER_ROW_IN_LAYOUT).element);
      });

      it('Should move the focus straight up with the up arrow', async () => {
        const people = wrapper.findAll('[data-qa="dt-emoji-picker-group"]').at(1).findAll('[data-qa="dt-emoji-picker-emoji"]');

        people.at(EMOJIS_PER_ROW_IN_LAYOUT + 2).element.focus();
        await people.at(EMOJIS_PER_ROW_IN_LAYOUT + 2).trigger('keydown', { key: 'ArrowUp' });

        expect(document.activeElement).toBe(people.at(2).element);
      });

      it('Should move straight down past a hidden emoji', async () => {
        const people = wrapper.findAll('[data-qa="dt-emoji-picker-group"]').at(1).findAll('[data-qa="dt-emoji-picker-emoji"]');
        people.at(5).element.style.display = 'none';

        people.at(2).element.focus();
        await people.at(2).trigger('keydown', { key: 'ArrowDown' });

        // The hidden emoji takes no place, so the emoji below is one further along the list
        expect(document.activeElement).toBe(people.at(EMOJIS_PER_ROW_IN_LAYOUT + 3).element);
      });

      it('Should leave hidden emojis out of the row length', async () => {
        const people = wrapper.findAll('[data-qa="dt-emoji-picker-group"]').at(1).findAll('[data-qa="dt-emoji-picker-emoji"]');
        people.at(0).element.style.display = 'none';

        people.at(1).element.focus();
        await people.at(1).trigger('keydown', { key: 'ArrowDown' });

        expect(document.activeElement).toBe(people.at(EMOJIS_PER_ROW_IN_LAYOUT + 1).element);
      });
    });

    it('Should jump through all the first emojis of each tab', async () => {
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
      ] = wrapper.findAll('[data-qa="dt-emoji-picker-group"]').map(group => group.find('[data-qa="dt-emoji-picker-emoji"]'));

      await firstRecentlyUsed.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstPeople.element);

      await firstPeople.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstNature.element);

      await firstNature.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstFood.element);

      await firstFood.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstActivity.element);

      await firstActivity.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstTravel.element);

      await firstTravel.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstObjects.element);

      await firstObjects.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstSymbols.element);

      await firstSymbols.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstFlags.element);

      await firstFlags.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstCustoms.element);
    });

    it('Should jump to the first shown custom emoji when the first one failed to load', async () => {
      const [shipit] = MOCK_CUSTOM_EMOJIS;
      mockProps = {
        customEmojis: [
          { ...shipit, name: 'shipit one', shortname: ':shipit_one:' },
          { ...shipit, name: 'shipit two', shortname: ':shipit_two:' },
        ],
      };
      updateWrapper();

      const groups = wrapper.findAll('[data-qa="dt-emoji-picker-group"]');
      const customButtons = groups.at(-1).findAll('[data-qa="dt-emoji-picker-emoji"]');
      const firstFlag = groups.at(-2).find('[data-qa="dt-emoji-picker-emoji"]');

      await customButtons.at(0).find('[data-qa="dt-emoji-picker-emoji-image"]').trigger('error');
      await firstFlag.trigger('keydown.Tab');

      expect(document.activeElement).toBe(customButtons.at(1).element);
    });

    it('Should jump to the skin selector when no custom emoji is left in the page', async () => {
      const [shipit] = MOCK_CUSTOM_EMOJIS;
      const shipitOne = { ...shipit, name: 'shipit one', shortname: ':shipit_one:' };
      mockProps = { customEmojis: [shipitOne, { ...shipit, name: 'shipit two', shortname: ':shipit_two:' }] };
      updateWrapper();

      const groups = wrapper.findAll('[data-qa="dt-emoji-picker-group"]');
      const firstFlag = groups.at(-2).find('[data-qa="dt-emoji-picker-emoji"]');
      const skinSelector = wrapper.find('[data-qa="dt-emoji-picker-skin-toggle"]');

      await groups.at(-1).find('[data-qa="dt-emoji-picker-emoji-image"]').trigger('error');
      await wrapper.setProps({ customEmojis: [shipitOne] });
      await firstFlag.trigger('keydown.Tab');

      expect(document.activeElement).toBe(skinSelector.element);
    });

    it('Should jump to skin selector from emoji-selector', async () => {
      const firstCustoms = wrapper.findAll('[data-qa="dt-emoji-picker-group"]').at(-1).find('[data-qa="dt-emoji-picker-emoji"]');
      const skinSelector = wrapper.find('[data-qa="dt-emoji-picker-skin-toggle"]');

      await firstCustoms.trigger('keydown.Tab');

      expect(document.activeElement).toBe(skinSelector.element);
    });

    it('Should jump to first tab in tabset from  skin selector', async () => {
      const skinSelector = wrapper.find('[data-qa="dt-emoji-picker-skin-toggle"]');
      const firstTab = wrapper.find('[data-qa="dt-emoji-picker-tabset"] [data-qa="dt-tab"]');

      await skinSelector.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstTab.element);
    });

    it('Should jump to search input from tabset', async () => {
      const firstTab = wrapper.find('[data-qa="dt-emoji-picker-tabset"] [data-qa="dt-tab"]');
      const searchInput = wrapper.find('[data-qa="dt-emoji-picker-search"] [data-qa="dt-input-input"]');

      await firstTab.trigger('keydown.Tab');

      expect(document.activeElement).toBe(searchInput.element);
    });

    it('Should jump to the first emoji from tabset if showSearch is false', async () => {
      mockProps = { showSearch: false };

      updateWrapper();

      const firstTab = wrapper.find('[data-qa="dt-emoji-picker-tabset"] [data-qa="dt-tab"]');
      const firstEmoji = wrapper.findAll('[data-qa="dt-emoji-picker-group"]').at(0).find('[data-qa="dt-emoji-picker-emoji"]');

      await firstTab.element.focus();
      await firstTab.trigger('keydown.Tab');

      expect(document.activeElement).toBe(firstEmoji.element);
    });
  });
});
