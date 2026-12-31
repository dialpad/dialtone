function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// CSS allows the leading zero to be omitted in fractional lengths.
function lengthPattern(value: string): string {
  return value.startsWith('0.') ? `0?${escapePattern(value.slice(1))}` : escapePattern(value);
}

/** Match a literal word or an equivalent px/rem length at Dialtone's 10px root size. */
export function searchWordPattern(word: string, options: { negative?: boolean; literal?: boolean } = {}): RegExp {
  const value = word.replace(/^\.(?=\d)/, '0.');
  if (options.literal || !/^\d+(?:\.\d+)?(?:px|rem)$/.test(value)) {
    return new RegExp(escapePattern(word), 'i');
  }

  const amount = parseFloat(value);
  const equivalent = value.endsWith('px') ? `${amount / 10}rem` : `${amount * 10}px`;
  // A length cannot start within another number (1rem in 0.1rem, or 8px in 48px).
  return new RegExp(`(?<![\\d.])${options.negative ? '-' : ''}(?:${lengthPattern(value)}|${lengthPattern(equivalent)})`, 'i');
}
