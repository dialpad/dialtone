// ============================================================================
// OUTPUT FORMATTERS
// ============================================================================

import Table from 'cli-table3';
import { componentImportStatement, componentImportNote, formatDeprecatedValue, formatTokenDeprecation } from '@dialpad/dialtone-query-core';
import type {
  SearchResult,
  ComponentProp,
  ComponentEvent,
  ComponentSlot,
  ValueObject,
  ThemeData,
  Component,
  ComponentIdentity,
} from '@dialpad/dialtone-query-core';

export type Format = 'minimal' | 'markdown' | 'json';

// The verified import, or why no import is shown.
function importLine(identity: ComponentIdentity | undefined, importFrom: string): string {
  const statement = componentImportStatement(identity, importFrom);
  return statement ? `Import: ${statement}` : componentImportNote(identity);
}

// ── Table helper ────────────────────────────────────────────────────────────

function makeTable(head: string[], rows: string[][], colWidths?: number[]): string {
  const table = new Table({
    head,
    ...(colWidths ? { colWidths } : {}),
    wordWrap: true,
    wrapOnWordBoundary: true,
  });
  rows.forEach(r => table.push(r));
  return table.toString();
}

// ── Props / Events / Slots tables ───────────────────────────────────────────

export function propDeprecation(prop: ComponentProp): string {
  const deprecated = prop.tags?.deprecated;
  if (!deprecated) return '';
  const description = Array.isArray(deprecated)
    ? deprecated.map(tag => tag?.description).filter(description => typeof description === 'string' && description).join(' ')
    : typeof deprecated === 'string' ? deprecated : '';
  return description ? `Deprecated: ${description}` : 'Deprecated';
}

/**
 * A slot's deprecation notice, by search_components' rule (query-core `deprecationSuffix`): the first line of the first
 * tag with text, else of the `@deprecated` description prefix that older slot data carries alone.
 */
export function slotDeprecation(slot: ComponentSlot): string {
  const tags = slot.tags?.deprecated;
  const tagged: Array<{ description?: unknown }> = Array.isArray(tags) ? tags : [];
  const legacy = /^@deprecated\b\s*(.*)/s.exec(slot.description ?? '');
  if (tagged.length === 0 && !legacy) return '';
  const text = tagged.map(tag => tag?.description)
    .find((description): description is string => typeof description === 'string' && description.trim().length > 0)
    ?? legacy?.[1] ?? '';
  const note = text.trim().split('\n')[0].trim();
  return note ? `Deprecated: ${note}` : 'Deprecated';
}

/** A utility class's notice, worded like the MCP server's utility results (query-core `formatResults`) so both tools say the same. */
export function utilityNotices(result: SearchResult): string[] {
  const meta = result.metadata;
  if (!meta?.deprecated && !meta?.discouraged) return [];
  const label = meta.deprecated ? 'Deprecated' : 'Discouraged';
  const notices = [meta.reason ? `${label}: ${meta.reason}` : label];
  if (meta.alternatives?.length) notices.push(`Use instead: ${meta.alternatives.join(', ')}`);
  if (meta.docs) notices.push(`Docs: ${meta.docs}`);
  return notices;
}

/** One line per deprecated value of the prop, for every prop renderer. */
export function propValueNotices(prop: ComponentProp): string[] {
  return (prop.deprecatedValues ?? []).map(entry => `${prop.name}: deprecated value ${formatDeprecatedValue(entry)}`);
}

export function propsTable(props: ComponentProp[], describe = false): string {
  if (!props.length) return 'No props.';
  const notices = props.flatMap(prop => {
    const notice = propDeprecation(prop);
    return [...(notice ? [`${prop.name}: ${notice}`] : []), ...propValueNotices(prop)];
  });
  const suffix = notices.length ? `\n\n${notices.join('\n')}` : '';

  if (describe) {
    return makeTable(
      ['Prop', 'Type', 'Description', 'Values'],
      props.map(p => [
        p.name,
        p.type?.name || '',
        (p.description || '').replace(/\n/g, ' '),
        p.values?.join(', ') || '',
      ]),
      [22, 22, 52, 32],
    ) + suffix;
  }

  return makeTable(
    ['Prop', 'Type', 'Values'],
    props.map(p => [
      p.name,
      p.type?.name || '',
      p.values?.join(', ') || '',
    ]),
    [22, 22, 42],
  ) + suffix;
}

export function eventsTable(events: ComponentEvent[]): string {
  if (!events.length) return 'No events.';
  return makeTable(['Event'], events.map(e => [e.name]));
}

