<!-- eslint-disable max-lines -->
<template>
  <dt-popover
    ref="popover"
    :content-width="contentWidth"
    :content-mode="contentMode"
    :open="open"
    :forward-anchor-arrow-keys="forwardAnchorArrowKeys"
    :visibility-change-callback="onVisibilityChange"
    :placement="placement"
    :initial-focus-element="initialFocusTarget"
    :fallback-placements="fallbackPlacements"
    padding="none"
    role="menu"
    :append-to="appendTo"
    :z-index="zIndex"
    :modal="modal"
    :max-height="maxHeight"
    :max-width="maxWidth"
    :scrollbar="popoverScrollbar"
    :open-with-arrow-keys="shouldOpenWithArrowKeys"
    :open-on-context="openOnContext"
    v-bind="popoverAttrs"
    :tether="tether"
    :transition="transition"
    :footer-class="footerClass"
    v-on="dropdownListeners"
  >
    <template #anchor="{ attrs }">
      <!--
        @slot Dropdown trigger. Bind the three ARIA slot props individually to the trigger to preserve consumer refs.
        @binding {string} ref Internal ref key. Do not forward it to the trigger.
        @binding {string} aria-expanded Whether the dropdown is open, as "true" or "false".
        @binding {string} aria-controls ID of the popup element with role="menu".
        @binding {string} aria-haspopup Popup role, "menu".
      -->
      <slot
        ref="anchor"
        name="anchor"
        v-bind="attrs"
      />
    </template>
    <template #content="{ close }">
      <!-- eslint-disable-next-line max-len -->
      <!-- eslint-disable-next-line vuejs-accessibility/mouse-events-have-key-events vuejs-accessibility/no-static-element-interactions -->
      <ul
        :id="listId"
        ref="listWrapper"
        role="none"
        :class="listClasses"
        data-qa="dt-dropdown-list-wrapper"
        @mouseleave="clearHighlightIndex"
        @mousemove.capture="onMouseHighlight"
      >
        <!-- @slot Slot for the list component -->
        <slot
          name="list"
          :close="close"
        />
      </ul>
    </template>
    <template #footerContent="{ close }">
      <!-- @slot Slot for the footer content -->
      <slot
        name="footer"
        :close="close"
      />
    </template>
  </dt-popover>
</template>

<script>
import { markRaw } from 'vue';
import KeyboardNavigation from '@/common/mixins/keyboard_list_navigation';
import { DtPopover, POPOVER_APPEND_TO_VALUES } from '@/components/Popover';
import { POPOVER_Z_INDEX_VALUES } from '@/components/Popover/PopoverConstants';
import { listValidator } from '@/components/Box/Validators';
import { LIST_ITEM_NAVIGATION_TYPES } from '@/components/ListItem';
import { DROPDOWN_PADDING_CLASSES, DROPDOWN_SCROLLBAR_DEFAULT_KEY } from './DropdownConstants';
import { getUniqueString } from '@/common/utils';
import { EVENT_KEYNAMES, HTML_ELEMENT_TYPE } from '@/common/constants';
import { CONTENT_MODE_PROP } from '@/common/mode_constants';

// DtListItem's `disabled` modifier. Hand-rolled aria-disabled rows don't carry it and keep the legacy behavior.
const isDisabledRow = el => Boolean(el?.classList.contains('d-list-item--disabled'));

