/**
 * Verification harness — mounts the REAL DtButton so getComputedStyle reads the
 * component as it actually renders, not a synthetic <button> with classes on it.
 * A synthetic button keeps the UA `appearance` and misses the reset, which makes
 * every colour reading wrong.
 */
import { createApp, reactive, h, provide, defineComponent } from 'vue';
import * as dialtoneVue from '@dialpad/dialtone-vue';
import { DtIconClose } from '@dialpad/dialtone-icons/vue3';
// Theme first: it defines the --dt-* custom properties. Without it every
// `calc(var(--dt-…))` in the component rules is invalid and silently dropped,
// and the button reports UA defaults.
// Theme first: it defines the --dt-* custom properties. Without it every
// `calc(var(--dt-…))` in the component rules is invalid and silently dropped,
// and the button reports UA defaults.
import '../../../dialtone-css/lib/dist/dialtone-default-theme.css';
// Dark-mode values live ONLY in the layered token CSS, scoped to
// [data-dt-mode="light"|"dark"]. The default theme file defines the light
// palette on :root and carries no dark variable block at all, so without these
// two imports setting data-dt-mode="dark" changes nothing and a "dark" reading
// is silently the light palette. Both files are attribute-scoped, so they are
// inert until the attribute is set and cannot disturb light-mode runs.
import '../../../dialtone-tokens/dist/css/layered/tokens-base-colors.css';
import '../../../dialtone-tokens/dist/css/layered/tokens-dp-colors.css';
import '../../../dialtone-css/lib/dist/dialtone.css';
// A segmented-control item's divider, for an item mounted on its own (see the file).
import './segmented-control-divider.css';
// A tab's selected underline, for a tab mounted on its own (see the file).
import './tab-list.css';
// Surfaces of a known width for components that fill the space they are given (see the file).
import './container-widths.css';
import './overlay-inline.css';
import './breadcrumb-separator.css';
import './keyboard-shortcut-item.css';
import './choice-stack.css';

let mountCounter = 0;
const state = reactive({ component: 'DtButton', props: {}, label: 'Button', slots: [], rootClass: null, provideNames: [], remountKey: '' });

/**
 * CONTEXT THE COMPONENT INJECTS FROM A PARENT IT IS NEVER MOUNTED INSIDE.
 *
 * DtSegmentedControlItem takes its size and its selected state from the group it sits in
 * (`inject`), so mounted alone it is always unselected and always the default size, and the
 * variants it exists to show cannot be rendered. A config's `props()` may carry `__provide`:
 * { EXPORTED_KEY_NAME: value }, which is taken out of the props and provided around the component
 * by a component that renders only its child, so the measured root is still the component.
 */
const provided = {};
const Provider = defineComponent({
  props: { names: { type: Array, default: () => [] } },
  setup (props, { slots }) {
    // An exported symbol (DtSegmentedControl's context key), or else the name itself: DtTab injects
    // 'groupContext' and 'setFocus' by string. A value of '$noop' stands for a function, which cannot
    // cross from the config to the page.
    for (const n of props.names) provide(dialtoneVue[n] ?? n, provided[n] === '$noop' ? () => {} : provided[n]);
    return () => slots.default();
  },
});

/**
 * Turn a config's slot spec into vnodes.
 *
 * One spec is { component, props, text }; an array is several, which is what a list, a tab
 * group or a segmented control needs. Nesting is by `children`, so a tab that holds an icon
 * is expressible without a second mechanism.
 *
 * A named-but-missing component throws. Falling back to something plausible is exactly how
 * DtNotice's action slot spent weeks holding a close icon where a button belongs: it
 * rendered, so nothing failed, and what got baked into Figma was not the component.
 */
function renderSpec (spec, name) {
  if (Array.isArray(spec)) return spec.flatMap((one, i) => renderSpec(one, name + '.' + i));
  if (typeof spec === 'string') return [spec];
  const Slotted = dialtoneVue[spec.component];
  if (!Slotted) throw new Error(`slotContent for "${name}" names ${spec.component}, which dialtone-vue does not export`);
  const inner = spec.children ? { default: () => renderSpec(spec.children, name + '>') }
    : (spec.text ? { default: () => spec.text } : undefined);
  // `slotClass`: a component that forwards only `class` and `style` to its root (DtInput sends every other attribute to
  // its inner field) gets the marker as a class too, so the exemplar is found at the ROOT.
  return [h(Slotted, {
    'data-slot': name,
    ...(spec.slotClass ? { class: 'dt-harness-slot-' + name } : {}),
    ...(spec.props || {}),
  }, inner)];
}

