<template>
  <component
    :is="navigation ? 'nav' : 'div'"
    data-qa="dt-tab-group"
    :class="['d-tab-neux', { 'd-tab-neux--vertical': orientation === 'vertical' }]"
    :aria-label="navigation ? resolvedAriaLabel : undefined"
  >
    <!-- A navigation group's list has no role: it takes its links' arrow keys, as a tablist takes its tabs'. -->
    <!-- eslint-disable vuejs-accessibility/no-static-element-interactions -->
    <!-- eslint-disable-next-line vuejs-accessibility/interactive-supports-focus -->
    <div
      v-if="!isScroll && !isMenu"
      ref="tabs"
      :class="tabListClasses()"
      v-bind="tabListChildProps"
      :role="tabListRole"
      :aria-label="tabListLabel"
      :aria-orientation="tabListOrientation"
      @keydown.left="tabLeft"
      @keydown.right="tabRight"
      @keydown.up="tabUp"
      @keydown.down="tabDown"
      @keydown.enter="selectTab"
      @keydown.space="selectTab"
      @click="selectTab"
      @keydown.home.prevent="onHomeButton"
      @keydown.end.prevent="onEndButton"
    >
      <!-- @slot Slot for Tabs -->
      <slot name="tabs" />
    </div>
    <dt-tab-group-scroll
      v-else-if="isScroll"
      ref="scroller"
      :orientation="orientation"
      :selected-tab="getSelectedTabElement"
      :host-class="scrollHostClass"
      :tab-selector="navigation ? '.d-tablist__item' : undefined"
      :show-arrows="showOverflowArrows"
      :size="size"
    >
      <!-- eslint-disable-next-line vuejs-accessibility/interactive-supports-focus -->
      <div
        ref="tabs"
        :class="tabListClasses(['d-tablist--overflow-scroll'])"
        v-bind="tabListChildProps"
        :role="tabListRole"
        :aria-label="tabListLabel"
        :aria-orientation="tabListOrientation"
        @keydown.left="tabLeft"
        @keydown.right="tabRight"
        @keydown.up="tabUp"
        @keydown.down="tabDown"
        @keydown.enter="selectTab"
        @keydown.space="selectTab"
        @click="selectTab"
        @keydown.home.prevent="onHomeButton"
        @keydown.end.prevent="onEndButton"
      >
        <slot name="tabs" />
      </div>
    </dt-tab-group-scroll>
    <dt-tab-group-menu
      v-else
      ref="menu"
      :orientation="orientation"
      :get-tabs="getMenuTabs"
      :selected-key="provideObj.selected"
      :navigation="navigation"
      :spread="spread"
      :size="size"
      :max-visible="validMaxVisible"
      :disabled="disabled"
      :group-label="resolvedAriaLabel"
      :menu-props="allowedOverflowMenuProps"
      :item-class="overflowItemClass"
      :overflow-class="overflowClass"
      :pick="pickFromMenu"
      :focus-tab="focusTabInstance"
      @layout="onMenuLayout"
      @home="onHomeButton"
      @rove="onMenuRove"
    >
      <template #default="{ collapsed }">
        <!-- eslint-disable-next-line vuejs-accessibility/interactive-supports-focus -->
        <div
          ref="tabs"
          :class="tabListClasses(['d-tablist--overflow-menu', { 'd-tablist--overflow-collapsed': collapsed }])"
          v-bind="tabListChildProps"
          :role="tabListRole"
          :aria-label="tabListLabel"
          :aria-orientation="tabListOrientation"
          @keydown.left="tabLeft"
          @keydown.right="tabRight"
          @keydown.up="tabUp"
          @keydown.down="tabDown"
          @keydown.enter="selectTab"
          @keydown.space="selectTab"
          @click="selectTab"
          @keydown.home.prevent="onHomeButton"
          @keydown.end.prevent="onEndButton"
        >
          <slot name="tabs" />
        </div>
      </template>
      <template #overflow="{ count, open, hiddenTabs }">
        <!-- docgen keeps one line per @slot and @binding. -->
        <!-- eslint-disable max-len -->
        <!--
          @slot Your own More trigger, for overflow="menu": one DtTabOverflow. Leave it out for "More" with a chevron.
          @binding {number} count How many tabs are in the menu.
          @binding {boolean} open Whether the menu is open.
          @binding {object[]} hiddenTabs The tabs in the menu, in written order, as { id, panelId, label, disabled }; label is the tab's aria-label, which an icon-only tab's menu row shows as its text; empty for a tab named by its text. While More is hidden, count and hiddenTabs cover every tab, so More is measured at its widest.
        -->
        <slot
          name="overflow"
          :count="count"
          :open="open"
          :hidden-tabs="hiddenTabs"
        >
          <dt-tab-overflow>
            <template #endIcon="{ iconSize }">
              <!-- Down in a row; toward the inline end in a column, where the menu opens. -->
              <dt-icon-chevron-right
                v-if="orientation === 'vertical'"
                class="d-tablist__more-chevron"
                :size="iconSize"
              />
              <dt-icon-chevron-down
                v-else
                class="d-tablist__more-chevron"
                :size="iconSize"
              />
            </template>
          </dt-tab-overflow>
        </slot>
        <!-- eslint-enable max-len -->
      </template>
      <template
        v-if="$slots.overflowItem"
        #item="{ tab }"
      >
        <!-- eslint-disable max-len -->
        <!--
          @slot What a More menu row shows, instead of the tab's own slots. The row keeps its role, focus, link and activation.
          @binding {object} tab The row's tab, as { id, panelId, label, disabled }; label is the tab's aria-label, which an icon-only tab's row shows as its text; empty for a tab named by its text.
        -->
        <slot
          name="overflowItem"
          :tab="tab"
        />
        <!-- eslint-enable max-len -->
      </template>
    </dt-tab-group-menu>
    <!-- eslint-enable vuejs-accessibility/no-static-element-interactions -->
    <!-- @slot Default slot for Panel -->
    <slot />
  </component>
