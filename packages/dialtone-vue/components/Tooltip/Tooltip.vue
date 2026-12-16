<template>
  <div data-qa="dt-tooltip-container">
    <!-- disabling as the below events are for capturing events from interactive
         elements within the span rather than on the span itself -->
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <span
      v-if="!externalAnchor && !externalAnchorElement"
      ref="anchor"
      :class="anchorClass"
      data-qa="dt-tooltip-anchor"
      @focusin="onEnterAnchor"
      @focusout="onLeaveAnchor"
      @mouseenter="onEnterAnchor"
      @mouseleave="onLeaveAnchor"
      @keydown.esc="onLeaveAnchor"
    >
      <!-- @slot Slot for the anchor element -->
      <slot
        name="anchor"
      />
    </span>
    <div
      :id="id"
      ref="content"
      data-qa="dt-tooltip"
      :class="[
        'd-tooltip',
        {
          [ TOOLTIP_KIND_MODIFIERS.inverted ]: inverted,
        },
        contentClass,
      ]"
      v-bind="modeAttrs"
    >
      <!-- In case when transitionend event doesn't work correct (for ex. tooltip component with custom trigger) -->
      <!-- after-leave event can be used instead of transitionend -->
      <!-- @slot Slot for the content, defaults to message prop -->
      <slot>
        {{ message }}
      </slot>
    </div>
  </div>
</template>

<script>
import {
  TOOLTIP_KIND_MODIFIERS,
  TOOLTIP_DIRECTIONS,
  TOOLTIP_STICKY_VALUES,
  TOOLTIP_DELAY_MS,
  TOOLTIP_LEAVE_DELAY_MS,
  TOOLTIP_MAX_TIMER_MS,
  TOOLTIP_FADE_MS,
} from './TooltipConstants.js';
import {
  claimTooltip,
  claimTooltipIfFree,
  releaseTooltip,
  noneOpenedSinceNow,
  markLeaving,
  markStaying,
  waitForSlot,
  stopWaiting,
  cancelHandOff,
  closedRecently,
  anotherPointerTooltipIsLeaving,
  startWarmWindow,
  endWarmWindow,
} from './TooltipRegistry.js';
import {
  POPOVER_APPEND_TO_VALUES,
} from '../Popover/PopoverConstants';
import { flushPromises, getUniqueString, hasSlotContent, warnIfUnmounted, returnFirstEl } from '@/common/utils';
import { EVENT_KEYNAMES, HTML_ELEMENT_TYPE } from '@/common/constants';
import {
  createTippy,
  getAnchor,
  getPopperOptions,
} from '@/components/Popover/TippyUtils';
import ModeMixin from '@/common/mixins/mode';

const TOOLTIP_ARROW_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="7"><path d="M 14.5,7 8,0 1.5,7 Z"/></svg>';

// A delay setTimeout can run as given, or the fallback for null, NaN, a negative or an oversized value.
function timerMs (value, fallback) {
  const ms = value === null ? NaN : Number(value);
  return Number.isFinite(ms) && ms >= 0 && ms <= TOOLTIP_MAX_TIMER_MS ? ms : fallback;
}

/**
 * A tooltip is a floating label that briefly explains an action, function, or an element.
 * Its content is exclusively text and shouldn't be vital information for users.
 * If richer media is desired, consider using a popover instead.
 * @see https://dialtone.dialpad.com/components/tooltip.html
 */
