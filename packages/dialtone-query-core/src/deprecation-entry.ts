// ============================================================================
// DEPRECATION ENTRIES
// The shared rules for reading a deprecation's per-context entries from data
// that may be older or newer than this package, and the one formatter that
// MCP's default projection, projection: 'themes' and the CLI all use.
// ============================================================================

import migrationCommands from './migration-commands.json' with { type: 'json' };
import type { Metadata, TokensData } from './types.js';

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

const OPTIONAL_FIELDS: Record<string, (value: unknown) => boolean> = {
  note: value => typeof value === 'string',
  automated: value => typeof value === 'boolean',
  valueChange: value => typeof value === 'string',
  raw: value => typeof value === 'string',
  migration: value => value === null || typeof value === 'string',
};

export const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * The entry with any malformed optional field dropped, or null when it names no
 * context, or neither a token nor a noted gap.
 */
export function normalizeDeprecationEntry(value: unknown): DeprecationEntry | null {
  if (!object(value) || typeof value.context !== 'string') return null;
  const entry = Object.fromEntries(Object.entries(value).filter(([key, field]) => !Object.hasOwn(OPTIONAL_FIELDS, key) || OPTIONAL_FIELDS[key](field)));
  const usable = typeof entry.token === 'string' || (entry.token === null && typeof entry.note === 'string');
  return usable ? entry as DeprecationEntry : null;
}

/**
 * The metadata with a malformed `replacementsByContext` or `migration` removed.
 * A list with any unusable entry is removed whole, so a reader falls back to
 * `alternatives` rather than show advice with a context missing.
 */
export function normalizeTokenMetadata(metadata: Metadata): Metadata {
  const { replacementsByContext, migration, ...rest } = metadata;
  const entries = Array.isArray(replacementsByContext) ? replacementsByContext.map(normalizeDeprecationEntry) : null;
  return {
    ...rest,
    ...(entries && entries.length > 0 && entries.every(Boolean) && { replacementsByContext: entries as DeprecationEntry[] }),
    ...(OPTIONAL_FIELDS.migration(migration) && { migration }),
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
    const unchanged = normalized.migration === metadata.migration &&
      JSON.stringify(normalized.replacementsByContext) === JSON.stringify(metadata.replacementsByContext);
    if (unchanged) continue;
    if (result === data) result = { ...data };
    result[name] = { ...record, metadata: normalized };
  }
  return result;
}

const COMMANDS: Record<string, unknown> = migrationCommands.commands;

/**
 * The command for a migration id, from the committed projection only, never from
 * installed data. Null while the helper version is unset.
 */
export function migrationCommand(id: string | null | undefined): string | null {
  if (!id || !Object.hasOwn(COMMANDS, id)) return null;
  const command = COMMANDS[id];
  return typeof command === 'string' ? command : null;
}

const contextLabel = (context: string) => (context === 'any' ? 'any use' : context);

function entryLine(entry: DeprecationEntry, recordMigration: string | null | undefined): string {
  const notes: string[] = [];
  let target: string;
  if (entry.token === null) {
    target = `no token: ${entry.note}`;
    if (entry.raw) notes.push(`value ${entry.raw}`);
  } else {
    target = `${entry.valueChange ? '≈ ' : ''}${entry.token}`;
    if (entry.automated !== true) notes.push('manual');
    if (entry.valueChange) notes.push(entry.valueChange);
  }
  const migration = entry.migration ?? recordMigration;
  if (migration && migration !== recordMigration) notes.push(`migration ${migration}`);
  return `${contextLabel(entry.context)} → ${target}${notes.length ? ` (${notes.join('; ')})` : ''}`;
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
  lines.push(...entries.map(entry => `  ${entryLine(entry, migration)}`));
  const command = migrationCommand(migration);
  if (command) lines.push(`Migrate with: ${command}`);
  return lines;
}
