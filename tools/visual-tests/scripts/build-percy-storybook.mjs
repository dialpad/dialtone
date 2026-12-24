import path from 'node:path';
import { repoRoot } from '../lib/provenance.mjs';
import { buildApprovedStorybook } from '../lib/percy-source.mjs';
import { readReferenceExport } from '../lib/percy-reference.mjs';

const root = path.resolve(process.env.PERCY_PARITY_SOURCE_ROOT || repoRoot);
const built = buildApprovedStorybook({ root, manifest: readReferenceExport() });
console.log('Built Percy reference source:', built.sourceCommit);
