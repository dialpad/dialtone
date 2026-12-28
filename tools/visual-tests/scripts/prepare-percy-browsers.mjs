import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import pins from '../diagnostic-browsers.json' with { type: 'json' };
import { diagnosticRoot } from '../lib/percy-diagnostic.mjs';
import { prepareDiagnosticBrowser } from '../lib/percy-browser-download.mjs';

assert.equal(
  process.argv.length,
  2,
  'Browser preparation accepts no overrides',
);
assert.equal(
  process.platform,
  'linux',
  'Pinned browser preparation requires native Linux AMD64',
);
assert.equal(
  process.arch,
  'x64',
  'Pinned browser preparation requires native Linux AMD64',
);
const root = path.resolve(
  process.env.PERCY_DIAGNOSTIC_BROWSER_ROOT ||
    path.join(diagnosticRoot, 'browsers'),
);
const browsers = [];
for (const pin of pins)
  browsers.push(await prepareDiagnosticBrowser(pin, root));
mkdirSync(diagnosticRoot, { recursive: true });
writeFileSync(
  path.join(diagnosticRoot, 'browsers.json'),
  JSON.stringify(browsers, null, 2) + '\n',
);
console.log('Prepared and hash-verified two pinned native diagnostic browsers');
