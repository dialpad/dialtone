import { mkdirSync, writeFileSync } from 'node:fs';
import { buildProvenance, storybookRoot } from '../lib/provenance.mjs';
import path from 'node:path';

mkdirSync(storybookRoot, { recursive: true });
writeFileSync(path.join(storybookRoot, 'visual-build.json'), JSON.stringify(buildProvenance(), null, 2) + '\n');
console.log('Recorded visual Storybook source fingerprint');