const app = createApp({
  render () {
    const C = dialtoneVue[state.component];
    if (!C) return null;
    // Slot content matters: a component's anatomy changes when a slot is filled,
    // and those nodes are what become Figma instance-swap properties.
    // A config's `label: ''` means "this component renders its own text". Passing an
    // EMPTY default slot is not the same as passing none: Vue sees slot content, so the
    // component's own fallback never runs. DtFilterPill's `label` prop rendered nothing
    // and all 32 variants were a bare chevron; DtSelectMenu's default slot IS its
    // <option> list, so all 80 variants were an empty <select> (B-104). Both passed
    // every check, because both sides agreed about a component rendering almost nothing.
    const slots = {};
    /**
     * A CONTAINER'S CONTENT IS COMPONENTS, NOT A STRING.
     *
     * `label` fills the default slot with text, which is the whole content model for a
     * Button or a Badge and none of it for a container. DtTextList wants DtTextListItem
     * children, DtSegmentedControl wants DtSegmentedControlItem, DtTabGroup wants DtTab —
     * and an empty container has no geometry worth syncing, so these components could not
     * be measured at all.
     *
     * So a slot spec is now one child, or an array of them, and `default` is a slot name
     * like any other. Text still wins where text is what the component holds.
     */
    if ((state.slotContent || {}).default) {
      slots.default = () => renderSpec(state.slotContent.default, 'default');
    } else if (state.label !== '' && state.label != null) {
      slots.default = () => state.label;
    }
    // Slot content must be a REAL icon, not a fixed-size box. Button and Badge pass
    // an `icon-size` slot prop and the icon sizes itself from it, so a hardcoded
    // 16px span reports the wrong geometry — it made every icon-bearing button read
    // 2px taller than Figma. A plain span also ignores --icon-size entirely.
    for (const name of state.slots) {
      /**
       * NOT EVERY SLOT WANTS AN ICON.
       *
       * Every named slot used to receive a DtIconClose, whatever it was for. DtNotice and
       * DtBanner have an `action` slot that takes a BUTTON, so what got measured — and what
       * would have been baked into the Figma set as the thing a designer swaps — was a close
       * icon sitting where a button belongs. It rendered, so nothing failed; it was simply
       * not the component.
       *
       * A config can now say what a slot holds:
       *   slotContent: { action: { component: 'DtButton', props: {…}, text: 'Action' } }
       * An unspecified slot still gets the icon, which is right for the icon slots that
       * make up most of them.
       */
      const spec = (state.slotContent || {})[name];
      // `iconSize`: the default icon, at the size the config names (an overlay icon sized with its avatar).
      if (spec && spec.iconSize && !spec.component) {
        slots[name] = () => [h(DtIconClose, { 'data-slot': name, size: spec.iconSize })];
        continue;
      }
      if (spec && (spec.component || Array.isArray(spec))) {
        slots[name] = () => renderSpec(spec, name);
        continue;
      }
      // Must carry real content: components gate slots on hasSlotContent(),
      // which treats an empty element as no slot at all.
      // hasSlotContent() does slot(props).some(...) — it requires an ARRAY of
      // vnodes, not a single vnode, or the slot reads as empty.
      slots[name] = (slotProps) => [h(DtIconClose, {
        'data-slot': name,
        size: slotProps && slotProps.iconSize ? slotProps.iconSize : '200',
      })];
    }
    // Vue treats a slots object passed to h() as stable and will not re-render it
    // when only the slot set changes — key on the slot set to force a remount.
    slots.$stable = false;
    // Some components carry no spacing of their own and rely on the consumer for it —
    // DtToggle has zero gap between label and switch until a class supplies one, and
    // every Dialtone doc example supplies one. Rendering without it would depict a
    // component nobody ships.
    const subject = () => h(C, {
      ...state.props,
      ...(state.rootClass ? { class: state.rootClass } : {}),
      id: 'subject',
      key: state.slots.join('|') + '|' + (state.rootClass || '') + '|' + state.remountKey,
    }, slots);
    return state.provideNames.length
      ? h(Provider, { names: state.provideNames, key: state.provideNames.join('|') }, { default: () => [subject()] })
      : subject();
  },
});

Object.entries(dialtoneVue).forEach(([name, comp]) => {
  if (name.endsWith('Directive') && typeof comp?.install === 'function') app.use(comp);
  else if (name.startsWith('Dt') && typeof comp === 'object' && comp !== null) app.component(name, comp);
});

app.mount('#root');

// Exposed so tooling can ask what this harness can actually render instead of guessing at
// export names. Read-only; nothing in the pipeline depends on it.
window.__dt = Object.fromEntries(Object.keys(dialtoneVue)
  .filter(k => /^Dt/.test(k) && typeof dialtoneVue[k] === 'object' && dialtoneVue[k] !== null)
  .map(k => [k, true]));

// Driven from Playwright.
window.__setMode = (mode) => {
  if (mode) document.documentElement.setAttribute('data-dt-mode', mode);
  else document.documentElement.removeAttribute('data-dt-mode');
  void document.documentElement.offsetWidth;
  return document.documentElement.getAttribute('data-dt-mode');
};

