import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import browserPins from '../diagnostic-browsers.json' with { type: 'json' };
import { parityOutput } from './percy-reference.mjs';

export const diagnosticRoot = fileURLToPath(
  new URL('../test-output/percy-diagnostic/', import.meta.url),
);
export const diagnosticStories = Object.freeze([
  'components-badge--default',
  'components-badge--count',
  'components-avatar-group--default',
  'components-codeblock--default',
  'components-mode-island--with-custom-element',
  'directives-focusgroup--events',
  'components-resizable--keyboard',
  'components-text--variants',
  'components-root-layout--sticky-header',
  'components-modal--default',
]);
export const diagnosticProfiles = Object.freeze({
  control: { execution: 'docker', browserVersion: '156.0.8078.80', args: [] },
  'no-lcd': {
    execution: 'docker',
    browserVersion: '156.0.8078.80',
    args: ['--disable-lcd-text'],
  },
  'no-hinting': {
    execution: 'docker',
    browserVersion: '156.0.8078.80',
    args: ['--font-render-hinting=none'],
  },
  combined: {
    execution: 'docker',
    browserVersion: '156.0.8078.80',
    args: ['--disable-lcd-text', '--font-render-hinting=none'],
  },
  'host-155': { execution: 'host', browserVersion: '155.0.8059.84', args: [] },
  'host-156': { execution: 'host', browserVersion: '156.0.8078.80', args: [] },
});
export function diagnosticProfile(name) {
  assert.ok(
    Object.hasOwn(diagnosticProfiles, name),
    'Unknown diagnostic profile',
  );
  return diagnosticProfiles[name];
}
export function captureOutput(profile) {
  if (profile === undefined) return parityOutput;
  diagnosticProfile(profile);
  return path.join(diagnosticRoot, 'profiles', profile);
}
export function hostBrowserExecutable(
  profile,
  metadataFile = path.join(diagnosticRoot, 'browsers.json'),
) {
  const selected = diagnosticProfile(profile);
  assert.equal(selected.execution, 'host');
  const metadata = JSON.parse(readFileSync(metadataFile, 'utf8'));
  const entry = metadata.find((row) => row.version === selected.browserVersion);
  assert.ok(
    entry?.executable && path.isAbsolute(entry.executable),
    'Prepare the pinned diagnostic browsers first',
  );
  assert.equal(
    entry.sha256,
    browserPins.find((pin) => pin.version === selected.browserVersion)?.sha256,
    'Unexpected diagnostic browser integrity',
  );
  return entry.executable;
}
export function assertDiagnosticCapture(browserVersion, observed, profile) {
  const selected = diagnosticProfile(profile);
  assert.equal(
    browserVersion,
    selected.browserVersion,
    'Unexpected diagnostic browser version',
  );
  for (const arg of selected.args)
    assert.ok(
      observed.includes(arg),
      'Browser did not receive diagnostic flag: ' + arg,
    );
  const controlled = observed.filter((arg) =>
    /^--(?:disable-lcd-text|font-render-hinting)(?:=|$)/.test(arg),
  );
  assert.deepEqual(
    controlled.sort(),
    [...selected.args].sort(),
    'Unexpected controlled diagnostic font flags',
  );
}
