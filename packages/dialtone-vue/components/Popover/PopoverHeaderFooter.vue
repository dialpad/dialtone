<template>
  <div
    data-qa="dt-popover-header-footer"
    :class="[{
      'd-popover__header': type === 'header',
      'd-popover__footer': type === 'footer',
    }, wrapperClass]"
  >
    <div
      v-if="hasSlotContent($slots.content)"
      data-qa="dt-popover-header-footer-content"
      :class="[{
        'd-popover__header__content': type === 'header',
        'd-popover__footer__content': type === 'footer',
      }, contentClass]"
    >
      <!-- @slot Slot for main content -->
      <slot name="content" />
    </div>
    <dt-button
      v-if="showCloseButton"
      ref="popover__close-button"
      data-qa="dt-popover-close"
      :class="{
        'd-popover__header__close-button': type === 'header',
        'd-popover__footer__close-button': type === 'footer',
      }"
      importance="outlined"
      kind="muted"
      circle
      :aria-label="closeButtonTitle"
      :title="closeButtonTitle"
      :role="closeRole"
      @click="$emit('close')"
    >
      <template #startIcon>
        <dt-icon-close
          size="300"
        />
      </template>
    </dt-button>
  </div>
</template>

<script>
import { DtButton } from '@/components/Button';
import { DtIconClose } from '@dialpad/dialtone-icons/vue';
import { hasSlotContent, returnFirstEl } from '@/common/utils';
import { DialtoneLocalization } from '@/localization';

export default {
  name: 'PopoverHeaderFooter',
  components: {
    DtButton,
    DtIconClose,
  },

  props: {
    // eslint-disable-next-line vue/require-default-prop
    type: {
      type: String,
      validator: function (value) {
        return ['header', 'footer'].includes(value);
      },
    },

    /**
     * Additional class name for the outer header/footer wrapper element.
     */
    wrapperClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for the content wrapper element.
     */
    contentClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Optional semantic role for the native close button.
     */
    closeRole: {
      type: String,
      default: undefined,
    },

    /**
     * Determines visibility for close button
     * @values true, false
     */
    showCloseButton: {
      type: Boolean,
      default: false,
    },
  },

  emits: [
    /**
     * Emitted when popover is closed
     *
     * @event close
     * @type { Boolean }
     */
    'close',
  ],

  data () {
    return {
      hasSlotContent,
      i18n: new DialtoneLocalization(),
    };
  },

  computed: {
    closeButtonTitle () {
      return this.i18n.$t('DIALTONE_CLOSE_BUTTON');
    },
  },

  methods: {
    focusCloseButton () {
      const closeButton = returnFirstEl(this.$refs['popover__close-button']?.$el);
      closeButton?.focus();
    },
  },
};
</script>
