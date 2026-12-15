// The coverage gate: every docs example and state pair listed in coverage.json must still be in the build, unless it's
// listed under exclusions with its reason. A Dialtone change that drops one (a docs edit, a filter, a preset that stops
// opening) fails the build instead of shipping a thinner system. New ones pass; add them to coverage.json to keep them.
// The floors coverage.json sets: its docs examples and state pairs, less those excused, so an excused loss passes the
// floor as well as the gate.
export function coverageFloors (expected) {
  const kept = (ids) => ids.filter(id => !Object.hasOwn(expected.exclusions ?? {}, id)).length;
  return { examples: kept(expected.examples), statePairs: kept(expected.statePairs) };
}

export function coverageFailures (counts, expected) {
  const failures = [];
  const excused = (id) => Object.hasOwn(expected.exclusions ?? {}, id);
  const examples = new Set(counts.components.emittedExamples);
  const pairs = new Set(counts.components.states.ids);
  for (const id of expected.examples) if (!examples.has(id) && !excused(id)) failures.push(`coverage: the docs example "${id}" is gone`);
  for (const id of expected.statePairs) if (!pairs.has(id) && !excused(id)) failures.push(`coverage: the state pair "${id}" is gone`);
  return failures;
}
