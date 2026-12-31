function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
  return new RegExp(`(?<![\\d.])${options.negative ? '-' : ''}(?:${escapePattern(value)}|${escapePattern(equivalent)})`, 'i');
}
