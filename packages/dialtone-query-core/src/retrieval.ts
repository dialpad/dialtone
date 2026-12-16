import type { ComponentIdentity } from './types.js';

export const MATCH_STATES = [
  'exact',
  'candidate',
  'no-match',
  'unavailable',
  'unverified',
] as const;
export type MatchState = (typeof MATCH_STATES)[number];
export interface DomainStamp {
  package: string;
  version: string;
  schemaVersion: number;
  hash: string;
  contentHash?: string;
  selection?: 'bundled' | 'installed';
  fallbackReason?: string | null;
}
export interface BundledProvenance {
  schemaVersion: number;
  buildHash: string;
  domains: Record<string, DomainStamp>;
}
export interface Continuation {
  tool: string;
  arguments: Record<string, unknown>;
}
export interface RetrievalEnvelope {
  schemaVersion: 1;
  mode: 'discovery' | 'detail';
  match: MatchState;
  canonicalIdentity: ComponentIdentity | null;
  source: {
    selection: string;
    installedCompatibility: 'not_checked';
    fallbackReason: string | null;
    buildHash: string;
    domains: Record<string, DomainStamp>;
  };
  counts: { total: number; returned: number };
  truncation: { truncated: boolean; omissions: string[] };
  budget: {
    estimatedTokens: number;
    maximumEstimatedTokens: number;
    countingMethod: 'ceil(UTF-8 bytes of compact JSON / 4)';
  };
  continuation: Continuation | null;
  items: unknown[];
  notes: string[];
  detail?: Record<string, unknown>;
}
export const RETRIEVAL_BUDGETS = { discovery: 1500, detail: 12000 } as const;
export const COMPONENT_DETAIL_LIMIT = 20;
interface EnvelopeOptions {
  tool: string;
  args: Record<string, unknown> & { limit?: number; offset?: number };
  mode: RetrievalEnvelope['mode'];
  domain: string | string[];
  match: MatchState;
  canonicalIdentity?: ComponentIdentity | null;
  items: unknown[];
  notes?: string[];
  omissions?: string[];
  detail?: Record<string, unknown>;
  continuation?: Continuation | null;
}
/** Callers own validation; retain native slicing for legacy search inputs. */
export function paginate<T>(items: T[], { offset, limit }: { offset: number; limit: number }) {
  const page = items.slice(offset, offset + limit);
  const next = offset + page.length;
  return { page, total: items.length, nextOffset: next < items.length ? next : null };
}
/** Shared pagination: count output bytes and retain whole requested records. */
export function createRetrievalEnvelope(
  options: EnvelopeOptions,
  provenance: BundledProvenance,
): RetrievalEnvelope {
  const offset = options.args.offset ?? 0;
  const limit = options.args.limit ?? COMPONENT_DETAIL_LIMIT;
  const selectedPage = paginate(options.items, { offset, limit });
  const total = selectedPage.total;
  const selectedDomains = Array.isArray(options.domain)
    ? options.domain
    : [options.domain];
  const domains = Object.fromEntries(
    selectedDomains.map((domain) => [domain, provenance.domains[domain]]),
  );
  const selections = selectedDomains.map(domain => provenance.domains[domain]?.selection ?? 'bundled');
  // A context-wide fallback stamps every domain with the same reason; report it once.
  const fallbackReasons = new Set(selectedDomains.map(domain => provenance.domains[domain]?.fallbackReason).filter(Boolean));
  const selection = selections.every(value => value === 'installed') ? 'installed'
    : selections.some(value => value === 'installed') ? 'mixed' : 'bundled';
  const envelope: RetrievalEnvelope = {
    schemaVersion: 1,
    mode: options.mode,
    match: options.match,
    canonicalIdentity: options.canonicalIdentity ?? null,
    source: {
      selection,
      installedCompatibility: 'not_checked',
      fallbackReason: [...fallbackReasons].join('; ') || null,
      buildHash: provenance.buildHash,
      domains,
    },
    counts: { total, returned: 0 },
    truncation: { truncated: false, omissions: [...(options.omissions ?? [])] },
    budget: {
      estimatedTokens: 0,
      maximumEstimatedTokens: RETRIEVAL_BUDGETS[options.mode],
      countingMethod: 'ceil(UTF-8 bytes of compact JSON / 4)',
    },
    continuation: null,
    items: selectedPage.page,
    notes: options.notes ?? [],
    ...(options.detail ? { detail: options.detail } : {}),
  };
  // Settle the small self-counting field to include its own decimal digits.
  function measure() {
    for (let i = 0; i < 3; i++) {
      const estimate = Math.ceil(
        Buffer.byteLength(JSON.stringify(envelope), 'utf8') / 4,
      );
      if (estimate === envelope.budget.estimatedTokens) break;
      envelope.budget.estimatedTokens = estimate;
    }
  }
  function update() {
    envelope.counts.returned = envelope.items.length;
    const { nextOffset } = paginate(options.items, { offset, limit: envelope.items.length });
    const hasMore = nextOffset !== null;
    envelope.truncation.truncated =
      hasMore || envelope.truncation.omissions.length > 0;
    envelope.continuation = hasMore
      ? {
          tool: options.tool,
          arguments: {
            ...options.args,
            offset: nextOffset,
          },
        }
      : options.continuation ?? null;
    if (hasMore && !envelope.truncation.omissions.includes('remaining_records'))
      envelope.truncation.omissions.push('remaining_records');
    measure();
  }
  update();
  while (
    envelope.budget.estimatedTokens > envelope.budget.maximumEstimatedTokens &&
    envelope.items.length
  ) {
    envelope.items.pop();
    if (!envelope.truncation.omissions.includes('output_budget'))
      envelope.truncation.omissions.push('output_budget');
    update();
  }
  if (total > offset && envelope.items.length === 0) {
    envelope.match = 'unavailable';
    envelope.truncation.omissions.push('atomic_contract_exceeds_budget');
    update();
    envelope.continuation = null;
  }
  // Metadata can itself exceed budget on adversarial inputs. Report the loss.
  if (
    envelope.budget.estimatedTokens > envelope.budget.maximumEstimatedTokens
  ) {
    envelope.notes = [
      'Requested metadata exceeds the output budget. Request a narrower component projection or field.',
    ];
    delete envelope.detail;
    envelope.truncation.omissions.push('oversized_metadata');
    envelope.match = 'unavailable';
    update();
    envelope.continuation = null;
  }
  measure();
  return envelope;
}

