// Keep the generated stop order within each group, with backdrop utilities first.
export function compareBlurUtilityGroups (a, b) {
  return Number(b.startsWith('d-bd-')) - Number(a.startsWith('d-bd-'));
}

// Describe the public effect without exposing the variables that compose filter lists.
export function describeBlurUtility (name) {
  if (name === 'd-filter-none') return 'filter: none';
  if (name === 'd-bd-filter-none') return 'backdrop-filter: none';

  const match = /^(d|d-bd)-blur-(\d+|none)$/.exec(name);
  if (!match) return;

  const [, prefix, stop] = match;
  if (stop === 'none') return prefix === 'd-bd' ? 'Clear backdrop blur' : 'Clear element blur';
  return `blur(var(--dt-blur-${stop}))`;
}
