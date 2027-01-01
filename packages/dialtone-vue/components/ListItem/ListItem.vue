<template>
  <component
    :is="linkWrapper"
    v-bind="linkWrapperProps"
  >
    <template #default="routerLink">
      <component
        :is="rowTag"
        :id="id"
        :class="[
          'd-list-item',
          {
            'd-list-item--focusable': isFocusable,
            'd-list-item--highlighted': isHighlighted,
            'd-list-item--static': !isHoverable,
            'd-list-item--disabled': disabled,
            'd-list-item--link': isLink,
          },
          routerLinkClasses(routerLink),
        ]"
        :tabindex="rowTabindex"
        :role="rowRole"
        :aria-selected="ariaSelected"
        :aria-checked="isCheckable ? Boolean(selected) : undefined"
        :aria-disabled="disabled ? 'true' : undefined"
        :aria-current="ariaCurrent(routerLink)"
        v-bind="{ ...linkAttrs(routerLink), ...$attrs }"
        @click="onClick($event, routerLink.navigate)"
        @keydown="onKeydown"
        v-on="pointerListeners"
      >
        <dt-item-layout
          v-if="isDefaultType"
          unstyled
          :class="['d-list-item__wrapper', wrapperClass]"
          start-class="d-list-item__left"
          content-class="d-list-item__content"
          title-class="d-list-item__title"
          subtitle-class="d-list-item__subtitle"
          block-end-class="d-list-item__bottom"
          end-class="d-list-item__right"
          selected-class="d-list-item__selected"
          data-qa="dt-list-item-wrapper"
        >
          <template
            v-for="(_, slotName) in $slots"
            #[slotName]
          >
            <!--
              @slot named slots for custom list items
              @forwardsTo DtItemLayout
              @forwardedNote Only with the default type.
            -->
            <slot :name="slotName" />
          </template>
          <template
            v-if="selected"
            #selected
          >
            <dt-icon-check size="200" />
          </template>
        </dt-item-layout>
        <!-- @slot slot for the main content -->
        <slot v-else />
      </component>
    </template>
  </component>
</template>

<script>
import {
  LIST_ITEM_CHECKABLE_ROLES,
  LIST_ITEM_ROLES,
  LIST_ITEM_TYPES,
  LIST_ITEM_NAVIGATION_TYPES,
} from './ListItemConstants';
import { getCurrentInstance, resolveDynamicComponent, unref, warn } from 'vue';
import utils from '@/common/utils';
import { DtIconCheck } from '@dialpad/dialtone-icons/vue';
import { DtItemLayout } from '@/components/ItemLayout';

// Renders its default slot without adding an element, so rows without `to` share the template
// that `to` rows render inside RouterLink's custom slot. The empty object stands in for its slot props.
const NoLinkWrapper = (_, { slots }) => {
  const children = slots.default({});
  return children.length === 1 ? children[0] : children;
};

// Elements the browser activates or types into on Enter.
const OWN_ENTER_SELECTOR =
  'a[href], button, summary, input, select, textarea, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"])';

/**
 * A list item is an element that can be used to represent individual items in a list.
 * @see https://dialtone.dialpad.com/components/list_item.html
 */
