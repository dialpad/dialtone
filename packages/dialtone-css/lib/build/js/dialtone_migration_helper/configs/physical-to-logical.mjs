// Migration: deprecated physical direction slot/prop/event names → logical equivalents.
// Covers Vue template directives on Dialtone tags only. Does NOT cover:
// - a component of the app's own, even one nested inside a Dialtone component
// - #icon on dt-button (ambiguous — requires manual migration)
// - Dynamic bindings or script-section references

import { ownedName, ownedSlot, ownedValue } from '../../dialtone_migrate/owned_replacements.mjs';

// Generic short slot names (#left, #right, #bottom) are renamed only on the
// Dialtone components that declare them.
const owners = (...names) => new Set(names.flatMap(name => [
  `dt-${name}`,
  `Dt${name.replace(/(?:^|-)(\w)/g, (_, letter) => letter.toUpperCase())}`,
]));
const LEFT_OWNERS = owners('item-layout', 'list-item', 'recipe-general-row', 'recipe-top-banner-info');
const RIGHT_OWNERS = owners('item-layout', 'list-item', 'recipe-callbox', 'recipe-contact-centers-row', 'recipe-top-banner-info');
const BOTTOM_OWNERS = owners('item-layout', 'list-item', 'recipe-callbox');

const slot = (from, to, only) => ({ from: new RegExp(`#${from}(?![\\w-])`, 'g'), to: ownedSlot(`#${to}`, only) });
const name = (from, to) => ({ from: new RegExp(from, 'g'), to: ownedName(to) });
const value = (prop, from, to) => ({ from: new RegExp(`${prop}="${from}"`, 'g'), to: ownedValue(prop, `${prop}="${to}"`) });

export default {
  description:
    'Renames deprecated physical direction names (left/right/top/bottom/alpha/omega) to\n' +
    'logical equivalents (start/end/blockStart/blockEnd) in the slots, props, prop values\n' +
    'and events of Dialtone tags. Does NOT rename #icon on dt-button (ambiguous).',
  patterns: ['**/*.{vue,html,md,js,ts,jsx,tsx}'],
  expressions: [
    // ── Slot renames ──────────────────────────────────────────────────────
    slot('leftIcon', 'startIcon'),
    slot('rightIcon', 'endIcon'),
    slot('alphaIcon', 'startIcon'),
    slot('omegaIcon', 'endIcon'),
    slot('leftContent', 'startContent'),
    slot('rightContent', 'endContent'),
    // Only dt-split-button declares #omega
    slot('omega', 'end'),
    slot('left', 'start', LEFT_OWNERS),
    slot('right', 'end', RIGHT_OWNERS),
    slot('bottom', 'blockEnd', BOTTOM_OWNERS),

    // ── Prop renames ──────────────────────────────────────────────────────
    ...[
      'trailing-class', 'tooltip-text', 'leading-class', 'icon-position', 'aria-label',
      'label-class', 'disabled', 'loading', 'active',
    ].map(suffix => name(`alpha-${suffix}`, `start-${suffix}`)),
    ...['tooltip-text', 'aria-label', 'disabled', 'active', 'id']
      .map(suffix => name(`omega-${suffix}`, `end-${suffix}`)),

    // layout class props
    name('bottom-class', 'block-end-class'),
    name('left-class', 'start-class'),
    name('right-class', 'end-class'),

    // ── Prop value renames ────────────────────────────────────────────────
    value('icon-position', 'left', 'start'),
    value('icon-position', 'right', 'end'),
    value('icon-position', 'top', 'blockStart'),
    value('icon-position', 'bottom', 'blockEnd'),
    value('sidebar-position', 'left', 'start'),
    value('sidebar-position', 'right', 'end'),

    // ── Event renames ─────────────────────────────────────────────────────
    name('@alpha-clicked', '@start-clicked'),
    name('@omega-clicked', '@end-clicked'),
  ],
};
