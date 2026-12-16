// Findings in Dialtone's own markup that this system shows as Dialtone renders it and doesn't change: each with the
// card it's on, the rule or check it trips, and why. The generator's card check, `role-check.mjs --upstream` and
// a11y-check.mjs list a matching finding as upstream instead of failing on it. Anything not listed here fails.
// Recheck each entry when Dialtone changes the component or its docs page.
export const UPSTREAM = [
  {
    card: /^Combobox(WithPopover)?$/, rule: 'ids', message: /aria-(controls|owns) points at/,
    why: 'Dialtone\'s closed combobox points aria-controls (and aria-owns) at its listbox, which renders only when open',
  },
  {
    card: /^SplitButton$/, rule: 'name', message: /button/,
    why: 'the docs examples\' icon-only end buttons have no end-aria-label: they pass only end-tooltip-text, which DtTooltip makes a description, not a name',
  },
  {
    card: /^SplitButton$/, rule: 'ids', message: /is used (again|twice)/,
    why: 'Dialtone renders the split buttons of a docs example with one end-button id (the render renames each source id once, so the repeat is in Dialtone\'s output)',
  },
  {
    card: /^SelectMenu$/, rule: 'name', message: /select|combobox/,
    why: 'the Combinator\'s default SelectMenu preset has no label, so the pairwise grid\'s cells don\'t either',
  },
  {
    card: /./, rule: 'contrast', inComponent: true,
    why: 'Dialtone 10\'s own color pairs: the values are Dialtone\'s tokens, routed to Dialtone, not changed here',
  },
];

// The card a file belongs to: components/<Name>/preview.html, or a harness page <Name>-<theme>.html.
export const cardOf = (file) => /components\/([^/]+)\/preview\.html/.exec(file)?.[1] ?? /([^/]+)-(light|dark)\.html$/.exec(file)?.[1] ?? '';
export const upstreamFor = ({ card, rule, message = '', inComponent }) => UPSTREAM.find(u => u.card.test(card) && u.rule === rule
  && (!u.message || u.message.test(message)) && (u.inComponent === undefined || u.inComponent === inComponent));
