<template>
  <component
    :is="as"
    class="d-mode-island"
    data-qa="dt-mode-island"
    :data-dt-mode="computedMode"
    :data-mode-island-inverted="invertedAttribute"
    :data-dt-contrast="currentContrast"
    :data-dt-material="currentMaterial"
  >
    <!-- @slot Slot for main content -->
    <slot />
  </component>
</template>

<script>
import { DT_MODE_ISLAND_TYPES } from './ModeIslandConstants';
import { modeValidator } from './Validators';
import {
  getOppositeMode,
  getRootMode,
  getRootContrast,
  getRootMaterial,
  findParentMode,
} from './Utils';

/**
 * Prefer the v-dt-mode directive for local color-mode scoping.
 * DtModeIsland renders a container with the active mode's primary surface background.
 * Use it when that container and automatic surface are wanted together, or when
 * the current directive plugin cannot be installed. Its mode prop uses "inverted";
 * the directive uses "invert". See the usage guide for server-rendering considerations.
 * @see https://dialtone.dialpad.com/components/mode-island.html
 */
export default {
  name: 'DtModeIsland',

  provide () {
    return {
      dtModeIslandMode: () => this.computedMode,
    };
  },

  inject: {
    parentModeIslandMode: {
      from: 'dtModeIslandMode',
      default: null,
    },
  },

  props: {
    /**
     * Set this prop to render the mode island as a specific HTML element.
     * @type {String}
     * @values div, section, nav, article, aside, header, footer, main
     */
    as: {
      type: String,
      default: 'div',
    },

    /**
     * The mode to apply to the island.
     * - 'inverted': Opposite of parent or root mode
     * - 'light': Always light mode
     * - 'dark': Always dark mode
     * @type {String}
     * @values inverted, light, dark
     * @default 'inverted'
     */
    mode: {
      type: String,
      default: DT_MODE_ISLAND_TYPES.INVERTED,
      validator: modeValidator,
    },
  },

  data () {
    return {
      currentContrast: getRootContrast(),
      currentMaterial: getRootMaterial(),
      contrastObserver: null,
      materialObserver: null,
      modeObserver: null,
      elementRef: null,
      calculatedMode: null, // Store calculated mode as reactive data
    };
  },

  computed: {
    isInverted () {
      return this.mode === DT_MODE_ISLAND_TYPES.INVERTED;
    },

    invertedAttribute () {
      return this.isInverted ? '' : null;
    },

    computedMode () {
      // If mode is explicitly light or dark, use it directly
      if (this.mode === DT_MODE_ISLAND_TYPES.LIGHT || this.mode === DT_MODE_ISLAND_TYPES.DARK) {
        return this.mode;
      }

      // If mode is inverted, use the calculated mode if available
      if (this.mode === DT_MODE_ISLAND_TYPES.INVERTED && this.calculatedMode) {
        return this.calculatedMode;
      }

      // Otherwise calculate it now
      return this.calculateInvertedMode();
    },
  },

  beforeCreate () {
    // Throw error if data-dt-brand is manually set
    if (this.$attrs && this.$attrs['data-dt-brand']) {
      throw new Error('[DtModeIsland] The data-dt-brand attribute is not allowed on mode islands. Brand should only be set at the root level.');
    }
  },

  mounted () {
    // Store element reference
    this.elementRef = this.$el;

    // Setup MutationObserver to watch for contrast changes on root
    this.setupContrastObserver();

    // Setup MutationObserver to watch for material changes on root
    this.setupMaterialObserver();

    // Setup MutationObserver to watch for mode changes (only if inverted)
    if (this.isInverted) {
      // Initialize the calculated mode
      this.calculatedMode = this.calculateInvertedMode();
      this.setupModeObserver();
    }

    // Initial values
    this.currentContrast = getRootContrast();
    this.currentMaterial = getRootMaterial();
  },

  beforeUnmount () {
    // Cleanup observers
    if (this.contrastObserver) {
      this.contrastObserver.disconnect();
      this.contrastObserver = null;
    }
    if (this.materialObserver) {
      this.materialObserver.disconnect();
      this.materialObserver = null;
    }
    if (this.modeObserver) {
      this.modeObserver.disconnect();
      this.modeObserver = null;
    }
  },

  methods: {
    calculateInvertedMode () {
      // First check if there's a parent mode island
      if (this.parentModeIslandMode) {
        const parentMode = typeof this.parentModeIslandMode === 'function'
          ? this.parentModeIslandMode()
          : this.parentModeIslandMode;
        return getOppositeMode(parentMode);
      }

      // Otherwise, find the nearest parent with data-dt-mode
      if (this.elementRef) {
        const parentMode = findParentMode(this.elementRef);
        return getOppositeMode(parentMode);
      }

      // Default fallback
      return getOppositeMode(getRootMode());
    },

    setupContrastObserver () {
      this.contrastObserver = new MutationObserver((mutationsList) => {
        for (const mutation of mutationsList) {
          if (mutation.type === 'attributes' && mutation.attributeName === 'data-dt-contrast') {
            this.currentContrast = getRootContrast();
          }
        }
      });

      this.contrastObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-dt-contrast'],
      });
    },

    setupMaterialObserver () {
      this.materialObserver = new MutationObserver((mutationsList) => {
        for (const mutation of mutationsList) {
          if (mutation.type === 'attributes' && mutation.attributeName === 'data-dt-material') {
            this.currentMaterial = getRootMaterial();
          }
        }
      });

      this.materialObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-dt-material'],
      });
    },

    setupModeObserver () {
      const config = {
        attributes: true,
        attributeFilter: ['data-dt-mode'],
        subtree: false,
      };

      this.modeObserver = new MutationObserver((mutationsList) => {
        for (const mutation of mutationsList) {
          if (mutation.type === 'attributes' && mutation.attributeName === 'data-dt-mode') {
            // Recalculate and update the reactive data property
            this.calculatedMode = this.calculateInvertedMode();
          }
        }
      });

      // Observe root element
      this.modeObserver.observe(document.documentElement, config);

      // Also observe all parent elements with data-dt-mode
      let parent = this.elementRef?.parentElement;
      while (parent) {
        if (parent.hasAttribute('data-dt-mode')) {
          this.modeObserver.observe(parent, config);
        }
        parent = parent.parentElement;
      }
    },
  },
};
</script>
