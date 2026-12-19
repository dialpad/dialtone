<template>
  <div
    class="d-emoji-picker__selector"
    data-qa="dt-emoji-picker-selector"
  >
    <div
      id="d-emoji-picker-list"
      ref="listRef"
      class="d-emoji-picker__list"
    >
      <p
        v-if="emojiFilter"
        class="d-emoji-picker__search-label d-emoji-picker__alignment"
        data-qa="dt-emoji-picker-search-results-label"
      >
        {{ filteredEmojis.length > 0 ? searchResultsLabel : searchNoResultsLabel }}
      </p>
      <div
        v-else
        ref="tabCategoryRef"
        class="d-emoji-picker__category d-emoji-picker__alignment"
      >
        <p data-qa="dt-emoji-picker-sticky-label">
          {{ fixedLabel }}
        </p>
      </div>
      <!-- A search filters these same buttons instead of rendering a second list: a second image for an emoji
      would load at once, because the browser fetches a URL immediately once a lazy image in the page has used it. -->
      <div :class="{ 'd-emoji-picker__alignment': emojiFilter }">
        <div
          :class="{ 'd-emoji-picker__tab': emojiFilter }"
          :data-qa="emojiFilter ? 'filtered-emojis' : null"
        >
          <div
            v-for="(tabLabel, indexTab) in tabLabels"
            :key="indexTab"
            :ref="tabLabel.ref"
            data-qa="dt-emoji-picker-group"
            :class="groupClass(indexTab)"
          >
            <p
              v-if="indexTab"
              v-show="!emojiFilter"
              data-qa="dt-emoji-picker-group-label"
            >
              {{ tabLabel.label }}
            </p>
            <div
              :class="emojiFilter ? 'd-d-contents' : 'd-emoji-picker__tab'"
            >
              <button
                v-for="(emoji, indexEmoji) in tabEmojis[indexTab]"
                v-show="isEmojiShown(emoji)"
                :key="emoji.shortname"
                :ref="el => setButtonRef(el, indexTab, indexEmoji, emoji)"
                data-qa="dt-emoji-picker-emoji"
                type="button"
                :aria-label="emoji.name"
                :class="{
                  'hover-emoji': emojiFilter && hoverFirstEmoji && filteredIndexes.get(emoji) === 0,
                }"
                @click="event => selectEmoji(emoji, event)"
                @focusin="highlightEmoji(emoji)"
                @focusout="highlightEmoji(null)"
                @mouseover="emojiFilter ? hoverEmoji(emoji) : highlightEmoji(emoji)"
                @mouseleave="emojiFilter ? hoverEmoji(null) : highlightEmoji(null)"
                @keydown="event => handleEmojiKeyDown(event, indexTab, indexEmoji, emoji)"
              >
                <img
                  class="d-icon d-icon--size-500"
                  data-qa="dt-emoji-picker-emoji-image"
                  :alt="emoji.name"
                  :aria-label="emoji.name"
                  :title="emoji.name"
                  :src="getImgSrc(emoji)"
                  loading="lazy"
                  @error="event => handleImageError(event, emoji, indexTab, indexEmoji)"
                >
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/* eslint-disable max-lines */
import { emojisGrouped as emojis } from '@dialpad/dialtone-emojis';
import { computed, onMounted, onBeforeUnmount, ref, shallowRef, watch, nextTick } from 'vue';
import { CDN_URL, ARROW_KEYS } from '@/components/EmojiPicker/EmojiPickerConstants';
import { useKeyboardNavigation } from '@/components/EmojiPicker/Composables/UseKeyboardNavigation';

const props = defineProps({
  /**
   * The filter to apply to the emoji list
   * @type {String}
   * @default ''
   */
  emojiFilter: {
    type: String,
    default: '',
  },

  /**
   * The skin tone to apply to the emoji list
   * @type {String}
   * @required
   */
  skinTone: {
    type: String,
    required: true,
  },

  /**
   * The labels for the tabset
   * @type {Array}
   * @required
   */
  tabsetLabels: {
    type: Array,
    required: true,
  },

  selectedTabset: {
    type: Object,
    required: true,
  },

  /**
   * The label for the search results tab
   * @type {String}
   * @required
   */
  searchResultsLabel: {
    type: String,
    required: true,
  },

  searchNoResultsLabel: {
    type: String,
    required: true,
  },

  /**
   * The list of recently used emojis
   * @type {Array}
   */
  recentlyUsedEmojis: {
    type: Array,
    default: () => [],
  },

  /**
   * The list of custom emojis
   * @type {Array}
   */
  customEmojis: {
    type: Array,
    default: () => [],
  },
});

