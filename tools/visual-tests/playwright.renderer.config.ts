import { createTestGoblinVisualConfig } from '@dialpad/test-goblin/e2e/config';

const architecture = process.env.VISUAL_RENDERER_ARCH;
if (!['amd64', 'arm64'].includes(architecture ?? '')) throw new Error('Use pnpm renderer:check');
export default {
  ...createTestGoblinVisualConfig({
    testDir: './renderer',
    testMatch: '**/renderer.visual.spec.ts',
    viewport: { width: 1280, height: 720 },
    outputRoot: `test-output/renderer-check/${architecture}`,
    timeout: 15_000,
    openReport: false,
  }),
  workers: 1,
};
