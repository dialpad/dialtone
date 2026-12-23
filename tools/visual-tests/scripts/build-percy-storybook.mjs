import path from 'node:path';
import { buildStorybook } from '../lib/build-storybook.mjs';
import { repoRoot, sourceState } from '../lib/provenance.mjs';
import {
  assertApprovedCommit,
  assertParitySource,
  readReferenceExport,
} from '../lib/percy-reference.mjs';

const root = path.resolve(process.env.PERCY_PARITY_SOURCE_ROOT || repoRoot);
const manifest = readReferenceExport();
assertApprovedCommit(manifest, sourceState(root));
const built = buildStorybook({ root });
assertParitySource(manifest, built);
console.log('Built Percy reference source:', built.sourceCommit);
