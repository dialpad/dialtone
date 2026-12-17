import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const config = require('../../../packages/dialtone-vue/percy.config.cjs');

function exclusionReason(name, percy) {
  const excludedBy = config.storybook.exclude.find((pattern) => new RegExp(pattern).test(name));
  if (excludedBy) return `Percy exclusion: ${excludedBy}`;
  return percy.skip ? 'Percy skip parameter' : null;
}

export function classifyStory(story, pilotIds) {
  const name = story.percy.name ?? story.percyName ?? `${story.title}: ${story.name}`;
  const reason = exclusionReason(name, story.percy);
  const unsupported = Object.keys(story.percy).filter(
    (key) => !['args', 'globals', 'skip', 'name', 'globalShow'].includes(key),
  );
  if (unsupported.length) throw new Error(`${story.id}: unmapped Percy options: ${unsupported.join(', ')}`);
  return {
    id: story.id,
    name,
    importPath: story.importPath,
    decision: reason ? 'excluded' : pilotIds.includes(story.id) ? 'pilot' : 'pending',
    reason,
    args: story.percy.args ?? {},
    globals: story.percy.globals ?? {},
  };
}

export function reconcileCoverage(expected, actual) {
  const expectedMap = new Map(expected.map((story) => [story.id, story]));
  const actualMap = new Map(actual.map((story) => [story.id, story]));
  if (actualMap.size !== actual.length) throw new Error('Duplicate story IDs in discovered coverage');
  const changes = [];
  for (const [id, story] of actualMap) {
    if (!expectedMap.has(id)) changes.push(`added: ${id}`);
    else if (JSON.stringify(expectedMap.get(id)) !== JSON.stringify(story)) changes.push(`changed: ${id}`);
  }
  for (const id of expectedMap.keys()) if (!actualMap.has(id)) changes.push(`removed: ${id}`);
  return changes;
}
