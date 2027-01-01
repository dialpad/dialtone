import assert from 'node:assert/strict';
import { benchmarkPlan } from './current-capture.mjs';

// Scheduling only: both profiles keep the same capture policy and full selection.
export function currentCampaign(profile = 'benchmark', repetitions = '2') {
  assert.ok(
    ['benchmark', 'paired-source'].includes(profile),
    'Unknown capture campaign',
  );
  if (profile === 'benchmark')
    return { profile, controlWorkers: 1, plan: benchmarkPlan(repetitions) };
  assert.equal(
    String(repetitions),
    '2',
    'Paired sources require exactly two repetitions',
  );
  return {
    profile,
    controlWorkers: 4,
    plan: [
      { workers: 4, repetition: 1 },
      { workers: 4, repetition: 2 },
    ],
  };
}
