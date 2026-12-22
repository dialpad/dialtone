<template>
  <component
    :is="resolvedInteractive ? 'button' : 'div'"
    :id="id"
    :class="avatarClasses"
    :style="avatarStyles()"
    :data-avatar-family="!resolvedIconOnly ? getFamily() : undefined"
    :data-avatar-variant="!resolvedIconOnly ? getVariant() : undefined"
    data-qa="dt-avatar"
    :role="glyphIsNamedImage ? 'img' : undefined"
    :aria-label="ariaLabel"
    :aria-labelledby="ariaLabelledby"
    :type="resolvedInteractive ? 'button' : undefined"
    @click="handleClick"
  >
    <div
      ref="canvas"
      :class="[
        canvasClass,
        'd-avatar__canvas',
        { 'd-avatar--image-loaded': imageLoadedSuccessfully && showImage },
      ]"
    >
      <div class="d-avatar__canvas-inner">
        <img
          v-if="showImage"
          ref="avatarImage"
          class="d-avatar__image"
          data-qa="dt-avatar-image"
          :src="imageSrc"
          :alt="imageAlt"
        >
        <svg
          v-else-if="glyphRender"
          :class="AVATAR_KIND_MODIFIERS.glyph"
          :viewBox="`0 0 ${AVATAR_GLYPH_VIEWBOX} ${AVATAR_GLYPH_VIEWBOX}`"
          aria-hidden="true"
          focusable="false"
          data-qa="dt-avatar-glyph"
          @animationiteration="onGlyphIteration"
        >
          <g :transform="`translate(${AVATAR_GLYPH_OFFSET} ${AVATAR_GLYPH_OFFSET})`">
            <g
              v-for="(glyphGroup, groupIndex) in glyphRender.groups"
              :key="groupIndex"
              :class="`d-avatar__glyph-${glyphGroup.role}`"
            >
              <g
                v-for="(glyphDot, dotIndex) in glyphGroup.dots"
                :key="dotIndex"
                class="d-avatar__glyph-dot"
                :style="{ '--avatar-glyph-ripple-delay': `${glyphDot.ripple * AVATAR_GLYPH_RIPPLE_LOOP_SECONDS}s` }"
              >
                <rect
                  :class="glyphDotClass(glyphDot)"
                  :style="glyphDotStyle(glyphDot)"
                  :x="glyphDot.x - glyphRender.side / 2"
                  :y="glyphDot.y - glyphRender.side / 2"
                  :width="glyphRender.side"
                  :height="glyphRender.side"
                  :rx="glyphRender.side / 4"
                />
              </g>
            </g>
          </g>
        </svg>
        <div
          v-else-if="isIconType()"
          :class="[iconClass, AVATAR_KIND_MODIFIERS.icon]"
          :aria-label="resolvedInteractive ? iconAriaLabel : ''"
          :data-qa="iconDataQa"
        >
          <!-- @slot Slot for avatar icon. It will display if no imageSrc is provided -->
          <slot name="icon" />
        </div>
        <span
          v-else
          :class="[AVATAR_KIND_MODIFIERS.initials]"
        >
          {{ formattedInitials }}
        </span>
      </div>
    </div>
    <div
      v-if="hasOverlayIcon() || overlayText"
      :class="overlayClasses()"
    >
      <!-- @slot Slot for overlay icon. -->
      <slot
        v-if="hasOverlayIcon()"
        name="overlayIcon"
      />
      <p
        v-else-if="overlayText"
        class="d-avatar__overlay-text"
      >
        {{ overlayText }}
      </p>
    </div>
    <span
      v-if="showGroup"
      class="d-avatar__count"
      data-qa="dt-avatar-count"
      role="img"
      :aria-label="`${group} participants`"
    >{{ formattedGroup }}</span>
    <dt-presence
      v-if="presence && !glyphRender && !showGroup && AVATAR_PRESENCE_SIZE_MODIFIERS[size]"
      :presence="presence"
      :class="[
        'd-avatar__presence',
        AVATAR_PRESENCE_SIZE_MODIFIERS[size],
      ]"
      v-bind="presenceProps"
      data-qa="dt-presence"
    />
  </component>
</template>