window.__setProps = async (component, props, opts = {}) => {
  state.component = component;
  const { __provide: toProvide, ...ownProps } = props || {};
  for (const [name, value] of Object.entries(toProvide || {})) {
    if (value === '$noop') { provided[name] = '$noop'; continue; }
    if (typeof provided[name] !== 'object') provided[name] = reactive({});
    for (const k of Object.keys(provided[name])) delete provided[name][k];
    Object.assign(provided[name], value);
  }
  state.provideNames = Object.keys(toProvide || {});
  // A string `$date:<ISO>` stands for a Date (props typed Date, such as DtDatepicker's), which JSON cannot carry.
  for (const [k, v] of Object.entries(ownProps)) {
    if (typeof v === 'string' && v.startsWith('$date:')) ownProps[k] = new Date(v.slice(6));
  }
  state.props = ownProps;
  if (opts.label !== undefined) state.label = opts.label;
  state.slots = opts.slots || [];
  state.slotContent = opts.slotContent || {};
  state.rootClass = opts.rootClass || null;
  state.omitClasses = opts.omitClasses || [];
  state.flattenZeroBoxes = !!opts.flattenZeroBoxes;
  // `remount`: a component that copies a prop into its own data at mount (DtFilterPill's `filters`) keeps the first
  // variant's value when the harness reuses the instance, so each variant gets a fresh mount.
  state.remountKey = opts.remount ? String(++mountCounter) : '';
  state.omitSelectors = opts.omitSelectors || [];
  state.bakeSvgTransform = !!opts.bakeSvgTransform;
  state.bakeSvgStrokes = !!opts.bakeSvgStrokes;
  // The surface the component sits on: outside the measured tree (`#root > *`), so it cannot be
  // measured as part of the component.
  document.getElementById('root').className = opts.containerClass || '';
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  // `blurFocus`: a component that focuses itself on mount (DtDatepicker's month header) is measured with a focus
  // ring on whichever render came first. Forced pseudo-states do not need DOM focus, so it is dropped.
  if (opts.blurFocus && document.activeElement && document.activeElement !== document.body) {
    document.activeElement.blur();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
  // `setAttributes`: attributes set on elements after the render, for a state the component derives from something the variant
  // must not change (DtPagination disables its previous button on the first page: the variants that differ only in which
  // buttons are disabled render the same pages, and the attribute is what a disabled button is).
  for (const a of opts.setAttributes || []) {
    document.querySelectorAll('#root ' + a.selector).forEach(el => el.setAttribute(a.name, a.value === undefined ? '' : a.value));
  }
  if ((opts.setAttributes || []).length) await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  // `focusSelector`: focus an element after the render, for a component that shows something only while a part of it is
  // focused (DtSlider's tooltip readout, shown by a thumb that has focus). The popover is positioned asynchronously, so
  // this waits for it.
  if (opts.focusSelector) {
    const el = document.querySelector('#root ' + opts.focusSelector);
    if (el) {
      el.focus();
      await new Promise(r => setTimeout(r, 150));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
  }
  // `isolate`: only this part of the component is the set (DtPagination's ellipsis: a `div` the pagination draws where it elides
  // pages, with no component of its own). It becomes the whole render, so it is the root of the measured tree, and the rest
  // of the pagination, whose frame is the width of its pages, is not a wrapper around it.
  if (opts.isolate) {
    const part = document.querySelector('#root ' + opts.isolate);
    if (part) {
      document.getElementById('root').replaceChildren(part);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
  }
  // `markSlots`: elements a component renders ITSELF (DtPagination's pages: it has no slot to inject them through)
  // are marked as slots after the render, so the build treats each as a slot exemplar. Named `<prefix><index>`.
  for (const m of opts.markSlots || []) {
    [...document.querySelectorAll('#root ' + m.selector)].forEach((el, i) => el.setAttribute('data-slot', m.prefix + i));
  }
  // Any root element counts. The old check looked for .d-btn/button/a, which is
  // false for a <span> component like Badge — callers then read stale anatomy.
  return !!document.querySelector('#root > *');
};

// Full anatomy: the tree AND per-node computed styles. The CSS says how each
// element is styled; only the DOM says where it sits, whether it exists in this
/**
 * Screen-reader-only elements paint nothing and must not become Figma nodes.
 *
 * Detected by behaviour rather than class name, because the pattern appears under
 * several names (.sr-only, and NoticeAction's own sr-only close button) and a
 * class-list check would silently miss any spelling nobody thought of.
 *
 * Module scope, and exported below, because `audit-provenance.mjs` builds its OWN
 * DOM tree — it needs a CSS selector per node for CDP lookups, which this tree does
 * not carry. That second tree must drop exactly the same nodes as this one. While it
 * had its own filter it kept DtKeyboardShortcut's sr-only span, so every child index
 * after it paired against the wrong Figma node and the audit compared a glyph's fill
 * to a span's background (B-103).
 */
const isSrOnly = (s, box) => {
  if (s.visibility === 'hidden' || s.display === 'none') return true;
  if (/inset\(\s*50%/.test(s.clipPath || '')) return true;
  if (/rect\(\s*0(px)?[,\s]/.test(s.clip || '')) return true;
  return s.position === 'absolute' && s.overflow === 'hidden'
    && box.width <= 1.5 && box.height <= 1.5;
};
/** The same rule, taking an element — for any consumer that has no computed style yet. */
window.__isSrOnly = (el) => isSrOnly(getComputedStyle(el), el.getBoundingClientRect());

// variant, and in what order. Parsing `__` selectors gives styling without structure.
window.__anatomy = () => {
  const root = document.querySelector('#root > *');
  if (!root) return null;
  const READ = ['backgroundColor','color','borderTopColor','borderTopWidth','borderTopLeftRadius',
    // All four corners and all four border widths. One corner and one width was enough while
    // every synced component was symmetrical; DtSplitButton's halves are not — each has
    // `border-inline-end: 0` and two zeroed corners — so a single reading described one
    // quarter of the geometry and the other three were assumed to match it.
    'borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius',
    'paddingTop','paddingRight','paddingBottom','paddingLeft','columnGap','rowGap',
    'borderLeftWidth','borderRightWidth','borderBottomWidth',
    // The colour of each side, for the same reason as the widths: a border drawn on one
    // edge has its colour on THAT edge, and border-top-color is then just the default.
    'borderRightColor','borderBottomColor','borderLeftColor',
    // A CSS margin is real spacing that Figma has no per-child equivalent for. It was
    // never captured, so Notice silently lost 28px between its icon and its content —
    // the box was right, the gap was gone, and nothing could see it.
    'marginTop','marginRight','marginBottom','marginLeft',
    'display','flexDirection','flexWrap','alignItems','justifyContent','position','boxShadow',
    // How a flex child takes its main-axis size and where it sits on the cross axis. Read for
    // configs that opt in with `flexLayout` (Notice: its content fills and wraps, and centres
    // itself against a taller action).
    'flexGrow','alignSelf',
    // `outline` was exempted on the belief that Dialtone always paints focus with
    // box-shadow. Checkbox's checked focus ring is a real outline, so the exemption
    // was a claim about the design system that the design system does not honour.
    'outlineColor','outlineWidth','outlineStyle','outlineOffset','transform',
    'insetInlineStart','insetInlineEnd','insetBlockStart','insetBlockEnd',
    // The MAXIMA as well as the minima. A clamp is as capable of setting the used size as a
    // floor is: Chip's `> .d-icon { max-inline-size: var(--chip-icon-size) }` pulls a
    // declared 14px icon down to 12, and with only the minimum read, the 14px token was
    // credited with the 12px result on 300 properties.
    'width','height','minWidth','minHeight','maxWidth','maxHeight','fontSize','fontWeight','lineHeight','opacity','overflow',
    // Font FAMILY was never captured, so it was never compared, on any component.
    // The builder hardcodes one family; nothing would have said if that went wrong.
    'fontFamily',
    // Used to recognise screen-reader-only elements, which paint nothing but were
    // being emitted as real Figma nodes (Notice grew a phantom close button).
    'visibility','clipPath',
    // Checkbox draws its check and its dash as a data-URI SVG in `background-image`.
    // Reading only backgroundColor made checked, indeterminate and unchecked
    // byte-identical — three states rendering as one.
    'backgroundImage','backgroundPosition','backgroundSize',
    // A pseudo-element can paint nothing but text: FilterPill's `::before` is a
    // literal "=" glyph. Dropping content-only pseudos dropped that character.
    'content',
    // SVG shapes paint through `fill`, not background-color. The chip's close glyph
    // is `fill: currentColor`, so without this its colour is never compared.
    'fill','stroke'];

  /**
   * `url("data:image/svg+xml,…")` -> the decoded SVG source, or null.
   *
   * Matched on the QUOTE delimiter, not on a character class. Dialtone's inline
   * SVGs are written with single-quoted attributes (`width='14'`), so a class like
   * [^)"']+ stops at the first attribute and yields a truncated, unparseable
   * fragment — which is why the checkbox glyph read as absent rather than as broken.
   */
  const dataUriSvg = (bg) => {
    const m = /url\(\s*"(data:image\/svg\+xml[\s\S]*?)"\s*\)/.exec(bg || '')
           || /url\(\s*'(data:image\/svg\+xml[\s\S]*?)'\s*\)/.exec(bg || '')
           || /url\(\s*(data:image\/svg\+xml[^)]*)\)/.exec(bg || '');
    if (!m) return null;
    const uri = m[1];
    if (/;base64,/.test(uri)) { try { return atob(uri.split(';base64,')[1]); } catch { return null; } }
    const raw = uri.slice(uri.indexOf(',') + 1);
    // The payload is usually literal, not percent-encoded. decodeURIComponent throws
    // on a stray '%', and silently returning null there would drop a real glyph.
    try { return decodeURIComponent(raw); } catch { return raw; }
  };

  /**
   * Where a `background-image` glyph actually paints inside its box.
   *
   * Dialtone's checkbox uses `no-repeat / center center / auto`, so the glyph keeps
   * its INTRINSIC size and is centred — it does not stretch to the element. Resizing
   * the imported vector to the element box instead put a 14x14 checkmark into a 16x16
   * frame at the wrong scale and hard against the top-left corner.
   *
   * Anything this cannot resolve is returned as `unrepresentable` rather than guessed.
   */
  const glyphRect = (s, el, src) => {
    if (!src) return null;
    const iw = parseFloat((/width=['"]([\d.]+)/.exec(src) || [])[1]);
    const ih = parseFloat((/height=['"]([\d.]+)/.exec(src) || [])[1]);
    if (!iw || !ih) return { unrepresentable: 'svg declares no intrinsic width/height' };
    let w = iw, h = ih;
    const size = s.backgroundSize || 'auto';
    if (size === 'cover' || size === 'contain') {
      // Scaled uniformly to fill (cover) or fit (contain) the padding box: DtToggle's check and cross are
      // 14x14 glyphs drawn `cover` in a 16x16 box.
      const boxW0 = el.clientWidth || 0, boxH0 = el.clientHeight || 0;
      if (!boxW0 || !boxH0) return { unrepresentable: `background-size: ${size} on an empty box` };
      const pick = size === 'cover' ? Math.max : Math.min;
      const k = pick(boxW0 / iw, boxH0 / ih);
      w = iw * k; h = ih * k;
    } else if (size !== 'auto') {
      const m = /^([\d.]+)px\s+([\d.]+)px$/.exec(size);
      if (!m) return { unrepresentable: `background-size: ${size}` };
      w = parseFloat(m[1]); h = parseFloat(m[2]);
    }
    // Placement is inside the PADDING box, and Figma positions a child from the
    // frame's own origin — so the border width is part of the offset.
    const bl = parseFloat(s.borderLeftWidth) || 0;
    const bt = parseFloat(s.borderTopWidth) || 0;
    const boxW = el.clientWidth || 0;
    const boxH = el.clientHeight || 0;
    const axis = (spec, free) => {
      if (/%$/.test(spec)) return (parseFloat(spec) / 100) * free;
      if (/px$/.test(spec)) return parseFloat(spec);
      return null;
    };
    const [px_, py_] = (s.backgroundPosition || '50% 50%').split(/\s+/);
    const x = axis(px_, boxW - w), y = axis(py_ === undefined ? px_ : py_, boxH - h);
    if (x === null || y === null) return { unrepresentable: `background-position: ${s.backgroundPosition}` };
    return { w, h, x: +(bl + x).toFixed(2), y: +(bt + y).toFixed(2) };
  };

  /**
   * THE TEXT A NATIVE CONTROL DRAWS ITSELF, as a synthetic TEXT child.
   *
   * An <input> or <textarea> paints its value from a property, not from a text node, so the walk
   * saw a bare box and the Figma field held no text at all. This returns a child carrying the value,
   * placed where the browser puts it (the control's border and padding, centred vertically in a
   * single-line input and top-aligned in a textarea) with the control's own font and colour.
   *
   * It has its own `selector`, because the spec keeps each node's style under its selector and a
   * shared one let this node's zeroed padding overwrite the control's. `cdpSelector` is the CONTROL's:
   * the colour and font the value is painted with are declared on the control, so a lookup in the
   * browser (matched styles, provenance) has to go there. Only the text-like types are read; a
   * password shows bullets, and date, time, file and color draw UA widgets.
   */
  const TEXT_INPUT_TYPES = ['text', 'search', 'email', 'tel', 'url', 'number'];
  const nativeValueNode = (el, s, style, box, selector, depth) => {
    const tag = el.tagName.toLowerCase();
    const isArea = tag === 'textarea';
    const isSelect = tag === 'select';
    if (!isArea && !isSelect && !(tag === 'input' && TEXT_INPUT_TYPES.includes(el.type))) return null;
    // A select paints the label of its selected option, not its `value`.
    const value = (isSelect ? (el.selectedOptions[0]?.textContent || '') : (el.value || '')).trim();
    if (!value) return null;
    // The value's size is the size of the same text set in a hidden span with the control's font.
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:0;top:0';
    for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform']) {
      probe.style[k] = s[k];
    }
    probe.textContent = value;
    document.body.appendChild(probe);
    const r = probe.getBoundingClientRect();
    probe.remove();
    const n = (k) => parseFloat(s[k]) || 0;
    const x = n('borderLeftWidth') + n('paddingLeft');
    const content = box.height - n('borderTopWidth') - n('borderBottomWidth') - n('paddingTop') - n('paddingBottom');
    const y = n('borderTopWidth') + n('paddingTop') + (isArea ? 0 : (content - r.height) / 2);
    // The text keeps the control's typography and colour; its own box paints nothing.
    const vstyle = { ...style, backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none', display: 'inline',
      borderTopWidth: '0px', borderRightWidth: '0px', borderBottomWidth: '0px', borderLeftWidth: '0px',
      paddingTop: '0px', paddingRight: '0px', paddingBottom: '0px', paddingLeft: '0px',
      marginTop: '0px', marginRight: '0px', marginBottom: '0px', marginLeft: '0px',
      // The control's minimum size (a textarea's) belongs to the control, not to its text.
      minWidth: '0px', minHeight: '0px', maxWidth: 'none', maxHeight: 'none',
      borderTopLeftRadius: '0px', borderTopRightRadius: '0px', borderBottomRightRadius: '0px', borderBottomLeftRadius: '0px' };
    return {
      tag: 'span', classes: ['d-native-value'], dataSlot: null, dataName: null, depth: depth + 1,
      text: value.slice(0, 40), svg: null, svgRect: null,
      box: { w: +r.width.toFixed(2), h: +r.height.toFixed(2) }, inset: null,
      rel: { x: +x.toFixed(2), y: +y.toFixed(2) },
      style: vstyle, selector: selector + '@value', cdpSelector: selector,
      // Only the text's own tokens come from the control's provenance.
      tokenKeys: ['textColor', 'fontSize', 'fontWeight', 'lineHeight'],
      pseudos: [], children: [],
    };
  };

  /**
   * A LIST ITEM'S MARKER (`::marker`), as a synthetic TEXT child.
   *
   * The bullet or the number a `list-style-type` draws belongs to no DOM node and has no box a script can read, so a
   * list came out with the text and none of its markers. This builds the marker's text from the list type (a bullet
   * character, or the item's number as decimal, letters or roman numerals, with the "." the browser adds), sets it
   * in a hidden span in the marker's own font to get its size, and places it where an OUTSIDE marker sits: to the left
   * of the item's box, ending where its content begins, on the first line. It is absolute, so layout ignores it.
   *
   * Approximate by construction: the bullets are the characters closest to the browser's drawn shapes, and the
   * trailing gap is a space of the marker's font. The colour and the font are the marker's own (`::marker`).
   * Only OUTSIDE markers (the default) are built; an `inside` marker is part of the first line.
   */
  const ROMAN = [['m', 1000], ['cm', 900], ['d', 500], ['cd', 400], ['c', 100], ['xc', 90], ['l', 50], ['xl', 40],
    ['x', 10], ['ix', 9], ['v', 5], ['iv', 4], ['i', 1]];
  const alphaOf = (k, up) => {
    let out = '', v = k;
    while (v > 0) { v--; out = String.fromCharCode(97 + (v % 26)) + out; v = Math.floor(v / 26); }
    return up ? out.toUpperCase() : out;
  };
  const romanOf = (k, up) => {
    let out = '';
    for (const [r, v] of ROMAN) while (k >= v) { out += r; k -= v; }
    return up ? out.toUpperCase() : out;
  };
  const markerText = (li, type) => {
    const bullets = { disc: '•', circle: '◦', square: '▪' };
    if (bullets[type]) return bullets[type];
    const list = li.parentElement;
    if (!list) return null;
    let n = li.hasAttribute('value') ? parseInt(li.getAttribute('value'), 10) : NaN;
    if (Number.isNaN(n)) {
      const items = [...list.children].filter(c => getComputedStyle(c).display === 'list-item');
      const idx = items.indexOf(li);
      const reversed = list.tagName === 'OL' && list.reversed;
      const start = list.tagName === 'OL' && list.hasAttribute('start') ? list.start : (reversed ? items.length : 1);
      n = reversed ? start - idx : start + idx;
    }
    const body = { decimal: String(n), 'lower-alpha': alphaOf(n, false), 'upper-alpha': alphaOf(n, true),
      'lower-roman': romanOf(n, false), 'upper-roman': romanOf(n, true) }[type];
    return body ? body + '.' : null;
  };
  const listMarkerNode = (el, s, style, selector, depth) => {
    if (el.tagName !== 'LI' || s.display !== 'list-item' || s.listStyleType === 'none' || s.listStylePosition === 'inside') return null;
    const text = markerText(el, s.listStyleType);
    if (!text) return null;
    const m = getComputedStyle(el, '::marker');
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:0;top:0';
    // The small square (U+25AA) is not in SF Pro Text, so Figma drew it from a fallback, the colour emoji font: a glossy black
    // square twice as wide as the browser's, over the item's text. Arial has the glyph, in both Chrome and Figma, so a square
    // marker is measured and built in it.
    const markerFamily = s.listStyleType === 'square' ? 'Arial, sans-serif' : m.fontFamily;
    for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight']) probe.style[k] = m[k];
    probe.style.fontFamily = markerFamily;
    probe.textContent = text;
    document.body.appendChild(probe);
    const r = probe.getBoundingClientRect();
    probe.textContent = text + ' ';
    const withGap = probe.getBoundingClientRect().width;
    probe.remove();
    const n = (k) => parseFloat(s[k]) || 0;
    const x = -withGap;
    const y = n('borderTopWidth') + n('paddingTop');
    const mstyle = { ...style, color: m.color, fontFamily: markerFamily, fontSize: m.fontSize, fontWeight: m.fontWeight,
      fontStyle: m.fontStyle, lineHeight: m.lineHeight, backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none',
      display: 'inline', position: 'absolute',
      borderTopWidth: '0px', borderRightWidth: '0px', borderBottomWidth: '0px', borderLeftWidth: '0px',
      paddingTop: '0px', paddingRight: '0px', paddingBottom: '0px', paddingLeft: '0px',
      marginTop: '0px', marginRight: '0px', marginBottom: '0px', marginLeft: '0px',
      minWidth: '0px', minHeight: '0px', maxWidth: 'none', maxHeight: 'none',
      borderTopLeftRadius: '0px', borderTopRightRadius: '0px', borderBottomRightRadius: '0px', borderBottomLeftRadius: '0px' };
    return {
      tag: 'span', classes: ['d-list-marker'], dataSlot: null, dataName: null, depth: depth + 1,
      text, svg: null, svgRect: null,
      box: { w: +r.width.toFixed(2), h: +r.height.toFixed(2) }, inset: null,
      rel: { x: +x.toFixed(2), y: +y.toFixed(2) },
      style: mstyle, selector: selector + '@marker', cdpSelector: selector,
      tokenKeys: ['fontSize', 'fontWeight', 'lineHeight'],
      pseudos: [], children: [],
    };
  };

  /**
   * `flattenZeroBoxes`: AN ELEMENT WITH NO BOX IS NOT A FRAME, ITS CHILDREN BELONG TO ITS PARENT.
   *
   * DtFilterPill's button sits inside a popover's wrapper elements, each 0x0 and offset (-40, -40) from the pill, with the
   * button placed back at (40, 40) inside them. As frames they put the button at the pill's corner plus 40, outside the
   * 72x30 frame. Hoisted, the children are walked against the grandparent's rect, so their offsets are the ones the
   * browser draws them at. Opt-in.
   */
  const walkOrHoist = (c, sel, depth, box) => {
    if (state.flattenZeroBoxes && c.children.length) {
      const r = c.getBoundingClientRect();
      if (r.width < 0.5 && r.height < 0.5) {
        return [...c.children].map((gc, gi) => ({ gc, gi }))
          .filter(({ gc }) => !isSrOnly(getComputedStyle(gc), gc.getBoundingClientRect()))
          .filter(({ gc }) => !(state.omitClasses || []).some(k => gc.classList.contains(k)))
          .filter(({ gc }) => !(state.omitSelectors || []).some(sel => gc.matches(sel)))
          .flatMap(({ gc, gi }) => walkOrHoist(gc, `${sel} > *:nth-child(${gi + 1})`, depth, box));
      }
    }
    return [walk(c, depth, sel, box)];
  };

  /**
   * `bakeSvgTransform`: AN <svg> TURNED BY CSS IS HANDED OVER TURNED.
   *
   * Tippy draws one arrow shape and turns it with `transform: rotate(...)` for each side of its bubble, so the markup is
   * the same for all four placements and only the CSS differs. Imported whole, the shape came out unturned and then
   * resized to the turned box (7x16): a tall sliver on the left for every side but one. The transform is written into the
   * markup instead: the shape at its own size inside a `<g>` with the matrix, in an <svg> of the turned bounding box.
   * Opt-in, since an icon turned by CSS in a released set would change on its next rebuild.
   */
  /**
   * `bakeSvgStrokes`: AN <svg> DRAWN WITH STROKES THE CSS STYLES IS HANDED OVER AS WHAT IT DRAWS.
   *
   * DtProgressCircle's two arcs are circles whose look is all in the stylesheet: the colour (`stroke`, a mix of a token),
   * the round caps, and `stroke-dasharray` / `stroke-dashoffset`, which is how a circle shows only a fraction of itself. The
   * markup carries none of it, so imported whole the arcs had no stroke and came out as black discs; and Figma has no dash
   * offset, so even with the strokes the amount of progress would be lost. Each visible stretch of each shape is written as
   * its own arc (a circle where it is the whole of it) with the stroke written on it, and the colours come back beside it in
   * the same order, so the build can bind each to a variable. Circles drawn from the top, clockwise, as the component's path
   * is; a shape turned by CSS (the fill's `rotate`) has its turn added to the angles.
   */
  const pixelColor = (css) => {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = css;
    g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    return `rgba(${d[0]},${d[1]},${d[2]},${(d[3] / 255).toFixed(3)})`;
  };
  // An importer reads `#rrggbb` with a separate opacity, not `rgba()`.
  const hexOpacity = (rgba) => {
    const m = /rgba\((\d+),(\d+),(\d+),([\d.]+)\)/.exec(rgba);
    if (!m) return { hex: '#000000', a: 1 };
    const h = (n) => Number(n).toString(16).padStart(2, '0');
    return { hex: `#${h(m[1])}${h(m[2])}${h(m[3])}`, a: Number(m[4]) };
  };
  const bakeStrokes = (el, rect) => {
    const parts = [];
    const paints = [];
    const vb = (el.getAttribute('viewBox') || '0 0 24 24').trim();
    // The markup is written at the size the <svg> is drawn at, so nothing is resized after the import: a resize scales the
    // geometry and not the stroke weight, and a ring imported at 24 and shrunk to 16 had a stroke too thick for it and was cut
    // off by its own frame.
    const vbn = vb.split(/[\s,]+/).map(Number);
    const sc = rect && rect.width && vbn[2] ? rect.width / vbn[2] : 1;
    // A gradient's stops name their colours with `var(--...)`, which an importer cannot resolve: written as the colours they are.
    const defs = el.querySelector('defs');
    let defsMarkup = '';
    if (defs) {
      const clone = defs.cloneNode(true);
      const live = [...defs.querySelectorAll('stop')];
      clone.querySelectorAll('stop').forEach((st, i) => {
        const sc = hexOpacity(pixelColor(getComputedStyle(live[i]).stopColor));
        st.setAttribute('stop-color', sc.hex);
        if (sc.a < 1) st.setAttribute('stop-opacity', String(sc.a));
        st.removeAttribute('style');
      });
      defsMarkup = clone.outerHTML;
    }
    for (const sh of el.querySelectorAll('path, circle')) {
      const cs = getComputedStyle(sh);
      if (!cs.stroke || cs.stroke === 'none') continue;
      const len = sh.getTotalLength();
      if (!len) continue;
      const bb = sh.getBBox();
      const cx = (bb.x + bb.width / 2) * sc, cy = (bb.y + bb.height / 2) * sc, r = (bb.width / 2) * sc;
      const sw = (parseFloat(cs.strokeWidth) || 1) * sc;
      const url = /^url\(/.test(cs.stroke);
      // The computed value is `url("#id")`; its quotes would end the attribute.
      const color = url ? cs.stroke.replace(/["']/g, '') : pixelColor(cs.stroke);
      const dash = (cs.strokeDasharray && cs.strokeDasharray !== 'none')
        ? cs.strokeDasharray.split(/[\s,]+/).map(parseFloat).filter(n => !Number.isNaN(n)) : [];
      const pat = dash.length % 2 ? [...dash, ...dash] : dash;
      const period = pat.reduce((a, b) => a + b, 0);
      const off = parseFloat(cs.strokeDashoffset) || 0;
      const m = /matrix\(([^)]+)\)/.exec(cs.transform || '');
      const rot = m ? Math.atan2(parseFloat(m[1].split(',')[1]), parseFloat(m[1].split(',')[0])) * 180 / Math.PI : 0;
      const spans = [];
      if (!period) spans.push([0, len]);
      else {
        let pos = -off;
        while (pos > 0) pos -= period;
        while (pos < len) {
          pat.forEach((seg, i) => {
            if (i % 2 === 0) {
              const a = Math.max(pos, 0), b = Math.min(pos + seg, len);
              if (b - a > 0.01) spans.push([a, b]);
            }
            pos += seg;
          });
        }
      }
      for (const [a, b] of spans) {
        const hc = url ? null : hexOpacity(color);
        const common = `fill="none" stroke="${url ? color : hc.hex}"${hc && hc.a < 1 ? ` stroke-opacity="${hc.a}"` : ''} stroke-width="${sw}" stroke-linecap="${cs.strokeLinecap || 'butt'}"`;
        if (b - a >= len - 0.05) {
          parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" ${common}/>`);
        } else {
          const a0 = (-90 + rot + 360 * a / len) * Math.PI / 180, a1 = (-90 + rot + 360 * b / len) * Math.PI / 180;
          const pt = (an) => `${(cx + r * Math.cos(an)).toFixed(3)} ${(cy + r * Math.sin(an)).toFixed(3)}`;
          parts.push(`<path d="M ${pt(a0)} A ${r} ${r} 0 ${(b - a) / len > 0.5 ? 1 : 0} 1 ${pt(a1)}" ${common}/>`);
        }
        paints.push(url ? null : color);
      }
    }
    if (!parts.length) return null;
    return { markup: `<svg xmlns="http://www.w3.org/2000/svg" width="${+(vbn[2] * sc).toFixed(3)}" height="${+(vbn[3] * sc).toFixed(3)}" viewBox="0 0 ${+(vbn[2] * sc).toFixed(3)} ${+(vbn[3] * sc).toFixed(3)}">${defsMarkup}${parts.join('')}</svg>`, paints };
  };

  const svgMarkup = (el, s, r) => {
    if (state.bakeSvgStrokes) { const baked = bakeStrokes(el, r); if (baked) return baked.markup; }
    if (!state.bakeSvgTransform || !s.transform || s.transform === 'none') return el.outerHTML;
    const m = s.transform.match(/matrix\(([^)]+)\)/);
    if (!m) return el.outerHTML;
    const [a, b, c, d] = m[1].split(',').map(parseFloat);
    const lw = parseFloat(s.width), lh = parseFloat(s.height);
    if (!lw || !lh || [a, b, c, d].some(Number.isNaN)) return el.outerHTML;
    const W = +r.width.toFixed(2), H = +r.height.toFixed(2);
    const inner = el.cloneNode(true);
    inner.removeAttribute('style');
    inner.setAttribute('width', String(lw));
    inner.setAttribute('height', String(lh));
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`
      + `<g transform="translate(${W / 2} ${H / 2}) matrix(${a} ${b} ${c} ${d} 0 0) translate(${-lw / 2} ${-lh / 2})">`
      + `${inner.outerHTML}</g></svg>`;
  };

  const walk = (el, depth = 0, selector = '#root > *', parentRect = null) => {
    const s = getComputedStyle(el);
    const style = {};
    for (const k of READ) style[k] = s[k];
    /**
     * The decoration PAINTED on this node's text, which is not the node's own computed value.
     *
     * CSS does not inherit text-decoration, it propagates it down to descendant text, so
     * DtLink's underline sits on the root and the label inside reads `none`. Reading each
     * node's own value saw no underline anywhere and ButtonLink shipped to Figma without one.
     * Walk up to the first ancestor that declares one (stopping at the mount point).
     */
    style.textDecorationLine = 'none';
    for (let e = el; e && e.id !== 'root'; e = e.parentElement) {
      const line = getComputedStyle(e).textDecorationLine;
      if (line && line !== 'none') { style.textDecorationLine = line; break; }
    }
    const box = el.getBoundingClientRect();
    // An <svg> is handed to Figma whole via createNodeFromSvg, so its internals are
    // never walked. Descending into it emitted `defs`, `clipPath` and zero-size
    // `path` nodes as real frames, and left the actual glyph outline to be hand-coded.
    const isSvg = el.tagName.toLowerCase() === 'svg';
    // A native <select> draws its interior itself: the options live in a UA popup, not in
    // the control's box, and each <option> measures 0x0. Walking into it emitted zero-size
    // TEXT nodes for content Chrome renders and Figma cannot. The options still have to be
    // PRESENT in the DOM — the UA sizes the control to its widest option, so without them
    // the box is simply the wrong width — but they are not children of anything paintable.
    // Same reasoning as the native date/time/file/color inputs that configs/input.mjs
    // excludes outright.
    const uaDrawn = el.tagName.toLowerCase() === 'select';
    // Pseudo-elements are real painted boxes that no DOM walk can see. The toggle
    // KNOB is `.d-toggle::after` — a component whose most important visual element
    // exists only here. Captured as synthetic children so Figma can carry them.
    const pseudos = [];
    // `content: "="` yields the computed string with its quotes retained.
    const lit0 = (c) => { const m = /^"([\s\S]*)"$/.exec(c || ''); return m ? m[1] : null; };
    for (const pe of ['::before', '::after']) {
      const ps = getComputedStyle(el, pe);
      if (!ps.content || ps.content === 'none' || ps.content === 'normal') continue;
      if (ps.display === 'none') continue;
      /**
       * A PSEUDO HELD AT `opacity: 0` IS NOT A NODE, and it has to stop being one HERE.
       *
       * DtTabGroup's list border is a positioned `::after` whose opacity is
       * `var(--tablist-border-opacity)` — 0 when borderless; DtSegmentedControl's item
       * dividers are the same. build-spec already refused to emit them, so Figma had no
       * such layer, while the checks walked this tree and still expected one: 80 childCount
       * findings on the segmented control and 30 on the tab group, all of them the checks
       * disagreeing with the build about a node neither should have had.
       *
       * Dropping it in the harness is what makes all three consumers — the spec, the values
       * pass and the identity audit — see the same tree. Exactly the B-103 lesson, where
       * two implementations of `isSrOnly` shifted child indices apart.
       *
       * NOT the same as DtButton's loading label, which is also `opacity: 0` and is kept:
       * that is a real element in flow holding the button's width open. This is a
       * pseudo-element that paints nothing and, being positioned, contributes no layout.
       */
      if (Number(ps.opacity) === 0 && !(lit0(ps.content) || '').trim()) continue;
      const pstyle = {};
      for (const k of READ) pstyle[k] = ps[k];
      // `content: "="` yields the computed string with its quotes retained. A
      // counter, an attr() or an image is not a literal and is left to the paint
      // checks rather than being emitted as text.
      const lit = /^"([\s\S]*)"$/.exec(ps.content);
      pseudos.push({
        pseudo: pe.replace('::', ''),
        style: pstyle,
        text: lit ? lit[1] : null,
        svg: dataUriSvg(ps.backgroundImage),
        box: { w: parseFloat(ps.width) || 0, h: parseFloat(ps.height) || 0 },
        inset: { blockStart: ps.insetBlockStart, inlineStart: ps.insetInlineStart },
      });
    }
    return {
      tag: el.tagName.toLowerCase(),
      classes: [...el.classList],   // el.className is SVGAnimatedString on SVG nodes
      // Which named slot this node came from, if any. The slot CONTENT carries the marker;
      // the wrapper the component renders around it does not exist at all when the slot is
      // empty, so the merge finds the wrapper by diffing the two renders and names it from
      // the marker somewhere inside. Without this the merged spec could see that a subtree
      // was inserted but not which component property should govern it.
      dataSlot: el.getAttribute
        ? (el.getAttribute('data-slot')
          || ([...(el.classList || [])].find(c => c.startsWith('dt-harness-slot-')) || '').slice('dt-harness-slot-'.length)
          || null)
        : null,
      // DtIcon stamps `data-name` with the Dialtone icon name ("Close", "Chevron Down").
      // That is the link from a measured node to a component in the Figma icon library, so
      // a slot layer can be an INSTANCE the designer can swap rather than a re-imported
      // SVG nothing can point at.
      dataName: el.getAttribute ? (el.getAttribute('data-name') || null) : null,
      depth,
      text: [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
        ? el.textContent.trim().slice(0, 40) : null,
      // The whole SVG source, so Figma can import the real outline instead of a
      // reconstruction. Also covers a data-URI glyph painted through background-image.
      svg: isSvg ? svgMarkup(el, s, box) : dataUriSvg(s.backgroundImage),
      // The colour of each baked stroke, in order (see `bakeStrokes`).
      svgPaints: isSvg && state.bakeSvgStrokes ? ((bakeStrokes(el) || {}).paints || null) : null,
      // Only meaningful for a background-image glyph: an inline <svg> is its own box.
      svgRect: isSvg ? null : glyphRect(s, el, dataUriSvg(s.backgroundImage)),
      box: { w: +box.width.toFixed(2), h: +box.height.toFixed(2) },
      // Which edge the box is anchored to. `inset-inline-end` means the distance
      // from the RIGHT edge is what the CSS specifies — and that is the number to
      // compare, because a hug-contents width differs between Chrome and Figma's
      // text shaper, so the left offset is not a fixed quantity.
      inset: s.position === 'absolute' ? {
        inlineStart: s.insetInlineStart, inlineEnd: s.insetInlineEnd,
        blockStart: s.insetBlockStart, blockEnd: s.insetBlockEnd,
      } : null,
      // Parent-relative offset, so an absolutely-positioned element can be placed
      // exactly in Figma without re-deriving it from inset/transform declarations.
      rel: parentRect
        ? { x: +(box.x - parentRect.x).toFixed(2), y: +(box.y - parentRect.y).toFixed(2) }
        : { x: 0, y: 0 },
      style,
      // An <img>'s pixels come from a RESOURCE, not from any CSS property — which is
      // exactly why B-98 hid: no comparison read anything that differed, so an empty
      // Figma frame agreed with a rendered photograph. Carry the source so the builder
      // can import the bytes and the checks can compare something real.
      ...(el.tagName === 'IMG'
        ? { imgSrc: el.getAttribute('src') || null, objectFit: s.objectFit || 'fill' }
        : {}),
      // a unique selector so CDP can resolve the same node for matched-styles
      selector,
      pseudos,
      children: [
        // A list item's marker comes first, as it does on the line.
        ...((() => { const mk = listMarkerNode(el, s, style, selector, depth); return mk ? [mk] : []; })()),
        ...((isSvg || uaDrawn) ? [] : [...el.children]
          // nth-child is computed over ALL element children so the selector still
          // resolves the same node in CDP after sr-only ones are dropped.
          .map((c, i) => ({ c, i }))
          .filter(({ c }) => !isSrOnly(getComputedStyle(c), c.getBoundingClientRect()))
          // `omitClasses`: the interaction layer of a custom control (DtSlider's native range input, opacity 0 over the
          // painted thumb) is behaviour, not design. Dropped here so the build and every check see the same tree.
          .filter(({ c }) => !(state.omitClasses || []).some(k => c.classList.contains(k)))
          // `omitSelectors`: the same for an element named by a selector (a floating component's anchor, the consumer's own).
          .filter(({ c }) => !(state.omitSelectors || []).some(sel => c.matches(sel)))
          .flatMap(({ c, i }) => walkOrHoist(c, `${selector} > *:nth-child(${i + 1})`, depth + 1, box))
          // A native control's value is its only content: it follows any element children.
          .concat((() => { const v = nativeValueNode(el, s, style, box, selector, depth); return v ? [v] : []; })())),
      ],
    };
  };
  let tree = walk(root);
  // `flattenZeroBoxes`, at the ROOT: a component whose own box is empty and whose content hangs off it (DtPopover with its
  // anchor out of the flow: three nested wrappers of 0x0, then the dialog) is its content. The dialog becomes the root, at (0, 0).
  if (state.flattenZeroBoxes) {
    while (tree.box.w < 0.5 && tree.box.h < 0.5 && tree.children.length === 1) {
      const only = tree.children[0];
      only.rel = { x: 0, y: 0 };
      only.absolute = false;
      tree = only;
    }
  }
  return tree;
};

/**
 * A component's own prop defaults, as the Vue runtime holds them.
 *
 * The Figma default variant should be the one the code produces with no props set, and the code
 * is the only authority on that, so it is read from the component rather than written into each
 * config. A function default (Vue's form for object and array props) is called; a prop whose
 * TYPE is Function keeps its function. Anything that cannot be turned into plain data is left out.
 */
window.__propDefaults = (name) => {
  const C = dialtoneVue[name];
  const out = {};
  for (const [key, def] of Object.entries((C && C.props) || {})) {
    if (!def || typeof def !== 'object' || !('default' in def)) continue;
    let v = def.default;
    if (typeof v === 'function' && def.type !== Function) { try { v = v(); } catch (e) { continue; } }
    if (['string', 'number', 'boolean'].includes(typeof v)) out[key] = v;
  }
  return out;
};

window.__read = () => {
  const el = document.querySelector('#root .d-btn') || document.querySelector('#root > *');
  if (!el) return null;
  void el.offsetWidth;                       // force style recalc before reading
  const s = getComputedStyle(el);
  return {
    tag: el.tagName, className: el.className,
    backgroundColor: s.backgroundColor, color: s.color, borderColor: s.borderTopColor,
    borderWidth: s.borderTopWidth, borderRadius: s.borderTopLeftRadius,
    paddingTop: s.paddingTop, paddingLeft: s.paddingLeft,
    gap: s.columnGap, fontSize: s.fontSize, fontWeight: s.fontWeight,
    appearance: s.appearance,
  };
};
