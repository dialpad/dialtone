// The coverage gate: every docs example and state pair listed in coverage.json must still be in the build, unless it's
// listed under exclusions with its reason. A Dialtone change that drops one (a docs edit, a filter, a preset that stops
// opening) fails the build instead of shipping a thinner system. New ones pass; add them to coverage.json to keep them.
export function coverageFailures (counts, expected) {
  const failures = [];
  const excused = (id) => Object.hasOwn(expected.exclusions ?? {}, id);
  const examples = new Set(counts.components.emittedExamples);
  const pairs = new Set(counts.components.states.ids);
  for (const id of expected.examples) if (!examples.has(id) && !excused(id)) failures.push(`coverage: the docs example "${id}" is gone`);
  for (const id of expected.statePairs) if (!pairs.has(id) && !excused(id)) failures.push(`coverage: the state pair "${id}" is gone`);
  return failures;
}
