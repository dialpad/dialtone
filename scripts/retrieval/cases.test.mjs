import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cases, checksFor, expectedFailures } from './cases.mjs';
import { evaluateAssertions } from './assertions.mjs';

test('mandatory MCP missing cases reject blank and unrecognized negative responses', () => {
  for (const [id, diagnostic] of Object.entries({
    'component-missing': 'No components found for "DLT3652MissingWidget".',
    'utility-missing': 'No results found for "DLT3652MissingProperty".',
    'token-missing': 'No token results found for "DLT3652MissingToken".',
    'icon-missing': 'No icons found for "DLT3652MissingIcon".',
  })) {
    const testCase = cases.find((value) => value.id === id);
    const checks = checksFor(testCase, 'mcp');
    assert.equal(
      evaluateAssertions(`${id}/mcp`, { names: [], text: diagnostic }, checks)
        .status,
      'pass',
      id,
    );
    for (const text of [
      '',
      'No matching results.',
      `No widgets found for "${testCase.query}".`,
      diagnostic.replace(testCase.query, 'DLT3652AnotherQuery'),
    ])
      assert.throws(
        () =>
          evaluateAssertions(
            `${id}/mcp`,
            { names: [], text, bytes: 0 },
            checks,
          ),
        /meaningful-negative/,
        `${id} must reject ${JSON.stringify(text)}`,
      );
  }
});

test('every owned failure is an exercised precise assertion, and every case stays bounded', () => {
  assert.equal(new Set(cases.map((value) => value.id)).size, cases.length);
  const exercised = new Map(
    cases.flatMap((value) =>
      value.adapters.map((adapter) => [
        `${value.id}/${adapter}`,
        checksFor(value, adapter),
      ]),
    ),
  );
  for (const [id, failure] of Object.entries(expectedFailures)) {
    assert.ok(exercised.has(id), `orphan expected failure: ${id}`);
    assert.match(failure.issue, /^DLT-\d+$/);
    assert.ok(failure.owner && failure.removeWhen);
    assert.equal(
      exercised.get(id).filter((check) => check.id === failure.assertion)
        .length,
      1,
      id,
    );
    // A miss whose real failure is an empty or wrong-top response cannot also reject a blank
    // one, so it names a control with the shortened query that passes on the same adapter.
    if (failure.control) {
      const split = id.lastIndexOf('/');
      const controlId = `${failure.control}/${id.slice(split + 1)}`;
      assert.ok(exercised.has(controlId), `${id} needs a control on the same adapter`);
      assert.ok(!expectedFailures[controlId], `${id}: its control must pass, not be an expected failure`);
      assert.equal(
        cases.find((value) => value.id === failure.control).domain,
        cases.find((value) => value.id === id.slice(0, split)).domain,
        `${id}: its control must search the same domain`,
      );
    } else if (id !== 'documentation-negative/mcp')
      for (const actual of [
        { names: [], text: '', bytes: 0 },
        { names: ['DtModal'], text: 'Unrelated modal result', bytes: 22 },
      ])
        assert.throws(
          () => evaluateAssertions(id, actual, exercised.get(id), failure),
          undefined,
          `${id} must reject blank or wrong-subject content`,
        );
  }
  for (const value of cases)
    assert.ok(value.limit > 0 && value.limit <= 3, value.id);
});
