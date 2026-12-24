import test from 'node:test';
import assert from 'node:assert/strict';
import {
  inspectPercyAssets,
  inspectPercyRoot,
  observePercyRequests,
} from '../lib/percy-story.ts';

function globals(t, values) {
  for (const [key, value] of Object.entries(values)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  return { evaluate: (callback) => callback() };
}

function assetsPage(
  t,
  { failed = [], sources = [], unreadable = false, images = [] } = {},
) {
  class FontRule {
    constructor(source) {
      this.style = {
        getPropertyValue: (key) =>
          key === 'font-family' ? '"Segoe UI Adjusted"' : source,
      };
    }
  }
  const fonts = failed.map((family) => ({ family, status: 'error' }));
  fonts.ready = Promise.resolve();
  const sheet = {
    get cssRules() {
      if (unreadable) throw new Error('Unreadable stylesheet');
      return sources.map((source) => new FontRule(source));
    },
  };
  return globals(t, {
    document: { fonts, images, styleSheets: [sheet] },
    CSSFontFaceRule: FontRule,
    CSSImportRule: class {},
    requestAnimationFrame: (callback) => queueMicrotask(callback),
  });
}

test('the verified Windows-local fallback is diagnostic, not a failed webfont', async (t) => {
  const page = assetsPage(t, {
    failed: ['Segoe UI Adjusted', 'Season Sans', 'Season Mix', 'Unknown Font'],
    sources: ['local("Segoe UI")'],
  });
  const assets = await inspectPercyAssets(page);
  assert.deepEqual(assets.fonts, ['Season Sans', 'Season Mix', 'Unknown Font']);
  assert.deepEqual(assets.optionalLocalFonts, ['Segoe UI Adjusted']);
});

for (const [label, options] of [
  ['a URL source', { sources: ['url("missing.woff2")'] }],
  [
    'mixed local and URL declarations',
    { sources: ['local("Segoe UI")', 'url("missing.woff2")'] },
  ],
  ['a different local font', { sources: ['local("SegoeUI")'] }],
  ['an unverified source', {}],
  ['unreadable CSS', { sources: ['local("Segoe UI")'], unreadable: true }],
]) {
  test(`a failed Segoe face still fails with ${label}`, async (t) => {
    const page = assetsPage(t, { failed: ['Segoe UI Adjusted'], ...options });
    const assets = await inspectPercyAssets(page);
    assert.deepEqual(assets.fonts, ['Segoe UI Adjusted']);
    assert.deepEqual(assets.optionalLocalFonts, []);
  });
}

test('Percy readiness preserves lazy images and reports broken assets', async (t) => {
  let decodes = 0;
  const lazy = {
    loading: 'lazy',
    complete: false,
    currentSrc: '',
    src: '/lazy.svg',
    decode: () => assert.fail('must not force lazy load'),
  };
  const broken = {
    loading: 'eager',
    complete: true,
    naturalWidth: 0,
    currentSrc: '/broken.svg',
    decode: async () => {
      decodes++;
      throw new Error('broken');
    },
  };
  const page = assetsPage(t, { images: [lazy, broken] });
  const assets = await inspectPercyAssets(page);
  assert.deepEqual(assets.broken, ['/broken.svg']);
  assert.deepEqual(assets.deferredLazy, ['/lazy.svg']);
  assert.equal(lazy.loading, 'lazy');
  assert.equal(decodes, 1);
});

function element({
  tagName = 'IMG',
  visible = true,
  width = 32,
  height = 32,
} = {}) {
  return {
    tagName,
    checkVisibility: () => visible,
    getClientRects: () => [{ width, height }],
  };
}
function rootPage(t, { attached = true, children = [], text = [] } = {}) {
  const nodes = [...text];
  const root = { querySelectorAll: () => children };
  return globals(t, {
    document: {
      querySelector: () => (attached ? root : null),
      createTreeWalker: () => ({ nextNode: () => nodes.shift() ?? null }),
      createRange: () => ({
        selectNodeContents: () => {},
        getClientRects: () => [{ width: 20, height: 10 }],
      }),
    },
    NodeFilter: { SHOW_TEXT: 4 },
  });
}

test('rendered image, SVG, loader and skeleton stories need no text', async (t) => {
  const page = rootPage(t, {
    children: ['IMG', 'svg', 'DIV', 'SPAN'].map((tagName) =>
      element({ tagName }),
    ),
  });
  assert.deepEqual(await inspectPercyRoot(page), {
    attached: true,
    visibleElements: 4,
    visibleText: false,
  });
});

test('a root containing only visible direct text is rendered', async (t) => {
  const page = rootPage(t, {
    text: [
      {
        textContent: 'Rendered text',
        parentElement: element({ tagName: 'DIV' }),
      },
    ],
  });
  assert.deepEqual(await inspectPercyRoot(page), {
    attached: true,
    visibleElements: 0,
    visibleText: true,
  });
});

for (const [label, options] of [
  ['missing', { attached: false }],
  ['empty or comment-only', {}],
  [
    'hidden or zero-sized',
    { children: [element({ visible: false }), element({ width: 0 })] },
  ],
  [
    'whitespace-only',
    { text: [{ textContent: '  ', parentElement: element() }] },
  ],
]) {
  test(`a ${label} root cannot become a healthy capture`, async (t) => {
    const result = await inspectPercyRoot(rootPage(t, options));
    assert.equal(result.visibleElements > 0 || result.visibleText, false);
  });
}

test('request diagnostics retain local 404s and blocked assets without accepting them', () => {
  const listeners = {};
  const result = observePercyRequests({
    on: (event, handler) => {
      listeners[event] = handler;
    },
  });
  listeners.response({ status: () => 200 });
  listeners.response({
    status: () => 404,
    url: () => 'http://localhost/null',
    request: () => ({ resourceType: () => 'image' }),
  });
  listeners.requestfailed({
    url: () => 'https://example.com/missing.svg',
    failure: () => ({ errorText: 'blockedbyclient' }),
  });
  assert.deepEqual(result, {
    httpErrors: [
      { url: 'http://localhost/null', status: 404, resourceType: 'image' },
    ],
    requestFailures: [
      { url: 'https://example.com/missing.svg', error: 'blockedbyclient' },
    ],
  });
});