<script>
import { getUniqueString, hasSlotContent } from '@/common/utils';
import { ordinalSizeValidator } from '@/common/validators';
import { DtPresence } from '../Presence';
import {
  AVATAR_KIND_MODIFIERS,
  AVATAR_SIZE_MODIFIERS,
  AVATAR_PRESENCE_SIZE_MODIFIERS,
  AVATAR_PRESENCE_STATES,
  AVATAR_GROUP_VALIDATOR,
  AVATAR_GLYPH_VALIDATOR,
  AVATAR_FAMILY_COUNT,
  AVATAR_VARIANT_COUNT,
  colorToFamilyVariant,
  getRandomFamilyVariant,
  computeAvatarHex,
} from './AvatarConstants';
import {
  AVATAR_GLYPH_OFFSET,
  AVATAR_GLYPH_VIEWBOX,
  AVATAR_GLYPH_RIPPLE_LOOP_SECONDS,
  getGlyphIdleDelay,
  getGlyphRender,
} from './AvatarGlyphs';
import { extractInitialsFromName } from './Utils';

// Check if browser supports oklch() - only compute hex fallback if not
const supportsOklch = typeof CSS !== 'undefined' && CSS.supports?.('background', 'oklch(0.5 0.1 0)');
// Slightly longer than the longest glyph loop (2.4 s), for when no animation runs to end it.
const GLYPH_STOP_FALLBACK_MS = 2500;

/**
 * An avatar is a visual representation of a user or object.
 * @see https://dialtone.dialpad.com/components/avatar.html
 */
