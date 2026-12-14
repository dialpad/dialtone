<template>
  <component
    :is="as"
    data-qa="dt-stack"
    :class="[
      'd-stack',
      { 'd-stack--wrap': wrap },
      defaultDirection,
      defaultGap,
      defaultAlign,
      defaultJustify,
      defaultAlignSelf,
      stackResponsive,
    ]"
  >
    <!-- @slot Slot for main content -->
    <slot />
  </component>
</template>

<script>
import { DT_STACK_DIRECTION, DT_STACK_GAP, DT_STACK_RESPONSIVE_BREAKPOINTS, DT_STACK_ALIGN, DT_STACK_JUSTIFY } from './StackConstants';
import { directionValidator, gapValidator, alignValidator, alignSelfValidator, justifyValidator } from './Validators';
import { getDefaultDirectionClass, getResponsiveClasses, getDefaultGapClass, getDefaultAlignClass, getDefaultAlignSelfClass, getDefaultJustifyClass } from './Utils';

export default {
  name: 'DtStack',

  props: {
    /**
     * Set this prop to the direction to stack the items.
     * You can override the default direction with 'default' key.
     * All the undefined breakpoints will have 'default' value.
     * By default, for the column direction it will have `justify-content: flex-start`
     * and for the row direction `align-items: center`. This can be overridden
     * using the `align` and `justify` props.
     *
     * @values column, row, row-reverse, column-reverse
     */
    direction: {
      type: [String, Object],
      default: 'column',
      validator: (direction) => directionValidator(direction),
    },

    /**
     * Set this prop to render stack as a specific HTML element.
     */
    as: {
      type: String,
      default: 'div',
    },

    /**
     * Allow items to wrap onto additional lines when they exceed the available space.
     */
    wrap: {
      type: Boolean,
      default: false,
    },

    /**
     * The gap property controls the spacing between items in the stack.
     * The gap can be set to a string, or object with breakpoints.
     * All the undefined breakpoints will have the 'default' value.
     * You can override the default gap with 'default' key.
     * In case of string, it will be applied to all the breakpoints.
     * @values 0, 1, 25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 450, 500, 525, 550, 600, 650, 700, 750, 800
     */
    gap: {
      type: [String, Object],
      default: '0',
      validator: (gap) => gapValidator(gap),
    },

    /**
     * The align property controls the alignment of items along the cross axis.
     * The align can be set to a string, or object with breakpoints.
     * All the undefined breakpoints will have the 'default' value.
     * You can override the default align with 'default' key.
     * In case of string, it will be applied to all the breakpoints.
     * If not specified, alignment uses CSS defaults: stretch for column direction,
     * center for row/row-reverse directions (set by CSS).
     * @values start, center, end, stretch, baseline
     */
    align: {
      type: [String, Object],
      validator: (align) => alignValidator(align),
    },

    /**
     * The alignSelf property places the stack itself along the cross axis of its flex parent
     * (`align-self`). It does not change how the stack aligns its own children; use `align` for that.
     * The alignSelf can be set to a string, or object with breakpoints.
     * You can set the base value with 'default' key.
     * Each breakpoint value stays active until a later breakpoint value overrides it,
     * so an undefined breakpoint keeps the previous value instead of resetting to 'default'.
     * Use `auto` to reset.
     * In case of string, it will be applied to all the breakpoints.
     * If not specified, the parent's `align-items` applies.
     * @values start, center, end, stretch, baseline, auto
     */
    alignSelf: {
      type: [String, Object],
      validator: (alignSelf) => alignSelfValidator(alignSelf),
    },

    /**
     * The justify property controls the justification of items along the main axis.
     * The justify can be set to a string, or object with breakpoints.
     * All the undefined breakpoints will have the 'default' value.
     * You can override the default justify with 'default' key.
     * In case of string, it will be applied to all the breakpoints.
     * The around, between, and evenly values are deprecated and will ideally be removed in the next major version.
     * Please use space-around, space-between, and space-evenly instead.
     * @values start, center, end, space-around, space-between, space-evenly, around, between, evenly
     * @deprecatedValue around use space-around
     * @deprecatedValue between use space-between
     * @deprecatedValue evenly use space-evenly
     */
    justify: {
      type: [String, Object],
      default: 'start',
      validator: (justify) => justifyValidator(justify),
    },
  },

  data () {
    return {
      DT_STACK_DIRECTION,
      DT_STACK_GAP,
      DT_STACK_RESPONSIVE_BREAKPOINTS,
      DT_STACK_ALIGN,
      DT_STACK_JUSTIFY,
    };
  },

  computed: {
    defaultGap () {
      return getDefaultGapClass(this.gap);
    },

    defaultDirection () {
      return getDefaultDirectionClass(this.direction);
    },

    defaultAlign () {
      return getDefaultAlignClass(this.align);
    },

    defaultJustify () {
      return getDefaultJustifyClass(this.justify);
    },

    defaultAlignSelf () {
      return getDefaultAlignSelfClass(this.alignSelf);
    },

    stackResponsive () {
      return getResponsiveClasses(this.direction, this.gap, this.align, this.justify, this.alignSelf);
    },
  },
};
</script>