// Documentation is always bundled, and its package is never released on its own,
// so its stamp version identifies nothing a reader can check.
const DOCUMENTATION_DOMAINS = new Set(['documentation', 'componentDocumentation']);

/**
 * One plain line naming the bundled versions behind an answer, or null.
 * Data answers name each bundled package version once; installed data needs no line.
 * A documentation-only answer names `release`, the adapter release that bundles it.
 */
export function bundledDataLine(domains: Record<string, DomainStamp | undefined>, release?: string): string | null {
  const entries = Object.entries(domains).filter((entry): entry is [string, DomainStamp] => Boolean(entry[1]));
  if (entries.length && entries.every(([domain]) => DOCUMENTATION_DOMAINS.has(domain)))
    return release ? `Bundled documentation: ${release}. Latest reference, not checked against your installed Dialtone.` : null;
  const bundled = [...new Set(entries
    .filter(([domain, stamp]) => !DOCUMENTATION_DOMAINS.has(domain) && stamp.selection !== 'installed')
    .map(([, stamp]) => `${stamp.package}@${stamp.version}`))];
  return bundled.length ? `Bundled data: ${bundled.join(', ')}. Not checked against your installed Dialtone.` : null;
}

/** JSON text retains every fact clients can read in structuredContent. `release` is passed to bundledDataLine. */
export function formatRetrievalEnvelope(result: RetrievalEnvelope, release?: string): string {
  const qualification =
    `Source: ${result.source.selection} data; installed compatibility not checked. Documentation links are latest references.`;
  // The version line joins the first line, so the JSON stays on the second.
  const lead = bundledDataLine(result.source.domains, release);
  return `${lead ? `${lead} ` : ''}${result.mode === 'detail' ? 'Selected detail' : 'Discovery'}: ${result.match}. ${qualification}\n${JSON.stringify(result)}`;
}