export default {
  name: 'DtListItem',

  components: {
    DtItemLayout,
    DtIconCheck,
  },

  /**
   * Value provided from keyboard_list_navigation.js using id prop.
   */
  inject: {
    highlightId: { default: null },
  },

  // Attributes go on the row element, not on the RouterLink wrapper.
  inheritAttrs: false,

  props: {
    /**
     * Id for the item.
     */
    id: {
      type: String,
      default () { return utils.getUniqueString(); },
    },

    /**
     * Contextual role: listitem for ordinary lists, menuitem for menu actions,
     * menuitemradio to pick one choice in a menu, menuitemcheckbox to turn several choices on and
     * off, option for listboxes. selected never changes the role automatically.
     * @values listitem, menuitem, option, menuitemradio, menuitemcheckbox
     */
    role: {
      type: String,
      default: 'listitem',
      validator: (role) => LIST_ITEM_ROLES.includes(role),
    },

    /**
     * HTML element type (tag name) of the content wrapper element.
     * Ignored when `href` or `to` is set: the row renders a link.
     */
    elementType: {
      type: String,
      default: 'li',
    },

    /**
     * Renders the row as an `<a>` with this URL, for standard browser navigation.
     * A link row with the default `listitem` role renders no role, keeping the link role;
     * in an ordinary list, put it inside an `li`. Don't put interactive content inside a link row.
     * Not supported in DtCombobox, whose `option` rows are chosen from the input.
     */
    href: {
      type: String,
      default: null,
    },

    /**
     * vue-router `to` prop. Renders the row as a router link for client-side navigation.
     * Takes precedence over `href`. Without vue-router installed, the row renders an `<a>`
     * without a destination and warns in development.
     * @see https://router.vuejs.org/api/interfaces/RouterLinkProps.html#to
     */
    to: {
      type: [String, Object],
      default: null,
    },

    /**
     * HTML anchor target attribute. Only applied when using the `href` prop.
     * @values _self, _blank, _parent, _top
     */
    target: {
      type: String,
      default: null,
    },

    /**
     * HTML anchor rel attribute. Only applied when using the `href` prop.
     */
    rel: {
      type: String,
      default: null,
    },

    /**
     * vue-router `replace` prop. When true, navigation doesn't leave a history entry.
     * Only applied when using the `to` prop.
     * @values true, false
     */
    replace: {
      type: Boolean,
      default: false,
    },

    /**
     * The type of child list item to use.
     * @values default, custom
     * @default 'default'
     */
    type: {
      type: String,
      default: LIST_ITEM_TYPES.DEFAULT,
      validator: (t) => Object.values(LIST_ITEM_TYPES).includes(t),
    },

    /**
     * The type of navigation that this component should support.
     * - "arrow-keys" for items that are navigated with UP/DOWN keys.
     * - "tab" for items that are navigated using the TAB key.
     * - "none" for static items that are not interactive.
     * @values arrow-keys, tab, none
     * @default 'none'
     */
    navigationType: {
      type: String,
      default: LIST_ITEM_NAVIGATION_TYPES.NONE,
      validator: (t) => Object.values(LIST_ITEM_NAVIGATION_TYPES).includes(t),
    },

    /**
     * Shows a selected checkmark. For menuitemradio and menuitemcheckbox, also sets aria-checked
     * independently of highlight. The row never changes it: update it from click.
     */
    selected: {
      type: Boolean,
      default: false,
    },

    /**
     * Marks the item unavailable. Sets aria-disabled="true" and the disabled style, and stops
     * the item from emitting click for pointer, Enter or Space activation. The item stays
     * focusable and reachable by keyboard navigation, and still emits keydown, mousemove and
     * mouseleave. Only the item's own activation is gated: a parent that selects by
     * highlighted index, such as Combobox on Enter, must check availability itself.
     * Don't also set an aria-disabled attribute: it overrides the announced state, while this prop
     * still controls the style and activation.
     * A disabled link row renders without its destination (`href`, `target` and `rel`), so no
     * mouse button opens it.
     */
    disabled: {
      type: Boolean,
      default: false,
    },

    /**
     * Additional Classes to apply to the wrapper element,
     * note: it only applies on "default" type
     * Can accept all of: String, Object, and Array, i.e. has the
     * same api as Vue's built-in handling of the class attribute.
     */
    wrapperClass: {
      type: [String, Object, Array],
      default: '',
    },
  },

  emits: [
    /**
     * Native click event
     *
     * @event click
     * @type {PointerEvent | KeyboardEvent}
     */
    'click',

    /**
     * Key down event
     *
     * @event keydown
     * @type {KeyboardEvent}
     */
    'keydown',

    /**
     * Native mouse move event
     *
     * @event mousemove
     * @type {MouseEvent}
     */
    'mousemove',

    /**
     * Native mouse leave event
     *
     * @event mouseleave
     * @type {MouseEvent}
     */
    'mouseleave',
  ],

  data () {
    return {
      injected: false,
      mouseHighlighted: false,
    };
  },

  computed: {
    isCheckable () {
      return LIST_ITEM_CHECKABLE_ROLES.includes(this.role);
    },

    // Highlight is a listbox option's selection; menuitem rows don't support aria-selected.
    ariaSelected () {
      return this.role === 'option' ? this.isHighlighted : undefined;
    },

    isDefaultType () {
      return this.type === LIST_ITEM_TYPES.DEFAULT;
    },

    // An empty href is a valid URL (the current page).
    isLink () {
      return Boolean(this.to) || this.href !== null;
    },

    // A link row with the default role, outside a widget: it keeps the link's own semantics.
    isStandaloneLink () {
      return this.isLink && this.role === 'listitem';
    },

    isRouterLinkRow () {
      return Boolean(this.to) && typeof this.routerLinkComponent !== 'string';
    },

    // Pointer-only: keyboard highlight comes from the injected highlightId, not from these events.
    pointerListeners () {
      return {
        mousemove: this.onMouseHover,
        mouseleave: this.onMouseLeave,
        // Only a disabled link row carries the guard: Vue skips a consumer listener attached in the
        // millisecond of an event that another listener on the row saw first.
        ...(this.disabled && this.isLink && { auxclickCapture: this.onAuxclickCapture }),
      };
    },

    // A `to` row renders inside RouterLink's custom slot, so the row element stays the same node
    // when `disabled` changes; other rows render inside a wrapper that adds no element.
    linkWrapper () {
      return this.isRouterLinkRow ? this.routerLinkComponent : NoLinkWrapper;
    },

    linkWrapperProps () {
      return this.isRouterLinkRow ? { to: this.to, replace: this.replace, custom: true } : {};
    },

    rowTag () {
      return this.isLink ? 'a' : this.elementType;
    },

    // The listitem role would replace a link's own role. A disabled link has no href, so it
    // states the role itself.
    rowRole () {
      if (!this.isStandaloneLink) return this.role;
      return this.disabled ? 'link' : undefined;
    },

    // A static standalone link keeps the browser's own tab stop. Every other row stays focusable
    // by script, so a row keeps focus when it becomes disabled and its href goes away.
    rowTabindex () {
      if (this.isFocusable) return 0;
      return this.isStandaloneLink && !this.isHoverable && !this.disabled ? undefined : -1;
    },

    /**
     * For keyboard navigation, whether this item is currently highlighted.
     * An injected highlightId will override the default mouseover highlight.
     */
    isHighlighted () {
      if (this.isHoverable) {
        return this.highlightId && this.highlightId() ? this.id === this.highlightId() : this.mouseHighlighted;
      }
      return false;
    },

    isFocusable () {
      // Navigation type has to be set to "tab".
      return this.navigationType === LIST_ITEM_NAVIGATION_TYPES.TAB;
    },

    /**
     * Whether to apply hover styles.
     */
    isHoverable () {
      return this.navigationType !== LIST_ITEM_NAVIGATION_TYPES.NONE;
    },
  },

  created () {
    // Resolved once, without Vue's missing-component warning: the name comes back as a string when
    // vue-router isn't installed, and the development-only watcher below reports that.
    this.routerLinkComponent = resolveDynamicComponent('RouterLink');
    // From the app's globals: reading this.$router with no router installed would warn in development.
    this.routerOptions = getCurrentInstance()?.appContext.config.globalProperties.$router?.options ?? {};
    if (process.env.NODE_ENV !== 'production') {
      let warned = false;
      this.$watch('to', to => {
        if (warned || !to || this.isRouterLinkRow) return;
        warn('DtListItem: "to" requires vue-router. The row renders without a destination.');
        warned = true;
      }, { immediate: true });
    }
  },

  methods: {
    // A disabled row has no destination. Capture runs before a consumer's auxclick listener on the row.
    onAuxclickCapture (event) {
      event.preventDefault();
      event.stopImmediatePropagation();
    },

    onKeydown (event) {
      // The keypad's Enter has its own code. A button, link, field or media player keeps its own Enter, the row itself
      // included; a link row is handled below. Inside a combobox, the combobox handles it.
      const row = event.currentTarget;
      const control = event.target.closest(OWN_ENTER_SELECTOR);
      const isLinkRow = control === row && row.tagName === 'A';
      const isRowEnter = event.key === 'Enter' && !row.closest('[data-dt-combobox-root]') &&
        (isLinkRow || !row.contains(control));
      const code = isRowEnter ? 'enter' : event.code.toLowerCase();
      // The browser turns Enter on a link into a click, which emits; emitting here too would double it.
      const isNativeLinkEnter = code === 'enter' && this.isNativeLinkActivation(event);
      if (['enter', 'space'].includes(code) && !isNativeLinkEnter) {
        if (this.isCheckable) event.preventDefault();
        // A held key would flip a checkbox row on every repeat.
        if (!(this.role === 'menuitemcheckbox' && event.repeat)) this.onClick(event);
      }
      this.$emit('keydown', event);
      // The row's own keydown listener canceled Enter, so the browser won't click: emit it here.
      if (isNativeLinkEnter && event.defaultPrevented) this.onClick(event);
    },

    // Only the anchor itself, with a destination, activates natively.
    isNativeLinkActivation (event) {
      const row = event.currentTarget;
      return event.target === row && !event.defaultPrevented &&
        row.tagName === 'A' && row.hasAttribute('href');
    },

    // RouterLink's slot values are plain; a test stub such as Vue Test Utils' RouterLinkStub passes refs
    // and may run without a router, so each read goes through unref.
    linkAttrs (routerLink) {
      if (!this.isLink || this.disabled) return {};
      if (this.to) return { href: unref(routerLink.href) };
      return { href: this.href, target: this.target, rel: this.rel };
    },

    ariaCurrent (routerLink) {
      return unref(routerLink.isExactActive) ? 'page' : undefined;
    },

    routerLinkClasses (routerLink) {
      if (!this.isRouterLinkRow) return {};
      const options = this.routerOptions;
      return {
        // RouterLink's own fallback: an empty class option turns that class off.
        [options.linkActiveClass ?? 'router-link-active']: unref(routerLink.isActive),
        [options.linkExactActiveClass ?? 'router-link-exact-active']: unref(routerLink.isExactActive),
      };
    },

    // Keyboard activation passes no navigate: only the anchor's own click navigates a `to` row.
    onClick (e, navigate) {
      if (this.disabled) {
        // Also cancel the native default, such as navigation when element-type is "a".
        e.preventDefault();
        return;
      }
      this.$emit('click', e);
      // RouterLink's navigate skips modified clicks, other buttons and canceled events.
      navigate?.(e);
    },

    onMouseHover (event) {
      this.mouseHighlighted = true;
      this.$emit('mousemove', event);
    },

    onMouseLeave (event) {
      this.mouseHighlighted = false;
      this.$emit('mouseleave', event);
    },
  },
};
</script>
