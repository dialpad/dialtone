// Deprecated-token text and ranges for hover, completion and diagnostics.
// Free of language-server dependencies, so tests can run it on its own.

/** One context's replacement, or a gap (`token: null` with a note), from doc.json. */
export interface TokenReplacement {
  context: string;
  token: string | null;
  note?: string;
  automated?: boolean;
  valueChange?: string;
  raw?: string;
}

export interface TokenDeprecation {
  deprecated: string;
  migration: string | null;
  replacements: TokenReplacement[];
}

export interface TokenRange {
  name: string;
  start: number;
  end: number;
}

const PREFIX = 'Deprecated in Dialtone 10';

// The lint plugins' reference parser, copied in by scripts/generate-migration-guidance.mjs.
const { findTokenOccurrences } = require('./generated/token-occurrences.js') as {
  findTokenOccurrences: (value: string, options?: { less?: boolean }) => { name: string; nameStart: number }[];
};

/**
 * Every `--dt-*` name referenced through `var(` in live CSS (not in a comment or string),
 * including ones inside a fallback, that `isDeprecated` accepts, as offsets into the text.
 */
export function findDeprecatedTokenRanges(text: string, isDeprecated: (name: string) => boolean, { less = false } = {}): TokenRange[] {
  return findTokenOccurrences(text, { less })
    .filter(({ name }) => name.startsWith('--dt-') && isDeprecated(name))
    .map(({ name, nameStart }) => ({ name, start: nameStart, end: nameStart + name.length }));
}

/** The `--dt-*` name on a line that spans `character`, if any. */
export function tokenAt(line: string, character: number): TokenRange | undefined {
  for (const match of line.matchAll(/--dt-[\w-]+/g)) {
    const start = match.index!;
    const end = start + match[0].length;
    if (character >= start && character <= end) return { name: match[0], start, end };
  }
  return undefined;
}

function replacementLine({ context, token, note, automated, valueChange, raw }: TokenReplacement): string {
  const label = context === 'any' ? 'any use' : context;
  if (token === null) return `${label}: no token (${note}${raw ? `; value ${raw}` : ''})`;
  const notes = [automated === true ? '' : 'manual', valueChange ? `≈ ${valueChange}` : ''].filter(Boolean);
  return `${label}: \`${token}\`${notes.length ? ` (${notes.join('; ')})` : ''}`;
}

// The source text without a leading "Deprecated in Dialtone 10.", so the prefix isn't repeated.
const detail = (deprecated: string) => deprecated.replace(/^Deprecated in Dialtone 10\.\s*/, '');

/** Markdown for the start of a deprecated token's hover. */
export function deprecationMarkdown({ deprecated, migration, replacements }: TokenDeprecation): string {
  const lines = [`**${PREFIX}.** ${detail(deprecated)}`.trimEnd(), '', `**Replacement by context**${migration ? ` (migration: ${migration})` : ''}`, ''];
  lines.push(...replacements.map(entry => `- ${replacementLine(entry)}`));
  return `${lines.join('\n')}\n\n`;
}

/** The text of a deprecated token's diagnostic. */
export function deprecationMessage(name: string, { replacements }: TokenDeprecation): string {
  return `${PREFIX}: ${name}. ${replacements.map(entry => replacementLine(entry).replaceAll('`', '')).join('; ')}.`;
}