export function slotsTable(slots: ComponentSlot[]): string {
  if (!slots.length) return 'No slots.';
  const notices = slots.flatMap(slot => {
    const notice = slotDeprecation(slot);
    return notice ? [`${slot.name}: ${notice}`] : [];
  });
  return makeTable(['Slot'], slots.map(s => [s.name])) + (notices.length ? `\n\n${notices.join('\n')}` : '');
}

// ── Minimal (plain text) formatters ─────────────────────────────────────────

function minimalSearchResults(results: SearchResult[]): string {
  if (results.length === 0) return 'No results found.';

  return results.map((r, i) => {
    const tag = r.type === 'component' ? 'component'
      : r.type === 'design-token' ? 'token'
      : r.type === 'icon' ? 'icon'
      : r.type === 'documentation' ? 'docs'
      : 'class';
    return `${i + 1}. [${tag}] ${r.name}`;
  }).join('\n');
}

function minimalComponent(result: SearchResult, importFrom: string, describe = false): string {
  const lines: string[] = [];
  lines.push(result.name);

  if (result.details.description) {
    lines.push(result.details.description);
  }

  if (result.details.props?.length) {
    lines.push('', 'Props:');
    lines.push(propsTable(result.details.props, describe));
  }

  if (result.details.events?.length) {
    lines.push('', 'Events:');
    lines.push(eventsTable(result.details.events));
  }

  if (result.details.slots?.length) {
    lines.push('', 'Slots:');
    lines.push(slotsTable(result.details.slots));
  }

  lines.push('', importLine(result.details.identity, importFrom));

  return lines.join('\n');
}

function tokenDeprecationLines(result: SearchResult): string[] {
  if (!result.metadata?.deprecated) return [];
  return [`Deprecated: ${result.metadata.reason || ''}`.trimEnd(), ...formatTokenDeprecation(result.metadata)];
}

function minimalToken(result: SearchResult): string {
  const lines: string[] = [result.name, ...tokenDeprecationLines(result).map(line => `  ${line}`)];
  const themes = Object.entries(result.details.allThemes || {}) as [string, ThemeData][];
  for (const [theme, data] of themes.slice(0, 3)) {
    if (theme === 'metadata') continue;
    const val = data?.value ?? 'N/A';
    lines.push(`  ${theme}: ${val}`);
  }
  if (themes.length > 3) {
    lines.push(`  ... and ${themes.length - 3} more themes`);
  }
  lines.push(`  Usage: var(${result.name})`);
  return lines.join('\n');
}

// ── Markdown formatters ─────────────────────────────────────────────────────

function markdownSearchResults(results: SearchResult[]): string {
  if (results.length === 0) return 'No results found.';

  return results.map((r, i) => {
    const tag = r.type === 'component' ? 'component'
      : r.type === 'design-token' ? 'token'
      : r.type === 'icon' ? 'icon'
      : r.type === 'documentation' ? 'docs'
      : 'class';
    let line = `${i + 1}. **${r.name}** _(${tag})_`;
    if (r.type === 'component' && r.details.description) {
      line += ` — ${r.details.description}`;
    }
    return line;
  }).join('\n');
}

function markdownPropsTable(props: ComponentProp[]): string {
  const lines = ['| Prop | Type | Description | Values |', '|------|------|-------------|--------|'];
  props.forEach((p: ComponentProp) => {
    const type = p.type?.name || 'unknown';
    const desc = [p.description, propDeprecation(p)].filter(Boolean).join(' ').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const values = (p.values || []).join(', ').replace(/\|/g, '\\|');
    lines.push(`| ${p.name} | ${type} | ${desc} | ${values} |`);
  });
  const notices = props.flatMap(propValueNotices).map(notice => `- ${notice}`);
  if (notices.length) lines.push('', ...notices);
  return lines.join('\n');
}

function markdownComponent(result: SearchResult, importFrom: string): string {
  const lines: string[] = [];
  lines.push(`# ${result.name}`);
  if (result.details.description) {
    lines.push('', result.details.description);
  }

  if (result.details.props?.length) {
    lines.push('', '## Props', '');
    lines.push(markdownPropsTable(result.details.props));
  }

  if (result.details.events?.length) {
    lines.push('', '## Events', '');
    result.details.events.forEach((e: ComponentEvent) => {
      lines.push(`- \`${e.name}\``);
    });
  }

  if (result.details.slots?.length) {
    lines.push('', '## Slots', '');
    result.details.slots.forEach((s: ComponentSlot) => {
      const notice = slotDeprecation(s);
      lines.push(`- \`${s.name}\`${notice ? `: ${notice}` : ''}`);
    });
  }

  const statement = componentImportStatement(result.details.identity, importFrom);
  lines.push('', '## Usage', '', ...(statement ? ['```vue', statement, '```'] : [componentImportNote(result.details.identity)]));
  return lines.join('\n');
}