const emits = defineEmits([
  /**
   * Emitted when the user hover over an emoji
   * @event highlighted-emoji
   * @param {Object} emoji - The emoji data that was hovered
    */
  'highlighted-emoji',

  /**
   * Emitted when the user select an emoji
   * @event selected-emoji
   * @param {Object} emoji - The emoji data that was selected
    */
  'selected-emoji',

  /**
   * Emitted when the user scroll into an emoji tab
   * @event scroll-into-tab
   * @param {Number} tab-index - The tab that was scrolled into
    */
  'scroll-into-tab',

  /**
   * Emitted when the user reach bottom scroll
   * This event is used on handleScroll method
   * @event scroll-bottom-reached
   */
  'scroll-bottom-reached',

  /**
   * Emitted when the user reach the end of the emoji list
   * @event focus-skin-selector
    */
  'focus-skin-selector',

  /**
   * Emitted when the user shift tab in first tab of emoji selector
   * @event focus-search-input
    */
  'focus-search-input',
]);

const {
  emojiFilteredRefs,
  isFiltering,
  hoverFirstEmoji,
  setEmojiRef,
  setFilteredRef,
  focusEmoji,
  focusNeighborEmoji,
  handleArrowNavigationFiltered,
  handleArrowNavigation,
} = useKeyboardNavigation();

/**
 * The ref for the tab category
 * This is used to display the fixed label
 */
const tabCategoryRef = ref(null);

/**
 * The ref for the list
 * This is used to display the tabs
 */
const listRef = ref(null);

/**
 * The ref for the tab label observer
 * This is used to update the fixed label
 */
const tabLabelObserver = ref(null);

/**
 * The list of tabs
 * This is used to display the tabs
 */
const TABS_DATA = ['Recently used', 'People', 'Nature', 'Food', 'Activity', 'Travel', 'Objects', 'Symbols', 'Flags', 'Custom'];

/**
 * The list of tab labels
 * This is used to display the tabs
 * This is a computed property because it will check if the recently used emojis or custom emojis list is empty
 * If it is empty, it will remove it
 */
const tabLabels = computed(() => {
  let updateTabLabels = props.tabsetLabels.map((label) => ({ label, ref: ref(null) }));

  if (props.recentlyUsedEmojis && !props.recentlyUsedEmojis.length) {
    updateTabLabels = props.tabsetLabels.slice(1).map((label) => ({ label, ref: ref(null) }));
  }

  if (props.customEmojis && !props.customEmojis.length) {
    updateTabLabels.pop();
  }

  return updateTabLabels;
});

/**
 * The label of the fixed tab
 * This is used to display the fixed label
 */
const fixedLabelIndex = ref(0);
const fixedLabel = computed(() => tabLabels.value[Math.min(fixedLabelIndex.value, tabLabels.value.length - 1)]?.label);

/**
 * The list of tabs
 * This is used to display the tabs
 * This is a computed property because it will check if the recently used emojis list or custom emojis is empty
 * If it is empty, it will remove it
 * The difference between this and the tab labels is that this one will set the structure of tabs
 * and the tab labels will set the labels
 */
const tabs = computed(() => {
  const updateTabsOrder = props.recentlyUsedEmojis.length ? TABS_DATA.slice() : TABS_DATA.slice(1);

  if (props.customEmojis && !props.customEmojis.length) {
    updateTabsOrder.pop();
  }

  return updateTabsOrder;
});

/**
 * The list of current emojis that match the filter
 * This will be updated when the emojiFilter changes
 * This is used to display the search results
 * The difference between this and the current emojis list is that this one will not have the skin tone applied
 */