export default {
  name: 'DtAvatar',
  components: { DtPresence },

  props: {
    /**
     * Id of the avatar content wrapper element
     */
    id: {
      type: String,
      default () { return getUniqueString(); },
    },

    /**
     * **Recommended.** Pass a unique identifier (e.g., user ID) to generate consistent,
     * deterministic colors for this avatar. The same seed always produces the same color.
     * This is the preferred approach for most use cases.
     */
    seed: {
      type: String,
      default: undefined,
    },

    /**
     * **Advanced.** Avatar color family (1-12). Each family represents a different hue
     * offset from the theme's anchor. Only use this if you need explicit control over
     * the color. For most cases, use `seed` instead.
     * Families: 1=Red, 2=Orange, 3=Amber, 4=Yellow-Green, 5=Green, 6=Teal, 7=Cyan,
     * 8=Blue, 9=Indigo, 10=Purple, 11=Magenta, 12=Pink
     * @values 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12
     */
    family: {
      type: Number,
      default: undefined,
      validator: (val) => val >= 1 && val <= AVATAR_FAMILY_COUNT,
    },

    /**
     * **Advanced.** Avatar color variant (0-9). Controls lightness/chroma within the family.
     * Only use this if you need explicit control over the color. For most cases, use `seed` instead.
     * 0 = darkest, 9 = lightest. Variants 0-5 have light text, 6-9 have dark text.
     * @values 0, 1, 2, 3, 4, 5, 6, 7, 8, 9
     */
    variant: {
      type: Number,
      default: undefined,
      validator: (val) => val >= 0 && val < AVATAR_VARIANT_COUNT,
    },

    /**
     * Avatar color code for backward compatibility. Converted internally
     * to family/variant. For new code, use `seed` (recommended) or `family`/`variant`.
     * Format: family (1-12) * 100 + variant (0-9) * 10, e.g., '540' = family 5, variant 4.
     * @deprecated Use seed or family/variant instead.
     */
    color: {
      type: String,
      default: undefined,
    },

    /**
     * The size of the avatar.
     * T-shirt sizes (xs, sm, md, lg, xl) are deprecated and will be removed in the next major version.
     * Please use the numeric scale instead.
     * @values 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900
     */
    size: {
      type: [String, Number],
      default: 300,
      validator: ordinalSizeValidator(AVATAR_SIZE_MODIFIERS),
    },

    /**
     * Used to customize the avatar container
     */
    avatarClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Set classes on the avatar canvas. Wrapper around the core avatar image.
     */
    canvasClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Pass through classes. Used to customize the avatar icon
     */
    iconClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Determines whether to show the presence indicator for
     * Avatar - accepts PRESENCE_STATES values: 'busy', 'away', 'offline',
     * 'active', or 'dnd'. By default, it's null and nothing is shown.
     * @values null, busy, away, offline, active, dnd
     * @default ''
     */
    presence: {
      type: String,
      default: AVATAR_PRESENCE_STATES.NONE,
      validator: (state) => {
        return Object.values(AVATAR_PRESENCE_STATES).includes(state);
      },
    },

    /**
     * A set of props to be passed into the presence component.
     */
    presenceProps: {
      type: Object,
      default: () => ({}),
    },

    /**
     * Determines whether to show a group avatar.
     * Limit to 2 digits max, more than 99 will be rendered as "99+".
     * if the number is 1 or less it would just show the regular avatar as if group had not been set.
     */
    group: {
      type: Number,
      default: undefined,
      validator: (group) => AVATAR_GROUP_VALIDATOR(group),
    },

    /**
     * The text that overlays the avatar
     */
    overlayText: {
      type: String,
      default: '',
    },

    /**
     * Used to customize the avatar overlay
     */
    overlayClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Source of the image
     */
    imageSrc: {
      type: String,
      default: '',
    },

    /**
     * Alt attribute of the image, required if imageSrc is provided.
     * Can be set to '' (empty string) if the image is described
     * in text nearby
     */
    imageAlt: {
      type: String,
      default: undefined,
    },

    /**
     * Full name used to extract initials.
     */
    fullName: {
      type: String,
      default: '',
    },

    /**
     * Makes the avatar focusable and interactive,
     * emits a click event when clicked.
     */
    interactive: {
      type: Boolean,
      default: false,
    },

    /**
     * @deprecated Use interactive instead.
     */
    clickable: {
      type: Boolean,
      default: null,
    },

    /**
     * Descriptive label for the icon.
     * To avoid a11y issues, set this prop if clickable and iconName are set.
     */
    iconAriaLabel: {
      type: String,
      default: undefined,
    },

    /**
     * When true, renders the avatar with a transparent background and no color.
     * Useful for displaying icons that should not have a colored background,
     * such as channel or navigation icons.
     */
    iconOnly: {
      type: Boolean,
      default: false,
    },

    /**
     * When true, renders the avatar in a desaturated/washed-out state.
     * Use this to indicate that a user is deactivated or inactive.
     */
    deactivated: {
      type: Boolean,
      default: false,
    },

    /**
     * Renders an AI agent avatar. Use it only for AI agents, never for people. A pattern of dots is drawn over
     * the avatar color instead of an image, initials or icon. The avatar keeps the same shape and sizes as every
     * other avatar. Color is still set with `seed`, `family` and `variant`.
     * Like an image over initials, the glyph takes precedence: `imageSrc`, `fullName`, `presence`, `group`,
     * `iconOnly` and the `icon` slot are ignored.
     * The glyph is decorative: show the agent's name next to the avatar (for example "Sarah, AI agent"),
     * or set `aria-label` on the avatar. Without an `aria-label` or `aria-labelledby` the avatar is hidden from
     * assistive technology. With `interactive`, set `aria-label` so the button has a name.
     * @values plus-fold, ring-turn, ring-hand-off, grid-turn, saltire-turn
     */
    glyph: {
      type: String,
      default: undefined,
      validator: AVATAR_GLYPH_VALIDATOR,
    },

    /**
     * Plays the glyph's motion while the agent is speaking, thinking or acting. When false the glyph finishes its current loop, then rests.
     * Motion stops for people who prefer reduced motion. Only applies when `glyph` is set.
     */
    glyphActive: {
      type: Boolean,
      default: false,
    },

    /**
     * Accessible name for the avatar. A glyph avatar with a name is exposed as an image. Without one it is hidden
     * from assistive technology. With `interactive`, it names the button.
     */
    ariaLabel: {
      type: String,
      default: undefined,
    },

    /**
     * Id of the element that names the avatar. Use it instead of `ariaLabel` when the name is visible.
     */
    ariaLabelledby: {
      type: String,
      default: undefined,
    },
  },

  emits: [
    /**
     * Avatar click event
     *
     * @event click
     * @type {PointerEvent | KeyboardEvent}
     */
    'click',
  ],

  data () {
    return {
      AVATAR_SIZE_MODIFIERS,
      AVATAR_KIND_MODIFIERS,
      AVATAR_PRESENCE_SIZE_MODIFIERS,
      AVATAR_GLYPH_OFFSET,
      AVATAR_GLYPH_VIEWBOX,
      AVATAR_GLYPH_RIPPLE_LOOP_SECONDS,
      imageLoadedSuccessfully: null,
      formattedInitials: '',
      initializing: false,
      hasSlotContent,
      anchorHue: 0,
      // Stays true after glyphActive turns off until the running loop ends, so the motion finishes instead of snapping.
      glyphPlaying: this.glyphActive,
      glyphStopTimer: null,
    };
  },

  computed: {
    // A glyph avatar always has a color background, so icon-only doesn't apply.
    resolvedIconOnly () {
      return this.iconOnly && !this.glyphRender;
    },

    resolvedInteractive () {
      return this.clickable ?? this.interactive;
    },

    /**
     * Random family/variant, cached so unseeded avatars keep one color
     * instead of re-rolling on every render. Recomputes only when seed changes.
     */
    randomFamilyVariant () {
      return getRandomFamilyVariant(this.seed);
    },

    iconDataQa () {
      return 'dt-avatar-icon';
    },

    avatarClasses () {
      return [
        'd-avatar',
        AVATAR_SIZE_MODIFIERS[this.validatedSize],
        this.avatarClass,
        {
          'd-avatar--group': this.showGroup,
          'd-avatar--group-digits-2': this.showGroup && String(this.formattedGroup).length === 2,
          'd-avatar--group-digits-3': this.showGroup && String(this.formattedGroup).length >= 3,
          'd-avatar--clickable': this.resolvedInteractive,
          'd-avatar--presence': this.presence && !this.showGroup && !this.glyphRender,
          'd-avatar--icon-only': this.resolvedIconOnly,
          'd-avatar--deactivated': this.deactivated,
          'd-avatar--glyph': !!this.glyphRender,
          'd-avatar--glyph-active': !!this.glyphRender && (this.glyphActive || this.glyphPlaying),
        },
      ];
    },

    // A glyph is an image only when a consumer names it; otherwise it is decorative (the SVG is aria-hidden)
    // and the adjacent text, for example the agent's name, is what assistive technology reads.
    glyphIsNamedImage () {
      return !!this.glyphRender && !this.resolvedInteractive &&
        !!(this.ariaLabel || this.ariaLabelledby);
    },

    glyphRender () {
      return this.glyph ? getGlyphRender(this.glyph, this.validatedSize) : null;
    },

    showGroup () {
      return !this.glyphRender && AVATAR_GROUP_VALIDATOR(this.group);
    },

    formattedGroup () {
      const size = String(this.validatedSize);
      // Sizes 100-250 cap at 2 digits — too small for 3
      const smallSizes = ['xs', '100', '150', '200', '250'];
      const maxDigits = smallSizes.includes(size) ? 2 : 3;
      if (maxDigits === 2) {
        return this.group > 9 ? '9+' : this.group;
      }
      return this.group > 99 ? '99+' : this.group;
    },

    validatedSize () {
      return this.size;
    },

    showImage () {
      return !this.glyphRender && this.imageLoadedSuccessfully !== false && this.imageSrc;
    },
  },

  watch: {
    fullName: {
      immediate: true,
      handler () {
        this.formatInitials();
      },
    },

    size: {
      immediate: true,
      handler () {
        this.formatInitials();
      },
    },

    group: {
      immediate: true,
      handler () {
        this.formatInitials();
      },
    },

    // A glyph set again while a stop is pending must not inherit the old glyph's motion.
    glyph () {
      if (!this.glyphActive) this.stopGlyph();
    },

    // The image element is recreated when the glyph is cleared, so its error handling is bound again.
    glyphRender (render, previous) {
      if (!render && previous && this.imageSrc) this.setImageListeners();
    },

    glyphActive (active) {
      if (active) {
        this.clearGlyphStopTimer();
        this.glyphPlaying = true;
        return;
      }
      // Let the running loop finish (see onGlyphIteration). The timer covers the case where no
      // animation runs, such as reduced motion, so no iteration event ever arrives.
      if (this.glyphPlaying) {
        this.glyphStopTimer = setTimeout(this.stopGlyph, GLYPH_STOP_FALLBACK_MS);
      }
    },

    imageSrc (newSrc) {
      this.imageLoadedSuccessfully = null;
      if (!newSrc) return;

      this.validateProps();
      this.setImageListeners();
    },
  },

  mounted () {
    this.validateProps();
    this.setImageListeners();
    // Only read anchor hue for fallback computation in browsers without oklch() support
    if (!supportsOklch) {
      this.readAnchorHue();
    }
  },

  beforeUnmount () {
    this.clearGlyphStopTimer();
  },

  methods: {
    onGlyphIteration () {
      if (!this.glyphActive && this.glyphPlaying) this.stopGlyph();
    },

    stopGlyph () {
      this.clearGlyphStopTimer();
      this.glyphPlaying = false;
    },

    clearGlyphStopTimer () {
      clearTimeout(this.glyphStopTimer);
      this.glyphStopTimer = null;
    },

    // These read $slots, which is not reactive, so they must not be cached as computeds.
    hasOverlayIcon () {
      return hasSlotContent(this.$slots.overlayIcon);
    },

    isIconType () {
      return !this.glyphRender && hasSlotContent(this.$slots.icon);
    },

    /**
     * Compute family from props, color prop, or random
     */
    getFamily () {
      // Icon-type avatars don't use color
      if (this.isIconType()) return undefined;

      // Explicit family prop takes precedence
      if (this.family !== undefined) return this.family;

      // Color prop (converted to family/variant)
      if (this.color !== undefined) {
        const parsed = colorToFamilyVariant(this.color);
        if (parsed) return parsed.family;
      }

      // Random based on seed
      const random = this.randomFamilyVariant;
      return random.family;
    },

    /**
     * Compute variant from props, color prop, or random
     */
    getVariant () {
      // Icon-type avatars don't use color
      if (this.isIconType()) return undefined;

      // Explicit variant prop takes precedence
      if (this.variant !== undefined) return this.variant;

      // Color prop (converted to family/variant)
      if (this.color !== undefined) {
        const parsed = colorToFamilyVariant(this.color);
        if (parsed) return parsed.variant;
      }

      // Random based on seed
      const random = this.randomFamilyVariant;
      return random.variant;
    },

    /**
     * Compute inline styles for fallback color in browsers that don't support oklch()
     */
    avatarStyles () {
      const baseStyles = [];

      // Spread the first idle ripple of each glyph avatar, so avatars on one screen don't ripple in step
      if (this.glyphRender) {
        baseStyles.push({ '--avatar-glyph-idle-delay': `${getGlyphIdleDelay(this.seed ?? this.id)}s` });
      }

      // Only compute hex fallback for browsers that don't support oklch()
      if (!supportsOklch && !this.isIconType() && this.getFamily() && this.getVariant() !== undefined) {
        const fallbackHex = computeAvatarHex(this.getFamily(), this.getVariant(), this.anchorHue);
        baseStyles.push({ '--avatar-color-background': fallbackHex });
      }

      return baseStyles.length > 0 ? baseStyles : undefined;
    },

    glyphDotClass (glyphDot) {
      if (glyphDot.fold) return 'd-avatar__glyph-fold';
      if (glyphDot.handOff) return `d-avatar__glyph-hand-off-${glyphDot.handOff.step}`;
      return undefined;
    },

    // The motion distance reaches the CSS keyframes through custom properties, in glyph units.
    glyphDotStyle (glyphDot) {
      const move = glyphDot.fold ?? glyphDot.handOff;
      if (!move) return undefined;
      return { '--avatar-glyph-dx': `${move.dx}px`, '--avatar-glyph-dy': `${move.dy}px` };
    },

    overlayClasses () {
      return [
        'd-avatar__overlay',
        this.overlayClass,
        { 'd-avatar__overlay-icon': this.hasOverlayIcon() },
      ];
    },

    async setImageListeners () {
      await this.$nextTick();
      const el = this.$refs.avatarImage;
      if (!el) return;

      el.addEventListener('load', () => this._loadedImageEventHandler(el), { once: true });
      el.addEventListener('error', () => this._erroredImageEventHandler(el), { once: true });
    },

    formatInitials () {
      const initials = extractInitialsFromName(this.fullName);
      const size = String(this.validatedSize);

      // xs/100 are too small for initials
      if (size === 'xs' || size === '100') {
        this.formattedInitials = '';
      // sm/150/200 show single initial
      } else if (size === 'sm' || size === '150' || size === '200') {
        this.formattedInitials = initials[0];
      } else {
        this.formattedInitials = initials;
      }
    },

    /**
     * Read the anchor hue from CSS custom property for fallback computation
     */
    readAnchorHue () {
      try {
        const hueValue = getComputedStyle(document.documentElement)
          .getPropertyValue('--dt-avatar-anchor-hue')
          .trim();
        this.anchorHue = parseFloat(hueValue) || 0;
      } catch {
        this.anchorHue = 0;
      }
    },

    _loadedImageEventHandler (el) {
      this.imageLoadedSuccessfully = true;
      el.classList.remove('d-d-none');
    },

    _erroredImageEventHandler (el) {
      this.imageLoadedSuccessfully = false;
      el.classList.add('d-d-none');
    },

    validateProps () {
      // A glyph never renders the image, so its alt text is not required.
      if (this.imageSrc && this.imageAlt === undefined && !this.glyphRender) {
        console.error('image-alt required if image-src is provided. Can be set to "" (empty string) if the image is described in text nearby');
      }

      if (this.glyphRender && this.resolvedInteractive && !this.ariaLabel && !this.ariaLabelledby) {
        console.error('aria-label or aria-labelledby required on an interactive glyph avatar, so the button has an accessible name');
      }
    },

    handleClick (e) {
      if (!this.resolvedInteractive) return;
      this.$emit('click', e);
    },
  },
};
</script>
