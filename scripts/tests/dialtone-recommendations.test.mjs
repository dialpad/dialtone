import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { warnsAboutName } from '../../.agents/evals/deprecated-names.mjs';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
// Integration validation consumes data from the existing CLI prerequisite build.
const utilityClasses = JSON.parse(read('packages/dialtone-css/lib/dist/dialtone-docs.json'));
const tokens = JSON.parse(read('packages/dialtone-css/lib/dist/tokens-docs.json'));

// These sections recommend current use. Migration guides and explicit avoid examples
// intentionally contain legacy identifiers and are outside this check.
test('MCP guide and client recommendations name current generated contracts', () => {
  const guide = read('apps/dialtone-documentation/docs/guides/mcp-server/index.md');
  const guideRecommendations = guide.split('## What It Does')[1].split('### Smart Features')[0];
  const rules = JSON.parse(read('packages/dialtone-mcp-server/client-rules.json'));
  // Both clients read this one file (Claude through its CLAUDE.md import).
  const shared = read('.agents/resources/rules/css-utilities.md');
  const naming = shared.split('## Location And Naming')[1].split('## Color Utilities')[0];
  const color = shared.split('## Color Utilities')[1].split('## Selectors')[0];
  const correct = shared.split('// CORRECT')[1].split('// WRONG')[0];
  const recommendations = [guideRecommendations, naming, color, correct, rules.priority.details['utility-class'], ...rules.typography.details.examples.good, ...rules.colors.details.examples.good].join(' ');
  const classNames = [...new Set(recommendations.match(/\bd-[a-z0-9-]+\b/g))];
  const tokenNames = [...new Set(recommendations.match(/--dt-[a-z0-9-]+/g))];
  assert.ok(classNames.length > 0);
  for (const name of classNames) {
    assert.ok(utilityClasses[name], name);
    assert.notEqual(utilityClasses[name]?.metadata?.deprecated, true, name);
  }
  for (const name of tokenNames) {
    assert.ok(tokens[name], name);
    assert.notEqual(tokens[name]?.metadata?.deprecated, true, name);
  }
});

// The shipped skill names classes and tokens an agent will copy. A name passes when it is in the lookup data
// and not deprecated (discouraged is allowed). Wildcards and names the skill warns against are skipped.
test('use-dialtone names only current classes and tokens', () => {
  const lines = read('packages/dialtone-mcp-server/skills/use-dialtone/SKILL.md').split('\n');
  const checked = new Set();
  lines.forEach((line, lineIndex) => {
    for (const match of line.matchAll(/(?<![\w-])(?:d-|--dt-)[a-z0-9-]*/g)) {
      const name = match[0];
      const next = line[match.index + name.length];
      if (name.endsWith('-') || next === '*') continue;
      if (warnsAboutName(lines, lineIndex, match.index)) continue;
      const entry = name.startsWith('--dt-') ? tokens[name] : utilityClasses[name];
      assert.ok(entry, `${name} (SKILL.md line ${lineIndex + 1}) is not in the lookup data`);
      assert.notEqual(entry.metadata?.deprecated, true, `${name} (SKILL.md line ${lineIndex + 1}) is deprecated; say so in its sentence or replace it`);
      assert.doesNotMatch(name, /^--dt-color-(?:[a-z]+-\d{2,4}|neutral-(?:white|black|transparent)|brand-[a-z]+)$/, `${name} (SKILL.md line ${lineIndex + 1}) is a base color token, which client-rules.json deprecates; say so in its sentence or use a semantic token`);
      checked.add(name);
    }
  });
  assert.ok(checked.size > 0, 'expected the skill to name classes or tokens');
});