function markdownToken(result: SearchResult): string {
  const lines: string[] = [`# ${result.name}`, ''];
  const deprecation = tokenDeprecationLines(result);
  if (deprecation.length) lines.push(...deprecation.map(line => `> ${line}`), '');
  const themes = Object.entries(result.details.allThemes || {}) as [string, ThemeData][];
  lines.push('| Theme | Value |');
  lines.push('|-------|-------|');
  for (const [theme, data] of themes) {
    if (theme === 'metadata') continue;
    const val = data?.value ?? 'N/A';
    lines.push(`| ${theme} | ${val} |`);
  }
  lines.push('', '```css', `color: var(${result.name});`, '```');
  return lines.join('\n');
}

// ── Prompt formatter (LLM-optimized) ────────────────────────────────────────

export function formatPrompt(component: Component, importFrom: string): string {
  const lines: string[] = [];
  lines.push(`<${component.displayName}>`);

  if (component.description) {
    // Truncate to first sentence. Only split after a period followed by
    // whitespace and an uppercase letter (actual sentence boundary).
    // Avoids splitting on abbreviations like "e.g.", "i.e.", "etc."
    const firstSentence = component.description.split(/\.(?=\s+[A-Z])/)[0];
    lines.push(firstSentence.endsWith('.') ? firstSentence : firstSentence + '.');
  }

  if (component.props?.length) {
    const propList = component.props.slice(0, 8).map((p: ComponentProp) => {
      const type = p.type?.name || '?';
      return `${p.name}:${type}`;
    });
    lines.push(`Props: ${propList.join(', ')}`);
    if (component.props.length > 8) {
      lines.push(`(+${component.props.length - 8} more)`);
    }
  }

  if (component.slots?.length) {
    lines.push(`Slots: ${component.slots.map((s: ComponentSlot) => {
      const notice = slotDeprecation(s);
      return notice ? `${s.name} (${notice})` : s.name;
    }).join(', ')}`);
  }

  if (component.events?.length) {
    lines.push(`Events: ${component.events.map((e: ComponentEvent) => e.name).join(', ')}`);
  }

  lines.push(importLine(component.identity, importFrom));
  return lines.join('\n');
}

// ── Public API ──────────────────────────────────────────────────────────────

export function formatSearchOutput(results: SearchResult[], format: Format): string {
  if (format === 'json') return JSON.stringify(results, null, 2);
  if (format === 'markdown') return markdownSearchResults(results);
  return minimalSearchResults(results);
}

export function formatComponentOutput(result: SearchResult, format: Format, filter: 'props' | 'events' | 'examples' | undefined, options: { describe?: boolean; importFrom: string }): string {
  if (format === 'json') {
    if (filter === 'props') return JSON.stringify(result.details.props || [], null, 2);
    if (filter === 'events') return JSON.stringify(result.details.events || [], null, 2);
    return JSON.stringify(result, null, 2);
  }

  if (filter === 'props') {
    if (format === 'markdown') return markdownPropsTable(result.details.props || []);
    return propsTable(result.details.props || [], options.describe);
  }

  if (filter === 'events') {
    if (format === 'markdown') {
      return (result.details.events || []).map((e: ComponentEvent) => `- \`${e.name}\``).join('\n') || 'No events.';
    }
    return eventsTable(result.details.events || []);
  }

  if (filter === 'examples') {
    const statement = componentImportStatement(result.details.identity, options.importFrom);
    if (statement) return `${statement}\n\n<${result.name} />`;
    const note = componentImportNote(result.details.identity);
    return result.details.identity?.kind === 'public' ? `${note}\n\n<${result.name} />` : note;
  }

  if (format === 'markdown') return markdownComponent(result, options.importFrom);
  return minimalComponent(result, options.importFrom, options.describe);
}

export function formatTokenOutput(result: SearchResult, format: Format): string {
  if (format === 'json') return JSON.stringify(result, null, 2);
  if (format === 'markdown') return markdownToken(result);
  return minimalToken(result);
}
