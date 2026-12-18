import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const configFile = require.resolve('../../../packages/dialtone-vue/percy.config.cjs');
const config = require(configFile);
const policy = require('../selection-policy.json');
if (createHash('sha256').update(readFileSync(configFile)).digest('hex') !== policy.configSha256) {
  throw new Error('Percy config changed: review selection-policy.json against observed capture evidence');
}

function exclusionReason(name, percy) {
  const excludedBy = config.storybook.exclude.find((pattern) => new RegExp(pattern).test(name));
  if (policy.configuredExclusionsActive && excludedBy) return `Percy exclusion: ${excludedBy}`;
  return percy.skip ? 'Percy skip parameter' : null;
}

function configuredExclusionInfo(name) {
  if (policy.configuredExclusionsActive) return {};
  const configuredExclusion = config.storybook.exclude.find((pattern) => new RegExp(pattern).test(name));
  return configuredExclusion ? { configuredExclusion, exclusionStatus: 'inactive-in-observed-run' } : {};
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
    ...configuredExclusionInfo(name),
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

export function expectedCaptureNames(selection = policy) {
  const names = new Set(selection.capturedNames);
  for (const difference of selection.intentionalDifferences) {
    if (!difference.name || !difference.reason?.trim() || !['include', 'exclude'].includes(difference.action)) {
      throw new Error('Every intentional coverage difference needs a name, action and review reason');
    }
    if (difference.action === 'include') names.add(difference.name);
    else names.delete(difference.name);
  }
  return [...names].sort();
}
