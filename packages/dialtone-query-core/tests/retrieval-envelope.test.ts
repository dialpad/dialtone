import { describe, it, expect } from 'vitest';
import { bundledDataLine, createRetrievalEnvelope, formatRetrievalEnvelope, paginate } from '../src/retrieval.js';
const stamp = {
  schemaVersion: 1,
  buildHash: 'a'.repeat(64),
  domains: {
    components: {
      package: '@dialpad/dialtone-vue',
      version: '4.3.1',
      schemaVersion: 2,
      hash: 'b'.repeat(64),
    },
  },
};
const envelope = (options: Parameters<typeof createRetrievalEnvelope>[0]) => {
  return createRetrievalEnvelope(options, stamp);
};
describe('shared paging', () => {
  it('preserves page counts and native slicing without changing caller validation', () => {
    const items = ['A', 'B', 'C'];
    for (const [offset, limit, page, nextOffset] of [
      [0, 2, ['A', 'B'], 2],
      [2, 2, ['C'], null],
      [3, 2, [], null],
      [0, 10, items, null],
      [0, 2.5, ['A', 'B'], 2],
      [0, -1, ['A', 'B'], 2],
    ] as const) {
      expect(paginate(items, { offset, limit })).toEqual({
        page, total: 3, nextOffset,
      });
    }
    expect(items).toEqual(['A', 'B', 'C']);
  });
});
describe('bounded C2 result contract', () => {
  it('returns counts, explicit omissions, bundled versions and a stable continuation', () => {
    const result = envelope({
      tool: 'search_components',
      args: { query: 'button', limit: 2, offset: 0 },
      mode: 'discovery',
      domain: 'components',
      match: 'candidate',
      items: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
    });
    expect(result.counts).toEqual({ total: 3, returned: 2 });
    expect(result.continuation).toEqual({
      tool: 'search_components',
      arguments: { query: 'button', limit: 2, offset: 2 },
    });
    expect(result.source).toMatchObject({
      selection: 'bundled',
      installedCompatibility: 'not_checked',
      domains: stamp.domains,
    });
    expect(result.truncation.truncated).toBe(true);
    const last = envelope({
      tool: 'get_component', args: { component: 'DtButton', limit: 2, offset: 2 },
      mode: 'detail', domain: 'components', match: 'exact',
      items: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
    });
    expect(last.items).toEqual([{ name: 'C' }]);
    expect(last.continuation).toBeNull();
    expect(last.truncation).toEqual({ truncated: false, omissions: [] });
  });
  it('pages only between atomic contracts using UTF8 rather than character count', () => {
    const items = Array.from({ length: 15 }, (_, i) => ({
      name: `item${i}`,
      description: 'é'.repeat(800),
    }));
    const result = envelope({
      tool: 'search_components',
      args: { query: 'button', limit: 15, offset: 0 },
      mode: 'discovery',
      domain: 'components',
      match: 'candidate',
      items,
    });
    expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(6000);
    expect(result.items[0]).toEqual(items[0]);
    expect(result.counts.returned).toBeLessThan(15);
    expect(result.continuation.arguments.offset).toBe(result.counts.returned);
  });
  it('does not mislabel an oversized atomic field as a complete result', () => {
    const result = envelope({
      tool: 'get_component',
      args: {
        component: 'DtButton',
        projection: 'props',
        field: 'kind',
        limit: 20,
        offset: 0,
      },
      mode: 'detail',
      domain: 'components',
      match: 'exact',
      items: [
        {
          section: 'props',
          contract: { name: 'kind', values: ['a'.repeat(60000)] },
        },
      ],
    });
    expect(result.match).toBe('unavailable');
    expect(result.truncation.omissions).toContain(
      'atomic_contract_exceeds_budget',
    );
    expect(result.continuation).toBeNull();
    expect(result.budget.estimatedTokens).toBe(
      Math.ceil(Buffer.byteLength(JSON.stringify(result)) / 4),
    );
  });
});
describe('bundled version line', () => {
  const vue = stamp.domains.components;
  const docs = { package: '@dialpad/dialtone-docs', version: '1.2.0', schemaVersion: 1, hash: 'c'.repeat(64) };
  const installed = { ...vue, package: '@dialpad/dialtone', version: '10.20.0', selection: 'installed' as const };
  it('names bundled data package versions once, never the documentation stamp, and skips installed data', () => {
    const css = { ...vue, package: '@dialpad/dialtone-css', version: '9.12.0' };
    expect(bundledDataLine({ components: vue, tokens: css, utilityClasses: css, componentDocumentation: docs })).toBe(
      'Bundled data: @dialpad/dialtone-vue@4.3.1, @dialpad/dialtone-css@9.12.0. Not checked against your installed Dialtone.',
    );
    expect(bundledDataLine({ components: installed, componentDocumentation: docs }, 'server@2.0.0')).toBeNull();
  });
  it('names the bundling release for a documentation-only answer', () => {
    expect(bundledDataLine({ documentation: docs, componentDocumentation: docs }, '@dialpad/dialtone-mcp-server@2.0.0')).toBe(
      'Bundled documentation: @dialpad/dialtone-mcp-server@2.0.0. Latest reference, not checked against your installed Dialtone.',
    );
    expect(bundledDataLine({ documentation: docs })).toBeNull();
  });
  it('leads a bundled detail reply without moving its JSON off the second line', () => {
    const detail = (domains: Record<string, typeof vue>) => formatRetrievalEnvelope(createRetrievalEnvelope({
      tool: 'get_component', args: { component: 'DtButton' }, mode: 'detail', domain: 'components', match: 'exact', items: [],
    }, { ...stamp, domains }));
    const [first, json, rest] = detail(stamp.domains).split('\n');
    expect(first).toMatch(/^Bundled data: @dialpad\/dialtone-vue@4\.3\.1\. Not checked against your installed Dialtone\. Selected detail: exact\. Source: bundled data;/);
    expect(JSON.parse(json).source.selection).toBe('bundled');
    expect(rest).toBeUndefined();
    expect(detail({ components: installed })).toMatch(/^Selected detail: exact\. Source: installed data;/);
    // A domain with no stamp formats as before instead of throwing.
    expect(detail({})).toMatch(/^Selected detail: exact\. Source: bundled data;/);
  });
});
