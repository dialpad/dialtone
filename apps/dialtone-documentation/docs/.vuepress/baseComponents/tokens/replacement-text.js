/**
 * What to use for one context of a deprecated token, from its css/variables replacement
 * entry: the token, marked "manual" when the migration won't make the swap and ≈ with the
 * value change, or "no token" with the note (and the raw value, when there is one).
 * Shared by the token catalogue and the generated Markdown catalogue.
 * @param {{ token: string|null, note?: string, automated?: boolean, valueChange?: string, raw?: string }} entry
 * @param {{ code?: boolean }} [options]  wrap the token name in backticks (Markdown)
 * @returns {string}
 */
export function replacementText ({ token, note, automated, valueChange, raw }, { code = false } = {}) {
  if (token === null) return `no token (${note}${raw ? `; value ${raw}` : ''})`;
  const notes = [automated === true ? '' : 'manual', valueChange ? `≈ ${valueChange}` : ''].filter(Boolean);
  return `${code ? `\`${token}\`` : token}${notes.length ? ` (${notes.join('; ')})` : ''}`;
}
