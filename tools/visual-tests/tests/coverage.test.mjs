import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyStory, reconcileCoverage } from '../lib/coverage.mjs';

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
test('preserves whole-component regex exclusions and explicit skips', () => {
  assert.equal(classifyStory({ ...story, title: 'Components/Datepicker' }, []).decision, 'excluded');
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
  assert.equal(classifyStory(adapted, []).decision, 'excluded');
});
