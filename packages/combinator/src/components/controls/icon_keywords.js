import icons from '@dialpad/dialtone-icons/keywords-icons.json';
import illustrations from '@dialpad/dialtone-icons/keywords-illustrations.json';

// Hyphens and case don't count, and each keyword keeps a separator in front of it so a match can't span two.
export const toSearchWords = text => text.toLowerCase().replace(/[-_\s]+/g, ' ');

const byName = ({ categories }) => Object.fromEntries(
  Object.values(categories).flatMap(Object.entries)
    .map(([name, words]) => [name, words.map(word => `| ${toSearchWords(word)}`).join(' ')]),
);

export const KEYWORD_SETS = { icon: byName(icons), illustration: byName(illustrations) };
