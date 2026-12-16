#!/usr/bin/env node
// Renders Vue templates that use Dialtone components to static HTML in a headless browser: the published
// @dialpad/dialtone and @dialpad/dialtone-icons (./published.mjs), mounted in Playwright's pinned Chromium on a
// page that loads the system's own components/bundle.css. This is how Dialtone's docs make a code block's HTML tab, with
// three differences: the HTML is read after the components' post-mount updates settle, icons stay whole, and ids
// stay (renamed per example, so the output is the same on every run).
//
//   node render/browser-render.mjs <job.json> <out.json>
//   job:  { "css": "<bundle.css path>", "now": "<ISO date>", "items": [{ "id", "template", "page"?, "script"?, "width"? }],
//           "pages": { "<page>": { "script", "data" } } }
//   out:  { "versions": {…}, "results": [{ "id", "html", "warnings": [], "error" }] }
//
// Date is fixed to "now" (the source commit's date) and Math.random is seeded per template. An item fails when it
// throws or warns (Vue or console), as in the server render: docs examples that need their page's own components
// are skipped.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { clean, cssClassSet, normalizeIds, idPrefix, unresolvedTag } from './clean.mjs';
import { dialtone, icons } from './published.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const version = (p) => require(`${p}/package.json`).version;

export async function buildPage (dir, cssPath) {
  const { build } = await import('esbuild');
  fs.mkdirSync(dir, { recursive: true });
  const bundle = await build({
    entryPoints: [path.join(HERE, 'browser-entry.js')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'chrome120',
    write: false,
    legalComments: 'none',
    logLevel: 'silent',
    alias: { vue: require.resolve('vue/dist/vue.esm-bundler.js') },
    // browser-entry.js's two Dialtone imports, exactly (an alias would also rewrite their subpaths).
    plugins: [{
      name: 'published-dialtone',
      setup (b) {
        const entries = { '@dialpad/dialtone/vue': dialtone.vueImport(), '@dialpad/dialtone-icons/vue': icons.vueImport() };
        b.onResolve({ filter: /^@dialpad\/dialtone(-icons)?\/vue$/ }, a => ({ path: entries[a.path] }));
      },
    }],
    loader: { '.css': 'empty' },
    define: {
      __VUE_OPTIONS_API__: 'true',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
      'process.env.NODE_ENV': '"development"',
    },
  });
  fs.writeFileSync(path.join(dir, 'render-bundle.js'), bundle.outputFiles[0].contents);
  fs.copyFileSync(cssPath, path.join(dir, 'bundle.css'));
  for (const f of ['browser-setup.js', 'browser-page.js']) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
  // Transitions and animations off, so Vue's <Transition> ends at once and nothing is captured mid-fade.
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="bundle.css">
<style>*, *::before, *::after { transition: none !important; animation: none !important; }</style>
</head>
<body class="dt-text-body-md" style="margin: 0">
<script src="render-bundle.js"></script>
<script src="browser-setup.js"></script>
<script src="browser-page.js"></script>
</body>
</html>
`);
  return path.join(dir, 'index.html');
}

export async function openBrowser ({ now }) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'UTC', reducedMotion: 'reduce', colorScheme: 'light',
  });
  return { browser, context, now };
}

export async function openPage ({ context, now }, indexPath) {
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(now));
  await page.goto(pathToFileURL(indexPath).href);
  await page.waitForFunction(() => window.__ready === true);
  return page;
}

const TIMEOUT = 15000;

// Warnings kept but not failures, since the system does no accessibility work: Dialtone's dev warning that an input
// group has no legend or aria-label, and a missing required aria-label (DtPagination, DtImageViewer), which leaves the
// attribute out and changes nothing else a render draws.
const NOT_FAILURES = [
  /It is expected that an aria-label is provided when there is no legend/,
  /^Missing required prop: "ariaLabel"$/,
];

export async function renderItems (page, items, pages = {}, keep = new Set()) {
  const results = [];
  for (const item of items) {
    const p = pages[item.page] ?? {};
    // A state frame renders with the viewport at the frame's size, so positioning keeps its layer inside the frame
    // and a full-size scrim (Modal) fills the frame. Each frame gets a freshly loaded page: an opened layer can leave
    // state behind that keeps the next one closed (seen with Combobox with popover).
    if (item.frame) {
      await page.setViewportSize({ width: item.frame.width, height: item.frame.height });
      await page.reload();
      await page.waitForFunction(() => window.__ready === true);
    }
    let timer;
    try {
      const r = await Promise.race([
        page.evaluate(arg => window.__renderItem(arg), {
          template: item.template,
          script: item.script ?? p.script,
          ownScript: item.ownScript,
          data: p.data,
          width: item.width ?? 640,
          seedText: item.template,
          frame: item.frame,
          layers: item.layers,
          routerLink: item.routerLink,
        }),
        new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error(`timed out after ${TIMEOUT} ms`)), TIMEOUT); }),
      ]);
      // The host's HTML and its teleported layers get their ids renamed together, so references between them hold.
      const [html, layerHtml] = item.layers
        ? normalizeIds(`${clean(r.html, keep)}\u0000${clean(r.layers ?? '', keep)}`, idPrefix(item.id)).split('\u0000')
        : [normalizeIds(clean(r.html, keep), idPrefix(item.id))];
      // Vue warns once per unresolved tag, so check the output too.
      const unresolved = unresolvedTag(html);
      // A closed state frame can be empty: a closed toast renders nothing.
      const error = r.warnings.find(w => !NOT_FAILURES.some(re => re.test(w))) ?? (unresolved ? `Failed to resolve component: ${unresolved}` : (html || item.frame ? null : 'rendered nothing'));
      results.push({
        id: item.id,
        html,
        warnings: r.warnings,
        error,
        ...(r.layer ? { layer: r.layer } : {}),
        ...(item.layers ? { layers: layerHtml, box: r.box } : {}),
        ...(item.measure ? { box: r.box } : {}),
      });
    } catch (e) {
      results.push({ id: item.id, html: '', warnings: [], error: String(e.message ?? e).split('\n')[0] });
      // A render that timed out can still be running in the page: reload so it can't write into the next item.
      if (/^timed out/.test(String(e.message)) && !item.frame) {
        await page.reload();
        await page.waitForFunction(() => window.__ready === true);
      }
    } finally {
      clearTimeout(timer);
    }
    if (item.frame) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.reload();
      await page.waitForFunction(() => window.__ready === true);
    }
  }
  return results;
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1] ?? '')).href) {
  const [jobPath, outPath] = process.argv.slice(2);
  const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
  const index = await buildPage(path.join(path.dirname(path.resolve(outPath)), 'render-page'), job.css);
  const session = await openBrowser({ now: job.now });
  const versions = {
    dialtone: dialtone.version, icons: icons.version, vue: version('vue'),
    playwright: version('playwright'), chromium: session.browser.version(),
  };
  let results;
  try {
    const page = await openPage(session, index);
    results = await renderItems(page, job.items, job.pages, cssClassSet(fs.readFileSync(job.css, 'utf8')));
  } finally {
    await session.browser.close();
  }
  fs.writeFileSync(outPath, `${JSON.stringify({ versions, results }, null, 1)}\n`);
  console.log(JSON.stringify({
    rendered: results.filter(r => !r.error).length,
    failed: results.filter(r => r.error).length,
  }));
}