</template>

<script>
import {
  TAB_LIST_SIZES,
  TAB_LIST_KIND_MODIFIERS,
  TAB_LIST_IMPORTANCE_MODIFIERS,
  TAB_LIST_SIZE_MODIFIERS,
  TAB_ORIENTATIONS,
  TAB_ORIENTATION_MODIFIERS,
  TAB_ACTIVATION_MODES,
  TAB_GROUP_KINDS,
  TAB_SPREADS,
  TAB_SPREAD_MODIFIERS,
  TAB_OVERFLOWS,
  TAB_OVERFLOW_MENU_PROPS,
  TAB_OVERFLOW_MENU_APPEND_TO_VALUES,
} from './TabsConstants';
import { reactive, ref, warn } from 'vue';
import { DtIconChevronDown, DtIconChevronRight } from '@dialpad/dialtone-icons/vue';
import DtTabGroupScroll from './modules/TabGroupScroll.vue';
import DtTabGroupMenu from './modules/TabGroupMenu.vue';
import { tabDisabled, tabKey, tabPanelId } from './modules/TabOverflowMenuRow';
import DtTabOverflow from './TabOverflow.vue';
import { useIndicatorAnimation } from '@/common/composables/useIndicatorAnimation';
import { createOverflowRegistry } from '@/common/composables/overflowRegistry';
import { warnDeprecatedProp } from '@/common/deprecated_prop';
import { ordinalSizeValidator } from '@/common/validators';

// Why the group ignores an overflowMenuProps entry, or null when it passes the entry on.
function menuPropProblem (key, value) {
  if (key === 'appendTo' && !TAB_OVERFLOW_MENU_APPEND_TO_VALUES.includes(value)) {
    return `overflowMenuProps.appendTo takes only ${TAB_OVERFLOW_MENU_APPEND_TO_VALUES.map(v => `'${v}'`).join(' or ')} and is ignored.`;
  }
  return TAB_OVERFLOW_MENU_PROPS.includes(key) ? null : `overflowMenuProps.${key} isn't supported and is ignored.`;
}

/**
 * The tablist and its panels: selection, keyboard, and what happens when the tabs don't fit (`overflow`: `scroll` or
 * `menu`).
 * @see https://dialtone.dialpad.com/components/tabs.html
 */
