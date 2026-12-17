// Closed and open state frames for Dialtone's layered components. Each recipe renders the component twice in the
// headless browser (render/browser-render.mjs), closed and open, inside a frame of a fixed size: the open layer is
// captured where Dialtone's positioning puts it (a layer teleported to the body is moved back into the frame at the
// same offsets), so a canvas shows the open state next to its anchor. `layer` is the selector the open frame must
// show and the closed frame must not: the generator fails when a layer goes missing.
//
// Popover, Dropdown, Toast and Collapsible come from the Combinator's presets that open them (fromPresets): closed
// is the same template with `open` turned off. The rest are written here, from the components' documented props
// and slots; a component with no open prop that works opens with a click (`click`, open frame only).
// No open frame:
// - Select menu: a native <select>, whose open list the operating system draws.
// - Emoji picker: its 1,900 emoji are images from Dialpad's CDN, which a canvas can't load.
//
// Frame sizes are Dialtone layout tokens (--dt-layout-600 is 384px), so the card and README can say them as tokens.

export const LAYOUT_BASE_PX = 64;
const OPEN = '__OPEN__';

// A neutral placeholder image, inline so it loads on a canvas (no network).
const PLACEHOLDER_IMAGE = 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'640\' height=\'400\' viewBox=\'0 0 640 400\'%3E%3Crect width=\'640\' height=\'400\' fill=\'%23d9d6d2\'/%3E%3Cpath d=\'M0 300 L200 160 L330 260 L440 190 L640 330 L640 400 L0 400 Z\' fill=\'%23b8b3ad\'/%3E%3Ccircle cx=\'500\' cy=\'110\' r=\'42\' fill=\'%23c9c4be\'/%3E%3C/svg%3E';

