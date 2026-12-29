<!-- eslint-disable vuejs-accessibility/mouse-events-have-key-events -->
<template>
  <div>
    <Teleport
      v-if="modal && isOpen"
      :to="scrimTarget"
    >
      <div
        class="d-modal--transparent"
        data-qa="dt-popover-scrim"
        aria-hidden="false"
        @click.prevent.stop
      />
    </Teleport>
    <component
      :is="elementType"
      ref="popover"
      :class="['d-popover', { 'd-popover__anchor--opened': isOpen }]"
      data-qa="dt-popover-container"
    >
      <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
      <div
        :id="!ariaLabelledby && labelledBy"
        ref="anchor"
        :class="anchorClass"
        :data-qa="$attrs['data-qa'] ? `${$attrs['data-qa']}-anchor` : 'dt-popover-anchor'"
        :tabindex="openOnContext ? 0 : undefined"
        @click.capture="defaultToggleOpen"
        @contextmenu="onContext"
        @keydown.up="onArrowKeyPress"
        @keydown.down="onArrowKeyPress"
        @keydown.escape.capture="closePopover"
        @keydown.enter="$emit('keydown', $event)"
        @keydown.space="$emit('keydown', $event)"
        @mouseenter="onMouseEnter"
        @mouseleave="onMouseLeave"
      >
        <!-- @slot Anchor element that activates the popover. Usually a button. -->
        <slot
          name="anchor"
          :attrs="{
            'aria-expanded': isOpen.toString(),
            'aria-controls': id,
            'aria-haspopup': role,
          }"
        />
      </div>
      <dt-lazy-show
        :id="id"
        ref="content"
        v-dt-focustrap="{
          active: (modal || focustrap) && isOpen,
          initialFocus: false,
          restoreFocus: !modal && focustrap,
        }"
        :role="role"
        :data-qa="$attrs['data-qa'] ? `${$attrs['data-qa']}__dialog` : 'dt-popover'"
        :aria-hidden="`${isDialogAriaHidden}`"
        :aria-labelledby="labelledBy"
        :aria-label="ariaLabel"
        :aria-modal="role === 'menu' ? undefined : `${!modal}`"
        :transition="transition"
        :show="isOpen"
        :appear="toAppear"
        :class="['d-popover__dialog', { 'd-popover__dialog--modal': modal }, dialogClass]"
        :style="{
          'max-height': calculatedMaxHeight,
          'max-width': maxWidth,
        }"
        :css="$attrs.css"
        :tabindex="contentTabindex"
        v-bind="modeAttrs"
        v-on="popoverListeners"
        @mouseenter="onMouseEnterAnchor"
        @mouseleave="onMouseLeaveAnchor"
      >
        <popover-header-footer
          v-if="hasSlotContent($slots.headerContent) || showCloseButton"
          ref="popover__header"
          :class="[POPOVER_HEADER_FOOTER_PADDING_CLASSES[padding], headerWrapperClass]"
          :content-class="headerClass"
          type="header"
          :show-close-button="showCloseButton"
          :close-role="role === 'menu' ? 'menuitem' : undefined"
          @close="closePopover"
        >
          <template #content>
            <!-- @slot Slot for popover header content -->
            <slot
              name="headerContent"
              :close="closePopover"
            />
          </template>
        </popover-header-footer>
        <div
          ref="popover__content"
          v-popover-scrollbar="scrollbarBinding"
          :data-qa="$attrs['data-qa'] ? `${$attrs['data-qa']}-content` : 'dt-popover-content'"
          :data-overlayscrollbars-initialize="scrollbarActive ? '' : undefined"
          :class="[
            'd-popover__content',
            POPOVER_PADDING_CLASSES[padding],
            contentScrollbarClass,
            contentClass,
          ]"
        >
          <!-- @slot Slot for the content that is displayed in the popover when it is open. -->
          <slot
            name="content"
            :close="closePopover"
          />
        </div>
        <popover-header-footer
          v-if="hasSlotContent($slots.footerContent)"
          ref="popover__footer"
          type="footer"
          :class="[POPOVER_HEADER_FOOTER_PADDING_CLASSES[padding], footerWrapperClass]"
          :content-class="footerClass"
        >
          <template #content>
            <!-- @slot Slot for the footer content. -->
            <slot
              name="footerContent"
              :close="closePopover"
            />
          </template>
        </popover-header-footer>
        <sr-only-close-button
          v-if="!showCloseButton"
          ref="popover__close-button"
          :role="role === 'menu' ? 'menuitem' : undefined"
          :tabindex="role === 'menu' ? -1 : undefined"
          @close="closePopover"
        />
      </dt-lazy-show>
    </component>
  </div>
</template>

<script>
/* eslint-disable max-lines */
import {
  POPOVER_APPEND_TO_VALUES,
  POPOVER_BOUNDARY_VALUES,
  POPOVER_CONTENT_WIDTHS,
  POPOVER_HEADER_FOOTER_PADDING_CLASSES,
  POPOVER_INITIAL_FOCUS_STRINGS,
  POPOVER_PADDING_CLASSES,
  POPOVER_ROLES,
  POPOVER_STICKY_VALUES,
} from './PopoverConstants';
import { getUniqueString, hasSlotContent, isOutOfViewPort, warnIfUnmounted, disableRootScrolling, enableRootScrolling, returnFirstEl } from '@/common/utils';
import { HTML_ELEMENT_TYPE } from '@/common/constants';
import { DtLazyShow } from '@/components/LazyShow';
import ModalMixin from '@/common/mixins/modal';
import ModeMixin from '@/common/mixins/mode';
import { createTippyPopover, getPopperOptions } from './TippyUtils';
import PopoverHeaderFooter from './PopoverHeaderFooter.vue';
import SrOnlyCloseButton from '@/common/sr_only_close_button.vue';
import { useDirectiveWarning } from '@/common/composables/useDirectiveWarning';
import { addOwnedClass, removeOwnedClass } from '@/common/owned_classes';
import { isFocusInRoot } from '@/common/focus_context';
import { SCROLLBAR_ADAPTER_KEY } from '@/directives/scrollbar_directive/scrollbar_adapter_key';
import { popoverScrollbar } from './popover_scrollbar';
import { POPOVER_LAYER_KEY, registerPopoverContent, unregisterPopoverContent } from './popover_layer_key';
import { DT_BOX_Z_INDEX_VALUES } from '@/components/Box/BoxConstants';
import { zIndexValidator } from '@/components/Box/Validators';

