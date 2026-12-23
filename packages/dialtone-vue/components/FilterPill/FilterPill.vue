<template>
  <div
    :class="[
      'd-filter-pill',
      { 'd-filter-pill--read-only': readOnly },
    ]"
    v-bind="legacyRootAttrs()"
    data-qa="dt-filter-pill"
  >
    <component
      :is="overlayComponent"
      ref="overlay"
      :open="isOpen"
      v-bind="overlayProps"
      :aria-label="controlledAtBirth && !$slots.content ? label : undefined"
      :content-mode="contentMode"
      @update:open="onOverlayTerminalOpen"
      @opened="onOverlayOpened"
      @keydown="onOverlayKeydown"
    >
      <template #anchor="slotData">
        <dt-button
          ref="primaryButton"
          v-dt-tooltip="resolvedStartTooltipText"
          v-bind="anchorAttributes(slotData)"
          :active="isActive"
          :aria-disabled="readOnly || undefined"
          :class="[
            'd-filter-pill__primary',
            {
              'd-filter-pill--selected': isActive,
            },
          ]"
          :disabled="disabled"
          :kind="buttonKind"
          :size="size"
          data-qa="dt-filter-pill__button"
          importance="outlined"
          @click="openPopover"
          @keydown.up.down.prevent="onAnchorArrow"
        >
          <template
            v-if="$slots.startIcon"
            #startIcon="{ iconSize }"
          >
            <!-- @slot Icon displayed before the label -->
            <slot
              name="startIcon"
              :icon-size="iconSize"
            />
          </template>
          <span
            :class="['d-filter-pill__label', labelClass]"
            data-qa="dt-filter-pill__label"
          >
            <!--
              @slot Customize the anchor label. Legacy and controlled bindings are conditional on options.
              @binding {string} label Dimension label.
              @binding {Array} filters Legacy filter records only.
              @binding {Array} activeFilters Legacy selected names only.
              @binding {string} activeFilterList Legacy first selection or All only.
              @binding {string} activeFilterOverflow Legacy overflow only.
              @binding {string | null | Array} selected Controlled committed snapshot only.
              @binding {Array} selectedOptions Controlled resolved option records only.
              @binding {string} displayLabel Controlled display summary only.
              @binding {boolean} isActive Controlled active state only.
            -->
            <slot
              v-if="controlledAtBirth"
              v-bind="controlledAnchorBindings"
            >
              <span
                class="sr-only"
                data-qa="dt-filter-pill__accessible-label"
              >{{ controlledAccessibleLabel }}</span>
              <span
                v-if="controlledDropdown || !isActive || label"
                class="d-filter-pill__label-start"
                data-qa="dt-filter-pill__label-start"
                aria-hidden="true"
              >{{ controlledDropdown || !isActive ? controlledDisplayLabel : label }}</span>
              <span
                v-if="!controlledDropdown && isActive"
                :class="[
                  'd-filter-pill__label-end',
                  { 'd-filter-pill__label-end--standalone': !label },
                ]"
                data-qa="dt-filter-pill__label-end"
                aria-hidden="true"
              >{{ controlledDisplayLabel }}</span>
              <span
                v-if="controlledOverflow"
                class="d-filter-pill__label-end-overflow"
                data-qa="dt-filter-pill__overflow"
                :title="activeFilterOverflowTitle"
              >{{ controlledOverflow }}</span>
              <span
                v-if="hasSlotContent($slots.anchorEnd, controlledAnchorBindings)"
                :class="['d-filter-pill__anchor-end', anchorEndClass]"
                data-qa="dt-filter-pill__anchor-end"
              >
                <!--
                  @slot Noninteractive controlled trailing anchor content, retaining the built-in label.
                  @binding {string} label Dimension label.
                  @binding {string} displayLabel Committed display summary.
                  @binding {string | null | Array} selected Committed selection snapshot.
                  @binding {Array} selectedOptions Resolved committed option records.
                  @binding {boolean} isActive Whether committed selection filters results.
                -->
                <slot
                  name="anchorEnd"
                  v-bind="controlledAnchorBindings"
                />
              </span>
            </slot>
            <!--
              @slot Customize the anchor label. Legacy and controlled bindings are conditional on options.
              @binding {string} label Dimension label.
              @binding {Array} filters Legacy filter records only.
              @binding {Array} activeFilters Legacy selected names only.
              @binding {string} activeFilterList Legacy first selection or All only.
              @binding {string} activeFilterOverflow Legacy overflow only.
              @binding {string | null | Array} selected Controlled committed snapshot only.
              @binding {Array} selectedOptions Controlled resolved option records only.
              @binding {string} displayLabel Controlled display summary only.
              @binding {boolean} isActive Controlled active state only.
            -->
            <slot
              v-else
              :label="label"
              :filters="filters"
              :active-filters="activeFilters"
              :active-filter-list="activeFilterList"
              :active-filter-overflow="activeFilterOverflow"
            >
              <span
                class="d-filter-pill__label-start"
                :title="label"
                v-text="label"
              />
              <span
                v-if="activeFilterList"
                class="d-filter-pill__label-end"
                :title="activeFilterLabel"
                v-text="activeFilterLabel"
              />
              <span
                v-if="activeFilterOverflow"
                class="d-filter-pill__label-end-overflow"
                :title="activeFilterOverflowTitle"
                v-text="activeFilterOverflow"
              />
            </slot>
          </span>
          <template
            v-if="!readOnly"
            #endIcon="{ iconSize }"
          >
            <dt-icon-chevron-down
              :size="iconSize"
              class="d-filter-pill__icon"
              data-qa="dt-filter-pill__icon"
            />
          </template>
        </dt-button>
      </template>
      <template
        v-if="!overlayUseDropdown"
        #content="{ close }"
      >
        <!--
          @slot Override overlay content. Bindings are conditional on the selection contract.
          @binding {Function} close Dismiss without applying.
          @binding {Function} apply Legacy popovers; controlled Promise callback (no-op outside open deferred popovers).
          @binding {Function} cancel Discard pending state and dismiss; legacy popovers or either controlled pattern.
          @binding {Array | null} pendingFilters Legacy popover draft records only.
          @binding {string | null | Array} selected Controlled committed snapshot only.
          @binding {Array | null} pendingSelected Controlled open deferred draft snapshot only.
          @binding {Function} setSelected Controlled explicit selection action only.
        -->
        <slot
          v-if="controlledAtBirth"
          name="content"
          v-bind="controlledContentBindings"
        >
          <dt-checkbox-group
            :model-value="checkboxRenderValues"
            :aria-label="label"
            :name="label || 'filter-pill'"
            :disabled="!controlledCanSelect"
          >
            <dt-checkbox
              v-for="option in controlledState.listedOptions"
              :id="controlledOptionId(option.value)"
              :key="option.value"
              :label="option.label"
              :value="option.value"
              data-qa="dt-filter-pill__checkbox"
              @update:model-value="toggleControlledOption(option.value, $event)"
            >
              {{ option.label }}
              <span
                v-if="$slots.optionEnd"
                :class="['d-filter-pill__option-end', optionEndClass]"
              >
                <!--
                  @slot Noninteractive trailing choice content, retaining its label and handler.
                  @binding {Object} option Read-only option record.
                  @binding {boolean} selected Whether this row is selected, using a deferred draft when open.
                -->
                <slot
                  name="optionEnd"
                  :option="option"
                  :selected="controlledRowSelected(option.value)"
                />
              </span>
            </dt-checkbox>
          </dt-checkbox-group>
        </slot>
        <!--
          @slot Override overlay content. Bindings are conditional on the selection contract.
          @binding {Function} close Dismiss without applying.
          @binding {Function} apply Legacy popovers; controlled Promise callback (no-op outside open deferred popovers).
          @binding {Function} cancel Discard pending state and dismiss; legacy popovers or either controlled pattern.
          @binding {Array | null} pendingFilters Legacy popover draft records only.
          @binding {string | null | Array} selected Controlled committed snapshot only.
          @binding {Array | null} pendingSelected Controlled open deferred draft snapshot only.
          @binding {Function} setSelected Controlled explicit selection action only.
        -->
        <slot
          v-else
          :close="close"
          :apply="applySelection"
          :cancel="cancelSelection"
          :pending-filters="pendingFilters"
          name="content"
        >
          <dt-checkbox-group
            v-if="modelValue?.length"
            :model-value="deferSelection ? pendingActiveFilters : activeFilters"
            :aria-label="label"
            :name="label || 'filter-pill'"
          >
            <dt-checkbox
              v-for="filter in displayFilters"
              :key="filter.name"
              :label="filter.name"
              :value="filter.name"
              @update:model-value="($event) => filter.active = $event"
            />
          </dt-checkbox-group>
        </slot>
      </template>
      <template
        v-if="!overlayUseDropdown && $slots.headerContent"
        #headerContent="{ close }"
      >
        <!-- @slot Popover header or noninteractive built-in controlled dropdown heading.
          Absent in legacy dropdowns and full custom dropdown content.
          @binding {Function} close Dismiss without applying; popovers only.
        -->
        <slot
          name="headerContent"
          :close="controlledAtBirth ? closeControlled : close"
        />
      </template>
      <template
        v-if="!overlayUseDropdown && (deferSelection || $slots.footerContent)"
        #footerContent="{ close }"
      >
        <!-- @slot Allows you to customize the popover footer. Receives { close, apply, cancel } bindings. -->
        <slot
          name="footerContent"
          :close="controlledAtBirth ? closeControlled : close"
          :apply="applySelection"
          :cancel="cancelSelection"
        >
          <dt-stack
            v-if="deferSelection"
            direction="row"
            gap="400"
            justify="end"
            data-qa="dt-filter-pill__deferred-footer"
          >
            <dt-button
              importance="clear"
              kind="muted"
              :size="200"
              data-qa="dt-filter-pill__cancel-button"
              @click="cancelSelection"
            >
              {{ cancelButtonLabel }}
            </dt-button>
            <dt-button
              importance="primary"
              :size="200"
              data-qa="dt-filter-pill__apply-button"
              @click="applySelection"
            >
              {{ applyButtonLabel }}
            </dt-button>
          </dt-stack>
        </slot>
      </template>
      <template
        v-if="overlayUseDropdown"
        #list="{ close }"
      >
        <!--
          @slot Override overlay content. Bindings are conditional on the selection contract.
          @binding {Function} close Dismiss without applying.
          @binding {Function} apply Legacy popovers; controlled Promise callback (no-op outside open deferred popovers).
          @binding {Function} cancel Discard pending state and dismiss; legacy popovers or either controlled pattern.
          @binding {Array | null} pendingFilters Legacy popover draft records only.
          @binding {string | null | Array} selected Controlled committed snapshot only.
          @binding {Array | null} pendingSelected Controlled open deferred draft snapshot only.
          @binding {Function} setSelected Controlled explicit selection action only.
        -->
        <slot
          v-if="controlledAtBirth"
          name="content"
          v-bind="controlledContentBindings"
        >
          <li
            v-if="$slots.headerContent"
            role="presentation"
            :class="['d-filter-pill__menu-heading', headerContentClass]"
          >
            <!-- modules/FilterPillOptionGroup.vue headings use these DtText props; keep them matched. -->
            <dt-text
              variant="label-xs"
              :size="100"
              strength="medium"
              tone="tertiary"
              :density="500"
            >
              <!-- @slot Popover header or noninteractive built-in controlled dropdown heading.
                Absent in legacy dropdowns and full custom dropdown content. -->
              <slot name="headerContent" />
            </dt-text>
          </li>
          <!-- Positional keys keep a plain list one stable section; rows inside reconcile by value. -->
          <dt-filter-pill-option-group
            v-for="(section, index) in controlledState.sections"
            :key="index"
            :heading="section.group"
          >
            <dt-list-item
              v-for="row in section.rows"
              :id="controlledOptionId(row.option.value)"
              :key="row.option.value"
              role="menuitemradio"
              data-qa="dt-filter-pill__option"
              navigation-type="arrow-keys"
              :selected="controlledRowSelected(row.option.value)"
              :disabled="!controlledCanSelect || row.disabled"
              :aria-describedby="row.description ? controlledDescriptionId(row.option.value) : undefined"
              @click="selectControlledOption(row.option.value)"
            >
              {{ row.option.label }}
              <template #selected>
                <dt-icon-check
                  size="200"
                  :class="{ 'd-filter-pill__selection-indicator--hidden': !controlledRowSelected(row.option.value) }"
                  aria-hidden="true"
                  data-qa="dt-filter-pill__selection-indicator"
                />
              </template>
              <template
                v-if="row.description"
                #subtitle
              >
                <!-- Hidden from the row's name; aria-describedby still reads it as the description. -->
                <span
                  :id="controlledDescriptionId(row.option.value)"
                  aria-hidden="true"
                  data-qa="dt-filter-pill__option-description"
                >{{ row.description }}</span>
              </template>
              <template
                v-if="$slots.optionEnd"
                #end
              >
                <span :class="['d-filter-pill__option-end', optionEndClass]">
                  <!--
                    @slot Noninteractive trailing choice content, retaining its label and handler.
                    @binding {Object} option Read-only option record.
                    @binding {boolean} selected Whether this row is selected, using a deferred draft when open.
                  -->
                  <slot
                    name="optionEnd"
                    :option="row.option"
                    :selected="controlledRowSelected(row.option.value)"
                  />
                </span>
              </template>
            </dt-list-item>
          </dt-filter-pill-option-group>
        </slot>
        <!--
          @slot Override overlay content. Bindings are conditional on the selection contract.
          @binding {Function} close Dismiss without applying.
          @binding {Function} apply Legacy popovers; controlled Promise callback (no-op outside open deferred popovers).
          @binding {Function} cancel Discard pending state and dismiss; legacy popovers or either controlled pattern.
          @binding {Array | null} pendingFilters Legacy popover draft records only.
          @binding {string | null | Array} selected Controlled committed snapshot only.
          @binding {Array | null} pendingSelected Controlled open deferred draft snapshot only.
          @binding {Function} setSelected Controlled explicit selection action only.
        -->
        <slot
          v-else
          :close="close"
          name="content"
        >
          <dt-list-item
            v-for="filter in filters"
            :key="filter.name"
            role="menuitem"
            navigation-type="arrow-keys"
            :selected="filter.active"
            @click="selectFilter(filter, close)"
          >
            {{ filter.name }}
            <template #selected>
              <dt-icon-check
                size="200"
                :class="{ 'd-filter-pill__selection-indicator--hidden': !filter.active }"
                aria-hidden="true"
                data-qa="dt-filter-pill__selection-indicator"
              />
            </template>
          </dt-list-item>
        </slot>
      </template>
    </component>
    <dt-button
      v-if="hasClear"
      ref="clearButton"
      v-dt-tooltip="endTooltipText"
      :active="isActive"
      :aria-label="clearButtonAriaLabel"
      :class="[
        'd-filter-pill__clear',
        { 'd-filter-pill__clear--selected': isActive },
      ]"
      :disabled="disabled"
      :kind="buttonKind"
      :size="size"
      :title="clearButtonTitle"
      data-qa="dt-filter-pill__clear-button"
      importance="outlined"
      @click="clearFilter"
    >
      <template #startIcon>
        <dt-icon-close :size="clearIconSize" />
      </template>
    </dt-button>
  </div>