export default {
  name: 'DtTabGroup',

  components: { DtTabGroupScroll, DtTabGroupMenu, DtTabOverflow, DtIconChevronDown, DtIconChevronRight },

  provide () {
    return {
      groupContext: this.provideObj,
      setFocus: this.setFocus,

      tabRegistry: {
        register: this.registerTab,
        unregister: this.unregisterTab,
        changed: this.updateNavigationTabStop,
      },

      tabOverflowContext: this.overflowContext,
      tabNavigationContext: this.navigationContext,
    };
  },

  props: {
    /**
     * Accessible name for the tab list (aria-label). With overflow="menu", it also names More when More shows alone.
     */
    ariaLabel: {
      type: String,
      default: undefined,
    },

    /**
     * Accessible name for the tab list.
     * @deprecated Use ariaLabel (aria-label). Removed in the next major version.
     */
    label: {
      type: String,
      default: '',
    },

    /**
     * The id of the selected tab panel which should be displayed. With `navigation`, the current page's tab `id`.
     */
    selected: {
      type: String,
      default: '',
    },

    /**
     * For tabs that switch pages or routes, with no panels. The group is a `<nav>` named by `aria-label`, and each tab is
     * a link (give it `to` or `href`; it needs no `panelId`). `selected` takes the current page's tab `id`, from your
     * route: a click follows the link and leaves the selection to `selected`, and `change` and `before-change` aren't
     * emitted. The current tab gets `aria-current="page"`. The keyboard is the same as tabs.
     * @values true, false
     */
    navigation: {
      type: Boolean,
      default: false,
    },

    /**
     * If true, disables the tab group
     * @values true, false
     */
    disabled: {
      type: Boolean,
      default: false,
    },

    /**
     * If true, applies inverted styles to the tab group
     * @deprecated Use v-dt-mode directive instead.
     * @values true, false
     */
    inverted: {
      type: Boolean,
      default: false,
    },

    /**
     * If true, applies borderless styles to the tab group
     * @values true, false
     */
    borderless: {
      type: Boolean,
      default: false,
    },

    /**
     * Controls how tabs distribute available space within the tab list.
     * @values none, grow, equal
     */
    spread: {
      type: String,
      default: 'none',
      validator (value) {
        return TAB_SPREADS.includes(value);
      },
    },

    /**
     * The orientation of the tab list
     * @values horizontal, vertical
     */
    orientation: {
      type: String,
      default: 'horizontal',
      validator (value) {
        return TAB_ORIENTATIONS.includes(value);
      },
    },

    /**
     * If provided, applies size styles to the tab group
     * @values 100, 200, 300, 400, 500
     */
    size: {
      type: [String, Number],
      default: 300,
      validator: ordinalSizeValidator(TAB_LIST_SIZES),
    },

    /**
     * Pass through classes, used to customize the tab list
     */
    tabsClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Pass through classes, used to customize the tab list
     * @deprecated Use tabsClass
     */
    tabListClass: {
      type: [String, Array, Object],
      default: undefined,
    },

    /**
     * Pass through props, used to customize the tab list
     */
    tabListChildProps: {
      type: Object,
      default: () => ({}),
    },

    /**
     * The visual style kind applied to tabs within this group.
     * Maps to specific DtButton kind/importance combinations for selected/unselected states.
     * @values default, muted
     */
    kind: {
      type: String,
      default: 'default',
      validator (value) {
        return TAB_GROUP_KINDS.includes(value);
      },
    },

    /**
     * If true, the selected tab renders with outlined importance instead of clear.
     * @values true, false
     */
    outlined: {
      type: Boolean,
      default: false,
    },

    /**
     * Controls whether tabs are selected on focus (auto) or on click/keypress (manual)
     * @values auto, manual
     */
    activationMode: {
      type: String,
      default: 'manual',
      validator (value) {
        return TAB_ACTIVATION_MODES.includes(value);
      },
    },

    /**
     * If true, the selection indicator animates between tabs on click.
     * @values true, false
     */
    showIndicatorTransition: {
      type: Boolean,
      default: true,
    },

    /**
     * What happens when the tabs don't fit. Unset, the group behaves as it always has, as `wrap` does: tabs wrap onto
     * more rows (one row with `spread`), and a vertical column grows. With `maxVisible` set, unset means `menu`.
     * `scroll` keeps one row or column that scrolls, with edge fades. `menu` moves the tabs that don't fit into a More
     * menu.
     * @values wrap, scroll, menu
     */
    overflow: {
      type: String,
      default: undefined,
      validator (value) {
        return TAB_OVERFLOWS.includes(value);
      },
    },

    /**
     * Only applies when the `overflow` prop is `scroll`. Shows a previous and next arrow button at the ends of the row
     * (top and bottom in a column) while there's more to scroll that way, and hides the scrollbar. The arrows take the
     * group's size and aren't in the tab order: the arrow keys already move through every tab.
     * @values true, false
     */
    showOverflowArrows: {
      type: Boolean,
      default: false,
    },

    /**
     * The most tabs the row (or column) shows; the rest go to the More menu. Set, it turns on `overflow="menu"` by
     * itself; an explicit `overflow="wrap"` or `"scroll"` ignores it, with a warning. A whole number, at least 1; it
     * counts tabs, not More, and the selected tab counts inside it. The row still shows fewer when fewer fit; in a
     * column with no set height, only the cap decides. Unset, there's no cap: with `overflow="menu"`, only the room
     * decides.
     */
    maxVisible: {
      type: Number,
      default: undefined,
      validator (value) {
        return Number.isInteger(value) && value >= 1;
      },
    },

    /**
     * For overflow="menu": how the More menu looks and where it opens. Takes DtDropdown's maxHeight, maxWidth,
     * placement, fallbackPlacements (DtDropdown's physical placement names), padding, listClass and transition;
     * the group owns the rest, and any other key is ignored with a warning. scrollbar is on by default: a menu with
     * more tabs than fit shows the Dialtone scrollbar (DtDropdown's scrollbar); false keeps the native one. Unset, it
     * follows the app's dropdown switch (DROPDOWN_SCROLLBAR_DEFAULT_KEY) when the app provides true or false.
     * appendTo is where the menu renders:
     * 'body' (the default) renders it in the page's body (inside a native dialog, in the dialog), so a container that
     * clips (overflow hidden or auto, a card, a dialog) doesn't cut it off; its rows then follow the page's content in
     * the reading order, while focus still moves from More into the menu and back, and the menu keeps the group's
     * direction and the color mode of a section around the group (v-dt-mode, DtModeIsland), read as it opens. 'parent' keeps it in More's
     * wrapper, next to More in the reading order, for a group with no ancestor that clips. Inside a shadow root the
     * menu always renders in More's wrapper, so it keeps the shadow tree's tab order and styles ('body' there is
     * ignored with a warning); a container that clips inside the shadow root can then cut it off. Any other value is
     * ignored with a warning.
     */
    overflowMenuProps: {
      type: Object,
      default: () => ({}),
    },

    /**
     * Additional class name for the More trigger's container (the #overflow slot), for overflow="menu".
     */
    overflowClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for a More menu row's content (the #overflowItem slot), for overflow="menu".
     */
    overflowItemClass: {
      type: [String, Array, Object],
      default: '',
    },
  },

  emits: [
    /**
     * Change tab event with the arguments: selected id of the current tab and disabled value
     *
     * @event change
     * @type {Object}
     */
    'change',

    /**
     * Before change tab event, useful to perform validations and prevent changing tabs if necessary.
     *
     * @event before-change
     * @property {Event} event The originating DOM event; call `event.preventDefault()` to cancel the change.
     * @property {Object} payload Contains the target tab's panel id as `selected`.
     */
    'before-change',
  ],

  setup () {
    const tabs = ref(null);
    const indicator = useIndicatorAnimation(
      tabs, '--tab-indicator-duration', '--tab-indicator-easing',
    );
    return { tabs, indicator };
  },

  data () {
    return {
      provideObj: {
        selected: '', // the currently displayed tab id
        disabled: false, // disable group
        size: 300,
        kind: 'default',
        outlined: false,
        orientation: 'horizontal',
        spread: 'none',
        focusedTabId: null, // tracks last-focused tab for roving tabindex
      },

      // Read by DtTab in overflow="menu" only. Kept out of provideObj, which `change` emits.
      // tabStopId: undefined until the menu's first layout; null when no tab is in the row (More alone).
      overflowContext: reactive({ menu: false, hidden: {}, truncate: null, positions: {}, tabStopId: undefined }),
      // Read by DtTab. Kept out of provideObj too. fallbackTabId: with navigation and no current tab, the tab Tab
      // reaches (the first enabled one).
      navigationContext: reactive({ navigation: false, fallbackTabId: null }),
      menuLaidOut: false,
      menuVisible: [],

      tabItems: [],
      TAB_LIST_SIZE_MODIFIERS,
      TAB_LIST_KIND_MODIFIERS,
      TAB_LIST_IMPORTANCE_MODIFIERS,
      TAB_ORIENTATION_MODIFIERS,
      TAB_SPREAD_MODIFIERS,
    };
  },

  computed: {
    resolvedAriaLabel () {
      return this.ariaLabel ?? this.label;
    },

    // A tablist, or in a navigation group, a plain list of links: the nav around it carries the name.
    tabListRole () {
      return this.navigation ? undefined : 'tablist';
    },

    tabListLabel () {
      return this.navigation ? undefined : this.resolvedAriaLabel;
    },

    tabListOrientation () {
      return this.navigation ? undefined : this.orientation;
    },

    hasHorizontalUnderline () {
      return this.orientation === 'horizontal' && !this.outlined && this.kind !== 'muted';
    },

    resolvedTabsClass () {
      return this.tabListClass ?? this.tabsClass;
    },

    isScroll () {
      return this.overflow === 'scroll';
    },

    // A cap the validator rejects (0, 2.5) is no cap.
    validMaxVisible () {
      return Number.isInteger(this.maxVisible) && this.maxVisible >= 1 ? this.maxVisible : undefined;
    },

    // maxVisible turns the menu on by itself; an explicit wrap or scroll wins. A null overflow is unset.
    isMenu () {
      return this.overflow === 'menu' || (this.overflow == null && this.validMaxVisible !== undefined);
    },

    ignoresMaxVisible () {
      return this.validMaxVisible !== undefined && (this.overflow === 'wrap' || this.overflow === 'scroll');
    },

    ignoresOverflowArrows () {
      return this.showOverflowArrows && !this.isScroll;
    },

    allowedOverflowMenuProps () {
      const allowed = {};
      for (const [key, value] of Object.entries(this.overflowMenuProps ?? {})) {
        if (!menuPropProblem(key, value)) allowed[key] = value;
      }
      return allowed;
    },

    // In overflow="menu", the one tab Tab reaches: the focused tab if it's still in the row, else the selected one,
    // else the first enabled one, else the first.
    menuTabStopId () {
      if (!this.menuLaidOut) return undefined;
      const visible = new Set(this.menuVisible);
      const tabs = this.menuVisible.length ? this.getMenuTabs() : [];
      const focused = this.provideObj.focusedTabId;
      if (focused && visible.has(focused)) return focused;
      const isSelected = tab => tabKey(tab, this.navigation) === this.provideObj.selected;
      const selected = tabs.find(tab => isSelected(tab) && visible.has(tab.id));
      if (selected) return selected.id;
      const byId = new Map(tabs.map(tab => [tab.id, tab]));
      return this.menuVisible.find(id => byId.has(id) && !tabDisabled(byId.get(id))) ?? this.menuVisible[0] ?? null;
    },

    scrollHostClass () {
      return {
        'd-tablist__scroll--inverted': this.inverted,
        'd-tablist__scroll--no-border': this.borderless,
      };
    },

    // spread keeps one row, so an explicit overflow="wrap" can't wrap it.
    hasSpreadWrapConflict () {
      return this.overflow === 'wrap' && this.spread !== 'none' && this.orientation !== 'vertical';
    },
  },

  watch: {
    // Each unsupported key warns once: an inline object is a new object on every parent render.
    overflowMenuProps: {
      immediate: true,
      handler (value) {
        // Not in data: it needn't be reactive. The immediate watcher runs before created.
        this.warnedMenuProps ??= new Set();
        for (const [key, entry] of Object.entries(value ?? {})) {
          const problem = this.warnedMenuProps.has(key) ? null : menuPropProblem(key, entry);
          if (!problem) continue;
          this.warnedMenuProps.add(key);
          warn(`DtTabGroup: ${problem}`);
        }
      },
    },

    disabled: {
      immediate: true,
      handler () {
        this.provideObj.disabled = this.disabled;
      },
    },

    navigation: {
      immediate: true,
      handler () {
        this.navigationContext.navigation = this.navigation;
      },
    },

    selected: {
      immediate: true,
      handler (newVal, oldVal) {
        // A navigation group's selection only ever comes from here (a client-side route change), so the indicator
        // slides as a click's does. The first run, at creation (a page load), renders in place.
        if (this.navigation && oldVal !== undefined) {
          this.showSelection(this.selected, this.getTabElementByKey(this.selected));
        } else {
          this.provideObj.selected = this.selected;
        }
        if (newVal !== oldVal && !this.focusedTabHasFocus()) {
          this.provideObj.focusedTabId = null;
        }
      },
    },

    size: {
      immediate: true,
      handler () {
        this.provideObj.size = this.size;
      },
    },

    kind: {
      immediate: true,
      handler () {
        this.provideObj.kind = this.kind;
      },
    },

    outlined: {
      immediate: true,
      handler () {
        this.provideObj.outlined = this.outlined;
      },
    },

    orientation: {
      immediate: true,
      handler () {
        this.provideObj.orientation = this.orientation;
      },
    },

    spread: {
      immediate: true,
      handler () {
        this.provideObj.spread = this.spread;
      },
    },

    hasSpreadWrapConflict: {
      immediate: true,
      handler (conflict) {
        if (conflict) warn('DtTabGroup: spread keeps one row, so overflow="wrap" has no effect with it.');
      },
    },

    ignoresMaxVisible: {
      immediate: true,
      handler (ignored) {
        if (ignored) warn(`DtTabGroup: maxVisible needs the More menu, so overflow="${this.overflow}" ignores it.`);
      },
    },

    ignoresOverflowArrows: {
      immediate: true,
      handler (ignored) {
        if (ignored) warn('DtTabGroup: showOverflowArrows needs overflow="scroll", so it\'s ignored.');
      },
    },

    // A new selection, from a pick or from outside, before the next paint: scroll mode scrolls it into view, and menu
    // mode re-decides the row from cached sizes.
    'provideObj.selected': {
      flush: 'post',
      handler (selected) {
        // The route went elsewhere than a pending pick from More: its focus move is dropped.
        if (this.pickedTabId && this.pickedTabId !== selected) this.pickedTabId = null;
        if (this.isScroll) this.$refs.scroller?.reveal(this.getSelectedTabElement());
        if (this.isMenu) this.$refs.menu?.refresh();
        this.updateNavigationTabStop();
      },
    },

    isMenu: {
      immediate: true,
      handler (isMenu) {
        this.overflowContext.menu = isMenu;
        if (isMenu) return;
        // Back to menu later, the tab stop follows the usual rule until the new menu's first layout.
        Object.assign(this.overflowContext, { hidden: {}, positions: {}, truncate: null, tabStopId: undefined });
        this.menuVisible = [];
        this.menuLaidOut = false;
      },
    },

    menuTabStopId (id) {
      this.overflowContext.tabStopId = id;
    },
  },

  created () {
    warnDeprecatedProp('DtTabGroup', this.$.vnode.props, 'label', 'ariaLabel');
    // The DtTab instances that registered with this group. Not returned from setup, so it stays out of the
    // component's public instance type.
    this.registry = createOverflowRegistry();
  },

  mounted () {
    this.updateSelected();
    if (process.env.NODE_ENV !== 'production' && this.navigation) this.warnNavigationMisuse();
  },

  updated () {
    this.updateSelected();
    // A keyed reorder or a new tab set: the menu re-decides its row from cached sizes.
    if (this.isMenu) this.$refs.menu?.refresh();
  },

  methods: {
    // The tablist's classes, its mode's first: the same tablist renders alone, in the scroll viewport or in the menu's
    // head.
    tabListClasses (modeClasses = []) {
      return [
        'd-tablist',
        ...modeClasses,
        TAB_LIST_SIZE_MODIFIERS[String(this.size)],
        TAB_ORIENTATION_MODIFIERS[this.orientation],
        this.orientation !== 'vertical' && TAB_SPREAD_MODIFIERS[this.spread],
        {
          'd-tablist--horizontal-underline': this.hasHorizontalUnderline,
          [TAB_LIST_KIND_MODIFIERS.inverted]: this.inverted,
          [TAB_LIST_IMPORTANCE_MODIFIERS.borderless]: this.borderless,
        },
        this.resolvedTabsClass,
      ];
    },

    updateSelected () {
      /**
       * Prevent override tab selected by default
       */
      if (!this.provideObj.selected) {
        this.provideObj.selected = this.selected;
      }
      this.tabItems = this.getTabChildren();

      // Clear stale focusedTabId if the focused tab was removed
      if (this.provideObj.focusedTabId && !this.tabItems.some(t => t.tabId === this.provideObj.focusedTabId)) {
        this.provideObj.focusedTabId = null;
      }
      this.updateNavigationTabStop();
    },

    setFocus (focusId) {
      if (this.provideObj.focusedTabId !== focusId) {
        this.provideObj.focusedTabId = focusId;
      }
    },

    registerTab (tab) {
      this.registry.register(tab);
      if (this.isMenu) this.onMenuRegistryChange();
      this.updateNavigationTabStop();
    },

    // A tab leaving through a transition stays in the registry until its element is gone.
    unregisterTab (tab) {
      if (this.registry.unregister(tab) && this.isMenu) this.onMenuRegistryChange();
      // A tab leaving through a transition stays registered (the indicator measures it), but it's no Tab stop.
      this.updateNavigationTabStop();
    },

    // A navigation group whose route no tab stands for still has one Tab stop: the first enabled tab, of those not
    // leaving. (In menu mode the menu names the tab stop itself.)
    updateNavigationTabStop () {
      if (!this.navigation) {
        this.navigationContext.fallbackTabId = null;
        return;
      }
      const tabs = this.registry.items(this.$refs.tabs).filter(tab => !tab.leaving);
      const current = tabs.some(tab => tab.id === this.provideObj.selected);
      const fallback = current ? null : (tabs.find(tab => !tabDisabled(tab)) ?? tabs[0]);
      this.navigationContext.fallbackTabId = fallback?.id ?? null;
    },

    // The registry isn't reactive, and nothing the group renders reads it: a parent that re-creates the tabs on each
    // render (a new component definition per render) would otherwise re-render the group on every registration, and
    // loop. Only the menu's rows follow it.
    onMenuRegistryChange () {
      this.$refs.menu?.registryChanged();
      // One refresh for every tab that registers or leaves before it runs.
      if (this.menuRefreshQueued) return;
      this.menuRefreshQueued = true;
      this.$nextTick(() => {
        this.menuRefreshQueued = false;
        this.$refs.menu?.refresh();
      });
    },

    // The panel slot is checked for, not called: calling a slot outside render warns too.
    warnNavigationMisuse () {
      if (this.$slots.default) {
        warn('DtTabGroup: a group with navigation renders no panels; render the page\'s content outside the group.');
      }
      if (this.registry.all().some(tab => !tab.hasDestination)) {
        warn('DtTabGroup: navigation tabs should be links; give each DtTab `to` or `href`.');
      }
    },

    // The registered tabs inside the tablist, in DOM order. Read from each tab's rendered element, so the
    // records match what's on screen, including attributes passed through to the tab. key: as tabKey names the tab.
    getTabChildren () {
      const isTab = this.navigation ? undefined : el => el.getAttribute('role') === 'tab';
      return this.registry.items(this.$refs.tabs, isTab)
        .map(({ $el: el }) => {
          const tabId = el.getAttribute('id')?.replace('dt-tab-', '');
          const key = this.navigation ? tabId : el.getAttribute('aria-controls')?.replace('dt-panel-', '');
          return ({
            context: el,
            key,
            tabId,
            isSelected: this.navigation ? key === this.provideObj.selected : el.getAttribute('aria-selected') === 'true',
            isDisabled: el.getAttribute('aria-disabled') === 'true',
          });
        });
    },

    // A tab can be added, removed or moved without this group re-rendering (by a wrapper inside the tabs slot),
    // so each key or click reads the tabs again. In menu mode, keys rove over the tabs in the row, then More.
    refreshTabItems () {
      const items = this.getTabChildren();
      const hidden = this.overflowContext.hidden;
      this.tabItems = this.isMenu ? items.filter(item => !Object.hasOwn(hidden, item.tabId)) : items;
    },

    // The registered DtTab instances inside the tablist, in written (DOM) order.
    getMenuTabs () {
      const byElement = new Map(this.registry.all().map(tab => [tab.$el, tab]));
      return this.getTabChildren().map(item => byElement.get(item.context)).filter(Boolean);
    },

    onMenuLayout ({ order, visible, menu, truncate, selected }) {
      this.menuLaidOut = true;
      const hidden = Object.fromEntries(menu.map(id => [id, true]));
      const positions = Object.fromEntries(order.map((id, i) => [id, { posinset: i + 1, setsize: order.length }]));
      const context = this.overflowContext;
      const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
      if (changed(context.hidden, hidden)) context.hidden = hidden;
      if (changed(context.positions, positions)) context.positions = positions;
      const truncated = truncate && selected ? { id: selected, size: truncate } : null;
      if (changed(context.truncate, truncated)) context.truncate = truncated;
      if (changed(this.menuVisible, visible)) this.menuVisible = visible;
      this.refreshTabItems();
      this.focusPickedTab();
    },

    // A navigation group's pick from More: once the route has selected the picked tab and the layout has it in the
    // row, focus moves from More to it, as a pick in default tabs does. A pick the route doesn't follow, More alone, or
    // focus that has moved on leaves focus where it is.
    focusPickedTab () {
      const id = this.pickedTabId;
      // Until the route selects it and a layout puts it in the row: an open menu, or More alone, keeps it hidden.
      if (!id || id !== this.provideObj.selected || Object.hasOwn(this.overflowContext.hidden, id)) return;
      this.pickedTabId = null;
      this.$nextTick(() => {
        if (this.$refs.menu?.triggerHasFocus()) this.focusTabInstance(this.registry.all().find(tab => tab.id === id));
      });
    },

    // A pick from the More menu runs as a click on the tab in the row does: the tab's own click listener, then
    // before-change, then the change. Either cancels it by preventing default. Returns false when canceled.
    // In a navigation group a pick is only the tab's click: its link goes ahead unless the click is prevented, and the
    // route, through selected, decides the current tab.
    pickFromMenu (tab, event) {
      if (tabDisabled(tab)) return false;
      tab.$emit('click', event);
      if (this.navigation) {
        if (event.defaultPrevented) return false;
        // Focus goes to the picked tab once the route selects it (focusPickedTab).
        this.pickedTabId = tab.id;
        return true;
      }
      const panelId = tabPanelId(tab);
      // Like a click on the selected tab in the row: no change, so nothing to ask before.
      if (this.provideObj.selected === panelId) return !event.defaultPrevented;
      // As in the row (selectTab), before-change runs even when the tab's own click was prevented.
      this.$emit('before-change', event, { selected: panelId });
      if (event.defaultPrevented) return false;
      // No indicator slide: the picked tab joins the row where the layout puts it.
      this.indicator.cancel();
      this.provideObj.selected = panelId;
      this.onChange();
      return true;
    },

    focusTabInstance (tab) {
      if (tab?.$el) this.focusTab(tab.$el);
    },

    onChange () {
      this.$emit('change', { ...this.provideObj });
    },

    tabLeft (event) {
      if (this.orientation !== 'horizontal') return;
      this.preventScrollKey(event);
      this.navigatePrevious();
    },

    tabRight (event) {
      if (this.orientation !== 'horizontal') return;
      this.preventScrollKey(event);
      this.navigateNext();
    },

    // In scroll mode the arrow keys would also scroll the viewport natively, fighting the group's own scrolling.
    preventScrollKey (event) {
      if (this.isScroll) event.preventDefault();
    },

    tabUp (event) {
      if (this.orientation !== 'vertical') return;
      event.preventDefault();
      this.navigatePrevious();
    },

    tabDown (event) {
      if (this.orientation !== 'vertical') return;
      event.preventDefault();
      this.navigateNext();
    },

    navigatePrevious () {
      this.navigate(-1);
    },

    navigateNext () {
      this.navigate(1);
    },

    // With More showing, the arrow cycle ends at More: past either end of the row, focus goes to More (selecting
    // nothing), and More's own arrows come back (TabGroupMenu). A disabled group's More can't take focus: the row wraps.
    navigate (direction) {
      this.refreshTabItems();
      const index = this.getFocusedTabIndex();
      if (index === -1) return;

      const pastEnd = direction === 1 ? index === this.tabItems.length - 1 : index === 0;
      if (pastEnd && this.$refs.menu?.canFocusTrigger()) {
        this.$refs.menu.focusTrigger();
        return;
      }
      this.selectFocusOnTab(this.findNextTab(index, direction));
    },

    findNextTab (fromIndex, direction) {
      const len = this.tabItems.length;
      return (fromIndex + direction + len) % len;
    },

    transitionIndicator (key, newContext) {
      if (!newContext || !this.showIndicatorTransition) {
        this.provideObj.selected = key;
        return;
      }

      const old = this.indicator.snapshot(this.getSelectedTabElement());

      this.provideObj.selected = key;
      if (!old) return;

      this.$nextTick(() => {
        if (!this.tabs?.contains(newContext)) return;

        let hideProps = { backgroundColor: 'transparent' };
        let indicatorExtra = {};
        let pseudoElement = '::after';

        if (this.outlined) {
          hideProps = { borderColor: 'transparent', backgroundColor: 'transparent' };
          indicatorExtra = { boxShadow: `inset 0 0 0 ${old.style.borderWidth} ${old.style.borderColor}` };
          pseudoElement = '::before';
        } else if (this.kind === 'muted') {
          indicatorExtra = { backgroundColor: old.style.backgroundColor };
          pseudoElement = '::before';
        }

        this.indicator.animate({
          oldRect: old.rect,
          newEl: newContext,
          orientation: this.orientation,
          checkRowOverlap: this.orientation === 'horizontal',
          hideProps,
          indicatorExtra,
          pseudoElement,
        });
      });
    },

    // In scroll mode, focus without the browser's own scrolling, which can move the page, then scroll the viewport.
    focusTab (el) {
      if (!this.isScroll && !this.isMenu) {
        el.focus();
        return;
      }
      el.focus({ preventScroll: true });
      this.$refs.scroller?.reveal(el);
    },

    getSelectedTabElement () {
      if (this.navigation) return this.getTabElementByKey(this.provideObj.selected);
      const tabList = this.$refs.tabs;
      return this.registry.all()
        .map(tab => tab.$el)
        .find(el => el?.nodeType === Node.ELEMENT_NODE && el.getAttribute('aria-selected') === 'true' &&
          tabList?.contains(el));
    },

    // In a navigation group the route can change while a link has focus: the arrow keys go on from that link.
    focusedTabHasFocus () {
      const id = this.provideObj.focusedTabId;
      if (!this.navigation || !id) return false;
      const el = this.getTabElementByKey(id);
      return Boolean(el) && el.getRootNode().activeElement === el;
    },

    getTabElementByKey (key) {
      return this.registry.items(this.$refs.tabs).find(tab => tab.id === key)?.$el;
    },

    // Arrow keys move focus; with automatic activation they select too, except in a navigation group, where only the
    // route selects.
    selectFocusOnTab (index) {
      const { context, key, isDisabled } = this.tabItems[index];
      this.focusTab(context);
      if (this.activationMode === 'auto' && !isDisabled && !this.navigation) {
        this.indicator.cancel();
        this.provideObj.selected = key;
        this.onChange();
      }
    },

    // A click, Enter or Space. In a navigation group they're the link's: it's followed, and the route selects.
    selectTab (event) {
      if (this.navigation) return;
      this.refreshTabItems();
      const tabEl = event.target.closest('[role="tab"]');
      const index = tabEl
        ? this.tabItems.findIndex(t => t.context === tabEl)
        : this.getFocusedTabIndex();

      if (index === -1) return;
      if (this.tabItems[index]?.isDisabled) return;
      if (this.provideObj.selected === this.tabItems[index]?.key) {
        if (this.isScroll) this.$refs.scroller?.reveal(this.tabItems[index].context);
        return;
      }

      const { key } = this.tabItems[index];
      this.$emit('before-change', event, { selected: key });
      if (event.defaultPrevented) return;

      // Prevent keyboard defaults (Space scroll, Enter form submit)
      // after confirming the tab change will proceed
      event.preventDefault();

      this.selectTabByIndex(index);
      this.onChange();
    },

    selectTabByIndex (index) {
      const { context, key } = this.tabItems[index];
      this.showSelection(key, context);
      this.focusTab(context);
    },

    // A new selection, from a click or a navigation group's route. Scroll first, so the indicator's slide starts from
    // where the old tab is after the scroll.
    showSelection (key, el) {
      if (this.isScroll) this.$refs.scroller?.reveal(el);
      this.transitionIndicator(key, el);
    },

    getFocusedTabIndex () {
      if (!this.tabItems.length) return -1;
      const focusedId = this.provideObj.focusedTabId;
      const index = this.tabItems.findIndex((context) =>
        focusedId ? context.tabId === focusedId : context.isSelected,
      );

      return index === -1 ? 0 : index;
    },

    onHomeButton () {
      this.refreshTabItems();
      if (this.tabItems.length) this.selectFocusOnTab(0);
    },

    // An arrow on More back into the row: as an arrow onto that tab, with its activation.
    onMenuRove (id) {
      this.refreshTabItems();
      const index = this.tabItems.findIndex(item => item.tabId === id);
      if (index !== -1) this.selectFocusOnTab(index);
    },

    // With More showing, End goes to More, the end of the arrow cycle, selecting nothing; to the last tab when More
    // can't take focus (a disabled group).
    onEndButton () {
      this.refreshTabItems();
      if (!this.tabItems.length) return;
      if (this.$refs.menu?.canFocusTrigger()) {
        this.$refs.menu.focusTrigger();
        return;
      }
      this.selectFocusOnTab(this.tabItems.length - 1);
    },

  },
};
</script>
