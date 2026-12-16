<template>
  <dt-button
    :id="`dt-tab-${id}`"
    :class="[
      'd-tablist__item',
      tabClass,
      { 'd-tablist__item--vertical': groupContext.orientation === 'vertical' },
      { 'd-btn--disabled': isDisabled },
      { 'd-tab--is-selected': !groupContext.outlined && groupContext.kind !== 'muted' && isSelected },
      overflowClasses,
    ]"
    :style="overflowStyle"
    :importance="buttonImportance"
    :kind="buttonKind"
    :active="buttonActive"
    :size="buttonSize"
    :disabled="isDisabledLink"
    :role="tabRole"
    :aria-selected="isNavigation ? undefined : `${isSelected}`"
    :aria-controls="isNavigation ? undefined : `dt-panel-${panelId}`"
    :aria-label="resolvedAriaLabel"
    :aria-disabled="isDisabled ? 'true' : undefined"
    :aria-posinset="overflowPosition?.posinset"
    :aria-setsize="overflowPosition?.setsize"
    :label-class="labelClass"
    :block-start-icon-class="blockStartIconClass"
    :block-end-icon-class="blockEndIconClass"
    :leading-class="leadingClass"
    :trailing-class="trailingClass"
    data-qa="dt-tab"
    :tabindex="tabindex"
    v-bind="forwardedAttrs"
    v-on="tabListeners"
  >
    <template
      v-if="$slots.blockStartIcon"
      #blockStartIcon="{ iconSize }"
    >
      <!--
        @slot Icon displayed above the label.
        @binding {string} iconSize Icon size matching the button size.
      -->
      <slot
        name="blockStartIcon"
        :icon-size="iconSize"
      />
    </template>
    <!-- @slot Icon displayed at the start (left in LTR) of the tab -->
    <template
      v-if="$slots.startIcon"
      #startIcon="{ iconSize }"
    >
      <slot
        name="startIcon"
        :icon-size="iconSize"
      />
    </template>
    <!-- @slot @deprecated Use startIcon -->
    <template
      v-else-if="$slots.icon"
      #startIcon="{ iconSize }"
    >
      <slot
        name="icon"
        :icon-size="iconSize"
      />
    </template>
    <!-- @slot Icon displayed at the end (right in LTR) of the tab -->
    <template
      v-if="$slots.endIcon"
      #endIcon="{ iconSize }"
    >
      <slot
        name="endIcon"
        :icon-size="iconSize"
      />
    </template>
    <template
      v-if="$slots.blockEndIcon"
      #blockEndIcon="{ iconSize }"
    >
      <!--
        @slot Icon displayed below the label.
        @binding {string} iconSize Icon size matching the button size.
      -->
      <slot
        name="blockEndIcon"
        :icon-size="iconSize"
      />
    </template>
    <template
      v-if="$slots.leading"
      #leading
    >
      <slot name="leading" />
    </template>
    <template
      v-if="$slots.trailing"
      #trailing
    >
      <slot name="trailing" />
    </template>
    <!-- @slot default slot, defaults contains dt-button -->
    <slot />
  </dt-button>
</template>

<script>
import { warn } from 'vue';
import { DtButton } from '../Button';
import { tabDisabled } from './modules/TabOverflowMenuRow';
import { warnDeprecatedProp } from '@/common/deprecated_prop';

/**
 * Tabs allow users to navigation between grouped content in different views while within the same page context.
 * In a DtTabGroup with `navigation`, a tab is a link: give it `href`, or `to` for Vue Router.
 * @property {String} href attribute
 * @property {String|Object} to attribute
 * @see https://dialtone.dialpad.com/components/tabs.html
 */
