import { shallowRef } from 'vue';

const TEXT_SIZE_TO_CSS_SUFFIX = {
  100: 'xs',
  200: 'sm',
  300: 'md',
  400: 'lg',
  500: 'xl',
  600: '2xl',
  700: '3xl',
};

const LAYOUT_PERCENT_VALUE = /^(\d+)p$/;

const tokenCache = shallowRef(new Map());

let measureEl = null;

/**
 * Invalidates cached values and the controls that display them so they are
 * re-read from live CSS on theme changes.
 */
export function clearTokenCache () {
  tokenCache.value = new Map();
}

function getMeasureElement () {
  if (!measureEl) {
    measureEl = document.createElement('div');
    measureEl.style.cssText = 'position:fixed;top:-9999px;left:-9999px;visibility:hidden;pointer-events:none;';
    document.body.appendChild(measureEl);
  }
  return measureEl;
}

/**
 * Resolves a CSS custom property to its computed value by applying it
 * to a measurable property on a hidden element.
 *
 * @param {string} varName - CSS custom property name (e.g. '--dt-spacing-200')
 * @param {string} [cssProperty] - CSS property used to resolve the value
 * @returns {string|null} Resolved value (e.g. '16px') or null
 */
function resolveCssVar (varName, cssProperty = 'width') {
  const SENTINEL = '8739.5px';
  const el = getMeasureElement();
  el.style[cssProperty] = `var(${varName}, ${SENTINEL})`;
  const resolvedWidth = getComputedStyle(el)[cssProperty];
  el.style[cssProperty] = '';
  if (!resolvedWidth || resolvedWidth === 'auto' || resolvedWidth === SENTINEL) return null;
  // jsdom echoes unresolved var() expressions in computed style (real browsers
  // always substitute), so fall back to the raw :root text for tests.
  if (resolvedWidth.startsWith('var(')) return resolveRootVar(varName);
  return resolvedWidth;
}

/**
 * Formats a pixel string for display: strips trailing zeros, rounds to 1 decimal.
 *
 * @param {string} pxValue - e.g. '16px', '12.800000190734863px'
 * @returns {string} e.g. '16px', '12.8px'
 */
function formatPx (pxValue) {
  // Non-px values pass through untouched (e.g. raw :root text from the jsdom fallback).
  if (!pxValue.endsWith('px')) return pxValue;
  const num = parseFloat(pxValue);
  if (isNaN(num)) return pxValue;
  const rounded = Math.round(num * 10) / 10;
  return `${rounded}px`;
}

/**
 * Resolves a token value to a human-readable display string.
 *
 * @param {string} category - The token category (e.g. 'spacing', 'icon-size', 'typography-size',
 *   'typography-variant', 'component-typography:badge')
 * @param {string|number} value - The prop value (e.g. '200', '300')
 * @param {object} [propValues] - Current prop values (needed for typography-size to read 'kind' and 'variant')
 * @returns {string|null} Display string (e.g. '16px', '16px / 1.6', '11px / 20px') or null
 */