const filteredEmojis = shallowRef([]);

/**
 * The position of each search result among the results, by emoji
 */
const filteredIndexes = computed(() => new Map(filteredEmojis.value.map((emoji, index) => [emoji, index])));

/**
 * The custom emojis whose image failed to load. They stay hidden, during a search and after it.
 */
const failedCustomEmojis = shallowRef(new Set());

/**
 * The tabs a search covers: every category except the recently used and custom emojis
 */
const UNSEARCHED_TABS = ['Recently used', 'Custom'];

/**
 * This picker's own emoji lists: the shared categories plus its own recently used and custom lists.
 * Built as a new object so the shared export is never written to.
 */
const pickerEmojis = computed(() => ({
  ...emojis,
  'Recently used': props.recentlyUsedEmojis,
  Custom: props.customEmojis,
}));

/**
 * The emojis of each displayed tab, in tab order, with the skin tone applied where the category has one
 */
const tabEmojis = computed(() => {
  return tabs.value.map((tab) => pickerEmojis.value[tab + props.skinTone] ?? pickerEmojis.value[tab]);
});

/**
 * The current emojis list we are displaying
 * This will be updated when the skin tone changes
 * The difference between this and the emojis list is that this one will have only the skin tone applied
 */
const currentEmojis = computed(() => {
  return [
    ...emojis[`People${props.skinTone}`],
    ...emojis.Nature,
    ...emojis.Food,
    ...emojis[`Activity${props.skinTone}`],
    ...emojis.Travel,
    ...emojis[`Objects${props.skinTone}`],
    ...emojis.Symbols,
    ...emojis.Flags,
  ];
});

/**
 * This will trigger the searchByNameAndKeywords function with debounce of 300 milliseconds
 */
const debouncedSearch = debounce(() => {
  runSearch();
});

/**
 * Updates the search results, with an updated ref list for them
 */
function runSearch () {
  emojiFilteredRefs.value = [];
  searchByNameAndKeywords();
}

/**
 * handleScroll will be defined when user scroll
 */
const handleScroll = () => {
  const container = listRef.value;
  // TODO -- this will probably need to be updated if we add more emojis.
  // because the container height will change.
  // maybe with a nextTick similar of scrollToTab.
  if (container.scrollTop + container.clientHeight >= container.scrollHeight) {
    emits('scroll-bottom-reached');
  }
};

/**
 * Update the current emojis list on skin tone changes
 * Also update the filtered emojis list
 * @listens skinTone
 */
watch(currentEmojis, () => {
  searchByNameAndKeywords();
}, { immediate: true });

/**
 * Search for emojis by name and keywords
 * Will update the filtered emojis list on emojiFilter update
 * @listens emojiFilter
 */
watch(() => props.emojiFilter, (filter, previousFilter) => {
  resetScroll();
  if (props.emojiFilter) {
    isFiltering.value = true;
  } else {
    isFiltering.value = false;
    // If the emoji filter is empty, emit null to remove the highlighted emoji
    // of the previous search
    highlightEmoji(null);
  }
  // The groups change layout while searching, so the observer is set up again once they show as tabs
  if (!filter && previousFilter) {
    nextTick(resetTabLabelObserver);
  }
  // The first keystroke searches at once, so the results never show stale or empty for the debounce
  if (!previousFilter) {
    runSearch();
    return;
  }
  debouncedSearch();
});

watch(
  () => props.selectedTabset,
  (tab) => {
    scrollToTab(tab.tabId);
  },
  { deep: true },
);

function hoverEmoji (emoji, isFirst = false) {
  hoverFirstEmoji.value = isFirst;
  emits('highlighted-emoji', emoji);
}

/**
 * Filters an array of emoji objects based on a search string that matches both the name and keywords.
 * Will update the filtered emojis list
 */