export default {
  name: 'DtDropdown',

  components: {
    DtPopover,
  },

  mixins: [
    KeyboardNavigation({
      indexKey: 'highlightIndex',
      idKey: 'highlightId',
      listElementKey: 'getListElement',
      listItemRole: ['menuitem', 'menuitemradio', 'menuitemcheckbox'],
      afterHighlightMethod: 'afterHighlight',
      beginningOfListMethod: 'beginningOfListMethod',
      endOfListMethod: 'endOfListMethod',
      activeItemKey: 'activeItemEl',
      focusOnKeyboardNavigation: true,
    }),
  ],

  // An app turns the scrollbar on for every dropdown with app.provide(DROPDOWN_SCROLLBAR_DEFAULT_KEY, true).
  inject: {
    appScrollbarDefault: { from: DROPDOWN_SCROLLBAR_DEFAULT_KEY, default: false },
  },

  inheritAttrs: false,

  props: {
    /**
     * Applies a color mode to the positioned content element.
     * @values light, dark, invert
     * @default null
     */
    contentMode: CONTENT_MODE_PROP,

    /**
     * Controls whether the dropdown is shown. When null (default), the dropdown
     * toggles on click. When set to true or false, the default trigger is
     * disabled and the parent controls visibility via v-model:open.
     * @values null, true, false
     */
    open: {
      type: [Boolean, null],
      default: null,
    },

    /**
     * Optional callback receiving the open boolean synchronously on logical visibility changes.
     * Includes initial true during creation, before mount, when open=true.
     * Does not declare or emit an open-change event.
     * Removing it while open or closing releases its scroll lock; other open overlays keep theirs.
     * Removal skips the close transition and focus restoration. To close visibly first, remove after opened(false).
     * Defer direct app.unmount() until Vue's next tick.
     */
    visibilityChangeCallback: {
      type: Function,
      default: null,
    },

    /**
     * Forwards anchor ArrowUp/ArrowDown with a boolean open prop without toggling.
     * Closed anchor arrows retain their default action and propagation for consumer handling.
     * Accept opening synchronously in the emitted keydown callback for first-row focus.
     * @values true, false
     */
    forwardAnchorArrowKeys: {
      type: Boolean,
      default: false,
    },

    /**
     * Opens the dropdown on right click (context menu). If you set this value to `true`,
     * the default trigger behavior will be disabled.
     */
    openOnContext: {
      type: Boolean,
      default: false,
    },

    /**
     * Vertical padding size around the list element.
     * @values none, small, large
     */
    padding: {
      type: String,
      default: 'small',
      validator: (padding) => {
        return Object.keys(DROPDOWN_PADDING_CLASSES).some((item) => item === padding);
      },
    },

    /**
     * Determines modal state, dropdown has a modal overlay preventing interaction with elements
     * below it, but it is invisible.
     */
    modal: {
      type: Boolean,
      default: true,
    },

    /**
     * Width configuration for the popover content. When its value is 'anchor',
     * the popover content will have the same width as the anchor.
     * @values null, anchor
     */
    contentWidth: {
      type: String,
      default: null,
    },

    /**
     * Determines maximum height for the popover before overflow.
     * Possible units rem|px|em
     */
    maxHeight: {
      type: String,
      default: '',
    },

    /**
     * Determines maximum width for the popover before overflow.
     * Possible units rem|px|%|em
     */
    maxWidth: {
      type: String,
      default: '',
    },

    /**
     * Shows the Dialtone scrollbar (v-dt-scrollbar) on the menu when its items overflow, so people can see there
     * are more items. The menu keeps its DOM: no wrapper element. It's created just after the menu first opens and
     * fades in, so opening costs the same as without it. Needs app.use(DtScrollbarDirective) and the
     * overlayscrollbars/overlayscrollbars.css stylesheet; without either, or in a browser without scroll-driven
     * animations, the native scrollbar stays. Unset, it follows the app's default
     * (`DROPDOWN_SCROLLBAR_DEFAULT_KEY`), which is off unless the app provides `true`; `false` opts out of it.
     * @values true, false
     * @default undefined
     */
    scrollbar: {
      type: Boolean,
      // undefined, not false: "not set" (follow the app default) has to differ from an explicit opt-out.
      default: undefined,
    },

    /**
     * The `id` of the list row the menu starts on. As the menu opens, that row takes the highlight and focus and
     * scrolls into view, before the first frame paints. A pointer or key used after the menu opens wins over it,
     * and each open starts on it again, even one that begins while the last is still closing. Unset, the menu
     * opens as it always did: on the first row for an arrow key, on none for a click. If no row has the id
     * (or the navigation type isn't arrow-keys), it opens that way too. It can name a disabled row, which takes
     * focus as an arrow key would, and a consumer `initialFocusElement` still decides where focus goes. Read when
     * the menu opens, so set it before or with `open`.
     * @default undefined
     */
    initialHighlightId: {
      type: String,
      default: undefined,
    },

    /**
     * Sets an ID on the list element of the component. Used by several aria attributes
     * as well as when deriving the IDs for each item.
     */
    listId: {
      type: String,
      default () { return getUniqueString(); },
    },

    /**
     * The type of navigation that this component should support.
     * - "arrow-keys" for items that are navigated with UP/DOWN keys.
     * - "tab" for items that are navigated using the TAB key.
     * - "none" for static items that are not interactive.
     * @values arrow-keys, tab, none
     * @default 'arrow-keys'
     */
    navigationType: {
      type: String,
      default: LIST_ITEM_NAVIGATION_TYPES.ARROW_KEYS,
      validator: (t) => Object.values(LIST_ITEM_NAVIGATION_TYPES).includes(t),
    },

    /**
     * If the dropdown does not fit in the direction described by "placement",
     * it will attempt to change it's direction to the "fallbackPlacements".
     *
     * @values top, top-start, top-end,
     * right, right-start, right-end,
     * left, left-start, left-end,
     * bottom, bottom-start, bottom-end,
     * auto, auto-start, auto-end
     * */
    fallbackPlacements: {
      type: Array,
      default: () => {
        return ['auto'];
      },
    },

    /**
     * The direction the dropdown displays relative to the anchor.
     * @values top, top-start, top-end, right, right-start, right-end, left, left-start, left-end, bottom, bottom-start, bottom-end, auto, auto-start, auto-end
     */
    placement: {
      type: String,
      default: 'bottom',
    },

    /**
     * A method that will be called when the selection goes past the beginning of the list.
     */
    onBeginningOfList: {
      type: Function,
      default: null,
    },

    /**
     * A method that will be called when the selection goes past the end of the list.
     */
    onEndOfList: {
      type: Function,
      default: null,
    },

    /**
     * Additional class for the wrapper list element.
     */
    listClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class for the footer wrapper element.
     */
    footerClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Stacking level of the popover's floating wrapper, replacing the automatic one, as DtPopover's `zIndex` does. A modal popover below `modal-element` can end up under its overlay. Takes `popover` and the levels above it.
     * @values popover, tooltip, drawer, modal, modal-element, notification
     */
    zIndex: {
      type: String,
      default: undefined,
      validator: listValidator(POPOVER_Z_INDEX_VALUES, [], 'DtDropdown'),
    },

    /**
     * Sets the element to which the popover is going to append to.
     * 'body' will append to the nearest body (supports shadow DOM).
     * An HTMLElement is also accepted.
     * @values 'body', 'parent', 'root'
     */
    appendTo: {
      type: [HTML_ELEMENT_TYPE, String],
      default: 'body',
      validator: appendTo => {
        return POPOVER_APPEND_TO_VALUES.includes(appendTo) ||
            (appendTo instanceof HTMLElement);
      },
    },

    /**
     * If set to false the dialog will display over top of the anchor when there is insufficient space.
     * If set to true it will never move from its position relative to the anchor and will clip instead.
     * <a
     *   class="d-link"
     *   href="https://popper.js.org/docs/v2/modifiers/prevent-overflow/#tether"
     *   target="_blank"
     * >
     *   Popper.js docs
     * </a>
     * @values true, false
     */
    tether: {
      type: Boolean,
      default: true,
    },

    /**
     * Named transition when the content display is toggled.
     * @see DtLazyShow
     */
    transition: {
      type: String,
      default: 'fade',
    },
  },

  emits: [
    /**
     * Native keydown event
     *
     * @event keydown
     * @type {KeyboardEvent}
     */
    'keydown',

    /**
     * Event fired when the highlight changes
     *
     * @event highlight
     * @type {Number}
     */
    'highlight',

    /**
     * Event fired to sync the open prop with the parent component
     * @event update:open
     */
    'update:open',

    /**
     * Event fired after the current transition and initial focus work complete
     *
     * @event opened
     * @type {Boolean | Array}
     */
    'opened',

  ],

  data () {
    return {
      LIST_ITEM_NAVIGATION_TYPES,
      DROPDOWN_PADDING_CLASSES,
      EVENT_KEYNAMES,
      openedWithKeyboard: false,
      pendingArrowOpening: null,
      isOpen: null,
      isLogicallyOpen: false,
      // initialHighlightId: counts opens, so work deferred from one can tell it was replaced by the next.
      startGeneration: 0,
      // initialHighlightId as this open read it, so a change during the fade applies to the next open. Empty: none.
      startId: '',
      // The row took the highlight as this open began.
      startApplied: false,
      // What DtPopover focuses once its enter transition ends: the start row, then wherever the person's own input
      // left focus in the menu.
      focusTargetEl: null,
      // Tab took focus out of a non-modal menu: the end of the enter transition leaves it there.
      focusLeft: false,
      // A pointer or key moved the highlight since this open began, so the start row no longer applies.
      inputSinceOpen: false,
    };
  },

  computed: {
    // This opening has a start row: the id it read when it began, still matching a row.
    ownsStart () {
      return Boolean(this.startId);
    },

    // Where DtPopover focuses when its enter transition ends. With a start row it's where focus already is, so that
    // it never overrides what the person did during the fade.
    // With a start row, the row it chose or the person's own input already decided the highlight.
    startDecided () {
      return this.ownsStart && (this.startApplied || this.inputSinceOpen);
    },

    initialFocusTarget () {
      if (this.startDecided) {
        if (this.focusLeft && !this.modal) return 'none';
        return this.focusTargetEl ?? 'dialog';
      }
      return this.openedWithKeyboard ? 'first' : 'dialog';
    },

    popoverScrollbar () {
      return this.scrollbar ?? this.appScrollbarDefault === true;
    },

    popoverAttrs () {
      const { dialogClass, 'dialog-class': kebabDialogClass, ...attrs } = this.$attrs;
      // An unset binding would overwrite the start row's focus target with DtPopover's default.
      if (this.ownsStart && !this.hasConsumerFocus()) {
        delete attrs.initialFocusElement;
        delete attrs['initial-focus-element'];
      }
      return {
        ...attrs,
        dialogClass: [dialogClass, kebabDialogClass, {
          'd-dropdown__menu--arrow-keys': this.isArrowKeyNav && (!('role' in attrs) || attrs.role === 'menu'),
        }],
      };
    },

    dropdownListeners () {
      return {

        'update:open': value => {
          this.$emit('update:open', value);
        },

        opened: isPopoverOpen => {
          this.updateInitialHighlightIndex(isPopoverOpen);
        },

        keydown: event => {
          const eventCode = event.key === 'Enter' ? EVENT_KEYNAMES.enter : event.code;
          const isArrow = [EVENT_KEYNAMES.up, EVENT_KEYNAMES.arrowup,
            EVENT_KEYNAMES.down, EVENT_KEYNAMES.arrowdown].includes(eventCode);

          if (this.forwardAnchorArrowKeys && this.open !== null && !this.isLogicallyOpen && isArrow &&
            this.$refs.popover?.$refs.anchor?.contains(event.target)) {
            const pending = Symbol('arrow-opening');
            this.pendingArrowOpening = pending;
            this.openedWithKeyboard = true;
            this.$emit('keydown', event);
            // Let synchronous acceptance in the emitted handler flush before discarding ignored modality.
            this.$nextTick(() => {
              if (this.pendingArrowOpening === pending && !this.isLogicallyOpen) {
                this.openedWithKeyboard = false;
              }
            });
            return;
          }

          switch (eventCode) {
            case EVENT_KEYNAMES.up:
            case EVENT_KEYNAMES.arrowup:
              this.onUpKeyPress(event);
              event.stopPropagation();
              event.preventDefault();
              break;
            case EVENT_KEYNAMES.down:
            case EVENT_KEYNAMES.arrowdown:
              this.onDownKeyPress(event);
              event.stopPropagation();
              event.preventDefault();
              break;
            case EVENT_KEYNAMES.space:
            case EVENT_KEYNAMES.spacebar:
              this.onSpaceKey(event);
              break;
            case EVENT_KEYNAMES.enter:
              this.onEnterKey();
              break;
            case EVENT_KEYNAMES.home:
              this.onHomeKeyPress(event);
              event.stopPropagation();
              event.preventDefault();
              break;
            case EVENT_KEYNAMES.end:
              this.onEndKeyPress(event);
              event.stopPropagation();
              event.preventDefault();
              break;
            case EVENT_KEYNAMES.tab:
              this.onTabKey(event);
              break;
            default:
              this.onKeyPress(event);
              break;
          }

          this.$emit('keydown', event);
        },
      };
    },

    beginningOfListMethod () {
      return this.onBeginningOfList || this.jumpToEnd;
    },

    endOfListMethod () {
      return this.onEndOfList || this.jumpToBeginning;
    },

    activeItemEl () {
      if (!this.highlightId) return null;
      return this._getListItemNodes()?.find(item => item.id === this.highlightId) || null;
    },

    isArrowKeyNav () {
      return this.navigationType === this.LIST_ITEM_NAVIGATION_TYPES.ARROW_KEYS;
    },

    listClasses () {
      return [
        'd-dropdown-list',
        DROPDOWN_PADDING_CLASSES[this.padding],
        this.listClass,
        { 'd-context-menu-list': this.openOnContext },
      ];
    },

    shouldOpenWithArrowKeys () {
      return !this.openOnContext;
    },
  },

  watch: {
    // After the render of the open: on an uncontrolled first open DtPopover's visibility watcher runs before that render
    // is queued, so a tick scheduled from it would come before the list exists. The nested tick lets the show (the
    // dialog has no height until it lands) finish before the first frame paints.
    startGeneration: {
      flush: 'post',
      handler (generation) {
        this.$nextTick(() => this.applyStart(generation));
      },
    },
  },

  methods: {
    onVisibilityChange (isOpen) {
      this.isLogicallyOpen = isOpen;
      if (isOpen) this.startId = this.isArrowKeyNav ? this.initialHighlightId ?? '' : '';
      if (isOpen && this.ownsStart) this.beginStart();
      this.visibilityChangeCallback?.(isOpen);
    },

    // Every open, including one that begins while the last is closing (DtPopover then never reports that close, so
    // the last open's highlight would stay): drop what the last open left. The start row applies from the watch on
    // startGeneration, once the open has rendered.
    beginStart () {
      this.startGeneration++;
      this.resetStart();
      // Not setHighlightIndex: the list may not be mounted yet, and nothing was highlighted by anyone.
      this.highlightIndex = -1;
      this.highlightId = '';
    },

    resetStart () {
      this.startApplied = false;
      this.focusTargetEl = null;
      this.focusLeft = false;
      this.inputSinceOpen = false;
    },

    // The start row takes the highlight and focus, a disabled DtListItem row too, as an arrow key does.
    applyStart (generation) {
      if (generation !== this.startGeneration || !this.isLogicallyOpen || this.inputSinceOpen ||
        this.startApplied || !this.$refs.listWrapper) return;
      const row = this._getListItemNodes()?.find(item => item.id === this.startId);
      if (!row) {
        // No row has the id: this opening is an unset one, and DtDropdown's own start and focus apply.
        this.startId = '';
        return;
      }
      this.startApplied = true;
      this.setHighlightId(row.id);
      if (!this.hasConsumerFocus()) {
        this.focusTargetEl = markRaw(row);
        row.focus({ preventScroll: true });
      }
      // Only the nearest edge: a centered row would scroll every ancestor too, the page included.
      row.scrollIntoView?.({ block: 'nearest' });
    },

    hasConsumerFocus () {
      return Object.entries(this.$attrs).some(([key, value]) =>
        key.replace(/-/g, '').toLowerCase() === 'initialfocuselement' && value !== undefined);
    },

    onMouseHighlight (e) {
      const liElement = this.getHoveredRow(e.target);

      if (!liElement?.role || !liElement.id) return;
      if (this.highlightId !== liElement.id) {
        this.setHighlightId(liElement.id);
        if (this._getListItemNodes()?.includes(liElement)) this.focusHoveredRow(liElement);
      }
      this.markInput();
    },

    // The person moved the highlight, by pointer or key: the start row no longer applies, and DtPopover's focus when
    // the enter transition ends is wherever that input left focus in the menu.
    markInput () {
      if (!this.ownsStart) return;
      this.inputSinceOpen = true;
      this.focusLeft = false;
      const content = this.$refs.popover?.popoverContentEl;
      const active = content?.getRootNode().activeElement;
      this.focusTargetEl = active && content.contains(active) ? markRaw(active) : null;
    },

    // Tab moves focus to the footer or Close, or out of a non-modal menu. The browser moves it right after this keydown,
    // so the focus event is what the end of the enter transition has to keep, not a timer that could run after it.
    onTabKey (event) {
      if (!this.ownsStart || !this.isMenuActive(event)) return;
      this.markInput();
      const content = this.$refs.popover?.popoverContentEl;
      if (!content) return;
      const root = content.getRootNode();
      const onFocusIn = focused => {
        stop();
        const inside = content.contains(focused.target);
        this.focusLeft = !inside;
        this.focusTargetEl = inside ? markRaw(focused.target) : null;
      };
      // No focus event came: focus stayed put or went to the browser's own controls.
      const timer = setTimeout(() => {
        stop();
        const active = root.activeElement;
        if (this.isLogicallyOpen && !(active && content.contains(active))) this.focusLeft = true;
      }, 0);
      function stop () {
        root.removeEventListener('focusin', onFocusIn, true);
        clearTimeout(timer);
      }
      root.addEventListener('focusin', onFocusIn, true);
    },

    // A DtListItem link row is an `a`, not an `li`. It counts only as one of the menu's navigable rows,
    // so a link row the menu doesn't navigate keeps the `li` lookup and can't take the highlight from
    // the focused row. Checked first, so list content inside a link row can't hide it.
    getHoveredRow (target) {
      const linkRow = target.closest('a.d-list-item');
      // The highlighted row already passed the check; skip the menu scan while the pointer stays on it.
      if (linkRow?.id && (linkRow.id === this.highlightId || this._getListItemNodes()?.includes(linkRow))) {
        return linkRow;
      }
      return target.closest('li');
    },

    // A DtListItem disabled row takes the highlight but not focus, which would draw the keyboard
    // focus ring under the pointer. The menu holds focus so Enter can't activate another row.
    focusHoveredRow (row) {
      if (isDisabledRow(row) && this.focusMenuContent()) return;
      row.focus();
    },

    /** Focuses the menu container; false when it can't take focus (contentTabindex null). */
    focusMenuContent () {
      const content = this.$refs.popover?.popoverContentEl;
      content?.focus();
      return Boolean(content) && content.getRootNode().activeElement === content;
    },

    getListElement () {
      return this.$refs.listWrapper;
    },

    getMenuCloseButton () {
      const popover = this.$refs.popover;
      return popover?.role === 'menu' ? popover.getCloseButtonElement() : null;
    },

    isMenuCloseFocused () {
      const closeButton = this.getMenuCloseButton();
      return closeButton && closeButton.getRootNode().activeElement === closeButton;
    },

    clearHighlightIndex () {
      this.setHighlightIndex(-1);
    },

    afterHighlight () {
      if (this.highlightIndex === this._itemsLength() - 1) {
        return;
      }

      this.$emit('highlight', this.highlightIndex);
    },

    updateInitialHighlightIndex (isPopoverOpen) {
      this.isOpen = isPopoverOpen;

      if (isPopoverOpen) {
        if (this.openedWithKeyboard && this.isArrowKeyNav && !this.startDecided) {
          this.setHighlightIndex(0);
          // Popover's default first-element focus skips aria-disabled rows, but a DtListItem disabled row
          // stays reachable: focus it so focus and keyboard position agree. A consumer focus target wins.
          if (!this.hasConsumerFocus() && isDisabledRow(this.activeItemEl)) this.activeItemEl.focus();
        }
        this.$emit('opened', true);
      } else {
        this.clearHighlightIndex();
        this.openedWithKeyboard = false;
        if (this.ownsStart) this.resetStart();
        this.$emit('opened', false);
      }
    },

    onSpaceKey (event) {
      if (!this.open) {
        this.openedWithKeyboard = true;
      }
      // The menu holds focus while the pointer rests on a disabled row; keep Space from scrolling it.
      if (isDisabledRow(this.activeItemEl) && event.target === this.$refs.popover?.popoverContentEl) {
        event.preventDefault();
      }
    },

    onEnterKey () {
      if (!this.open) {
        this.openedWithKeyboard = true;
      }
    },

    // The menu takes navigation keys once DtPopover reports it opened. With a start row it takes them from the moment
    // it opens, so a key during the enter transition isn't lost. A key on the trigger is the one that opens the menu
    // (or reopens it while the last close is unfinished, when isOpen is still the last open's): it navigates only once
    // the person has used the menu this open.
    isMenuActive (event) {
      if (!this.ownsStart) return this.isOpen;
      if (this.$refs.popover?.$refs.anchor?.contains(event?.target)) return this.isOpen && this.inputSinceOpen;
      return this.isOpen || this.isLogicallyOpen;
    },

    onUpKeyPress (event) {
      if (!this.isMenuActive(event)) {
        this.openedWithKeyboard = true;
        return;
      }
      if (this.isArrowKeyNav) {
        const moved = this.isMenuCloseFocused() ? this.onEndKey() : this.onUpKey();
        this.markInput();
        return moved;
      }
    },

    onDownKeyPress (event) {
      if (!this.isMenuActive(event)) {
        this.openedWithKeyboard = true;
        return;
      }
      if (this.isArrowKeyNav) {
        const moved = this.isMenuCloseFocused() ? this.onHomeKey() : this.onDownKey();
        this.markInput();
        return moved;
      }
    },

    onHomeKeyPress (event) {
      if (!this.isMenuActive(event) || !this.isArrowKeyNav) {
        return;
      }

      const moved = this.onHomeKey();
      this.markInput();
      return moved;
    },

    onEndKeyPress (event) {
      if (!this.isMenuActive(event) || !this.isArrowKeyNav) {
        return;
      }

      const moved = this.onEndKey();
      this.markInput();
      return moved;
    },

    onKeyPress (e) {
      if (!this.isMenuActive(e) || !this.isArrowKeyNav || !this.isValidLetter(e.key)) {
        return;
      }

      e.stopPropagation();
      e.preventDefault();

      const moved = this.onNavigationKey(e.key);
      this.markInput();
      return moved;
    },
  },
};
</script>