export function resolveTokenValue (category, value, propValues) {
  const cache = tokenCache.value;
  const cacheKey = `${category}:${value}:${propValues?.kind ?? ''}:${propValues?.variant ?? ''}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  let result = null;

  // Support colon syntax: 'typography-size:label', 'color:d-fc:color'
  const [baseCategory, ...categoryArgs] = category.split(':');

  switch (baseCategory) {
    case 'spacing':
      result = resolveSpacing(value);
      break;
    case 'icon-size':
      result = resolveIconSize(value);
      break;
    case 'typography-size':
      result = resolveTypographySize(value, propValues, categoryArgs[0]);
      break;
    case 'typography-variant':
      result = resolveTypographyVariant(value);
      break;
    case 'line-height':
      result = resolveLineHeight(value);
      break;
    case 'component-size':
      if (categoryArgs[0]) result = resolveComponentSize(categoryArgs[0], value);
      break;
    case 'component-typography':
      if (categoryArgs[0]) result = resolveComponentTypography(categoryArgs[0], value);
      break;
    case 'color':
      if (categoryArgs[0]) result = resolveColor(categoryArgs[0], categoryArgs[1] || 'color', value);
      break;
    case 'border-width':
      result = resolveBorderWidth(value);
      break;
    case 'border-radius':
      result = resolveBorderRadius(value);
      break;
    case 'layout':
      result = resolveLayout(value);
      break;
    case 'coordinate':
      result = resolveCoordinate(value);
      break;
    case 'z-index':
      result = resolveZIndex(value);
      break;
  }

  cache.set(cacheKey, result);
  return result;
}

/**
 * Resolves a computed color from CSS classes applied to the measure element.
 *
 * classPrefix patterns:
 *   'class[attr]'       — sets attr=value, reads from child element (avatar family)
 *   'class--'           — applies 'class class--{value}' (BEM modifier)
 *   'class--modifier-'  — applies 'class class--modifier-{value}' (BEM sub-modifier)
 *   'class'             — applies 'class-{value}' (utility class)
 *
 * cssProperty patterns:
 *   'color', 'backgroundColor'  — standard computed style property
 *   '--custom-prop'             — read via getPropertyValue
 *   '--custom-prop-'            — value appended: '--x-' + 'foo' → '--x-foo'
 */
function resolveColor (classPrefix, cssProperty, value) {
  const el = getMeasureElement();
  const bracketMatch = classPrefix.match(/^(.+)\[(.+)\]$/);
  try {
    if (bracketMatch) {
      el.className = bracketMatch[1];
      el.setAttribute(bracketMatch[2], value);
      // Avatar family needs a child element for OKLCH color computation
      // (background-color is on .d-avatar__canvas-inner, inheriting vars from parent)
      if (bracketMatch[2] === 'data-avatar-family') {
        el.setAttribute('data-avatar-variant', '3');
        let child = el.firstElementChild;
        if (!child) {
          child = document.createElement('div');
          el.appendChild(child);
        }
        child.className = `${bracketMatch[1]}__canvas-inner`;
      }
    // BEM modifier pattern: prefix contains '--' (e.g., 'd-badge--', 'd-badge--decorate-')
    // → class = 'd-badge d-badge--{value}' or 'd-badge d-badge--decorate-{value}'
    } else if (classPrefix.includes('--')) {
      const base = classPrefix.slice(0, classPrefix.indexOf('--'));
      el.className = `${base} ${classPrefix}${value}`;
    // Utility pattern: no '--' (e.g., 'd-fc')
    // → class = 'd-fc-{value}'
    } else {
      el.className = `${classPrefix}-${value}`;
    }
    const target = (bracketMatch && el.firstElementChild) || el;
    const styles = getComputedStyle(target);
    // Custom property that ends with '-' gets value appended (e.g., '--presence-color-background-' + 'active')
    const propName = cssProperty.endsWith('-') ? `${cssProperty}${value}` : cssProperty;
    const resolved = propName.startsWith('--')
      ? styles.getPropertyValue(propName).trim()
      : styles[propName];
    if (!resolved || resolved === 'rgba(0, 0, 0, 0)' || resolved === 'transparent') return null;
    return resolved;
  } finally {
    el.className = '';
    if (bracketMatch) {
      el.removeAttribute(bracketMatch[2]);
      el.removeAttribute('data-avatar-variant');
      if (el.firstElementChild) el.removeChild(el.firstElementChild);
    }
  }
}

function resolveSpacing (value) {
  const px = resolveCssVar(`--dt-spacing-${value}`);
  return px ? formatPx(px) : null;
}

function resolveIconSize (value) {
  const px = resolveCssVar(`--dt-icon-size-${value}`);
  return px ? formatPx(px) : null;
}

function resolveBorderWidth (value) {
  const px = resolveCssVar(`--dt-size-border-${value}`);
  return px ? formatPx(px) : null;
}

function resolveBorderRadius (value) {
  const px = resolveCssVar(`--dt-size-radius-${value}`);
  if (!px) return null;
  // 'pill' and 'circle' resolve to very large / percentage
  // values — show the token name instead of a meaningless px.
  if (value === 'pill' || value === 'circle') return value;
  return formatPx(px);
}

function resolveLayout (value) {
  // Percent props ('33p', '66p') display as the integer percentage, matching
  // the prop name — avoids float drift from tokens like --dt-layout-33-percent
  // which resolves to 33.333%.
  const percentMatch = String(value).match(LAYOUT_PERCENT_VALUE);
  if (percentMatch) return `${percentMatch[1]}%`;
  const px = resolveCssVar(`--dt-layout-${value}`);
  return px ? formatPx(px) : null;
}

function resolveCoordinate (value) {
  const stringValue = String(value);
  const negative = stringValue.startsWith('n');
  const stop = negative ? stringValue.slice(1) : stringValue;

  const percentMatch = stop.match(LAYOUT_PERCENT_VALUE);
  if (percentMatch) return `${negative ? '-' : ''}${percentMatch[1]}%`;

  if (negative) {
    const px = resolveCssVar(`--dt-spacing-${stop}-negative`, 'marginLeft');
    return px ? formatPx(px) : null;
  }

  return resolveSpacing(value);
}

function resolveZIndex (value) {
  return resolveRootVar(`--zi-${value}`);
}

// Reads a custom property as raw text off :root — for unitless tokens that
// resolveCssVar's width-measurement trick cannot handle.
function resolveRootVar (varName) {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(varName)
    .trim();
  return raw || null;
}

function resolveComponentSize (componentClass, value) {
  const el = getMeasureElement();
  try {
    // Apply the size modifier class to set the CSS custom property,
    // then read it via width. The actual dimension lives on a child element
    // (e.g. .d-avatar__canvas), but the custom property is set on the root.
    el.className = `d-${componentClass} d-${componentClass}--size-${value}`;
    el.style.width = `var(--${componentClass}-size-shape)`;
    const size = getComputedStyle(el).width;
    if (!size || size === 'auto' || size === '0px') return null;
    return formatPx(size);
  } finally {
    el.className = '';
    el.style.width = '';
  }
}

function resolveLineHeight (value) {
  return resolveRootVar(`--dt-font-line-height-${value}`);
}

// Measures the font size and line-height a component's own size modifier produces,
// instead of a generic text class the component may not use.
function resolveComponentTypography (componentClass, value) {
  const className = `d-${componentClass} d-${componentClass}--size-${value}`;
  return resolveTypographyMetrics(className, { lineHeightInPixels: true });
}

function resolveTypographyMetrics (className, { lineHeightInPixels = false } = {}) {
  const el = getMeasureElement();
  let fontSize, lineHeight;
  try {
    el.className = className;
    el.textContent = 'X';
    const styles = getComputedStyle(el);
    fontSize = styles.fontSize;
    lineHeight = styles.lineHeight;
  } finally {
    el.className = '';
    el.textContent = '';
  }

  if (!fontSize || fontSize === '0px') return null;

  const formattedSize = formatPx(fontSize);
  if (lineHeightInPixels) {
    return lineHeight.endsWith('px') ? `${formattedSize} / ${formatPx(lineHeight)}` : formattedSize;
  }
  if (lineHeight && lineHeight !== 'normal') {
    const lhNum = parseFloat(lineHeight);
    const fsNum = parseFloat(fontSize);
    if (!isNaN(lhNum) && !isNaN(fsNum) && fsNum > 0) {
      const ratio = Math.round((lhNum / fsNum) * 10) / 10;
      return `${formattedSize} / ${ratio}`;
    }
  }
  return formattedSize;
}

function resolveTypographyVariant (value) {
  const match = String(value).match(/^(headline|body|label|code)-(.+)$/);
  if (!match) return null;

  return resolveTypographyMetrics(`d-text-${match[1]}--${match[2]}`);
}

function resolveTypographySize (value, propValues, kindOverride) {
  if (!kindOverride && (propValues?.variant || !propValues?.kind)) {
    const px = resolveCssVar(`--dt-font-size-${value}`);
    return px ? formatPx(px) : null;
  }

  const kind = kindOverride || propValues?.kind || 'body';
  const suffix = TEXT_SIZE_TO_CSS_SUFFIX[value];
  if (!suffix) return null;
  return resolveTypographyMetrics(`d-text-${kind} d-text-${kind}--${suffix}`);
}
