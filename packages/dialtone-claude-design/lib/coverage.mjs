// The coverage gate: every docs example, state pair and card combinations grid listed in coverage.json must still be in
// the build, unless it's listed under exclusions with its reason. A Dialtone change that drops one (a docs edit, a
// filter, a preset that stops opening, a grid that outgrows the card's size budget and moves to the README only) fails
// the build instead of shipping a thinner system. New ones pass; add them to coverage.json to keep them.
// The floors coverage.json sets: its docs examples and state pairs, less those excused, so an excused loss passes the
// floor as well as the gate.
export function coverageFloors (expected) {
  const kept = (ids) => ids.filter(id => !Object.hasOwn(expected.exclusions ?? {}, id)).length;
  return { examples: kept(expected.examples), statePairs: kept(expected.statePairs) };
}

export function coverageFailures (counts, expected) {
  const excused = (id) => Object.hasOwn(expected.exclusions ?? {}, id);
  const { emittedExamples, states, step3 } = counts.components;
  return [
    [expected.examples, emittedExamples, (id) => `the docs example "${id}"`],
    [expected.statePairs, states.ids, (id) => `the state pair "${id}"`],
    [expected.cardGrids, step3.cardGrids, (id) => `the combinations grid on the "${id}" card`],
  ].flatMap(([listed, built, what]) => {
    const have = new Set(built);
    return listed.filter(id => !have.has(id) && !excused(id)).map(id => `coverage: ${what(id)} is gone`);
  });
}
