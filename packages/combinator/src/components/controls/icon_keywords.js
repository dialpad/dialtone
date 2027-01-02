import icons from '@dialpad/dialtone-icons/keywords-icons.json';
import illustrations from '@dialpad/dialtone-icons/keywords-illustrations.json';

// Hyphens and case don't count.
export const toSearchWords = text => text.toLowerCase().replace(/[-_\s]+/g, ' ').trim();

const byName = ({ categories }) => Object.fromEntries(
  Object.values(categories).flatMap(Object.entries)
    .map(([name, words]) => [name, words.map(toSearchWords)]),
);

export const KEYWORD_SETS = { icon: byName(icons), illustration: byName(illustrations) };
