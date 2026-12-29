<template>
  <dt-stack
    v-if="category === 'color'"
    direction="row"
    justify="center"
    align="center"
    class="d-bar-300 d-hmn-50 colorRectangle"
    :style="getColorStyle"
  >
    <dt-text
      v-if="isForeground || isLink"
      as="p"
      kind="headline"
      :size="500"
      :class="{ 'link-example': isLink }"
    >
      Ag
    </dt-text>
  </dt-stack>
  <dt-stack
    v-if="category === 'typography' || category === 'text'"
    direction="row"
    justify="center"
    align="center"
    class="d-hmn-50"
  >
    <div :style="getTypographyStyle">
      Ag
    </div>
  </dt-stack>
  <div
    v-if="category === 'shadow'"
    class="d-bar-300 d-hmn-50"
    :style="getShadowStyle"
  />
  <div
    v-if="category === 'blur'"
    class="blurPreview d-ps-relative d-of-hidden d-h-50 d-bar-300 d-bgc-primary"
    :style="getBlurStyle"
    aria-hidden="true"
  />
  <div
    v-if="category === 'size' || category === 'layout'"
    class="sizeRectangle"
    :style="getSizeStyle"
  />
  <div v-if="category === 'space' || category === 'spacing'" class="space">
    <div v-if="displaySpaceReference" :class="[{ percentage: isPercentage }, 'spaceReference', 'spaceBefore']">
      A
    </div>
    <div
      class="spaceRectangle"
      :style="getSizeStyle"
    />
    <div
      v-if="displaySpaceReference"
      :class="[{ percentage: isPercentage }, 'spaceReference']"
      :style="getSpaceAfterStyle"
    >
      B
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { withBase } from 'vuepress/client';
import { CATEGORY_MAP } from './constants';

const TYPOGRAPHY_KEY_MAP = {
  family: 'font-family',
  size: 'font-size',
  'line-height': 'line-height',
  weight: 'font-weight',
  'text-case': 'text-transform',
};

const SHADOW_COMPOSITION_TOKENS = ['small', 'medium', 'large', 'extra-large', 'card', 'focus', 'focus-inset', 'focus-outset'];

const isTypography = (name, key) => name.includes('--dt-typography') && name.includes(key);
const isText = (name, key) => name.includes('--dt-text') && name.includes(key);
const isFont = (name, key) => name.includes(`--dt-font-${key}`);
const getRectSizeStyle = (value) => {
  if (value.endsWith('%')) return { 'inline-size': value };
  if (value.endsWith('px')) {
    const px = Math.abs(parseFloat(value));
    if (px <= 128) return { 'inline-size': `${px}px` };
    return null;
  }
  const size = parseFloat(value.replace('rem', ''));
  if (size < 12.8 && size > -12.8) return { 'inline-size': `${Math.abs(size)}rem` };
  return null;
};

const props = defineProps({
  category: {
    type: String,
    default: 'color',
    validator: (v) => Object.keys(CATEGORY_MAP).includes(v),
  },

  name: {
    type: String,
    default: '',
  },

  value: {
    type: String,
    default: '',
  },

  mode: {
    type: String,
    required: true,
  },
});

const isForeground = computed(() => {
  return props.name.includes('foreground');
});

const isLink = computed(() => {
  return props.name.includes('link');
});

const getColorStyle = computed(() => {
  if (props.name.includes('opacity')) {
    return { background: `rgba(0, 0, 0, ${props.value})` };
  }
  if (props.name.includes('border')) return getBorderStyle();
  if (isForeground.value || isLink.value) {
    return { backgroundColor: foregroundBackgroundColor.value, color: props.value };
  }
  return { background: props.value };
});

const getBorderStyle = () => {
  if (props.name.includes('border-ai')) {
    return {
      background: `linear-gradient(var(--dt-color-neutral-white), var(--dt-color-neutral-white)) padding-box,
      ${props.value} border-box`,
      borderWidth: 'var(--dt-size-border-200)',
      borderColor: 'transparent',
    };
  }
  return { border: `var(--dt-size-border-200) solid ${props.value}` };
};

