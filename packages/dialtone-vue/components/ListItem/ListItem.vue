<template>
  <component
    :is="elementType"
    :id="id"
    :class="[
      'd-list-item',
      {
        'd-list-item--focusable': isFocusable,
        'd-list-item--highlighted': isHighlighted,
        'd-list-item--static': !isHoverable,
        'd-list-item--disabled': disabled,
      }]"
    :tabindex="isFocusable ? 0 : -1"
    :role="role"
    :aria-selected="ariaSelected"
    :aria-checked="isMenuItemRadio ? selected : undefined"
    :aria-disabled="disabled ? 'true' : undefined"
    v-on="listItemListeners"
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
        <!-- @slot named slots for custom list items -->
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

<script>
import {
  LIST_ITEM_ROLES,
  LIST_ITEM_TYPES,
  LIST_ITEM_NAVIGATION_TYPES,
} from './ListItemConstants';
import utils from '@/common/utils';
import { DtIconCheck } from '@dialpad/dialtone-icons/vue';
import { DtItemLayout } from '@/components/ItemLayout';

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
     * menuitemradio for persistent mutually exclusive menu choices, option for listboxes.
     * selected never changes the role automatically.
     * @values listitem, menuitem, option, menuitemradio
     */
    role: {
      type: String,
      default: 'listitem',
      validator: (role) => LIST_ITEM_ROLES.includes(role),
    },

    /**
     * HTML element type (tag name) of the content wrapper element.
     */
    elementType: {
      type: String,
      default: 'li',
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
     * Shows a selected checkmark. For menuitemradio, also sets aria-checked independently of highlight.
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
    isMenuItemRadio () {
      return this.role === 'menuitemradio';
    },

    ariaSelected () {
      return this.role === 'listitem' || this.isMenuItemRadio ? undefined : this.isHighlighted;
    },

    isDefaultType () {
      return this.type === LIST_ITEM_TYPES.DEFAULT;
    },

    listItemListeners () {
      return {
        click: event => {
          this.onClick(event);
        },

        keydown: event => {
          if (['enter', 'space'].includes(event.code.toLowerCase())) {
            if (this.isMenuItemRadio) event.preventDefault();
            this.onClick(event);
          }
          this.$emit('keydown', event);
        },

        mousemove: event => {
          this.onMouseHover(event);
          this.$emit('mousemove', event);
        },

        mouseleave: event => {
          this.onMouseLeave(event);
          this.$emit('mouseleave', event);
        },
      };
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

  methods: {
    onClick (e) {
      if (this.disabled) {
        // Also cancel the native default, such as navigation when element-type is "a".
        e.preventDefault();
        return;
      }
      this.$emit('click', e);
    },

    onMouseHover () {
      this.mouseHighlighted = true;
    },

    onMouseLeave () {
      this.mouseHighlighted = false;
    },
  },
};
</script>
