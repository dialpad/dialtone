// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { defaultOutputReferences } from '../dialtone-transforms.js';

const configs = vi.hoisted(() => []);
vi.mock('style-dictionary', () => {
  class FakeStyleDictionary {
    constructor (config) { configs.push(config); this.hasInitialized = Promise.resolve(); }
    async cleanAllPlatforms () {}
    async buildAllPlatforms () {}
  }
  for (const name of ['registerTransform', 'registerTransformGroup', 'registerAction', 'registerFormat', 'registerPreprocessor', 'registerFilter', 'registerParser', 'registerFileHeader']) {
    FakeStyleDictionary[name] = () => {};
  }
  FakeStyleDictionary.hooks = { transformGroups: { css: [] }, transforms: {} };
  return { default: FakeStyleDictionary };
});

describe('non-layered CSS build', () => {
  it('passes the shared outputReferences policy to every theme', async () => {
    const { run } = await import('../build-sd-transforms.js');
    await run();
    const css = configs.map(config => config.platforms.css).filter(Boolean);
    expect(css.length).toBeGreaterThan(0);
    for (const platform of css) expect(platform.options.outputReferences).toBe(defaultOutputReferences);
  });
});
