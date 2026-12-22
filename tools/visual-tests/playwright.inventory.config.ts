import config from './playwright.visual.config.js';
export default { ...config, testMatch: '**/inventory.visual.spec.ts', timeout: 180_000 };