</template>

<script>
import {
  DtPopover,
  POPOVER_APPEND_TO_VALUES,
  POPOVER_HEADER_FOOTER_PADDING_CLASSES,
  POPOVER_PADDING_CLASSES,
} from '@/components/Popover';
import { HTML_ELEMENT_TYPE } from '@/common/constants';
import { CONTENT_MODE_PROP } from '@/common/mode_constants';
import { ordinalSizeValidator } from '@/common/validators';
import { FILTER_PILL_OVERLAY_MIN_INLINE_SIZE_VALUES } from './FilterPillConstants';
import { hasSlotContent } from '@/common/utils';
import { useDirectiveWarning } from '@/common/composables/useDirectiveWarning';
import { BUTTON_SIZE_MODIFIERS, BUTTON_ICON_SIZES, DtButton } from '@/components/Button';
import { DtIconChevronDown, DtIconClose, DtIconCheck } from '@dialpad/dialtone-icons/vue';
import { DialtoneLocalization } from '@/localization';
import { DtCheckbox } from '@/components/Checkbox';
import { DtCheckboxGroup } from '@/components/CheckboxGroup';
import { DtDropdown, DROPDOWN_SCROLLBAR_DEFAULT_KEY } from '@/components/Dropdown';
import { resolveMenuScrollbar } from '@/components/Dropdown/dropdown_scrollbar_default';
import { DtListItem } from '@/components/ListItem';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import ControlledSelection from './FilterPillControlled';
import DtFilterPillOptionGroup from './modules/FilterPillOptionGroup.vue';

