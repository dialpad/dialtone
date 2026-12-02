// ============================================================================
// DEPRECATION ENTRIES
// The shared rules for reading a deprecation's entries from data that may be
// older or newer than this package, and the one formatter that MCP's default
// projection, projection: 'themes', component search and the CLI all use.
// Tokens carry per-context entries; component props carry per-value entries.
// ============================================================================

import migrationCommands from './migration-commands.json' with { type: 'json' };
import type { Component, ComponentProp, Metadata, TokensData } from './types.js';

/**
 * One context's replacement, or a gap: `token: null` with a `note`.
 * Unknown keys are kept, so newer data passes through.
 */
export interface DeprecationEntry {
  context: string;
  token: string | null;
  note?: string;
  automated?: boolean;
  valueChange?: string;
  raw?: string;
  migration?: string | null;
  [key: string]: unknown;
}

/**
 * A deprecated prop value's replacement, or a gap: `replacement: null` with a `note`.
 * The other fields mean what they mean on a token entry; `migration` sits on the
 * entry, because one prop's values can come from different migrations.
 */
export interface DeprecatedValueEntry {
  value: string;
  replacement: string | null;
  note?: string;
  automated?: boolean;
  valueChange?: string;
  migration?: string | null;
  [key: string]: unknown;
}

const text = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

const OPTIONAL_FIELDS: Record<string, (value: unknown) => boolean> = {
  note: text,
  automated: value => typeof value === 'boolean',
  valueChange: text,
  raw: text,
  migration: value => value === null || text(value),
};

export const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * The entry with any malformed optional field dropped (the same object when there is
 * none), or null when it names no context, or neither a token nor a noted gap.
 */
function normalizeDeprecationEntry(value: unknown): DeprecationEntry | null {
  if (!object(value) || !text(value.context)) return null;
  const malformed = Object.keys(value).filter(key => Object.hasOwn(OPTIONAL_FIELDS, key) && !OPTIONAL_FIELDS[key](value[key]));
  const entry = malformed.length ? Object.fromEntries(Object.entries(value).filter(([key]) => !malformed.includes(key))) : value;
  const usable = text(entry.token) || (entry.token === null && text(entry.note));
  return usable ? entry as DeprecationEntry : null;
}

/**
 * The metadata with a malformed `replacementsByContext` or `migration` removed, or the
 * same object when nothing is. A list with any unusable entry is removed whole, so a
 * reader falls back to `alternatives` rather than show advice with a context missing.
 */
function normalizeTokenMetadata(metadata: Metadata): Metadata {
  const { replacementsByContext, migration, ...rest } = metadata;
  const entries = Array.isArray(replacementsByContext) ? replacementsByContext.map(normalizeDeprecationEntry) : null;
  const keepEntries = entries !== null && entries.length > 0 && entries.every(Boolean);
  const keepMigration = !('migration' in metadata) || OPTIONAL_FIELDS.migration(migration);
  const unchanged = keepEntries ? entries.every((entry, index) => entry === replacementsByContext![index]) : !('replacementsByContext' in metadata);
  if (unchanged && keepMigration) return metadata;
  return {
    ...rest,
    ...(keepEntries && { replacementsByContext: entries as DeprecationEntry[] }),
    ...('migration' in metadata && keepMigration && { migration }),
  };
}

/**
 * Applies normalizeTokenMetadata to every token that carries deprecation fields.
 * Every other token, and the rest of each token's metadata, is kept. The input
 * isn't changed; tokens that needed nothing are shared with it.
 */
export function normalizeTokens(data: TokensData): TokensData {
  let result = data;
  for (const [name, record] of Object.entries(data)) {
    const metadata = object(record) ? record.metadata : undefined;
    if (!object(metadata) || !('replacementsByContext' in metadata || 'migration' in metadata)) continue;
    const normalized = normalizeTokenMetadata(metadata as Metadata);
    if (normalized === metadata) continue;
    if (result === data) result = { ...data };
    result[name] = { ...record, metadata: normalized };
  }
  return result;
}

/**
 * A prop value entry checked by the token entry rules, with `value` as the context and
 * `replacement` as the token. `raw` is token-only, so here it is an unknown key: kept,
 * never checked. Returns the same object when nothing is dropped.
 */
function normalizeDeprecatedValueEntry(value: unknown): DeprecatedValueEntry | null {
  if (!object(value)) return null;
  const { raw: _tokenOnly, ...fields } = value;
  const shared = normalizeDeprecationEntry({ ...fields, context: value.value, token: value.replacement });
  if (!shared) return null;
  const dropped = (key: string) => key !== 'raw' && Object.hasOwn(OPTIONAL_FIELDS, key) && !Object.hasOwn(shared, key);
  if (!Object.keys(value).some(dropped)) return value as DeprecatedValueEntry;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !dropped(key))) as DeprecatedValueEntry;
}