export default {
  name: 'DtTooltip',

  mixins: [ModeMixin],

  props: {
    /**
     * The id of the tooltip
     */
    id: {
      type: String,
      default () { return getUniqueString(); },
    },

    /**
     * If the popover does not fit in the direction described by "placement",
     * it will attempt to change its direction to the "fallbackPlacements"
     * if defined, otherwise it will automatically position to a new location
     * as it sees best fit. See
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
      default: () => ['auto'],
    },

    /**
     * @deprecated Use contentMode="invert"
     * @values true, false
     */
    inverted: {
      type: Boolean,
      default: false,
    },

    /**
     *  Displaces the tooltip from its reference element
     *  by the specified number of pixels. See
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
      default: () => [0, 12],
    },

    /**
     * Whether to show the arrow between the tooltip and its anchor.
     * @values true, false
     */
    showArrow: {
      type: Boolean,
      default: true,
    },

    /**
     * The direction the popover displays relative to the anchor. See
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
      default: 'top',
      validator (placement) {
        return TOOLTIP_DIRECTIONS.includes(placement);
      },
    },

    /**
     * If the tooltip sticks to the anchor. This is usually not needed, but can be needed
     * if the reference element's position is animating, or to automatically update the popover
     * position in those cases the DOM layout changes the reference element's position.
     * `true` enables it, `reference` only checks the "reference" rect for changes and `popper` only
     * checks the "popper" rect for changes. See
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
      default: true,
      validator: (sticky) => {
        return TOOLTIP_STICKY_VALUES.includes(sticky);
      },
    },

    /**
     * Sets the element to which the tooltip is going to append to.
     * 'body' appends to the nearest ancestor `<dialog>` element when inside one
     * (keeping the tooltip in the browser's top layer), or to the nearest body otherwise.
     * To always append to body regardless of dialog context, pass document.body as an HTMLElement.
     * This prop is not reactive, must be set on initial render.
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
     * Additional css classes for the tooltip content element.
     * Can accept all of: String, Object, and Array, i.e. has the
     * same api as Vue's built-in handling of the class attribute.
     */
    contentClass: {
      type: [String, Object, Array],
      default: '',
    },

    /**
     * Additional class name for the anchor wrapper element.
     * Can accept all of: String, Object, and Array, i.e. has the
     * same api as Vue's built-in handling of the class attribute.
     */
    anchorClass: {
      type: [String, Object, Array],
      default: '',
    },

    /**
     * A provided message for the tooltip content
     */
    message: {
      type: String,
      default: '',
    },

    /**
     * Controls whether hover/focus causes the tooltip to appear.
     * Cannot be combined with the open prop. open value will be ignored.
     * by default this is true, if you override with false, the tooltip will never show up.
     */
    enabled: {
      type: Boolean,
      default: true,
    },

    /**
     * Controls whether the tooltip is shown. Leaving this null will have the tooltip trigger on mouseover by default.
     * If you set this value, the default mouseover behavior will be disabled and you can control it as you need.
     * @values null, true, false
     */
    open: {
      type: [Boolean, null],
      default: null,
    },

    /**
     * Whether the tooltip should have a transition effect (fade).
     */
    transition: {
      type: Boolean,
      default: true,
    },

    /**
     * Whether the tooltip waits before showing when the pointer moves over the anchor. Focus is not
     * affected by this prop: any focus that matches `:focus-visible` on the anchor shows the tooltip at
     * once. That is keyboard focus, and also a click into a text input. Focus from a mouse click on a
     * button or link does not show it. The pointer skips the delay while a tooltip it opened waits out
     * its leave delay, and for 300 ms after the pointer moves off one it opened and it closes. A
     * tooltip the pointer reaches while another one waits out its leave delay waits for that one to
     * close, or at most 300 ms, with either value.
     * @values true, false
     */
    delay: {
      type: Boolean,
      default: true,
    },

    /**
     * The enter delay in milliseconds before the tooltip is shown when the pointer moves over the
     * anchor. DtHovercard has a prop with the same name and default. Setting `delay` to false does not
     * wait at all, and keyboard focus shows the tooltip at once, whether `delay` is true or false. A
     * tooltip the pointer reaches while moving along neighbors still skips the delay. Use a number from
     * 0 to 2147483647. Null, NaN, a negative number or a larger one is ignored and the default of 300
     * is used instead.
     * @type number
     * @default 300
     */
    enterDelay: {
      type: Number,
      default: TOOLTIP_DELAY_MS,
      validator: (value) => Number.isFinite(value) && value >= 0 && value <= TOOLTIP_MAX_TIMER_MS,
    },

    /**
     * The leave delay in milliseconds before the tooltip is hidden after the pointer leaves the
     * anchor or the tooltip. It gives the pointer time to cross the gap and rest on the tooltip.
     * Setting `delay` to false does not skip it. Keyboard focus loss and Escape hide the tooltip at once, and
     * a controlled tooltip (`open` set) ignores it. Use a number from 0 to 2147483647. Null, NaN, a
     * negative number or a larger one is ignored and the 100 ms default is used instead.
     * @type number
     * @default 100
     */
    leaveDelay: {
      type: Number,
      default: TOOLTIP_LEAVE_DELAY_MS,
      validator: (value) => Number.isFinite(value) && value >= 0 && value <= TOOLTIP_MAX_TIMER_MS,
    },

    /**
     * Set a custom theme on the tooltip. See https://atomiks.github.io/tippyjs/v6/themes/
     */
    theme: {
      type: String,
      default: null,
    },

    /**
     * External anchor id to use in those cases the anchor can't be provided via the slot.
     * For instance, using the combobox's input as the anchor for the popover.
     * @deprecated Use externalAnchorElement instead for Shadow DOM compatibility.
     */
    externalAnchor: {
      type: String,
      default: null,
    },

    /**
     * External anchor element reference. Use this instead of externalAnchor when
     * the anchor may be inside a Shadow DOM, as querySelector cannot pierce shadow boundaries.
     */
    externalAnchorElement: {
      type: HTML_ELEMENT_TYPE,
      default: null,
    },
  },

  emits: [
    /**
     * Emitted when tooltip is shown or hidden
     *
     * @event shown
     * @type {Boolean}
     */
    'shown',

    /**
     * Sync open value
     *
     * @event update:open
     */
    'update:open',
  ],

  data () {
    return {
      TOOLTIP_KIND_MODIFIERS,
      hasSlotContent,
      tip: null,

      inTimer: null,
      outTimer: null,

      // Follows the OS reduced motion setting, live.
      prefersReducedMotion: false,

      // Set when the pointer reaches the anchor soon after another tooltip closed: it shows with no
      // fade. It still fades out.
      instantShow: false,
      // Whether the pointer, not keyboard focus or the app, opened the tooltip. Only then does
      // leaving it let the next tooltip skip its hover delay.
      openedByPointer: false,

      // Internal state for whether the tooltip is shown. Changing the prop
      // will update this.
      internalShow: false,

      // this is where the placement currently is, this can be different than
      // the placement prop when there is not enough available room for the tip
      // to display and it uses a fallback placement.
      currentPlacement: this.placement,
    };
  },

  computed: {
    // Vue skips the prop validator for null, and setTimeout runs at once for NaN, negative or
    // oversized values, so guard here where the timer is set.
    enterDelayMs () {
      return timerMs(this.enterDelay, TOOLTIP_DELAY_MS);
    },

    leaveDelayMs () {
      return timerMs(this.leaveDelay, TOOLTIP_LEAVE_DELAY_MS);
    },


    tippyArrow () {
      return this.showArrow ? TOOLTIP_ARROW_SVG : false;
    },

    tippyProps () {
      return {
        arrow: this.tippyArrow,
        offset: this.offset,
        delay: this.delay ? this.enterDelayMs : false,
        placement: this.placement,
        sticky: this.sticky,
        theme: this.inverted ? 'inverted' : this.theme,
        animation: this.transition ? 'fade' : false,
        interactive: this.isHoverable,
        duration: this.fadeDuration,
        // onShown only triggers when transition is truthy
        onShown: (tooltipInstance) => this.onShow(tooltipInstance, 'onShown'),
        // onShown will always be called, but it will be called before the animation is complete
        onShow: (tooltipInstance) => this.onShow(tooltipInstance, 'onShow'),
        onHidden: this.onHide,

        popperOptions: getPopperOptions({
          fallbackPlacements: this.fallbackPlacements,
          hasHideModifierEnabled: true,
          onChangePlacement: this.onChangePlacement,
        }),
      };
    },

    // interactive lets the pointer rest on the bubble (tippy turns pointer-events on only while
    // shown). A controlled tooltip ignores pointer leave, so it gains nothing and keeps letting
    // clicks through. The aria option keeps what a non-interactive tippy sets: aria-describedby
    // on the anchor and no aria-expanded.
    isHoverable () {
      return this.open === null;
    },

    // Reduced motion turns the fade off by giving tippy a zero duration. A CSS override would not
    // work: tippy waits for transitionend before it unmounts, and a zero-length transition never fires it.
    fadeDuration () {
      if (this.prefersReducedMotion) return 0;
      return this.instantShow ? [0, TOOLTIP_FADE_MS] : TOOLTIP_FADE_MS;
    },

    hasExternalAnchor () {
      return Boolean(this.externalAnchor || this.externalAnchorElement);
    },

    // The element tippy and the external listeners are on. The anchor computed follows the props,
    // so after a change it no longer names that element.
    boundAnchor () {
      return this.tip?.reference ?? null;
    },

    anchor () {
      if (this.externalAnchorElement) return this.externalAnchorElement;
      return this.externalAnchor ? document.body.querySelector(this.externalAnchor) : getAnchor(this.$refs.anchor);
    },
  },

  watch: {

    tippyProps: 'setProps',

    // tippyProps only tracks the offset/fallbackPlacements array references, so in-place
    // mutations (e.g. offset[1] = 8) need their own deep watchers to trigger setProps.
    // Reference replacements are already handled by the tippyProps watcher above; skip
    // those here (newValue === oldValue only when the array was mutated in place) to
    // avoid calling setProps twice for the same change.
    offset: {
      deep: true,
      handler (newValue, oldValue) {
        if (newValue === oldValue) this.setProps();
      },
    },

    fallbackPlacements: {
      deep: true,
      handler (newValue, oldValue) {
        if (newValue === oldValue) this.setProps();
      },
    },

    open: {
      handler: function (open) {
        if (open !== null && this.enabled) {
          this.internalShow = open;
        }
        this.onControlChange(open);
      },

      immediate: true,
    },

    internalShow (value) {
      if (value && this.showIsBlocked()) return;
      this.watchWhileOpen(value);
      if (!value) {
        this.instantShow = false;
        releaseTooltip(this.closeNow);
      }
      if (!this.tip || !this.anchor) return;

      if (value) {
        this.setProps();
        this.tip.show();
      } else {
        this.tip.hide();
      }
    },

    sticky (sticky) {
      this.tip?.setProps({
        sticky,
      });
    },

    // After the render, so the element a new selector names is in the DOM.
    externalAnchorElement: { handler: 'rebindAnchor', flush: 'post' },
    externalAnchor: { handler: 'rebindAnchor', flush: 'post' },
  },

  async mounted () {
    if (!this.enabled && this.open != null) {
      console.warn('Tooltip: You cannot use both the enabled and open props at the same time.');
      console.warn('The open prop will be ignored.');
    }

    this.initWatchReducedMotion();
    // An external anchor outside the document has nothing to show on; a connected one passed later does.
    const anchorRemoved = this.hasExternalAnchor && !this.anchor?.isConnected;
    this.rememberAnchorProps();
    this.createTip(this.anchor, { showOnCreate: this.internalShow && !anchorRemoved });
    // The open watcher can set internalShow before the internalShow watcher exists.
    this.watchWhileOpen(this.internalShow);
    if (this.hasExternalAnchor) {
      await flushPromises();
      // The tooltip may have been removed during the wait: its listeners would then never be removed.
      if (!this.removed) this.addExternalAnchorEventListeners();
    }
    warnIfUnmounted(returnFirstEl(this.$el), this.$options.name);
  },

  beforeUnmount () {
    this.removed = true;
    endWarmWindow(this.closeNow);
    stopWaiting(this.closeNow);
    releaseTooltip(this.closeNow);
    clearTimeout(this.inTimer);
    this.clearHideTimer();
    this.toggleEscapeListener(false);
    this.stopWatchingReducedMotion?.();
    this.destroyTip();
  },

  methods: {
    getModeReferenceEl () {
      return this.anchor;
    },

    calculateAnchorZindex () {
      // if a modal is currently active render at modal-element z-index, otherwise at tooltip z-index
      if (returnFirstEl(this.$el).getRootNode()
        .querySelector('.d-modal[aria-hidden="false"], .d-modal--transparent[aria-hidden="false"], .d-modal[open], .d-modal--transparent[open]') ||
        // Special case because we don't have any dialtone drawer component yet. Render at 651 when
        // anchor of popover is within a drawer.
        returnFirstEl(this.$el).closest('.d-zi-drawer')) {
        return 651;
      } else {
        return 400;
      }
    },

    hasVisibleFocus () {
      return Boolean(this.anchor?.matches(':focus-visible'));
    },

    // The pointer is moving along the toolbar: another tooltip is waiting out its leave delay, or
    // closed soon ago. The tooltip then skips the hover delay; while another is leaving, it waits for it.
    pointerMovesAlong (e) {
      return e.type !== 'focusin' && (closedRecently() || anotherPointerTooltipIsLeaving(this.closeNow));
    },

    // Keyboard focus shows at once: the delay only filters out a pointer passing over the anchor.
    waitsHoverDelay (e) {
      return this.delay && !this.instantShow && this.inTimer === null && e.type !== 'focusin';
    },

    onEnterAnchor (e) {
      if (!this.enabled) return;
      // Focus that isn't from the keyboard, such as a click or a popover handing focus back, changes
      // nothing: it doesn't keep this one open or cancel a pending show without a fade.
      if (e.type === 'focusin' && !this.hasVisibleFocus()) return;
      this.clearHideTimer();
      markStaying(this.closeNow);
      if (this.internalShow) return;
      this.instantShow = this.pointerMovesAlong(e);
      if (this.waitsHoverDelay(e)) {
        const noneOpenedSince = noneOpenedSinceNow();
        this.inTimer = setTimeout(() => {
          // the tooltip may have been disabled, or another opened, during the wait
          if (this.enabled && noneOpenedSince()) this.triggerShow(e);
        }, this.enterDelayMs);
      } else {
        this.triggerShow(e);
      }
    },

    triggerShow (e) {
      if (e.type === 'focusin') {
        // only show tooltips on visible focus when triggered via focus.
        // when the user is using the mouse they only want tooltips to display
        // on mouseover.
        //
        // Example: anchor of a popover is a button with tooltip.
        // closing it with the mouse would trigger the tooltip to display as
        // the anchor is focused on close. Not what we want.
        if (this.open === null && this.hasVisibleFocus()) {
          this.openedByPointer = false;
          this.internalShow = true;
        }
      } else {
        if (this.open === null) this.showOrWait();
      }
    },

    // While the open tooltip waits out its leave delay, a neighbor with no delay, or one that skipped
    // it, that the pointer reaches waits for it to close instead of closing it, so the pointer can
    // still cross the neighbor to that bubble. It waits at most TOOLTIP_DELAY_MS, on purpose not
    // this tooltip's enterDelay: enterDelay is the wait for a pointer passing over, not this cap. A
    // tooltip that waited out its enter delay has waited long enough, so it opens now.
    showOrWait () {
      const show = () => {
        if (!this.enabled || this.open !== null) return false;
        this.openedByPointer = true;
        this.internalShow = true;
        return true;
      };
      const showWhenFree = () => {
        clearTimeout(this.inTimer);
        this.inTimer = null;
        if (!show()) stopWaiting(this.closeNow);
      };
      // A tooltip with no content never shows, so it must not take the place of a waiting one.
      const empty = this.tip && !this.tooltipHasContent(this.tip);
      if ((this.delay && !this.instantShow) || empty || !waitForSlot(this.closeNow, showWhenFree)) {
        show();
        return;
      }
      clearTimeout(this.inTimer);
      // Another copy of Dialtone on the page can open a tooltip without cancelling this wait.
      const noneOpenedSince = noneOpenedSinceNow();
      this.inTimer = setTimeout(() => {
        this.inTimer = null;
        stopWaiting(this.closeNow);
        if (noneOpenedSince()) show();
      }, TOOLTIP_DELAY_MS);
    },

    onLeaveAnchor (e) {
      if (e.type === 'keydown' && e.code !== EVENT_KEYNAMES.escape) return;
      // same IME exception as the document handler: a composing Escape belongs to the input method
      if (e.type === 'keydown' && (e.isComposing || e.keyCode === 229)) return;

      clearTimeout(this.inTimer);
      this.inTimer = null;
      stopWaiting(this.closeNow);
      // Focus loss and Escape hide at once; only the pointer gets the grace time.
      if (e.type === 'mouseleave') {
        this.scheduleHide();
        return;
      }
      this.triggerHide();
    },

    // On tippy's popper, not the content, so the arrow counts as part of the bubble.
    listenOnBubble (on) {
      const popper = this.tip?.popper;
      if (!popper) return;
      const method = on ? 'addEventListener' : 'removeEventListener';
      popper[method]('mouseenter', this.onEnterContent);
      popper[method]('mouseleave', this.onLeaveContent);
      popper[method]('mousedown', this.onPressContent);
    },

    onEnterContent () {
      this.clearHideTimer();
      markStaying(this.closeNow);
    },

    onLeaveContent (e) {
      // Appended to the anchor's parent, the bubble sits inside the anchor wrapper, so moving back
      // onto the anchor never fires the wrapper's mouseenter. The pointer is still on the anchor
      // and its own mouseleave will start the grace time.
      const to = e?.relatedTarget;
      if (to instanceof Node && (this.anchor?.contains(to) || this.$refs.anchor?.contains(to))) return;
      if (this.internalShow) this.scheduleHide();
    },

    // tippy's box has tabindex="-1": without this a click on the bubble would take focus from the
    // anchor (or an input), hide the tooltip on focusout and drop focus to the body.
    onPressContent (e) {
      e.preventDefault();
    },

    scheduleHide () {
      this.clearHideTimer();
      // No timer for 0, so a test that awaits one mouseleave sees the tooltip hidden.
      if (this.leaveDelayMs === 0) {
        this.hideAfterPointerLeft();
        return;
      }
      markLeaving(this.closeNow, this.openedByPointer);
      this.outTimer = setTimeout(() => {
        this.outTimer = null;
        this.hideAfterPointerLeft();
      }, this.leaveDelayMs);
    },

    // Escape, focus loss and unmount close without this, so they leave the next tooltip's delay alone.
    hideAfterPointerLeft () {
      const wasShowing = this.isShowing();
      this.triggerHide();
      // a controlled tooltip stays open, so the pointer isn't moving along from it
      if (wasShowing && this.open === null && this.openedByPointer) startWarmWindow(this.closeNow);
    },

    clearHideTimer () {
      clearTimeout(this.outTimer);
      this.outTimer = null;
    },

    // Escape and anchor removal matter only while the tooltip is open. A fading box can still be
    // removed along with its anchor, so removal is watched until it is hidden (onHide).
    watchWhileOpen (on) {
      this.toggleEscapeListener(on);
      if (on || !this.tip?.state.isMounted) this.toggleAnchorRemovalWatch(on);
    },

    // Escape closes an open tooltip wherever focus is (WCAG 1.4.13, dismissible). The listener is on
    // the anchor's document in the capture phase, so it runs before element-level handlers. It only
    // marks the key as handled (preventDefault); it does not stop it. Components that check
    // defaultPrevented (DtModal) keep their state on this press. Others still see the key.
    toggleEscapeListener (on) {
      this.stopListeningForEscape?.();
      this.stopListeningForEscape = null;
      if (!on) return;
      const doc = this.anchor?.ownerDocument ?? document;
      const keydown = (e) => this.onDocumentKeydown(e);
      doc.addEventListener('keydown', keydown, true);
      this.stopListeningForEscape = () => doc.removeEventListener('keydown', keydown, true);
    },

    onDocumentKeydown (e) {
      // during IME composition Escape belongs to the input method; WebKit reports it as keyCode 229
      if (e.key !== EVENT_KEYNAMES.escape || e.isComposing || e.keyCode === 229) return;
      // empty content cancels the show but leaves internalShow true; let the key through
      if (!this.tip?.state.isVisible) return;
      // the user dismissed tooltips, so the next one the pointer reaches waits its hover delay again
      endWarmWindow();
      if (this.open === null) {
        this.closeNow();
      } else {
        this.$emit('update:open', false);
        // one Escape per opening: a parent that keeps the tooltip open must not trap later ones
        this.toggleEscapeListener(false);
      }
      e.preventDefault();
    },

    triggerHide () {
      this.clearHideTimer();
      if (this.open === null) this.internalShow = false;
    },

    // The bubble is on screen, not only asked to show: empty content can stop a show.
    isShowing () {
      return Boolean(this.internalShow && this.tip?.state.isVisible);
    },

    // A tooltip handed back stays only if it has content and no other tooltip opened meanwhile. A
    // tooltip mounted open is shown before the content check is installed, so it can be empty here.
    keepOnHandBack () {
      return this.tooltipHasContent(this.tip) &&
        (this.noneOpenedSinceControl?.() ?? true) &&
        claimTooltipIfFree(this.closeNow);
    },

    // The app takes or gives up control. A controlled tooltip is not the one tooltip the user opened.
    onControlChange (open) {
      if (open !== null) {
        // Drop a pending hover show too, so it can't open the tooltip after the app hands it back.
        stopWaiting(this.closeNow);
        clearTimeout(this.inTimer);
        this.inTimer = null;
        // a neighbor the pointer crossed keeps its skipped fade; the app's show fades in as usual
        this.instantShow = false;
        this.openedByPointer = false;
        releaseTooltip(this.closeNow);
        this.noneOpenedSinceControl = noneOpenedSinceNow();
        return;
      }
      if (!this.isShowing()) return;
      if (!this.keepOnHandBack()) this.closeNow();
    },

    // Closes an uncontrolled tooltip and cancels its pending show and hide. Escape uses it, and so
    // does the registry when another tooltip opens; it does not reopen when that one closes.
    closeNow () {
      clearTimeout(this.inTimer);
      this.inTimer = null;
      stopWaiting(this.closeNow);
      cancelHandOff(this.closeNow);
      this.clearHideTimer();
      this.internalShow = false;
    },

    // Same shape as DtMotionText's watcher.
    initWatchReducedMotion () {
      if (typeof window === 'undefined' || !window.matchMedia) return;

      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = (event) => { this.prefersReducedMotion = event.matches; };

      this.prefersReducedMotion = query.matches;
      query.addEventListener?.('change', onChange);
      this.stopWatchingReducedMotion = () => query.removeEventListener?.('change', onChange);
    },

    onChangePlacement (placement) {
      this.currentPlacement = placement;
    },

    onHide () {
      this.toggleAnchorRemovalWatch(false);
      this.tip?.unmount();
      this.$emit('shown', false);
      if (this.open !== null) {
        this.$emit('update:open', false);
      }
    },

    onShow (tooltipInstance, callingMethod) {
      if (!this.tooltipHasContent(tooltipInstance)) {
        return false;
      }
      // One open at a time: a tooltip the user opens closes the others once it is sure to show.
      // Controlled ones stay out.
      if (callingMethod === 'onShow' && this.open === null) claimTooltip(this.closeNow);
      if (this.transition && callingMethod === 'onShow') {
        return;
      }
      this.$emit('shown', true);
      if (this.open !== null) {
        this.$emit('update:open', true);
      }
    },

    resolveAppendTo () {
      // When inside a native <dialog>, append there to stay in the browser's top layer.
      if (this.appendTo === 'body') {
        // querySelector('body') returns null when the anchor is detached or inside a shadow root,
        // and tippy then throws on `parentNode.contains(popper)`, so fall back to document.body.
        return this.anchor?.closest('dialog') ??
          this.anchor?.getRootNode()?.querySelector?.('body') ??
          document.body;
      }
      return this.appendTo;
    },

    setProps () {
      if (!this.tip || !this.tip.setProps || !this.anchor) return;

      if (this.tip && this.tip.setProps) {
        this.tip.setProps({
          ...this.tippyProps,
          // these need to be set here rather than in tippyProps because they are non-reactive
          appendTo: this.resolveAppendTo(),
          zIndex: this.calculateAnchorZindex(),
        });
      }
    },

    onMount () {
      this.setProps();
    },

    tooltipHasContent (tooltipInstance) {
      // don't show tooltip when no content
      if (tooltipInstance.props.content.textContent.trim().length === 0) {
        return false;
      }
      return true;
    },

    // Set initial options here. Reactive options belong in tippyProps, but arrow is duplicated because Tippy
    // renders its default arrow during synchronous showOnCreate mounting. setProps only runs later from
    // onMount, so omitting the initial value would leave the default arrow in the DOM until then.
    initOptions () {
      const template = this.$refs.content;
      return {
        content: template,
        arrow: this.tippyArrow,
        duration: this.fadeDuration,
        interactive: this.isHoverable,
        aria: { content: 'describedby', expanded: false },
        trigger: 'manual',
        hideOnClick: false,
        // disable tooltip from displaying on touch devices
        touch: false,
        onMount: this.onMount,
        showOnCreate: this.internalShow,
        appendTo: this.resolveAppendTo(),
        popperOptions: getPopperOptions({
          hasHideModifierEnabled: true,
        }),
      };
    },

    createTip (anchor = this.anchor, options = {}) {
      if (!anchor) return;
      this.tip = createTippy(anchor, { ...this.initOptions(), ...options });
      this.listenOnBubble(true);
    },

    destroyTip () {
      this.toggleAnchorRemovalWatch(false);
      this.removeExternalAnchorEventListeners();
      this.listenOnBubble(false);
      this.tip?.destroy();
      this.tip = null;
    },

    // The anchor props the tooltip is bound to, so a show can tell they changed before the rebind runs.
    rememberAnchorProps () {
      this.boundAnchorProps = { element: this.externalAnchorElement, selector: this.externalAnchor };
    },

    anchorPropsChanged () {
      const bound = this.boundAnchorProps;
      return Boolean(bound) &&
        (bound.element !== this.externalAnchorElement || bound.selector !== this.externalAnchor);
    },

    // The external anchor props now name another element, or none. The tooltip closes with the old
    // one, and a controlled parent hears update:open false.
    rebindAnchor () {
      const showWaited = this.showWaitsForRebind;
      this.showWaitsForRebind = false;
      this.rememberAnchorProps();
      const anchor = this.hasExternalAnchor ? this.anchor : null;
      if (anchor === this.boundAnchor) {
        if (showWaited) this.showOnNewAnchor();
        return;
      }
      if (this.open === null) this.closeNow();
      this.destroyTip();
      this.createTip(anchor, { showOnCreate: false });
      this.addExternalAnchorEventListeners();
      // Once the parent has had its say: a v-model:open parent has closed it, an open that stays
      // true shows it on the new anchor.
      if (this.internalShow) this.$nextTick(this.showOnNewAnchor);
    },

    // Shown here rather than on create, so the empty-content check runs.
    showOnNewAnchor () {
      if (!this.tip || !this.internalShow || this.isAnchorRemoved()) return;
      this.watchWhileOpen(true);
      this.setProps();
      this.tip.show();
    },

    // A show waits when the anchor props changed in the same update: the rebind after the render
    // shows it on the new anchor. A show still pending when its external anchor left the document
    // has nothing to open on.
    showIsBlocked () {
      if (this.anchorPropsChanged()) {
        this.showWaitsForRebind = true;
        return true;
      }
      if (!this.isAnchorRemoved()) return false;
      this.onAnchorRemoved();
      return true;
    },

    isAnchorRemoved () {
      return this.hasExternalAnchor && this.boundAnchor?.isConnected === false;
    },

    // A controlled tooltip hides and asks its parent to close; while open stays true, a new anchor
    // shows it again.
    onAnchorRemoved () {
      if (this.open === null) this.closeNow();
      else this.tip.hide();
      // A box removed with its anchor never fires transitionend, so finish hiding now. The parent
      // may have unmounted the tooltip while it heard update:open false.
      if (this.tip && !this.tip.popper.isConnected) this.tip.unmount();
    },

    // A removed external anchor never gets mouseleave or focusout, so close when it leaves the
    // document. Only while open. An anchor moved within one task, as in a re-sorted list, is back
    // before the observer runs, so it stays open.
    toggleAnchorRemovalWatch (on) {
      this.anchorObserver?.disconnect();
      this.anchorObserver = null;
      const anchor = this.boundAnchor;
      if (!on || !this.hasExternalAnchor || !anchor?.isConnected) return;
      this.anchorObserver = new MutationObserver(() => {
        if (anchor.isConnected) return;
        this.toggleAnchorRemovalWatch(false);
        this.onAnchorRemoved();
      });
      // A removal shows up only in the records of the root it happens in: watch each shadow root
      // the anchor sits in, and the document.
      const roots = [anchor.ownerDocument];
      for (let root = anchor.getRootNode(); root.host; root = root.host.getRootNode()) roots.push(root);
      roots.forEach(root => this.anchorObserver.observe(root, { childList: true, subtree: true }));
    },

    // Add and remove the same bound methods, so unmounting removes the listeners.
    addExternalAnchorEventListeners () {
      ['focusin', 'mouseenter'].forEach(listener => {
        this.boundAnchor?.addEventListener(listener, this.onEnterAnchor);
      });
      ['focusout', 'mouseleave', 'keydown'].forEach(listener => {
        this.boundAnchor?.addEventListener(listener, this.onLeaveAnchor);
      });
    },

    removeExternalAnchorEventListeners () {
      ['focusin', 'mouseenter'].forEach(listener => {
        this.boundAnchor?.removeEventListener(listener, this.onEnterAnchor);
      });
      ['focusout', 'mouseleave', 'keydown'].forEach(listener => {
        this.boundAnchor?.removeEventListener(listener, this.onLeaveAnchor);
      });
    },
  },
};
</script>
