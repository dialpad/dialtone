import { readFileSync } from 'node:fs';

const batches = {
  pilot: new URL('../pilot.json', import.meta.url),
  'avatar-group': new URL('../batches/avatar-group.json', import.meta.url),
  badge: new URL('../batches/badge.json', import.meta.url),
  'core-components': new URL('../batches/core-components.json', import.meta.url),
  'forms-and-content': new URL('../batches/forms-and-content.json', import.meta.url),
};

export function readCaptureBatch(batch = process.env.VISUAL_CAPTURE_BATCH || 'pilot') {
  if (!Object.hasOwn(batches, batch)) throw new Error('Unknown visual capture batch: ' + batch);
  return JSON.parse(readFileSync(batches[batch], 'utf8'));
}

export function assertRegressionBatch(batch = process.env.VISUAL_CAPTURE_BATCH || 'pilot') {
  if (batch !== 'pilot') throw new Error('Regression validation requires the reviewed pilot capture batch');
}