export const STATE_RECIPES = [
  { page: 'popover', layer: '.d-popover__dialog', frame: [600, 400], fromPresets: 'DtPopover' },
  { page: 'dropdown', layer: '.d-popover__dialog', frame: [600, 450], fromPresets: 'DtDropdown' },
  { page: 'toast', layer: '.d-toast', frame: [800, 250], fromPresets: 'DtToast' },
  { page: 'collapsible', layer: '[aria-labelledby][tabindex="-1"]', frame: [600, 400], fromPresets: 'DtCollapsible' },
  {
    page: 'tooltip', name: 'Tooltip on a button', layer: '.d-tooltip', frame: [500, 250],
    template: `<div class="d-d-flex d-jc-center d-pt-700">
  <dt-tooltip message="Copy the link to this call" placement="top" :open="${OPEN}">
    <template #anchor>
      <dt-button importance="outlined" kind="muted">Copy link</dt-button>
    </template>
  </dt-tooltip>
</div>`,
  },
  {
    page: 'hovercard', name: 'Hovercard on a link', layer: '.d-popover__dialog', frame: [600, 450],
    template: `<div class="d-p-400">
  <dt-hovercard placement="bottom-start" :open="${OPEN}">
    <template #anchor>
      <dt-button kind="muted" importance="outlined">Support queue</dt-button>
    </template>
    <template #headerContent>
      <div>Support queue</div>
    </template>
    <template #content>
      <div>12 callers waiting. Longest wait: 4 minutes.</div>
    </template>
    <template #footerContent>
      <div>Updated just now</div>
    </template>
  </dt-hovercard>
</div>`,
  },
  {
    page: 'combobox', name: 'Combobox with its list', layer: '[role="listbox"]', frame: [600, 450],
    template: `<div class="d-p-400">
  <dt-combobox :show-list="${OPEN}" label="Assign to" list-id="assign-to-list">
    <template #input="{ inputProps }">
      <dt-input placeholder="Search teams" v-bind="inputProps" />
    </template>
    <template #list="{ listProps }">
      <ol v-bind="listProps" class="d-p-0 d-mbs-100">
        <dt-list-item role="option" navigation-type="arrow-keys">Sales</dt-list-item>
        <dt-list-item role="option" navigation-type="arrow-keys">Support</dt-list-item>
        <dt-list-item role="option" navigation-type="arrow-keys">Billing</dt-list-item>
      </ol>
    </template>
  </dt-combobox>
</div>`,
  },
  {
    page: 'combobox-with-popover', name: 'Combobox with its list in a popover', layer: '.d-popover__dialog', frame: [600, 450],
    template: `<div class="d-p-400">
  <dt-combobox-with-popover :show-list="${OPEN}" label="Forward calls to" content-width="anchor">
    <template #input="{ inputProps }">
      <dt-input placeholder="Search numbers" v-bind="inputProps" />
    </template>
    <template #list="{ listProps }">
      <ul v-bind="listProps" class="d-p-50">
        <dt-list-item role="option" navigation-type="arrow-keys">Main line</dt-list-item>
        <dt-list-item role="option" navigation-type="arrow-keys">Front desk</dt-list-item>
        <dt-list-item role="option" navigation-type="arrow-keys">After-hours voicemail</dt-list-item>
      </ul>
    </template>
  </dt-combobox-with-popover>
</div>`,
  },
  {
    // Its showList prop doesn't open the list on mount; a click in the field does.
    page: 'combobox-multi-select', name: 'Multi-select with its list', layer: '.d-popover__dialog', frame: [600, 500], click: 'input',
    template: `<div class="d-p-400">
  <dt-combobox-multi-select label="Tags" :selected-items="['Urgent']">
    <template #list>
      <dt-stack as="ul" class="d-ps-relative d-m-50 d-px-0">
        <dt-list-item role="option" navigation-type="arrow-keys">Billing</dt-list-item>
        <dt-list-item role="option" navigation-type="arrow-keys">Follow up</dt-list-item>
        <dt-list-item role="option" navigation-type="arrow-keys">Escalated</dt-list-item>
      </dt-stack>
    </template>
  </dt-combobox-multi-select>
</div>`,
  },
  {
    page: 'datepicker', name: 'Datepicker in a popover', layer: '.d-datepicker', frame: [600, 750],
    template: `<div class="d-p-400">
  <dt-popover :open="${OPEN}" placement="bottom-start" :modal="false">
    <template #anchor>
      <dt-button importance="outlined" kind="muted">Pick a date</dt-button>
    </template>
    <template #content>
      <dt-datepicker />
    </template>
  </dt-popover>
</div>`,
  },
  {
    page: 'modal', name: 'Confirmation modal', layer: '.d-modal__dialog', frame: [1000, 700],
    template: `<div class="d-p-400">
  <dt-button kind="critical" importance="outlined">Delete voicemail</dt-button>
  <dt-modal :open="${OPEN}" :modal="false" kind="critical" header-text="Delete this voicemail?" copy="It's removed for everyone in the call queue. This can't be undone.">
    <template #footer>
      <dt-button importance="clear" kind="muted">Cancel</dt-button>
      <dt-button kind="critical" importance="primary" class="d-mis-75">Delete</dt-button>
    </template>
  </dt-modal>
</div>`,
  },
  {
    page: 'image-viewer', name: 'Image viewer', layer: '.d-image-viewer__full', frame: [1000, 700],
    template: `<div class="d-p-400">
  <dt-image-viewer :open="${OPEN}" image-src="${PLACEHOLDER_IMAGE}" image-alt="Shared screenshot" aria-label="Open the image" image-button-class="d-wmx-500" />
</div>`,
  },
  {
    page: 'split-button', name: 'Split button with its menu', layer: '.d-popover__dialog', frame: [600, 400], click: 'button[aria-haspopup]',
    template: `<div class="d-p-400">
  <dt-split-button end-tooltip-text="More calling options" end-aria-label="More calling options">
    Place call
    <template #dropdownList>
      <dt-list-item role="menuitem" navigation-type="arrow-keys">Call from main line</dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys">Call from support line</dt-list-item>
      <dt-list-item role="menuitem" navigation-type="arrow-keys">Schedule a call</dt-list-item>
    </template>
  </dt-split-button>
</div>`,
  },
  {
    page: 'filter-pill', name: 'Filter pill with its options', layer: '.d-popover__dialog', frame: [600, 450],
    template: `<div class="d-p-400">
  <dt-filter-pill :open="${OPEN}" label="Show" selected="all" neutral-value="all" use-dropdown :options="[{ value: 'all', label: 'All messages', shortLabel: 'All' }, { value: 'unread', label: 'Unread' }, { value: 'mentions', label: 'Mentions' }]" />
</div>`,
  },
];

export const layoutPx = (step) => Math.round((step / 100) * LAYOUT_BASE_PX);

// The closed and open templates for each recipe: one pair for a written recipe, one per opening preset for a
// fromPresets recipe (the preset as the Combinator writes it is open; closed sets `open` to false on its root).
export function statePairs (presets) {
  const pairs = [];
  for (const r of STATE_RECIPES) {
    if (r.fromPresets) {
      // The root tag, after any leading comment the Combinator writes (setup notes).
      const ROOT_OPEN = /^((?:\s*<!--[\s\S]*?-->)*\s*<dt-[a-z-]+\b[^>]*?)\s(?::open="true"|open)(?=[\s/>])/;
      const opening = presets.filter(p => p.component === r.fromPresets && ROOT_OPEN.test(p.template));
      for (const p of opening) {
        const closed = p.template.replace(ROOT_OPEN, '$1 :open="false"');
        pairs.push({ ...r, name: `Preset: ${p.preset}`, open: p.template, closed });
      }
    } else {
      pairs.push({ ...r, open: r.template.replaceAll(OPEN, 'true'), closed: r.template.replaceAll(OPEN, 'false') });
    }
  }
  return pairs;
}
