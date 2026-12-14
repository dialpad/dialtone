import assert from 'node:assert/strict';

import { test } from 'vitest';

import { setTokenDocs, transformAllTokens } from './transform-tokens.mjs';

/* eslint-disable dialtone/deprecated-tokens -- the fixture and expected output name deprecated tokens on purpose */

const css = (name, value, extra = {}) => ({ 'css/variables': { name: `var(${name})`, value, ...extra } });

test('lists deprecated tokens in their own table, with what to use instead, and not in the current tables', () => {
  setTokenDocs({
    'base-light': {
      'spacing/50': css('--dt-spacing-50', '4px'),
      'space/base': css('--dt-space-base', '8px', { replacements: [{ context: 'any', token: null, note: 'internal' }] }),
      'size/300': css('--dt-size-300', '0.4rem', {
        replacements: [
          { context: 'spacing', token: '--dt-spacing-50', automated: true },
          { context: 'layout', token: null, note: 'above the largest layout token', raw: '1140px' },
        ],
      }),
    },
    'dp-light': {
      'color/surface/success-subtle-opaque': css('--dt-color-surface-success-subtle-opaque', '#0a0', {
        replacements: [{ context: 'any', token: '--dt-color-surface-positive-subtle-opaque', automated: true, valueChange: 'dark: alpha 0.60 → 0.85' }],
      }),
    },
  });
  const lines = transformAllTokens();
  const table = lines.indexOf('### Deprecated: use instead');

  assert.ok(lines.slice(0, table).includes('| `var(--dt-spacing-50)` | 4px |'));
  assert.deepEqual(lines.slice(table).filter(line => line.startsWith('| `')), [
    '| `var(--dt-size-300)` | 0.4rem | spacing: `--dt-spacing-50`; layout: no token (above the largest layout token; value 1140px) |',
    '| `var(--dt-color-surface-success-subtle-opaque)` | #0a0 | `--dt-color-surface-positive-subtle-opaque` (≈ dark: alpha 0.60 → 0.85) |',
  ]);
  // space.base stays hidden with the base tokens.
  assert.ok(!lines.some(line => line.includes('--dt-space-base')));
});