/**
 * @typedef {object} FilterPillOption
 * @property {string} value Stable choice identity.
 * @property {string} label Required choice label.
 * @property {string | null} [shortLabel] Optional anchor summary; null uses label.
 * @property {boolean | null} [hidden] True keeps the choice selectable by value and summarized in the pill like a listed option, but gives it no menu row or checkbox. Use it for a known value the application doesn't offer; a value with no record reads "Unavailable".
 * @property {boolean | null} [disabled] Dropdown only. True keeps the row visible and focusable but refuses activation.
 * @property {string | null} [description] Dropdown only. Visible secondary text and the row's accessible description.
 * @property {string | null} [group] Dropdown only. Heading text; consecutive options with the same group share a section.
 */

export default {
  name: 'DtFilterPill',

  components: {
    DtCheckboxGroup,
    DtCheckbox,
    DtPopover,
    DtButton,
    DtIconClose,
    DtIconCheck,
    DtIconChevronDown,
    DtDropdown,
    DtFilterPillOptionGroup,
    DtListItem,
    DtStack,
    DtText,
  },

  mixins: [ControlledSelection],

  inject: {
    appDropdownScrollbar: { from: DROPDOWN_SCROLLBAR_DEFAULT_KEY, default: undefined },
  },

  props: {
    /**
     * An array at creation (including []) opts into authoritative selection. Remount to change contract or controlled pattern.
     * Records require string value and label. Optional shortLabel accepts string or null; null is absent and empty string is meaningful.
     * Optional hidden (boolean or null) keeps a record's label for the pill and its accessible name without a menu row
     * or checkbox, so people can't pick or uncheck it in the menu. In single selection, another choice or Clear replaces it. In
     * multiple selection, of the built-in controls only Clear removes it, so keep showClear on unless a custom content
     * slot calls setSelected, and a selected hidden value blocks "All".
     * Single-selection dropdowns also read optional disabled (boolean or null) and description and group (string or
     * null; an empty string is absent) on listed records. A malformed value is ignored with a development warning and
     * never invalidates the options. Multiple selection ignores these three fields and warns once.
     */
    options: {
      type: /** @type {import('vue').PropType<readonly FilterPillOption[] | null>} */ (Array),
      default: undefined,
    },

    /** Controlled selection: string|null in dropdowns, readonly string[] in popovers. */
    selected: {
      type: /** @type {import('vue').PropType<string | null | readonly string[]>} */ ([String, Array]),
      default: undefined,
    },

    /**
     * Single-selection baseline. Null or omitted means absent; empty string is meaningful. Ignored in multiple selection.
     */
    neutralValue: {
      type: /** @type {import('vue').PropType<string | null>} */ (String),
      default: undefined,
    },

    /** Logical visibility synchronization for controlled selection. Null uses internal ownership. */
    open: {
      type: [Boolean, null],
      default: null,
    },

    /** Classes on the immediate noninteractive anchorEnd wrapper. */
    anchorEndClass: {
      type: [String, Array, Object],
      default: '',
    },

    /** Classes on each immediate noninteractive optionEnd wrapper. */
    optionEndClass: {
      type: [String, Array, Object],
      default: '',
    },

    /** Classes on the immediate headerContent wrapper. */
    headerContentClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * When true, uses DtDropdown instead of DtPopover as the overlay.
     * Provides keyboard navigation (arrow keys) for list items.
     * Default content renders DtListItem elements (single-select)
     * instead of checkboxes (multi-select).
     */
    useDropdown: {
      type: Boolean,
      default: false,
    },

    /**
     * When true, checkbox changes are held in a pending state until the user
     * clicks Apply. Cancel or closing the popover discards pending changes.
     * Applies to popover mode.
     */
    deferSelection: {
      type: Boolean,
      default: false,
    },

    /**
     * Array of filters to display in the popover,
     * should be an array of objects with `name` and `active` properties
     */
    modelValue: {
      type: Array,
      default: () => [],
    },

    /**
     * Text shown in tooltip when you hover the start button,
     * required if no content is passed to default slot
     */
    startTooltipText: {
      type: String,
      default: '',
    },

    /**
     * HTML disabled attribute
     */
    disabled: {
      type: Boolean,
      default: false,
    },

    /**
     * When true, the pill cannot be interacted with but does not
     * receive disabled visual styling. Adds `d-filter-pill--read-only`
     * class and hides the chevron icon. The clear button is suppressed
     * and the tooltip falls back to a read-only message when
     * startTooltipText is not provided.
     */
    readOnly: {
      type: Boolean,
      default: false,
    },

    /**
     * Shows the clear button when a filter is active
     * @values true, false
     */
    showClear: {
      type: Boolean,
      default: true,
    },

    /**
     * Label of the button
     */
    label: {
      type: String,
      default: undefined,
    },

    /**
     * Text shown in tooltip when you hover the end button,
     * required as it is an icon only button
     */
    endTooltipText: {
      type: String,
      default: '',
    },

    /**
     * Sets the element to which the
     * <a class="d-link" href="https://dialtone.dialpad.com/components/popover.html#vue-api" target="_blank">popover component</a>
     *  is going to append to. An HTMLElement is also accepted.
     * @values body, parent, root
     */
    popoverAppendTo: {
      type: [HTML_ELEMENT_TYPE, String],
      default: 'body',
      validator: appendTo => {
        return POPOVER_APPEND_TO_VALUES.includes(appendTo) ||
          (appendTo instanceof HTMLElement);
      },
    },

    /**
     * If the dropdown does not fit in the direction described by "popoverPlacement",
     * it will attempt to change it's direction to the "popoverFallbackPlacements".
     *
     * @values top, top-start, top-end,
     * right, right-start, right-end,
     * left, left-start, left-end,
     * bottom, bottom-start, bottom-end,
     * auto, auto-start, auto-end
     * */
    popoverFallbackPlacements: {
      type: Array,
      default: () => {
        return ['auto'];
      },
    },

    /**
     * Determines maximum height for the popover before overflow.
     * Possible units rem|px|em
     */
    popoverMaxHeight: {
      type: String,
      default: '',
    },

    /**
     * Minimum overlay inline size (aka left/right extent). Anchor uses the entire pill, including Clear.
     * Fixed layout values follow DtBox: 300 maps to --dt-layout-300; 0 uses natural sizing. Percentages are not supported.
     * The popoverMaxWidth cap still applies.
     * @values anchor, 0, 1px, 2px, 8px, 25, 20px, 24px, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 950, 1000, 1050, 1100, 1150, 1200, 1250, 1300, 1350, 1400, 1450, 1500, 1550, 1600
     */
    overlayMinInlineSize: {
      type: String,
      default: 'anchor',
      validator: ordinalSizeValidator(FILTER_PILL_OVERLAY_MIN_INLINE_SIZE_VALUES),
    },

    /**
     * Determines maximum width for the popover before overflow.
     * Possible units rem|px|%|em
     */
    popoverMaxWidth: {
      type: String,
      default: '',
    },

    /**
     * Padding preset for the popover content. Omit for compact block 100 / inline 150 spacing.
     * Set large to restore the previous content padding.
     * @values none, small, medium, large
     */
    popoverPadding: {
      type: String,
      default: undefined,
      validator: (padding) => {
        return Object.keys(POPOVER_PADDING_CLASSES).some((item) => item === padding);
      },
    },

    /**
     * The direction the popover displays relative to the anchor.
     * <a class="d-link" href="https://atomiks.github.io/tippyjs/v6/all-props/#placement" target="_blank">Tippy.js docs</a>
     * @values top, top-start, top-end, right, right-start, right-end, left, left-start, left-end, bottom, bottom-start, bottom-end, auto, auto-start, auto-end
     */
    popoverPlacement: {
      type: String,
      default: 'bottom-start',
    },

    /**
     * Additional CSS class(es) applied to the label wrapper element.
     */
    labelClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional CSS class(es) applied to the popover content area.
     * Applies to popover mode.
     */
    popoverContentClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional CSS class(es) applied to the outer popover header element (`d-popover__header`).
     * Applies to popover mode.
     */
    popoverHeaderClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional CSS class(es) applied to the outer popover footer element (`d-popover__footer`).
     * Applies to popover mode.
     */
    popoverFooterClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional CSS class(es) applied to the popover dialog element.
     * Applies to popover mode.
     */
    popoverDialogClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional CSS class(es) applied to the dropdown list wrapper.
     * Only applies when useDropdown is true.
     */
    dropdownListClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Shows the Dialtone scrollbar on the dropdown menu when its items overflow; `false` keeps the native scrollbar.
     * Unset, it follows the app's `DROPDOWN_SCROLLBAR_DEFAULT_KEY` when that's provided as true or false, and is on
     * otherwise. Sets DtDropdown's `scrollbar` prop and needs the same app setup: without
     * app.use(DtScrollbarDirective) or the overlayscrollbars stylesheet, or in a browser without scroll-driven
     * animations, the native scrollbar stays.
     * Only applies when useDropdown is true.
     * @values true, false
     * @default undefined
     */
    dropdownScrollbar: {
      type: Boolean,
      // undefined, not true: "not set" has to differ from an explicit choice.
      default: undefined,
    },

    /**
     * Applies a color mode to the positioned content element.
     * @values light, dark, invert
     * @default null
     */
    contentMode: CONTENT_MODE_PROP,

    /**
     * The size of the button.
     * @values 100, 200, 300, 400, 500
     */
    size: {
      type: [String, Number],
      default: 200,
      validator: ordinalSizeValidator(BUTTON_SIZE_MODIFIERS),
    },
  },

  emits: [
    /** Proposed controlled value. The parent remains authoritative. @type {string | null | Array} */
    'update:selected',

    /** User action snapshot: value, previousValue, reason and changed. @type {Object} */
    'selection-change',

    /** Logical visibility synchronization when controlled open is boolean. @type {boolean} */
    'update:open',

    /**
     * Controlled-only completed overlay visibility, after focus and scroll cleanup.
     * Removing the pill while open or closing releases its scroll lock.
     * To let it close visibly first, remove it after opened(false).
     * @type {boolean}
     */
    'opened',

    /**
     * Emitted when clicking the clear button
     *
     * @event clear
     * @type {Boolean | Array}
     */
    'clear',

    /**
     * Logical visibility notification when the overlay is shown or dismissed
     *
     * @event open
     * @type {Boolean | Array}
     */
    'open',

    /**
     * Emitted when the active filters change
     * @type {Array}
     */
    'update:modelValue',

    /**
     * Emitted when deferred selection is applied
     *
     * @event apply
     */
    'apply',
  ],

  setup (props) {
    // Read-only pills show a default tooltip; the end tooltip is on the clear button.
    useDirectiveWarning('DtFilterPill', 'dt-tooltip', () => props.readOnly || props.startTooltipText ||
      (props.showClear && props.endTooltipText));
  },

  data () {
    return {
      isOpen: false,
      i18n: new DialtoneLocalization(),
      filters: Array.isArray(this.options) ? [] : this.modelValue,
      pendingFilters: null,
      overlayResizeObserver: /** @type {ResizeObserver | null} */ (null),
    };
  },

  computed: {
    overlayUseDropdown () {
      return this.controlledAtBirth ? this.controlledDropdown : this.useDropdown;
    },

    overlayComponent () {
      return this.overlayUseDropdown ? 'dt-dropdown' : 'dt-popover';
    },

    overlayProps () {
      const props = {
        'append-to': this.popoverAppendTo,
        'fallback-placements': this.popoverFallbackPlacements,
        'max-height': this.popoverMaxHeight,
        'max-width': this.popoverMaxWidth,
        modal: true,
        placement: this.popoverPlacement,
      };
      if (this.controlledAtBirth) {
        props.visibilityChangeCallback = this.onControlledVisibility;
        props.forwardAnchorArrowKeys = true;
      }
      if (this.overlayUseDropdown) {
        props['list-class'] = this.dropdownListClass;
        props.scrollbar = resolveMenuScrollbar(this.dropdownScrollbar, this.appDropdownScrollbar);
      } else {
        const defaultPadding = this.popoverPadding === undefined;
        props.padding = defaultPadding ? 'none' : this.popoverPadding;
        props['content-class'] = defaultPadding
          ? ['d-filter-pill__popover-content', this.popoverContentClass]
          : this.popoverContentClass;
        props['header-wrapper-class'] = defaultPadding
          ? [POPOVER_HEADER_FOOTER_PADDING_CLASSES.large, this.popoverHeaderClass]
          : this.popoverHeaderClass;
        props['header-class'] = this.headerContentClass;
        props['footer-wrapper-class'] = defaultPadding
          ? [POPOVER_HEADER_FOOTER_PADDING_CLASSES.large, this.popoverFooterClass]
          : this.popoverFooterClass;
        props['dialog-class'] = this.popoverDialogClass;
      }
      return props;
    },

    buttonKind () {
      return (this.isActive && !this.disabled) ? 'default' : 'muted';
    },

    resolvedStartTooltipText () {
      if (this.readOnly) return this.startTooltipText || this.i18n.$t('DIALTONE_FILTER_PILL_READ_ONLY_TOOLTIP');
      return this.startTooltipText;
    },

    clearButtonAriaLabel () {
      return this.endTooltipText || this.i18n.$t('DIALTONE_FILTER_PILL_CLEAR_BUTTON_LABEL');
    },

    clearButtonTitle () {
      if (this.endTooltipText) return;

      return this.clearButtonAriaLabel;
    },

    activeFilters () {
      return this.filters.filter(filter => filter.active).map(filter => filter.name);
    },

    allFiltersActive () {
      return this.filters.length > 1 && this.activeFilters.length === this.filters.length;
    },

    activeFilterList () {
      if (this.allFiltersActive) {
        return 'All';
      }

      return this.activeFilters[0] ?? '';
    },

    activeFilterLabel () {
      if (this.allFiltersActive) {
        return this.i18n.$t('DIALTONE_FILTER_PILL_ALL_LABEL');
      }

      return this.activeFilterList;
    },

    activeFilterOverflowTitle () {
      const count = this.controlledAtBirth ? this.controlledState.values.length - 1 : this.activeFilters.length - 1;
      return this.i18n.$t('DIALTONE_FILTER_PILL_OVERFLOW_TITLE', { count });
    },

    activeFilterOverflow () {
      if (this.activeFilters.length <= 1 || this.allFiltersActive) return '';

      return '+' + (this.activeFilters.length - 1);
    },

    isActive () {
      if (this.controlledAtBirth) return this.controlledState.valid && this.controlledState.isActive;
      return this.activeFilterList.length > 0;
    },

    hasClear () {
      if (this.controlledAtBirth) {
        return !this.readOnly && this.showClear && this.controlledContractValid &&
          this.controlledState.valid && this.isActive;
      }
      return !this.readOnly && this.showClear && this.activeFilterList.length > 0;
    },

    displayFilters () {
      return (this.deferSelection && this.pendingFilters) ? this.pendingFilters : this.filters;
    },

    pendingActiveFilters () {
      if (!this.pendingFilters) return [];
      return this.pendingFilters.filter(f => f.active).map(f => f.name);
    },

    cancelButtonLabel () {
      return this.i18n.$t('DIALTONE_FILTER_PILL_CANCEL_BUTTON_LABEL');
    },

    applyButtonLabel () {
      return this.i18n.$t('DIALTONE_FILTER_PILL_APPLY_BUTTON_LABEL');
    },

    clearIconSize () {
      if (String(this.size) === '100') return '100';
      return BUTTON_ICON_SIZES[String(this.size)];
    },
  },

  watch: {
    overlayMinInlineSize: { handler: 'observeOverlayAnchor', flush: 'post' },
    overlayUseDropdown: { handler: 'observeOverlayAnchor', flush: 'post' },
    hasClear: { handler: 'observeOverlayAnchor', flush: 'post' },
    popoverMaxWidth: { handler: 'syncOverlayMinInlineSize', flush: 'post' },

    isOpen: [
      { handler: 'syncOverlayMinInlineSize', flush: 'post' },
      function (isOpen) {
        if (this.controlledAtBirth) return;
        this.$emit('open', isOpen);
        if (this.deferSelection) {
          if (isOpen) {
            this.pendingFilters = JSON.parse(JSON.stringify(this.filters));
          } else {
            this.pendingFilters = null;
          }
        }
      },
    ],

    filters: {
      deep: true,
      handler (filters) {
        if (!this.controlledAtBirth) this.$emit('update:modelValue', filters);
      },
    },
  },

  mounted () {
    this.observeOverlayAnchor();
    if (!this.controlledAtBirth && !(this.modelValue?.length || this.$slots.content)) {
      console.warn('Please provide content through the v-model or the "content" slot.');
    }
    if (this.deferSelection && this.useDropdown) {
      console.warn('deferSelection has no effect when useDropdown is true.');
    }
  },

  beforeUnmount () {
    this.overlayResizeObserver?.disconnect();
  },

  methods: {
    hasSlotContent,

    observeOverlayAnchor () {
      this.overlayResizeObserver?.disconnect();
      this.overlayResizeObserver = null;
      if (this.overlayMinInlineSize === 'anchor' && typeof ResizeObserver !== 'undefined') {
        this.overlayResizeObserver = new ResizeObserver(() => this.syncOverlayMinInlineSize());
        [this.$el, ...this.getAnchorControls()]
          .forEach(element => this.overlayResizeObserver.observe(element));
      }
      this.syncOverlayMinInlineSize();
    },

    getAnchorControls () {
      // Legacy Dropdown slot bindings replace the primary button's ref.
      const primary = this.$el.querySelector('[data-qa="dt-filter-pill__button"]');
      return [primary, this.$refs.clearButton?.$el].filter(Boolean);
    },

    measureAnchorInlineSize () {
      // The flex wrapper may stretch beyond the visible pill controls.
      const controls = this.getAnchorControls();
      if (!controls.length) return 0;
      const vertical = /^(vertical|sideways)/.test(getComputedStyle(this.$el).writingMode);
      const [start, end] = vertical ? ['top', 'bottom'] : ['left', 'right'];
      const bounds = controls.map(element => element.getBoundingClientRect());
      return Math.max(...bounds.map(rect => rect[end])) - Math.min(...bounds.map(rect => rect[start]));
    },

    resolveOverlayMinInlineSize () {
      let minimum = String(this.overlayMinInlineSize ?? '0');
      if (minimum === 'anchor') {
        minimum = `${this.measureAnchorInlineSize()}px`;
      } else {
        minimum = minimum === '0' ? '0px' : `var(--dt-layout-${minimum})`;
      }
      if (minimum && this.popoverMaxWidth && this.popoverMaxWidth !== 'none') {
        return `min(${minimum}, ${this.popoverMaxWidth})`;
      }
      return minimum;
    },

    syncOverlayMinInlineSize () {
      const overlay = this.$refs.overlay;
      if (!overlay) return;
      const popover = this.overlayUseDropdown ? overlay.$refs.popover : overlay;
      const dialog = popover?.popoverContentEl;
      if (!dialog) return;
      const minimum = this.resolveOverlayMinInlineSize();
      if (dialog.style.minInlineSize === minimum) return;
      dialog.style.minInlineSize = minimum;
      popover.tip?.popperInstance?.update();
    },

    clearFilter ($event) {
      if (this.controlledAtBirth) {
        const baseline = this.controlledDropdown ? (this.neutralValue ?? null) : [];
        this.controlledDraft = null;
        this.commitControlled(baseline, 'clear', true, $event);
        this.reconcileCheckboxes();
        return;
      }
      this.filters.forEach(filter => delete filter.active);
      this.$emit('clear', $event);
    },

    openPopover () {
      if (this.controlledAtBirth) { this.requestControlledOpen(true); return; }
      if (this.readOnly) return;
      this.isOpen = true;
    },

    selectFilter (selectedFilter, close) {
      this.filters.forEach(filter => {
        filter.active = filter === selectedFilter;
      });
      close();
    },

    /** Controlled Apply closes on success; custom footers should call apply() alone or await it. */
    applySelection () {
      if (this.controlledAtBirth) return this.applyControlledSelection();
      if (!this.pendingFilters) return;
      this.filters.forEach((filter, i) => {
        if (this.pendingFilters[i]) {
          filter.active = this.pendingFilters[i].active;
        } else {
          delete filter.active;
        }
      });
      this.$emit('apply');
      this.isOpen = false;
    },

    cancelSelection () {
      if (this.controlledAtBirth) { this.closeControlled(); return; }
      this.isOpen = false;
    },
  },
};
</script>
