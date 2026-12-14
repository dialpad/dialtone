// Loads the Combinator's own code from its src/ at the source commit, for render/presets.mjs and render/combos.mjs:
// its variant registry, variant state, exclusion rules, prop dependencies and template serializer, bundled with esbuild
// into one CommonJS file. Its packages are this package's dependencies; the component API data and runtime are the
// published Dialtone (./published.mjs). Import ./dom.mjs first: the bundle loads the Combinator's controls.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dialtone, publishedRequire } from './published.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

export async function loadCombinator (rootIn) {
  const root = path.resolve(rootIn);
  const DOCS_JSON = dialtone.documentation();
  const { build } = await import('esbuild');
  // CommonJS, so Dialtone's runtime loads as its .cjs build (its ESM build imports JSON without an import attribute,
  // which Node refuses). Dialtone, its icons and vue stay external, resolved to the files the published umbrella uses.
  const resolvePublished = publishedRequire().resolve;
  const runtimePath = (spec) => (spec === '@dialpad/dialtone-vue' ? dialtone.vueRequire() : resolvePublished(spec));
  const bundlePath = path.join(HERE, '.build', 'combinator.cjs');
  fs.mkdirSync(path.dirname(bundlePath), { recursive: true });
  await build({
    stdin: {
      contents: `export { default as registry } from '@/src/variants/variants.js';
export * as state from '@/src/lib/variant_state.js';
export * as rules from '@/src/lib/exclusion_rules.js';
export * as dependencies from '@/src/lib/prop_dependencies.js';
export { isDocDeprecated } from '@/src/lib/control_emit.js';
export { getComponentInfo } from '@/src/lib/info.js';
export { serializeExampleTemplate } from '@/src/lib/code_copy.js';
export { isSupportedComponent, getUnsupportedComponentReason } from '@/src/lib/component_support.js';`,
      resolveDir: root,
      loader: 'js',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: bundlePath,
    logLevel: 'silent',
    external: ['just-clone', 'change-case', 'json5-with-undefined'],
    plugins: [{
      name: 'combinator',
      setup (b) {
        b.onResolve({ filter: /^@\// }, a => {
          if (/component-documentation\.json$/.test(a.path)) return { path: DOCS_JSON };
          const p = path.join(root, a.path.slice(2));
          for (const ext of ['', '.js', '.json', '/index.js']) if (fs.existsSync(p + ext) && fs.statSync(p + ext).isFile()) return { path: p + ext };
          return { path: p };
        });
        // The icons' name list is a plain ES module, so it's bundled in from the icons package's build.
        b.onResolve(
          { filter: /^@dialpad\/dialtone-icons\/icons\.js$/ },
          a => ({ path: resolvePublished(a.path) }),
        );
        b.onResolve(
          { filter: /^(vue|@dialpad\/dialtone-vue|@dialpad\/dialtone-icons)(\/|$)/ },
          a => ({ path: runtimePath(a.path), external: true }),
        );
        // The UI's control components: only their props are read (a control's `value` default seeds an attribute), so
        // the script is compiled with Vue's SFC compiler and the template is left out.
        b.onLoad({ filter: /\.vue$/ }, a => {
          const { parse, compileScript } = require('vue/compiler-sfc');
          const { descriptor } = parse(fs.readFileSync(a.path, 'utf8'), { filename: a.path });
          if (!descriptor.script && !descriptor.scriptSetup) return { contents: 'export default {};', loader: 'js' };
          const { content } = compileScript(descriptor, { id: path.basename(a.path), inlineTemplate: false });
          return { contents: content, loader: 'js', resolveDir: path.dirname(a.path) };
        });
      },
    }],
  });
  const mod = require(bundlePath);
  const runtime = require(dialtone.vueRequire());
  const documentation = JSON.parse(fs.readFileSync(DOCS_JSON, 'utf8'));
  const norm = (n) => String(n).replace(/[^a-z0-9]/gi, '').toLowerCase().replace(/^(?!dt)/, 'dt');
  const docs = new Map(documentation.map(r => [norm(r.displayName), r]));
  const combinator = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  return { mod, runtime, documentation, docs, norm, combinator, registry: mod.registry() };
}