function searchByNameAndKeywords () {
  const searchStr = props.emojiFilter.toLowerCase();
  // An empty search matches nothing. Matching everything would render every emoji in the search results
  // for the first keystroke's debounce, and the browser would fetch all their images.
  if (!searchStr) {
    filteredEmojis.value = [];
    return;
  }
  filteredEmojis.value = currentEmojis.value.filter(obj => {
    const nameIncludesSearchStr = obj.name.toLowerCase().includes(searchStr);
    const keywordsIncludeSearchStr = obj.keywords.some(keyword => keyword.toLowerCase().includes(searchStr));
    return nameIncludesSearchStr || keywordsIncludeSearchStr;
  });
  nextTick(() => {
    hoverEmoji(filteredEmojis.value[0], true);
  });
}

function debounce (fn, delay = 300) {
  let timeout;

  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}

function getImgSrc (emoji) {
  // TODO Update json structure to have a property for custom emojis and avoid using date_added
  if (emoji.date_added) { // if custom emoji
    return emoji.image;
  } else { // if regular emoji
    return CDN_URL + emoji.unicode_character + '.png';
  }
}

/**
 * Hide the button of a custom emoji whose image is not found.
 * A standard emoji stays: its image comes from the CDN, so a failure there is a network error,
 * and images load as they scroll into view, so hiding it would collapse the list while scrolling.
 */
function handleImageError (event, emoji, indexTab, indexEmoji) {
  if (!emoji.date_added) return;
  // Hiding the focused button would drop the focus out of the picker, so it moves to a shown neighbor first
  if (event.target.parentNode === document.activeElement && !focusNeighborEmoji(indexTab, indexEmoji)) {
    emits('focus-search-input');
  }
  failedCustomEmojis.value = new Set(failedCustomEmojis.value).add(emoji);
}

/**
 * Whether an emoji's button shows: not a failed custom emoji, and a search result while searching
 */
function isEmojiShown (emoji) {
  if (failedCustomEmojis.value.has(emoji)) return false;
  return !props.emojiFilter || filteredIndexes.value.has(emoji);
}

/**
 * Scroll to the selected tab
 */
function scrollToTab (tabIndex, focusFirstEmoji = true) {
  // Look the tab up after the render: selecting a tab clears the search, which shows the tabs again
  nextTick(() => {
    const tabElement = tabLabels.value[tabIndex - 1].ref.value[0];
    const container = listRef.value;
    const offsetTop = tabIndex === 1 ? 0 : tabElement.offsetTop - 15;

    container.scrollTop = offsetTop;

    if (focusFirstEmoji) {
      focusEmoji((tabIndex - 1), 0);
    }
  });
}

function resetScroll () {
  const container = listRef.value;

  container.scrollTop = 0;
}

function setBottomScrollListener () {
  listRef.value.addEventListener('scroll', handleScroll);
}

/**
 * This code creates an IntersectionObserver object that monitors the intersection between
 * the root element (tabCategoryRef) and its targets (the child elements of listRef),
 * and updates the value of the fixedLabel variable accordingly.
 */
function setTabLabelObserver () {
  /**
   * The code extracts the target element and its index from the IntersectionObserverEntry object,
   * and checks whether the target intersects with the root and is positioned above or below it.
   */
  tabLabelObserver.value = new IntersectionObserver(async (entries) => {
    entries.forEach(entry => {
      const { target } = entry;
      const index = parseInt(target.dataset.index);

      /**
       * If the target is positioned above the root,
       * the code updates the value of the fixed label to the label of the previous tab,
       * or the first tab if the current tab is the first one. If the target is positioned below the root, the code
       * updates the value of the fixed label to the label of the current tab.
       * If the target stops intersecting with the root and its index is 1 (the second tab),
       * the code updates the value of the fixed label to the label of the first tab.
       * NOTES:
       * This last condition is needed because sometimes it is
       * not detect the intersection between the root and the target.
       * We also provide a 50 pixels offset to the root element in the first condition to always get the
       * first tab if it has fewer emojis, because in some cases if you quickly scroll the observer does not detect it.
       */
      if (entry.isIntersecting && target.offsetTop <= tabCategoryRef.value.offsetTop + 50) {
        fixedLabelIndex.value = tabLabels.value[index - 1] ? index - 1 : 0;
        emits('scroll-into-tab', index - 1);
      } else if (entry.boundingClientRect.bottom <= tabCategoryRef.value?.getBoundingClientRect().bottom) {
        emits('scroll-into-tab', index);
        fixedLabelIndex.value = index;
      } else if (index === 1) {
        emits('scroll-into-tab', index);
        fixedLabelIndex.value = 0;
      }
    });
  });

  /**
   * The tabLabelObserver is set to observe the root element and all its children elements with
   * the IntersectionObserver object, and sets their data-index attribute to their index.
   */
  tabLabelObserver.value.observe(tabCategoryRef.value);
  tabCategoryRef.value.dataset.index = 0;

  listRef.value.querySelectorAll('[data-qa="dt-emoji-picker-group"]').forEach((group, index) => {
    tabLabelObserver.value.observe(group);
    group.dataset.index = index + 1;
  });
}

