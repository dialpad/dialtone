import path from 'node:path';
import { buildStorybook } from '../lib/build-storybook.mjs';
import { repoRoot } from '../lib/provenance.mjs';
import {
  assertParitySource,
  readReferenceExport,
} from '../lib/percy-reference.mjs';

const root = path.resolve(process.env.PERCY_PARITY_SOURCE_ROOT || repoRoot);
const built = buildStorybook({ root });
assertParitySource(readReferenceExport(), built);
console.log('Built Percy reference source:', built.sourceCommit);
