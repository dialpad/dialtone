import path from 'node:path';
import { repoRoot } from '../lib/provenance.mjs';
import { buildApprovedStorybook } from '../lib/percy-source.mjs';
import { readReferenceExport } from '../lib/percy-reference.mjs';

// Preserve Nx's detailed graph/plugin errors in local and CI build logs.
process.env.NX_VERBOSE_LOGGING = 'true';

const root = path.resolve(process.env.PERCY_PARITY_SOURCE_ROOT || repoRoot);
const built = buildApprovedStorybook({ root, manifest: readReferenceExport() });
console.log('Built Percy reference source:', built.sourceCommit);
