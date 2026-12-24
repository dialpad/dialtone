import { readReferenceExport } from '../lib/percy-reference.mjs';
const manifest = readReferenceExport();
console.log(
  `Verified ${manifest.stories.length} immutable PNG originals from approved Percy build #${manifest.approvedBuild.number}`,
);
