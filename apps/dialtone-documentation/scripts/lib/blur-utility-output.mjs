// Keep the generated stop order within each group, with backdrop utilities first.
export function compareBlurUtilityGroups (a, b) {
  return Number(b.startsWith('d-bd-')) - Number(a.startsWith('d-bd-'));
}

// Show how each utility sets or resets the filter, omitting duplicate WebKit declarations.
export function describeBlurUtility (name, { values }) {
  if (!/^d-(?:bd-)?(?:blur-(?:\d+|none)|filter-none)$/.test(name)) return;

  return values
    .filter(({ prop }) => !prop.startsWith('-webkit-'))
    .map(({ prop, value }) => `${prop}: ${value};`)
    .join('\n');
}
