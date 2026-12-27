import path from 'node:path';
import { createTestGoblinVisualConfig } from '@dialpad/test-goblin/e2e/config';
import base from './playwright.percy.config.js';
import {
  captureOutput,
  diagnosticProfile,
  diagnosticSelection,
  hostBrowserExecutable,
} from './lib/percy-diagnostic.mjs';

const profileName = process.env.PERCY_DIAGNOSTIC_PROFILE ?? '';
const profile = diagnosticProfile(profileName);
const output = captureOutput(profileName);
const reports = createTestGoblinVisualConfig({
  outputRoot: output,
  openReport: false,
});
export default {
  ...base,
  outputDir: reports.outputDir,
  reporter: reports.reporter,
  snapshotPathTemplate: path.join(output, 'expected/{arg}{ext}'),
  grep: new RegExp(`(?:${diagnosticSelection(profileName).join('|')})$`),
  metadata: { percyDiagnosticProfile: profileName, diagnosticOnly: true },
  use: {
    ...base.use,
    ...(profile.execution === 'host' ? { connectOptions: undefined } : {}),
    launchOptions: {
      args: ['--enable-automation', ...profile.args],
      ...(profile.execution === 'host' && !process.env.PERCY_DIAGNOSTIC_LIST
        ? { executablePath: hostBrowserExecutable(profileName) }
        : {}),
    },
  },
};