// Apps already told that the scrollbar prop is missing something, so the note appears once per app.
const scrollbarNotified = new WeakSet();

/**
 * A Popover displays a content overlay when its anchor element is activated.
 * @see https://dialtone.dialpad.com/components/popover.html
 */
export default {
  name: 'DtPopover',

  /********************
   * CHILD COMPONENTS *
   ********************/
  components: {
    SrOnlyCloseButton,
    DtLazyShow,
    PopoverHeaderFooter,
  },

  directives: {
    popoverScrollbar,
  },

  mixins: [ModalMixin, ModeMixin],

  // Provided by DtScrollbarDirective's install; null when the app never installed it.
  inject: {
    scrollbarAdapter: { from: SCROLLBAR_ADAPTER_KEY, default: null },
    // The DtPopover this one is declared in, if any.
    parentLayer: { from: POPOVER_LAYER_KEY, default: null },
  },

  // The return type keeps the key out of every wrapper's generated declaration (TS9006).
  /** @returns {Record<string, unknown>} */
  provide () {
    return {
      [POPOVER_LAYER_KEY]: { levelFor: this.levelFor, lower: this.lower, release: this.release },
    };
  },

  props: {
    /**
     * Controls whether the popover is shown. When null (default), the popover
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
     * Default false preserves controlled anchor keyboard behavior.
     * @values true, false
     */
    forwardAnchorArrowKeys: {
      type: Boolean,
      default: false,
    },

    /**
     * Opens the popover on right click (context menu). If you set this value to `true`,
     * the default trigger behavior will be disabled.
     * @values true, false
     */
    openOnContext: {
      type: Boolean,
      default: false,
    },

    /**
     * Element type (tag name) of the root element of the component.
     */
    elementType: {
      type: String,
      default: 'div',
    },

    /**
     * Named transition when the content display is toggled.
     * @see DtLazyShow
     */
    transition: {
      type: String,
      default: 'fade',
    },

    /**
     * ARIA role for the content of the popover. Defaults to "dialog".
     * <a class="d-link" href="https://www.w3.org/TR/wai-aria/#aria-haspopup" target="_blank">aria-haspopup</a>
     */
    role: {
      type: String,
      default: 'dialog',
      validator: (role) => {
        return POPOVER_ROLES.includes(role);
      },
    },

    /**
     * ID of the element that serves as the label for the popover content.
     * Defaults to the "anchor" element; this exists to provide a different
     * ID of the label element if, for example, the anchor slot contains
     * other items that do not serve as a label. You should provide this
     * or ariaLabel, but not both.
     */
    ariaLabelledby: {
      type: String,
      default: null,
    },

    /**
     * Descriptive label for the popover content. You should provide this
     * or ariaLabelledby, but not both.
     */
    ariaLabel: {
      type: String,
      default: null,
    },

    /**
     * Padding size class for the popover content.
     * @values none, small, medium, large
     */
    padding: {
      type: String,
      default: 'large',
      validator: (padding) => {
        return Object.keys(POPOVER_PADDING_CLASSES).some((item) => item === padding);
      },
    },

    /**
     * Additional class name for the content wrapper element.
     */
    contentClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Width configuration for the popover content. When its value is 'anchor',
     * the popover content will have the same width as the anchor.
     * @values null, anchor
     */
    contentWidth: {
      type: String,
      default: '',
      validator: contentWidth => POPOVER_CONTENT_WIDTHS.includes(contentWidth),
    },

    /**
     * Whether to apply transition on initial render in the content lazy show component.
     */
    contentAppear: {
      type: Boolean,
      default: null,
    },

    /**
     * Tabindex value for the content. Passing null, no tabindex attribute will be set.
     */
    contentTabindex: {
      type: Number || null,
      default: -1,
    },

    /**
     * External anchor id to use in those cases the anchor can't be provided via the slot.
     * For instance, using the combobox's input as the anchor for the popover.
     * @deprecated Use externalAnchorElement instead for Shadow DOM compatibility.
     */
    externalAnchor: {
      type: String,
      default: '',
    },

    /**
     * External anchor element reference. Use this instead of externalAnchor when
     * the anchor may be inside a Shadow DOM, as querySelector cannot pierce shadow boundaries.
     */
    externalAnchorElement: {
      type: HTML_ELEMENT_TYPE,
      default: null,
    },

    /**
     * The id of the tooltip
     */
    id: {
      type: String,
      default () { return getUniqueString(); },
    },

    /**
     *  Displaces the content box from its anchor element
     *  by the specified number of pixels.
     *  <a
     *    class="d-link"
     *    href="https://atomiks.github.io/tippyjs/v6/all-props/#offset"
     *    target="_blank"
     *  >
     *    Tippy.js docs
     *  </a>
     */
    offset: {
      type: Array,
      default: () => [0, 4],
    },

    /**
     * Closes the popover when clicking the anchor or outside the content box.
     * @values true, false
     */
    closeOnClick: {
      type: Boolean,
      default: true,
    },

    /**
     * Determines modal state. If enabled popover has a modal overlay
     * preventing interaction with elements below it, but it is invisible.
     * @values true, false
     */
    modal: {
      type: Boolean,
      default: true,
    },

    /**
     * When true, traps Tab/Shift+Tab focus within the popover dialog.
     * Use this to enable focus trapping independently of modal state —
     * e.g. a non-modal popover whose content still requires keyboard containment.
     * When `modal` is true, the trap is already active; this prop has no additional effect.
     * @values true, false
     */
    focustrap: {
      type: Boolean,
      default: false,
    },

    /**
     * If the popover does not fit in the direction described by "placement",
     * it will attempt to change its direction to the "fallbackPlacements".
     * <a
     *   class="d-link"
     *   href="https://popper.js.org/docs/v2/modifiers/flip/#fallbackplacements"
     *   target="_blank"
     * >
     *   Popper.js docs
     * </a>
     * */
    fallbackPlacements: {
      type: Array,
      default: () => {
        return ['auto'];
      },
    },

    /**
     * The element used to determine overflow boundaries for the popover.
     * <a
     *   class="d-link"
     *   href="https://popper.js.org/docs/v2/utils/detect-overflow/#boundary"
     *   target="_blank"
     * >
     *   Popper.js docs
     * </a>
     * An HTMLElement is also accepted.
     * @values clippingParents, viewport, document
     */
    boundary: {
      type: [String, HTML_ELEMENT_TYPE],
      default: 'clippingParents',
      validator: boundary => {
        return POPOVER_BOUNDARY_VALUES.includes(boundary) ||
          (boundary instanceof HTMLElement);
      },
    },

    /**
     * The direction the popover displays relative to the anchor.
     * <a
     *   class="d-link"
     *   href="https://atomiks.github.io/tippyjs/v6/all-props/#placement"
     *   target="_blank"
     * >
     *   Tippy.js docs
     * </a>
     * @values top, top-start, top-end,
     * right, right-start, right-end,
     * left, left-start, left-end,
     * bottom, bottom-start, bottom-end
     */
    placement: {
      type: String,
      default: 'bottom-end',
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
     * If the popover sticks to the anchor. This is usually not needed, but can be needed
     * if the reference element's position is animating, or to automatically update the popover
     * position in those cases the DOM layout changes the reference element's position.
     * `true` enables it, `reference` only checks the "reference" rect for changes and `popper` only
     * checks the "popper" rect for changes.
     * <a
     *   class="d-link"
     *   href="https://atomiks.github.io/tippyjs/v6/all-props/#sticky"
     *   target="_blank"
     * >
     *   Tippy.js docs
     * </a>
     * @values true, false, reference, popper
     */
    sticky: {
      type: [Boolean, String],
      default: false,
      validator: (sticky) => {
        return POPOVER_STICKY_VALUES.includes(sticky);
      },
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
     * Shows the Dialtone scrollbar (v-dt-scrollbar) on the content region when it overflows, with no wrapper
     * element. It's created just after the popover first opens and fades in, so opening costs the same as without
     * it, and it stays until the popover unmounts. Needs app.use(DtScrollbarDirective) and the
     * overlayscrollbars/overlayscrollbars.css stylesheet; without either, or in a browser without scroll-driven
     * animations, the native scrollbar stays. Creating it can move the content's children out and back, so an
     * iframe in the content can reload once, then; removing it moves nothing.
     * @values true, false
     */
    scrollbar: {
      type: Boolean,
      default: false,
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
     * Determines visibility for close button
     * @values true, false
     */
    showCloseButton: {
      type: Boolean,
      default: false,
    },

    /**
     * Additional class name for the anchor wrapper element.
     */
    anchorClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for the header element (d-popover__header).
     */
    headerWrapperClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for the header content wrapper element.
     */
    headerClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for the footer element (d-popover__footer).
     */
    footerWrapperClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for the footer content wrapper element.
     */
    footerClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for the dialog element.
     */
    dialogClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Stacking level of the floating wrapper around the popover, replacing the automatic one, including for modal
     * popovers and popovers in a modal or drawer. While a modal popover declared in its content is open, it drops
     * under that popover's overlay. Popovers declared and anchored in its content open above it unless
     * they set their own. Tooltips on its content, `v-dt-tooltip` included, open above it. A modal popover
     * below `modal-element` can end up under its overlay. Inside a `<dialog>`, such as DtModal, it orders only within
     * that dialog.
     * @values hide, base, base1, selected, active, navigation, navigation-fixed, dropdown, popover, tooltip, drawer, modal, modal-element, notification
     */
    zIndex: {
      type: String,
      default: undefined,
      validator: zIndexValidator,
    },

    /**
     * The element that is focused when the popover is opened. This can be an
     * HTMLElement within the popover, a string starting with '#' which will
     * find the element by ID. 'first' which will automatically focus
     * the first element, or 'dialog' which will focus the dialog window itself.
     * If the dialog is modal this prop cannot be 'none'.
     * @values none, dialog, first
     */
    initialFocusElement: {
      type: [String, HTML_ELEMENT_TYPE],
      default: 'first',
      validator: initialFocusElement => {
        return POPOVER_INITIAL_FOCUS_STRINGS.includes(initialFocusElement) ||
          (initialFocusElement instanceof HTMLElement) ||
          initialFocusElement.startsWith('#');
      },
    },

    /**
     * If the popover should open pressing up or down arrow key on the anchor element.
     * This can be set when not passing open prop.
     * @values true, false
     */
    openWithArrowKeys: {
      type: Boolean,
      default: false,
    },

    /**
     * Sets the element to which the popover is going to append to.
     * 'body' will append to the nearest ancestor `<dialog>` element when inside one
     * (keeping the popover in the browser's top layer), or to the nearest body otherwise.
     * To always append to body regardless of dialog context, pass document.body as an HTMLElement.
     * 'root' will try append to the iFrame's parent body if it is contained in an iFrame
     * and has permissions to access it, else, it'd default to 'parent'.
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
     * Event fired to sync the open prop with the parent component
     * @event update:open
     */
    'update:open',

    /**
     * Emitted after the current transition and initial focus work complete
     *
     * @event opened
     * @type {Boolean | Array}
     */
    'opened',


    /**
     * Emitted when the mouse enters the popover
     *
     * @event mouseenter-popover
     */
    'mouseenter-popover',

    /**
     * Emitted when the mouse leaves the popover
     *
     * @event mouseleave-popover
     */
    'mouseleave-popover',

    /**
     * Emitted when the mouse enters the popover anchor
     *
     * @event mouseenter-popover-anchor
     */
    'mouseenter-popover-anchor',

    /**
     * Emitted when the mouse leaves the popover anchor
     *
     * @event mouseleave-popover-anchor
     */
    'mouseleave-popover-anchor',
  ],

  setup (props) {
    useDirectiveWarning('DtPopover', 'dt-focustrap', () => props.modal || props.focustrap);
  },

  data () {
    return {
      POPOVER_PADDING_CLASSES,
      POPOVER_HEADER_FOOTER_PADDING_CLASSES,
      intersectionObserver: null,
      mutationObserver: null,
      isOutsideViewport: false,
      isOpen: false,
      visibilityGeneration: 0,
      // Set in mounted(), so the server render and hydration agree.
      scrollbarSupported: false,
      scrollbarCreated: false,
      // Open modal popovers declared somewhere in this one's content.
      modalDescendants: new Set(),
      // The level without zIndex, as last worked out from the page: at open, and when modal or zIndex changes.
      automaticLevel: 300,
      // Once raised, the level under a modal descendant stays ours to manage, even after zIndex is unset.
      hasBeenRaised: false,
      // From the end of the enter transition until the leave transition starts.
      scrollbarEntered: false,
      // The stylesheet was missing when the scrollbar looked for it. Cleared when the content has hidden (a close and
      // reopen in one task doesn't hide it), so the next open looks again; until then the native scrollbar shows.
      scrollbarStylesheetMissing: false,
      // Only true once the leave transition (and any focus restoration in onLeaveTransitionComplete) has
      // finished, so aria-hidden is never applied while the dialog still holds focus or is still visible.
      isDialogAriaHidden: true,
      toAppear: false,
      anchorEl: null,
      popoverContentEl: null,
      hasSlotContent,
      // Resolved in initTippyInstance(), the same moment the content's own target is resolved,
      // rather than left as a live computed — otherwise the scrim could drift from the content
      // if appendTo changes while already open, since content resolution isn't reactive to that.
      // Starts as the string 'body' (a valid Teleport target, matching the original hardcoded
      // default) rather than null or document.body -- Teleport needs a valid target from the
      // first render, and document.body would break SSR where document doesn't exist.
      scrimTarget: 'body',
    };
  },

  computed: {
    // The level the zIndex prop asks for. An invalid value counts as unset.
    tokenLevel () {
      return DT_BOX_Z_INDEX_VALUES.includes(this.zIndex) ? `var(--zi-${this.zIndex})` : null;
    },

    // The level of the raised popover this one is anchored in, which it has to clear.
    inheritedLevel () {
      if (this.tokenLevel) return null;
      const opensOverlay = this.modal || this.modalDescendants.size > 0;
      return this.parentLayer?.levelFor(this.anchorEl, opensOverlay) ?? null;
    },

    // The wrapper's level, before any drop under a modal descendant's overlay.
    ownLevel () {
      if (this.tokenLevel) return this.tokenLevel;
      return this.inheritedLevel ? this.levelAbove(this.automaticLevel, this.inheritedLevel) : this.automaticLevel;
    },

    // Null unless this popover or one around it sets zIndex. Popovers inside this one stack above it.
    raisedLevel () {
      return this.tokenLevel || this.inheritedLevel ? this.ownLevel : null;
    },

    // A raised popover has to drop under a modal descendant's overlay.
    lowered () {
      return (Boolean(this.raisedLevel) || this.hasBeenRaised) && this.modalDescendants.size > 0;
    },

    // Just under the overlay when lowered, so it stays above whatever it was raised over.
    wrapperLevel () {
      return this.lowered ? `min(calc(var(--zi-modal) - 1), ${this.ownLevel})` : this.ownLevel;
    },

    // The anchor of an open modal popover, whose overlay the popovers around it go under.
    overlayAnchor () {
      return this.isOpen && this.modal ? this.anchorEl : null;
    },

    // The prop is on, the app installed DtScrollbarDirective and the browser has scroll-driven animations. While it
    // is, the content carries `data-overlayscrollbars-initialize`: OverlayScrollbars 2.10's stylesheet hides the
    // native scrollbar on it, so no classic gutter disappears when the Dialtone bar is created. Dropped while the
    // stylesheet is missing, so one that arrives later can't hide the native scrollbar with no Dialtone bar to
    // replace it. Pinned by the initialize-attribute tests in Popover.test.js and the Chromium classic-gutter check.
    scrollbarActive () {
      return this.scrollbar && this.scrollbarSupported && Boolean(this.scrollbarAdapter) &&
        !this.scrollbarStylesheetMissing;
    },

    // Bound here rather than added by the scrollbar, so a re-render of the content's classes keeps it.
    contentScrollbarClass () {
      return this.scrollbarCreated ? 'd-scrollbar' : undefined;
    },

    // Null unless the prop is on in a browser with scroll-driven animations; without the directive's adapter, the
    // local directive only says what's missing.
    scrollbarBinding () {
      if (!this.scrollbar || !this.scrollbarSupported) return null;
      return {
        entered: this.scrollbarEntered,
        stylesheetMissing: this.scrollbarStylesheetMissing,
        // Read live: observers can run after a close and before Vue has rendered it.
        isOpen: () => this.isOpen,
        create: this.scrollbarAdapter?.create,
        hasStylesheet: this.scrollbarAdapter?.hasStylesheet,
        onCreated: (created) => { this.scrollbarCreated = created; },
        onStylesheetMissing: () => { this.scrollbarStylesheetMissing = true; },
        info: this.notifyScrollbar,
      };
    },

    popoverListeners () {
      return {
        keydown: event => {
          this.onKeydown(event);
        },

        'after-leave': () => {
          // After the fade-out rather than at its start, so the initialize attribute (which hides the native
          // scrollbar) doesn't come back while the content is still visible.
          this.scrollbarStylesheetMissing = false;
          this.onLeaveTransitionComplete();
        },

        'after-enter': () => {
          // Vue's after-enter waits for every property the enter transition moves. Recorded whether or not the
          // scrollbar prop is on, so a prop turned on while open still creates it.
          if (this.isOpen) this.scrollbarEntered = true;
          this.onEnterTransitionComplete();
        },

        // Cleared when the content actually starts to hide: a close and reopen in one task leaves it shown.
        'before-leave': () => {
          this.scrollbarEntered = false;
        },
      };
    },

    calculatedMaxHeight () {
      if (this.isOutsideViewport && this.modal) {
        return `calc(100vh - var(--dt-spacing-50))`;
      }
      return this.maxHeight;
    },

    labelledBy () {
      // aria-labelledby should be set only if aria-labelledby is passed as a prop, or if
      // there is no aria-label and the labelledby should point to the anchor.
      return this.ariaLabelledby || (!this.ariaLabel && getUniqueString('DtPopover__anchor')) || undefined;
    },

    modalValidationState () {
      return [this.modal, this.initialFocusElement];
    },

  },

  watch: {
    modalValidationState: { handler: 'validateProps', immediate: true },

    zIndex: 'refreshAutomaticLevel',

    raisedLevel: {
      immediate: true,
      handler (level) {
        if (level) this.hasBeenRaised = true;
      },
    },

    lowered (lowered) {
      // The descendant's overlay counted as an open modal while it was there.
      if (!lowered && this.isOpen) this.refreshAutomaticLevel();
    },

    // After the render, so a popover that is closing in this same update is left alone. A popover that was never
    // raised gets its level at the same moments as before zIndex existed.
    wrapperLevel: {
      handler () {
        if (this.hasBeenRaised) this.updateZIndex();
      },

      flush: 'post',
    },

    // Ahead of the enter transition, so the popovers around it don't cover its overlay while it fades in.
    // enableScrolling releases them.
    overlayAnchor (anchorEl) {
      if (!anchorEl) return;
      this.parentLayer?.release(this.$.uid);
      this.parentLayer?.lower(anchorEl, this.$.uid);
    },

    modal: {
      immediate: true,
      handler (modal) {
        if (this.tip) {
          this.refreshAutomaticLevel();
          this.tip.setProps({ zIndex: this.wrapperLevel });
        }
        if (!modal) this.enableScrolling();
        else if (this.isOpen) this.preventScrolling();
      },
    },

    offset: {
      deep: true,
      handler (offset) {
        this.tip?.setProps({
          offset,
        });
      },
    },

    sticky (sticky) {
      this.tip?.setProps({
        sticky,
      });
    },

    fallbackPlacements: {
      deep: true,
      handler () {
        this.tip?.setProps({
          popperOptions: this.popperOptions(),
        });
      },
    },

    tether () {
      this.tip?.setProps({
        popperOptions: this.popperOptions(),
      });
    },

    boundary () {
      this.tip?.setProps({ popperOptions: this.popperOptions() });
    },

    externalAnchorElement () {
      this.updateAnchorEl();
    },

    placement (placement) {
      this.tip?.setProps({
        placement,
      });
    },

    // Register before the immediate open watcher so initial open=true notifies and exposes the dialog.
    isOpen: [
      {
        flush: 'sync',
        handler (isOpen) {
          this.visibilityGeneration++;
          this.cancelFocusReturnAfterDialog();
          if (!this._isUnmounting) this.visibilityChangeCallback?.(isOpen);
        },
      },
      {
        handler (isOpen) {
          if (isOpen) {
            this.isDialogAriaHidden = false;
            // Initial open=true runs before mounted() resolves anchorEl; tippy needs an anchor.
            if (!this.anchorEl) return;
            this.initTippyInstance();
            this.tip?.show();
          } else {
            this.removeEventListeners();
            this.tip?.hide();
          }
        },
      },
    ],

    open: {
      handler: function (open) {
        if (open !== null) {
          this.isOpen = open;
        }
        if (open === true) {
          this.toAppear = true;
        }
      },

      immediate: true,
    },

    contentAppear: {
      handler: function (contentAppear) {
        if (contentAppear !== null) {
          this.toAppear = contentAppear;
        }
      },
    },
  },

  mounted () {
    warnIfUnmounted(returnFirstEl(this.$el), this.$options.name);

    // A browser without scroll-driven animations keeps the native scrollbar, and nothing is said about the setup.
    this.scrollbarSupported = typeof ScrollTimeline !== 'undefined';

    this.popoverContentEl = returnFirstEl(this.$refs.content?.$el);
    this.updateAnchorEl();
    registerPopoverContent(this.popoverContentEl, this.raisedWrapperLevel);

    this.mutationObserver = new MutationObserver(this.updateAnchorEl);
    this.mutationObserver.observe(this.$refs.anchor, {childList: true});

    // rootMargin here must be greater than the margin of the height we are setting in calculatedMaxHeight which
    // currently is var(--dt-spacing-50) (4px). If not the intersectionObserver will continually trigger in an infinite
    // loop.
    // threshold 1.0 makes this trigger every time the dialog "touches" the edge of the viewport.
    this.intersectionObserver = new IntersectionObserver(this.hasIntersectedViewport);
    this.intersectionObserver.observe(this.popoverContentEl);
  },

  beforeUnmount () {
    this._isUnmounting = true;
    this.cancelFocusReturnAfterDialog();
    // Release synchronously: the leave transition that normally releases the lock will not run.
    this.enableScrolling();
    // Cancel any in-progress CSS transitions so transitionend cannot fire
    // after this component is torn down and call into dead lifecycle methods.
    if (this.popoverContentEl) {
      this.popoverContentEl.style.transition = 'none';
      unregisterPopoverContent(this.popoverContentEl);
    }
    this.tip?.destroy();
    this.intersectionObserver?.disconnect();
    this.mutationObserver?.disconnect();
    this.removeReferences();
    this.removeEventListeners();
  },

  /******************
   *     METHODS    *
   ******************/
  methods: {

    // Names every way it may have been turned on, including a component's menu that has it on by default, which the
    // reader never asked for. Generic on purpose: a list of those components here would go stale.
    notifyScrollbar (missing) {
      if (scrollbarNotified.has(this.$root)) return;
      scrollbarNotified.add(this.$root);
      console.info('[Dialtone] The scrollbar on DtDropdown or DtPopover (their `scrollbar` prop, the ' +
        'DROPDOWN_SCROLLBAR_DEFAULT_KEY app default, or a component menu that has it on by default) needs ' +
        `${missing}. Keeping the native scrollbar. Provide DROPDOWN_SCROLLBAR_DEFAULT_KEY as false to turn the ` +
        'default off.');
    },

    getCloseButtonElement () {
      const closeButton = this.showCloseButton
        ? this.$refs.popover__header?.$refs['popover__close-button']
        : this.$refs['popover__close-button'];
      return returnFirstEl(closeButton?.$el);
    },

    getModeReferenceEl () {
      return this.$refs.anchor;
    },

    hasIntersectedViewport (entries) {
      const dialog = entries?.[0]?.target;
      if (!dialog) return;
      const isOut = isOutOfViewPort(dialog);
      this.isOutsideViewport = isOut.bottom || isOut.top;
    },

    updateAnchorEl () {
      const externalAnchorEl = this.externalAnchorElement ||
        (this.externalAnchor
          ? this.$refs.anchor.getRootNode().querySelector(`#${this.externalAnchor}`)
          : null);
      const anchorEl = externalAnchorEl ?? this.$refs.anchor.children[0];
      if (anchorEl === this.anchorEl) {
        return;
      }
      this.anchorEl = anchorEl;

      this.tip?.destroy();
      delete this.tip;

      if (!this.anchorEl) {
        // Any held lock stays recorded and is released on close or unmount.
        console.warn('No anchor found for popover');
        return;
      }

      if (this.isOpen) {
        this.initTippyInstance();
        this.tip?.show();
      }
      // A held lock belongs to the previous anchor's context; while open, move it to the new anchor's.
      if (this._scrollLock) {
        this.enableScrolling();
        if (this.isOpen) this.preventScrolling();
      }
    },

    popperOptions () {
      return getPopperOptions({
        fallbackPlacements: this.fallbackPlacements,
        tether: this.tether,
        hasHideModifierEnabled: true,
        boundary: this.boundary,
      });
    },

    validateProps () {
      if (this.modal && this.initialFocusElement === 'none') {
        console.error('If the popover is modal you must set the ' +
        'initialFocusElement prop. Possible values: "dialog", "first", HTMLElement');
      }
    },

    calculateAnchorZindex () {
      // if a modal is currently active render at modal-element z-index, otherwise at popover z-index
      if (returnFirstEl(this.$el).getRootNode()
        .querySelector('.d-modal[aria-hidden="false"], .d-modal--transparent[aria-hidden="false"], .d-modal[open], .d-modal--transparent[open]') ||
        // Special case because we don't have any dialtone drawer component yet. Render at 650 when
        // anchor of popover is within a drawer.
        this.anchorEl?.closest('.d-zi-drawer')) {
        return 650;
      } else {
        return 300;
      }
    },

    levelAbove (level, floor) {
      return `max(${level}, calc(${floor} + 1))`;
    },

    refreshAutomaticLevel () {
      this.automaticLevel = this.modal ? 650 : this.calculateAnchorZindex();
    },

    // Tippy's setProps turns pointer events back on, so a closing popover is not updated.
    updateZIndex () {
      if (!this.isOpen) return;
      this.tip?.setProps({ zIndex: this.wrapperLevel });
    },

    // `opensOverlay` is true for a modal popover and for the popovers around one, which stay above the overlay.
    levelFor (el, opensOverlay) {
      if (!this.popoverContentEl?.contains(el)) return this.parentLayer?.levelFor(el, opensOverlay) ?? null;
      if (!this.lowered || opensOverlay || !this.raisedLevel) return this.raisedLevel;
      // Two under the overlay, so a popover already open beside the modal one stacks under it too.
      return `min(calc(var(--zi-modal) - 2), ${this.raisedLevel})`;
    },

    // The wrapper's level when raised, lowering included, for the tooltips that open from this popover's content.
    raisedWrapperLevel () {
      return this.raisedLevel ? this.wrapperLevel : null;
    },

    // Records a modal popover on every popover around it, so those that are raised can drop under its overlay.
    // True when the closest one is raised and does that itself.
    lower (el, owner) {
      if (!this.popoverContentEl?.contains(el)) return this.parentLayer?.lower(el, owner) ?? false;
      this.modalDescendants.add(owner);
      this.parentLayer?.lower(this.anchorEl, owner);
      return this.hasBeenRaised;
    },

    release (owner) {
      this.modalDescendants.delete(owner);
      this.parentLayer?.release(owner);
    },

    defaultToggleOpen (e) {
      if (this.openOnContext) { return; }

      // Only use default toggle behaviour if the user has not set the open prop.
      // Check that the anchor element specifically was clicked.
      if (this.open === null || this.open === undefined) {
        if ((!this.anchorEl?.contains(e.target) && !this.anchorEl?.isEqualNode(e.target)) || this.anchorEl?.disabled) {
          return;
        }

        this.toggleOpen();
      }
    },

    async onContext (event) {
      if (!this.openOnContext) { return; }

      event.preventDefault();

      this.isOpen = true;
      await this.$nextTick();
      this.tip?.setProps({
        placement: 'right-start',
        getReferenceClientRect: () => ({
          width: 0,
          height: 0,
          top: event.clientY,
          bottom: event.clientY,
          left: event.clientX,
          right: event.clientX,
        }),
      });
    },

    toggleOpen () {
      this.isOpen = !this.isOpen;
    },

    onArrowKeyPress (e) {
      const isControlled = this.open !== null;
      if (isControlled && this.forwardAnchorArrowKeys) {
        this.$emit('keydown', e);
        return;
      }
      e.preventDefault();
      if (isControlled) return;
      if (this.openWithArrowKeys && this.anchorEl?.contains(e.target)) {
        if (!this.isOpen) {
          this.isOpen = true;
        }
      }

      this.$emit('keydown', e);
    },

    addEventListeners () {
      window.addEventListener('dt-popover-close', this.closePopover);
      // align popover content width when contentWidth is 'anchor'
      if (this.contentWidth === 'anchor') {
        window.addEventListener('resize', this.onResize);
      }
    },

    removeEventListeners () {
      window.removeEventListener('dt-popover-close', this.closePopover);
      if (this.contentWidth === 'anchor') {
        window.removeEventListener('resize', this.onResize);
      }
    },

    closePopover () {
      this.isOpen = false;
    },

    /*
    * Prevents scrolling outside of the currently opened modal popover by:
    *   - when anchor is not within another popover: setting the body to overflow: hidden
    *   - when anchor is within another popover: set the popover dialog container to it's non-modal z-index
    *     since it is no longer the active modal. This puts it underneath the overlay and prevents scrolling.
    **/
    preventScrolling () {
      if (!this.modal || this._scrollLock) return;
      const element = this.anchorEl?.closest('body, .tippy-box');
      if (!element) return;
      if (element.tagName?.toLowerCase() === 'body') {
        const rootElement = this.anchorEl.getRootNode().host;
        // A dialog (such as DtModal) that contains the popover hides it on close, so release with the dialog.
        // Content appended outside the dialog stays visible, so it keeps its lock.
        const anchorDialog = this.anchorEl.closest('dialog');
        const dialog = anchorDialog?.contains(this.tip?.popper) ? anchorDialog : null;
        dialog?.addEventListener('close', this.onContainingDialogClose);
        disableRootScrolling(rootElement, this);
        this._scrollLock = { rootElement, dialog };
        this.tip?.setProps({ offset: this.offset });
      } else {
        // The class is !important, so it would override a raised parent's own lowered level.
        if (!this.parentLayer?.lower(this.anchorEl, this.$.uid)) addOwnedClass(element, 'd-zi-popover', this);
        this._scrollLock = { parentPopoverBox: element };
      }
    },

    /*
    * Releases the lock recorded by preventScrolling(). It does not look the target up again from the
    * current anchor, which may since have been detached, replaced or cleared.
    **/
    enableScrolling () {
      this.parentLayer?.release(this.$.uid);
      const lock = this._scrollLock;
      if (!lock) return;
      this._scrollLock = null;
      if (lock.parentPopoverBox) {
        removeOwnedClass(lock.parentPopoverBox, this);
        return;
      }
      lock.dialog?.removeEventListener('close', this.onContainingDialogClose);
      enableRootScrolling(lock.rootElement, this);
      // Skip repositioning a tip that beforeUnmount is about to destroy.
      if (!this._isUnmounting) this.tip?.setProps({ offset: this.offset });
    },

    onContainingDialogClose () {
      // The browser queues close events, so the dialog may have reopened before this one arrives.
      if (this._scrollLock?.dialog?.open) return;
      this.enableScrolling();
    },

    removeReferences () {
      this.anchorEl = null;
      this.popoverContentEl = null;
      this.tip = null;
    },

    async onShow () {
      if (this.contentWidth === 'anchor') {
        await this.setPopoverContentAnchorWidth();
        if (this._isUnmounting) return;
      }

      if (this.contentWidth === null) {
        this.popoverContentEl.style.width = 'auto';
      }

      this.addEventListeners();
    },

    isCurrentVisibility (generation, isOpen) {
      return !this._isUnmounting && this.visibilityGeneration === generation && this.isOpen === isOpen;
    },

    async onLeaveTransitionComplete () {
      const generation = this.visibilityGeneration;
      if (!this.isCurrentVisibility(generation, false)) return;
      if (this.modal) {
        const anchor = await this.getFirstFocusableElement(this.$refs.anchor);
        if (!this.isCurrentVisibility(generation, false)) return;
        this.returnFocusToAnchor(anchor);
        // Allow consumers to choose their own focus destination.
        await this.$nextTick();
        if (!this.isCurrentVisibility(generation, false)) return;
        this.enableScrolling();
      }
      this.isDialogAriaHidden = true;
      this.tip?.unmount();
      this.$emit('opened', false);
      if (this.isCurrentVisibility(generation, false) && this.open !== null) {
        this.$emit('update:open', false);
      }
    },

    returnFocusToAnchor (anchor) {
      const dialog = this.findFocusedDialog(anchor);
      if (dialog) {
        this.returnFocusAfterDialog(dialog, anchor);
      } else {
        anchor?.focus({ preventScroll: true });
      }
    },

    // The open dialog that has focus, such as a DtModal opened by a menu item. Ignores a dialog the popover is in.
    findFocusedDialog (anchor) {
      const active = anchor?.getRootNode().activeElement;
      const dialog = active?.closest('dialog[open]');
      if (!dialog || dialog.contains(anchor) || this.popoverContentEl?.contains(active)) return null;
      return dialog;
    },

    // Leaves focus in the dialog, and returns it to the anchor once the dialog is gone, unless something else took it.
    returnFocusAfterDialog (dialog, anchor) {
      const onDialogChange = () => {
        // The browser queues close events, so the dialog may have reopened before this one arrives.
        if (dialog.open && dialog.isConnected) return;
        this.cancelFocusReturnAfterDialog();
        // The anchor may have been replaced while the dialog was open.
        const currentAnchor = anchor.isConnected
          ? anchor
          : this._getFirstFocusElement(this._getFocusableElements(this.$refs.anchor, true));
        if (!currentAnchor) return;
        const nextDialog = this.findFocusedDialog(currentAnchor);
        if (nextDialog) {
          this.returnFocusAfterDialog(nextDialog, currentAnchor);
        } else if (this.isFocusLost(currentAnchor)) {
          currentAnchor.focus({ preventScroll: true });
        }
      };
      dialog.addEventListener('close', onDialogChange);
      // A dialog removed while open never fires close.
      const removalObserver = new MutationObserver(onDialogChange);
      removalObserver.observe(dialog.getRootNode(), { childList: true, subtree: true });
      this._stopWaitingForDialog = () => {
        dialog.removeEventListener('close', onDialogChange);
        removalObserver.disconnect();
      };
    },

    cancelFocusReturnAfterDialog () {
      this._stopWaitingForDialog?.();
      this._stopWaitingForDialog = null;
    },

    isFocusLost (anchor) {
      const anchorRoot = anchor.getRootNode();
      const isInClosedDialog = !!anchorRoot.activeElement?.closest('dialog:not([open])') && isFocusInRoot(anchorRoot);
      return isInClosedDialog || [document, anchor.ownerDocument].some(pageDocument => {
        const { activeElement, body } = pageDocument;
        return (!activeElement || activeElement === body) && isFocusInRoot(pageDocument);
      });
    },

    async onEnterTransitionComplete () {
      const generation = this.visibilityGeneration;
      if (!this.isCurrentVisibility(generation, true)) return;
      await this.focusInitialElement(generation);
      // Allow consumers to choose their own focus destination.
      await this.$nextTick();
      if (!this.isCurrentVisibility(generation, true)) return;
      this.preventScrolling();
      this.$emit('opened', true, this.$refs.popover__content);
      if (this.isCurrentVisibility(generation, true) && this.open !== null) {
        this.$emit('update:open', true);
      }
    },

    async focusInitialElement (generation) {
      if (this.initialFocusElement === 'dialog') {
        returnFirstEl(this.$refs.content?.$el)?.focus();
      }
      if (typeof this.initialFocusElement === 'string' && this.initialFocusElement.startsWith('#')) {
        this.focusInitialElementById();
      }
      if (this.initialFocusElement === 'first') {
        await this.focusFirstElementIfNeeded(this.$refs.popover__content, generation);
      }
      if (!this.isCurrentVisibility(generation, true)) return;
      if (this.initialFocusElement instanceof HTMLElement) {
        this.initialFocusElement.focus();
      }
    },

    focusInitialElementById () {
      const result = returnFirstEl(this.$refs.content?.$el)?.querySelector(this.initialFocusElement);
      if (result) {
        result.focus();
      } else {
        console.warn('Could not find the element specified in dt-popover prop "initialFocusElement". ' +
          'Defaulting to focusing the dialog.');
        returnFirstEl(this.$refs.content?.$el)?.focus();
      }
    },

    onResize () {
      this.closePopover();
    },

    // A tooltip anchored in this content is appended elsewhere (body), so tippy reports a press on
    // its bubble as outside this popover. The bubble belongs to the content: do not close.
    isPressOnContentTooltip (event) {
      const tooltipRoot = event?.target?.closest?.('[data-tippy-root]');
      return !!this.popoverContentEl?.contains(tooltipRoot?._tippy?.reference);
    },

    onClickOutside (instance, event) {
      if (!this.closeOnClick) return;
      if (this.isPressOnContentTooltip(event)) return;
      // If a popover is opened inside of this one, do not hide on click out
      const innerModals = this.popoverContentEl?.querySelector('.d-popover__anchor--opened');
      if (!innerModals) {
        this.closePopover();
      }
    },

    onKeydown (e) {
      // Tab focus trapping (when modal or focustrap) is handled by the v-dt-focustrap directive on the content.
      if (e.key === 'Escape') {
        this.closePopover();
      }

      this.$emit('keydown', e);
    },

    async setPopoverContentAnchorWidth () {
      await this.$nextTick();
      this.popoverContentEl.style.width = `${this.anchorEl?.clientWidth}px`;
    },

    async focusFirstElementIfNeeded (domEl, generation = this.visibilityGeneration) {
      const focusableElements = this._getFocusableElements(domEl, true);
      if (focusableElements.length !== 0) {
        const element = await this.getFirstFocusableElement(domEl);
        if (!this.isCurrentVisibility(generation, true)) return;
        element?.focus({ preventScroll: true });
      } else if (this.showCloseButton) {
        this.$refs.popover__header?.focusCloseButton();
      } else {
        // if there are no focusable elements at all focus the dialog itself
        returnFirstEl(this.$refs.content?.$el)?.focus();
      }
    },

    resolveParentScrimTarget () {
      return this.anchorEl?.parentElement ?? document.body;
    },

    resolveRootScrimTarget () {
      try {
        return window.parent.document.body;
      } catch {
        // Matches the content's own fallback: when the parent frame is cross-origin,
        // initTippyInstance falls back to Tippy's 'parent' sentinel (the anchor's own
        // parentElement) rather than document.body.
        return this.resolveParentScrimTarget();
      }
    },

    resolveBodyScrimTarget () {
      return this.anchorEl?.closest('dialog') ?? this.anchorEl?.getRootNode()?.querySelector('body') ?? document.body;
    },

    // The scrim must land in the same top-layer context as the popover's own content
    // (the nearest ancestor <dialog> when nested in one). Otherwise, inside a native
    // <dialog>-based DtModal, a plain document.body scrim can't block clicks on the
    // rest of the dialog since top-layer content always paints above it regardless
    // of z-index — the "modal" behavior silently does nothing when nested.
    resolveScrimTarget () {
      if (this.appendTo instanceof HTMLElement) {
        return this.appendTo;
      }

      switch (this.appendTo) {
        case 'parent':
          return this.resolveParentScrimTarget();
        case 'root':
          return this.resolveRootScrimTarget();
        default:
          return this.resolveBodyScrimTarget();
      }
    },

    /**
     * Return's the anchor ClientRect object relative to the window.
     * Refer to: https://atomiks.github.io/tippyjs/v6/all-props/#getreferenceclientrect for more information
     * @param error
     */
    getReferenceClientRect (error) {
      // Popper's own debounced forceUpdate() can invoke this callback for the lifetime of the
      // tippy instance, including after anchorEl has gone null (e.g. isOpen flips true before
      // mounted() resolves an anchor). Returning undefined here throws inside that debounced
      // call, so fall back to a zero rect instead.
      const anchorReferenceRect = this.anchorEl?.getBoundingClientRect() ?? {
        width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0,
      };

      if (this.appendTo !== 'root' || error) return anchorReferenceRect;

      const anchorOwnerDocument = this.anchorEl?.ownerDocument;
      const anchorParentWindow = anchorOwnerDocument?.defaultView || anchorOwnerDocument?.parentWindow;
      const anchorIframe = anchorParentWindow?.frameElement;

      if (!anchorIframe) return anchorReferenceRect;

      const iframeReferenceRect = anchorIframe.getBoundingClientRect();

      return {
        width: anchorReferenceRect?.width,
        height: anchorReferenceRect?.height,
        top: iframeReferenceRect?.top + anchorReferenceRect?.top,
        left: iframeReferenceRect?.left + anchorReferenceRect?.left,
        right: iframeReferenceRect?.right + anchorReferenceRect?.right,
        bottom: iframeReferenceRect?.bottom + anchorReferenceRect?.bottom,
      };
    },

    initTippyInstance () {
      this.scrimTarget = this.resolveScrimTarget();

      let internalAppendTo = null;
      let iFrameError = false;

      switch (this.appendTo) {
        case 'body':
          // When inside a native <dialog> (e.g. DtModal in Dialtone Next), append to the
          // dialog so the popover stays in the browser's top layer. Otherwise fall back to body.
          // querySelector('body') is null for a detached anchor or shadow root, which makes
          // tippy throw on `parentNode.contains(popper)`, so fall back to document.body.
          internalAppendTo = this.anchorEl?.closest('dialog') ??
            this.anchorEl?.getRootNode()?.querySelector?.('body') ??
            document.body;
          break;

        case 'root':
          // Try to attach the popover to root document, fallback to parent is fail
          try {
            internalAppendTo = window.parent.document.body;
          } catch (err) {
            console.error('Could not attach the popover to iframe parent window: ', err);
            internalAppendTo = 'parent';
            iFrameError = true;
          }
          break;

        default:
          internalAppendTo = this.appendTo;
          break;
      }

      this.tip?.destroy();
      this.refreshAutomaticLevel();

      this.tip = createTippyPopover(this.anchorEl, {
        popperOptions: this.popperOptions(),
        contentElement: this.popoverContentEl,
        placement: this.placement,
        offset: this.offset,
        sticky: this.sticky,
        appendTo: internalAppendTo,
        interactive: true,
        trigger: 'manual',
        getReferenceClientRect: () => this.getReferenceClientRect(iFrameError),
        // We have to manage hideOnClick functionality manually to handle
        // popover within popover situations.
        hideOnClick: false,
        zIndex: this.wrapperLevel,
        onClickOutside: this.onClickOutside,
        onShow: this.onShow,
      });
    },

    onMouseEnter () {
      this.$emit('mouseenter-popover');
    },

    onMouseLeave () {
      this.$emit('mouseleave-popover');
    },

    onMouseEnterAnchor () {
      this.$emit('mouseenter-popover-anchor');
    },

    onMouseLeaveAnchor () {
      this.$emit('mouseleave-popover-anchor');
    },
  },
};
</script>