const foregroundBackgroundColor = computed(() => {
  if (props.mode === 'light') {
    if (props.name.includes('inverted')) {
      return 'var(--dt-color-neutral-black)';
    }
    return 'var(--dt-color-neutral-white)';
  }
  if (props.name.includes('inverted')) {
    return 'var(--dt-color-neutral-white)';
  }
  return 'var(--dt-color-neutral-black)';
});

const getTypographyStyle = computed(() => {
  for (const key in TYPOGRAPHY_KEY_MAP) {
    if (isFont(props.name, key) || isTypography(props.name, key) || isText(props.name, key)) {
      return { [TYPOGRAPHY_KEY_MAP[key]]: props.value };
    }
  }
  if (props.name.startsWith('var(--dt-typography') || props.name.startsWith('var(--dt-text')) {
    return `font: ${props.value}`;
  }
  return null;
});

const getShadowStyle = computed(() => {
  if (SHADOW_COMPOSITION_TOKENS.some(name => props.name.endsWith(`${name})`))) {
    return { 'box-shadow': props.value };
  }
  return null;
});

const getBlurStyle = computed(() => {
  return {
    '--blur-radius': props.value,
    '--blur-image': `url(${withBase('/assets/images/puffin.jpg')})`,
  };
});

const getSizeStyle = computed(() => {
  if (props.name.includes('radius')) {
    if (props.name.includes('circle')) {
      return { 'inline-size': 'var(--dt-layout-50)', borderRadius: props.value };
    }
    return { 'inline-size': 'var(--dt-layout-100-percent)', borderRadius: props.value };
  }
  if (props.name.includes('border')) {
    return {
      'inline-size': 'var(--dt-layout-100-percent)',
      backgroundColor: 'var(--dt-color-neutral-transparent)',
      border: `${props.value} solid var(--dt-color-border-brand)`,
    };
  }
  return getRectSizeStyle(props.value);
});

const displaySpaceReference = computed(() => {
  if (props.value.endsWith('%')) return true;
  const value = parseFloat(props.value.replace('rem', ''));
  return (value < 12.8 && value > -12.8);
});

const getSpaceAfterStyle = computed(() => {
  return { 'inset-inline-start': props.value };
});

const isPercentage = computed(() => props.value.endsWith('%'));
</script>

<style scoped lang="less">
.colorRectangle {
  border: var(--dt-size-border-100) dashed var(--dt-color-border-subtle)
}

.link-example {
  border-block-end: var(--dt-size-border-200) solid;
  line-height: initial;
}

.blurPreview::before {
  content: '';
  position: absolute;
  inset-inline: 0;
  // Extend the photo above and below the crop for large blur radii.
  inset-block: calc(-3 * var(--blur-radius));
  // Crop the photo instead of shrinking it enough to reveal a second tile.
  background: var(--blur-image) center / max(100%, var(--dt-layout-100)) auto repeat-y;
  filter: blur(var(--blur-radius));
}

.sizeRectangle {
  block-size: var(--dt-layout-50);
  background-color: var(--dt-color-surface-brand-strong);
  border-radius: var(--dt-size-radius-300);
  inline-size: 0;
}

.spaceRectangle {
  block-size: var(--dt-layout-50);
  background-color: var(--dt-color-surface-brand-strong);
  inline-size: 0;
}

.space {
  display: flex;
  position: relative;
}

.spaceReference {
  block-size: var(--dt-layout-50);
  inline-size: var(--dt-layout-25);
  background-color: var(--dt-color-surface-moderate);
  display: flex;
  align-items: center;
  justify-content: center;
  font: var(--dt-typography-body-sm);
  color: var(--dt-color-foreground-muted);
  padding: var(--dt-spacing-100) var(--dt-spacing-25);
  border-start-end-radius: var(--dt-size-radius-300);
  border-end-end-radius: var(--dt-size-radius-300);
  &.spaceBefore {
    border-radius: var(--dt-size-radius-0);
    border-start-start-radius: var(--dt-size-radius-300);
    border-end-start-radius: var(--dt-size-radius-300);
  }
}

.spaceReference.percentage {
  position: absolute;
  &.spaceBefore {
    inset-inline-end: 100%;
  }
}
</style>
