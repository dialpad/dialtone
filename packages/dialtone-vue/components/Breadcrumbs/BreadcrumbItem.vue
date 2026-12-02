<template>
  <li
    data-qa="dt-breadcrumb-item"
    :class="[
      'd-breadcrumbs__item',
      { [BREADCRUMB_ITEM_SELECTED_MODIFIER]: selected },
      $attrs.class,
    ]"
    :style="$attrs.style"
  >
    <dt-link
      :tone="linkTone"
      :inverted="linkInverted"
      :aria-current="ariaCurrent"
      :underline="false"
      data-qa="breadcrumb-item"
      v-bind="removeClassStyleAttrs($attrs)"
      :class="['d-breadcrumbs__link']"
    >
      <!-- @slot default slot for breadcrumb item's label -->
      <slot>
        {{ label }}
      </slot>
    </dt-link>
  </li>
</template>

<script>
import { BREADCRUMB_ITEM_SELECTED_MODIFIER } from './BreadcrumbsConstants';
import { removeClassStyleAttrs } from '@/common/utils';
import { DtLink, MUTED } from '@/components/Link';

/**
 * A breadcrumb item renders a DtLink inside a list item. Navigation attributes are forwarded to
 * DtLink: `href` for native URLs, or `to` (path string or route location object) with optional
 * `replace` for Vue Router. `to` requires Vue Router in the host app; use `href` otherwise.
 * When `to` is truthy it takes precedence over `href`. `@click.prevent` does not cancel `to`
 * navigation; use `@click.capture.prevent` or a router navigation guard.
 * @property {String} href attribute
 * @property {String|Object} to attribute
 * @property {Boolean} replace attribute
 * @see https://dialtone.dialpad.com/components/breadcrumbs.html
 */
export default {
  name: 'DtBreadcrumbItem',

  components: {
    DtLink,
  },

  inheritAttrs: false,

  props: {
    /**
     * @deprecated Use v-dt-mode instead.
     * Passed through to link. If true, applies inverted styles to the link.
     * @deprecated Use v-dt-mode directive instead.
     */
    inverted: {
      type: Boolean,
      default: false,
    },

    /**
     * Applies selected styles to the breadcrumb
     */
    selected: {
      type: Boolean,
      default: false,
    },

    /**
     * Describes the breadcrumb. Overridden by default slot
     */
    label: {
      type: String,
      default: '',
    },
  },

  data () {
    return {
      BREADCRUMB_ITEM_SELECTED_MODIFIER,

    };
  },

  computed: {
    linkTone () {
      return this.inverted ? '' : MUTED;
    },

    linkInverted () {
      return !!this.inverted;
    },

    ariaCurrent () {
      return this.selected ? 'location' : undefined;
    },
  },

  methods: {
    removeClassStyleAttrs,
  },
};
</script>