export default {
  name: 'DtTab',
  components: {
    DtButton,
  },

  inject: {
    groupContext: { from: 'groupContext' },
    setFocus: { from: 'setFocus' },
    tabRegistry: { from: 'tabRegistry', default: null },
    overflowContext: { from: 'tabOverflowContext', default: null },
    navigationContext: { from: 'tabNavigationContext', default: null },
  },

  inheritAttrs: false,

  props: {
    /**
     * Id of the tab
     */
    id: {
      type: String,
      required: true,
    },

    /**
     * Id of the associated content panel. Required, except in a group with `navigation`, which has no panels.
     */
    panelId: {
      type: String,
      default: undefined,
    },

    /**
     * Accessible name for the tab (aria-label). Visible text comes from the default slot, not this prop.
     * Required for an icon-only tab. With overflow="menu", an icon-only tab's More menu row shows it as its text.
     */
    ariaLabel: {
      type: String,
      default: undefined,
    },

    /**
     * Accessible name for the tab.
     * @deprecated Use ariaLabel (aria-label). Removed in the next major version.
     */
    label: {
      type: String,
      default: '',
    },

    /**
     * Controls the state of the tab
     * @values true, false
     */
    selected: {
      type: Boolean,
      default: false,
    },

    /**
     * If true, disables the tab
     * @values true, false
     */
    disabled: {
      type: Boolean,
      default: false,
    },

    /**
     * Used to customize the tab element
     */
    tabClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Used to customize the label container
     */
    labelClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Custom class for the icon container above the label.
     */
    blockStartIconClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Custom class for the icon container below the label.
     */
    blockEndIconClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Used to customize the leading container
     */
    leadingClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Used to customize the trailing container
     */
    trailingClass: {
      type: [String, Array, Object],
      default: '',
    },
  },

  emits: [
    /**
     * Native button focus in event
     *
     * @event focus
     * @type {FocusEvent}
     */
    'focus',

    /**
     * Native button click event
     *
     * @event click
     * @type {PointerEvent | KeyboardEvent}
     */
    'click',
  ],

  computed: {
    // The More menu row reads this too (TabOverflowMenuRow's tabName).
    resolvedAriaLabel () {
      return this.ariaLabel ?? this.label;
    },

    tabListeners () {
      return {
        click: event => {
          this.$emit('click', event);
        },

        focus: event => {
          this.setFocus(this.id);
          this.$emit('focus', event);
        },
      };
    },

    isDisabled () {
      return this.groupContext.disabled || this.disabled;
    },

    buttonSize () {
      const size = this.groupContext.size;
      return size === 'default' ? undefined : size;
    },

    isNavigation () {
      return Boolean(this.navigationContext?.navigation);
    },

    selectionKey () {
      return this.isNavigation ? this.id : this.panelId;
    },

    isSelected () {
      return this.groupContext.selected === this.selectionKey;
    },

    // In a navigation group a tab is a link, with no role of its own. A role passed down replaces the one DtButton gives
    // a disabled link (an anchor with no href), so that one is passed again.
    tabRole () {
      if (!this.isNavigation) return 'tab';
      return this.isDisabledLink ? 'link' : undefined;
    },

    // A disabled link in a navigation group takes DtButton's disabled link: no destination, so it can't be followed.
    // It keeps its place in the arrow keys, as a disabled tab does. Disabled by its prop or its aria-disabled, as the
    // group reads it in the row and the More menu.
    isDisabledLink () {
      return this.isNavigation && this.hasDestination && tabDisabled(this);
    },

    renderedKey () {
      return `${this.id}|${tabDisabled(this)}`;
    },

    // DtButton's rule: a link with `to` or `href`.
    hasDestination () {
      return Boolean(this.$attrs.to || this.$attrs.href);
    },

    // In a navigation group with no current tab (a route no tab stands for), the group names the tab Tab reaches.
    isFocusTarget () {
      const focusedId = this.groupContext.focusedTabId;
      if (focusedId) return focusedId === this.id;
      return this.isSelected || (this.isNavigation && this.navigationContext.fallbackTabId === this.id);
    },

    // overflow="menu" only: the group decides which tabs are in the row; everything below is unset otherwise.
    inMenuMode () {
      return Boolean(this.overflowContext?.menu);
    },

    isOverflowHidden () {
      return this.inMenuMode && Object.hasOwn(this.overflowContext.hidden, this.id);
    },

    truncatedSize () {
      const truncate = this.inMenuMode && this.overflowContext.truncate;
      return truncate?.id === this.id ? truncate.size : 0;
    },

    overflowClasses () {
      if (!this.inMenuMode) return undefined;
      return {
        'd-tablist__item--overflow-hidden': this.isOverflowHidden,
        'd-tablist__item--overflow-truncated': Boolean(this.truncatedSize),
      };
    },

    overflowStyle () {
      return this.truncatedSize ? { maxInlineSize: `${this.truncatedSize}px` } : undefined;
    },

    // A link takes no set position (aria-posinset isn't allowed on links).
    overflowPosition () {
      return this.inMenuMode && !this.isNavigation && Object.hasOwn(this.overflowContext.positions, this.id)
        ? this.overflowContext.positions[this.id]
        : undefined;
    },

    // In menu mode the group names the one tab Tab reaches, and a hidden tab is never it. Until the group has laid out
    // the row, the usual rule names it (the selected or focused tab).
    tabindex () {
      if (this.inMenuMode && this.overflowContext.tabStopId !== undefined) {
        return this.overflowContext.tabStopId === this.id ? '0' : '-1';
      }
      return this.isFocusTarget ? '0' : '-1';
    },

    // In menu mode the group's tab stop wins over a tabindex passed to the tab, in any spelling. In a navigation group
    // the current tab is marked as the page, unless the tab is given its own aria-current. The key is set on every tab,
    // so it replaces a router link's own aria-current (its exact match): the group decides the current page.
    forwardedAttrs () {
      const attrs = this.inMenuMode
        ? Object.fromEntries(Object.entries(this.$attrs).filter(([key]) => key.toLowerCase() !== 'tabindex'))
        : this.$attrs;
      return this.isNavigation ? { 'aria-current': this.isSelected ? 'page' : undefined, ...attrs } : attrs;
    },

    buttonKind () {
      if (this.groupContext.outlined) {
        return this.groupContext.kind === 'muted' ? 'muted' : 'default';
      }
      if (this.groupContext.kind === 'muted') {
        return 'muted';
      }
      return this.isSelected ? 'default' : 'muted';
    },

    buttonImportance () {
      if (this.groupContext.outlined && this.isSelected) {
        return 'outlined';
      }
      return 'clear';
    },

    buttonActive () {
      if (this.groupContext.outlined) {
        return false;
      }
      if (this.groupContext.kind === 'muted') {
        return this.isSelected;
      }
      return false;
    },
  },

  watch: {
    // Keyboard navigation starts from the remembered tab, so it follows a renamed tab.
    id (newId, oldId) {
      if (this.groupContext.focusedTabId === oldId) {
        this.setFocus(newId);
      }
    },

    panelId: 'warnMissingPanelId',

    // The group reads its tabs' ids and disabled states from what rendered (a navigation group's Tab stop). A wrapper in
    // the tabs slot can change them without the group re-rendering, so the tab says so once it has rendered.
    renderedKey: {
      flush: 'post',
      handler () {
        this.tabRegistry?.changed?.();
      },
    },
  },

  created () {
    warnDeprecatedProp('DtTab', this.$.vnode.props, 'label', 'ariaLabel');
    this.warnMissingPanelId();
  },

  mounted () {
    if (this.selected) {
      this.groupContext.selected = this.selectionKey;
    }
    this.tabRegistry?.register(this);
  },

  beforeUnmount () {
    if (this.groupContext.focusedTabId === this.id) {
      this.setFocus(null);
    }
    // Leaving, through a transition or not: the group's Tab stop moves off it now (a navigation group's fallback).
    this.leaving = true;
    // Vue stops patching a tab once it starts to leave, so a navigation tab drops its own Tab stop here: otherwise a
    // tab leaving through a transition stays a second Tab stop until the leave ends. A link whose root renders nothing
    // has no element to change.
    if (this.isNavigation && this.$el.nodeType === Node.ELEMENT_NODE) {
      this.$el.setAttribute('tabindex', '-1');
    }
  },

  // After unmount, not before: a tab leaving through a transition is still in the tablist until it ends.
  unmounted () {
    this.tabRegistry?.unregister(this);
  },

  methods: {
    // As Vue's required-prop check did before navigation made panelId optional: unset or null, at creation or later.
    warnMissingPanelId () {
      if (process.env.NODE_ENV !== 'production' && this.panelId == null && !this.isNavigation) {
        warn('DtTab: panelId is required, except in a DtTabGroup with navigation.');
      }
    },
  },
};
</script>
