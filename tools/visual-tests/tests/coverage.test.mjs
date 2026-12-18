import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyStory, reconcileCoverage, expectedCaptureNames } from '../lib/coverage.mjs';

const story = {
  id: 'components-button--variants',
  title: 'Components/Button',
  name: 'Variants',
  importPath: './components/Button/Button.stories.js',
  percy: { args: { seed: 'seed' } },
};

test('preserves resolved capture metadata and distinguishes pilot from pending coverage', () => {
  assert.equal(classifyStory(story, [story.id]).decision, 'pilot');
  assert.equal(classifyStory(story, []).decision, 'pending');
  assert.deepEqual(classifyStory(story, []).args, { seed: 'seed' });
});
test('records inactive config exclusions without dropping observed captures, and preserves actual skips', () => {
  const result = classifyStory({ ...story, title: 'Components/Datepicker' }, []);
  assert.equal(result.decision, 'pending');
  assert.equal(result.configuredExclusion, 'Components/Datepicker');
  assert.equal(result.exclusionStatus, 'inactive-in-observed-run');
  assert.equal(classifyStory({ ...story, percy: { skip: true } }, [story.id]).decision, 'excluded');
});
test('rejects unsupported snapshot metadata rather than silently losing captures', () => {
  assert.throws(() => classifyStory({ ...story, percy: { additionalSnapshots: [{}] } }, []), /unmapped/);
});
test('reports added, removed, changed and duplicate stories', () => {
  assert.deepEqual(reconcileCoverage([story], [{ ...story, id: 'new' }]), [
    'added: new',
    'removed: components-button--variants',
  ]);
  assert.deepEqual(reconcileCoverage([story], [{ ...story, name: 'Renamed' }]), [
    'changed: components-button--variants',
  ]);
  assert.throws(() => reconcileCoverage([], [story, story]), /Duplicate/);
});

test('matches exclusions against the adapter name instead of a reconstructed title', () => {
  const adapted = { ...story, title: 'Other/Title', percyName: 'Components/Button: Default' };
  assert.equal(classifyStory(adapted, []).configuredExclusion, 'Components/Button: Default');
  assert.equal(classifyStory(adapted, []).decision, 'pending');
});

test('requires reviewed decisions for changes from the observed capture inventory', () => {
  assert.equal(expectedCaptureNames().length, 278);
  assert.deepEqual(
    expectedCaptureNames({
      capturedNames: ['kept', 'removed'],
      intentionalDifferences: [
        { name: 'removed', action: 'exclude', reason: 'Reviewed intentional reduction' },
        { name: 'new', action: 'include', reason: 'New component' },
      ],
    }),
    ['kept', 'new'],
  );
  assert.throws(
    () =>
      expectedCaptureNames({
        capturedNames: [],
        intentionalDifferences: [{ name: 'new', action: 'include', reason: '' }],
      }),
    /review reason/,
  );
});
