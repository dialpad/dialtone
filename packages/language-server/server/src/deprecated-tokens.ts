// Deprecated-token text and ranges for hover, completion and diagnostics.
// Dependency-free, so tests can run it without the language server.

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

// Block comments and quoted strings (but not a Less ~"…" escape, which is live), plus Less
// line comments, blanked to spaces so offsets still index the original text.
const INACTIVE = /\/\*[\s\S]*?(?:\*\/|$)|(?<!~)"(?:[^"\\\n]|\\.)*"|(?<!~)'(?:[^'\\\n]|\\.)*'/g;
const INACTIVE_LESS = new RegExp(`${INACTIVE.source}|(?<![:\\w/])\\/\\/[^\\n]*`, 'g');
const liveCss = (text: string, less: boolean) =>
  text.replace(less ? INACTIVE_LESS : INACTIVE, inactive => ' '.repeat(inactive.length));

/**
 * Every `--dt-*` name referenced through `var(` in live CSS (not in a comment or string),
 * including ones inside a fallback, that `isDeprecated` accepts, as offsets into the text.
 */
export function findDeprecatedTokenRanges(text: string, isDeprecated: (name: string) => boolean, { less = false } = {}): TokenRange[] {
  const ranges: TokenRange[] = [];
  for (const match of liveCss(text, less).matchAll(/var\(\s*(--dt-[\w-]+)/g)) {
    const name = match[1];
    if (!isDeprecated(name)) continue;
    const start = match.index! + match[0].length - name.length;
    ranges.push({ name, start, end: start + name.length });
  }
  return ranges;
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