/**
 * The classes of a tab's group: while searching, the groups of the searched tabs let their buttons flow into one grid,
 * and the other groups are hidden
 */
function groupClass (indexTab) {
  if (!props.emojiFilter) return 'd-emoji-picker__alignment';
  return UNSEARCHED_TABS.includes(tabs.value[indexTab]) ? 'd-d-none' : 'd-d-contents';
}

/**
 * Keeps the refs that keyboard navigation uses, for the tabs and, while searching, for the results
 */
function setButtonRef (el, indexTab, indexEmoji, emoji) {
  if (!el) return;
  setEmojiRef(el, indexTab, indexEmoji);
  // Only the searched tabs register results: an emoji also listed in a hidden tab must not take the visible one's place
  if (props.emojiFilter && filteredIndexes.value.has(emoji) && !UNSEARCHED_TABS.includes(tabs.value[indexTab])) {
    setFilteredRef(el, filteredIndexes.value.get(emoji));
  }
}

function handleEmojiKeyDown (event, indexTab, indexEmoji, emoji) {
  if (props.emojiFilter) {
    handleKeyDownFilteredEmojis(event, filteredIndexes.value.get(emoji), emoji);
  } else {
    handleKeyDown(event, indexTab, indexEmoji, emoji);
  }
}

function resetTabLabelObserver () {
  tabLabelObserver.value.disconnect();
  setTabLabelObserver();
}

const handleKeyDownFilteredEmojis = (event, indexEmoji, emoji) => {
  event.preventDefault();

  if (Object.values(ARROW_KEYS).includes(event.key)) {
    handleArrowNavigationFiltered(event.key, indexEmoji);
    return;
  }

  switch (event.key) {
    case 'Tab':
      emits('focus-skin-selector');
      break;
    case 'Enter':
      selectEmoji(emoji, event);
      break;
    default:
      break;
  }
};

 
const handleKeyDown = (event, indexTab, indexEmoji, emoji) => {
  event.preventDefault();

  if (Object.values(ARROW_KEYS).includes(event.key)) {
    handleArrowNavigation(event.key, indexTab, indexEmoji);
    return;
  }

  switch (event.key) {
    case 'Tab':
      if (event.shiftKey) {
        if (focusEmoji(indexTab, 0) && indexTab > 0) {
          scrollToTab(indexTab, true);
        } else {
          scrollToTab(1, false);
          emits('focus-search-input');
        }
      } else {
        if (focusEmoji(indexTab + 1, 0)) {
          scrollToTab(indexTab + 1 + 1, false);
        } else {
          // We are on the last emoji tabset, jump to the skin selector
          emits('focus-skin-selector');
        }
      }
      break;

    case 'Enter':
      selectEmoji(emoji, event);
      break;

    default:
      break;
  }
};

function selectEmoji (emoji, event) {
  emits('selected-emoji', { ...emoji, shift_key: event.shiftKey });
}

function highlightEmoji (emoji) {
  emits('highlighted-emoji', emoji);
}

function focusEmojiSelector () {
  focusEmoji(0, 0);
}

function focusLastEmoji () {
  scrollToTab(tabs.value.length, true);
}

onMounted(() => {
  setTabLabelObserver();
  setBottomScrollListener();
});

onBeforeUnmount(() => {
  tabLabelObserver.value.disconnect();
  listRef.value.removeEventListener('scroll', handleScroll);
});

defineExpose({
  focusEmojiSelector,
  focusLastEmoji,
});
</script>