function normalizePropValues(prop: ComponentProp): ComponentProp {
  if (!object(prop) || !('deprecatedValues' in prop)) return prop;
  const { deprecatedValues, ...rest } = prop;
  if (!Array.isArray(deprecatedValues)) return rest;
  const entries = deprecatedValues.map(normalizeDeprecatedValueEntry);
  if (entries.every((entry, index) => entry !== null && entry === deprecatedValues[index])) return prop;
  return { ...rest, deprecatedValues: entries.filter((entry): entry is DeprecatedValueEntry => entry !== null) };
}

/**
 * Each prop's `deprecatedValues` with unusable entries, and malformed fields within an
 * entry, dropped; a list that isn't an array is removed. Separate from the installed-data
 * validity check, so one bad entry never rejects a whole dataset. Idempotent: data that
 * needs nothing comes back as the same array, and unchanged records are shared with it.
 */
export function normalizeDeprecatedValues(components: Component[]): Component[] {
  let result = components;
  components.forEach((component, index) => {
    // The CLI reads installed data without the validity check, so any shape can reach here.
    if (!object(component) || !Array.isArray(component.props)) return;
    const props = component.props.map(normalizePropValues);
    if (props.every((prop, i) => prop === component.props![i])) return;
    if (result === components) result = [...components];
    result[index] = { ...component, props };
  });
  return result;
}

const COMMANDS: Record<string, unknown> = migrationCommands.commands;

/**
 * The command for a migration id, from the committed projection only, never from
 * installed data. Null while the helper version is unset.
 */
function migrationCommand(id: string | null | undefined): string | null {
  if (!id || !Object.hasOwn(COMMANDS, id)) return null;
  const command = COMMANDS[id];
  return typeof command === 'string' ? command : null;
}

const contextLabel = (context: string) => (context === 'any' ? 'any use' : context);

/**
 * One entry's line. Tokens and prop values share the marks; they differ in how a gap
 * reads, in where the note goes, and in whether an unset `automated` means manual: a
 * deprecated token always has a migration, while no migration covers prop values yet.
 */
function entryLine(label: string, entry: DeprecationEntry, recordMigration: string | null | undefined, kind: 'token' | 'value'): string {
  const notes: string[] = [];
  let target: string;
  if (entry.token === null) {
    target = kind === 'token' ? ` → no token: ${entry.note}` : ': no replacement value';
    if (kind === 'value') notes.push('gap');
    if (entry.raw) notes.push(`value ${entry.raw}`);
  } else {
    target = ` → ${entry.valueChange ? '≈ ' : ''}${entry.token}`;
    if (kind === 'token' ? entry.automated !== true : entry.automated === false) notes.push('manual');
    if (entry.valueChange) notes.push(entry.valueChange);
  }
  const migration = entry.migration ?? recordMigration;
  if (migration && migration !== recordMigration) notes.push(`migration ${migration}`);
  const note = kind === 'value' && entry.note ? `. ${entry.note}` : '';
  return `${label}${target}${notes.length ? ` (${notes.join('; ')})` : ''}${note}`;
}

/**
 * The replacement advice for a deprecated token, as lines without indentation:
 * a heading, then one line per context. `≈` marks a swap that changes the value,
 * "manual" one the migration doesn't make, and "no token" a gap. Data without
 * per-context entries falls back to its flat `alternatives`. A command appears
 * only once the committed projection has one for the migration.
 */
export function formatTokenDeprecation(metadata: Metadata | null | undefined): string[] {
  if (!metadata) return [];
  const entries = metadata.replacementsByContext;
  if (!entries?.length) {
    return metadata.alternatives?.length ? [`Use instead: ${metadata.alternatives.join(', ')}`] : [];
  }
  const migration = metadata.migration;
  const lines = [`Replacement by context${migration ? ` (migration: ${migration})` : ''}:`];
  lines.push(...entries.map(entry => `  ${entryLine(contextLabel(entry.context), entry, migration, 'token')}`));
  const command = migrationCommand(migration);
  if (command) lines.push(`Migrate with: ${command}`);
  return lines;
}

/**
 * One line for a deprecated prop value: `around → space-around`, or for a gap
 * `inverted: no replacement value (gap). <note>`. The label defaults to the value;
 * `note: false` leaves the note off, for a summary. A migration is named, but no
 * command is printed: the command projection covers token migrations only.
 */
export function formatDeprecatedValue(entry: DeprecatedValueEntry, { label = entry.value, note = true }: { label?: string; note?: boolean } = {}): string {
  const { value, replacement, raw: _tokenOnly, ...fields } = entry;
  return entryLine(label, { ...fields, context: value, token: replacement, note: note ? fields.note : undefined }, undefined, 'value');
}
