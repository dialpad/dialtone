#!/usr/bin/env node
// Materializes the Combinator's presets at the source commit into Vue templates, with the Combinator's own code: its
// variant registry, buildVariantState() and serializeExampleTemplate(), as its scripts/generate-preset-examples.mjs
// does for the Dialtone MCP. The Combinator's src/ comes from `git archive` at the commit (passed in) and is loaded by
// render/combinator-lib.mjs.
//
//   node render/presets.mjs <combinator root, holding src/> <out.json>
//   out: { "combinator": "<version>", "presets": [{ "component", "preset", "template" }], "skipped": [{ "component", "preset"?, "reason" }] }
//
// Components the Combinator marks unsupported (src/unsupported_components.json) and presets with a lookupExclude are
// skipped, as the MCP's classifier does.
import './dom.mjs';
import fs from 'node:fs';
import { loadCombinator } from './combinator-lib.mjs';

const [root, outPath] = process.argv.slice(2);
const { mod, runtime, documentation, docs, norm, combinator, registry } = await loadCombinator(root);
const presets = [];
const skipped = [];
for (const component of Object.keys(registry).sort()) {
  if (!mod.isSupportedComponent(component, documentation)) {
    skipped.push({ component, reason: mod.getUnsupportedComponentReason(component) });
    continue;
  }
  const doc = docs.get(norm(component));
  if (!runtime[component] || !doc) { skipped.push({ component, reason: 'no runtime component or API data' }); continue; }
  for (const preset of mod.state.listVariantNames(registry[component]).sort()) {
    if (registry[component][preset]?.metadata?.lookupExclude !== undefined) { skipped.push({ component, preset, reason: 'lookupExclude' }); continue; }
    try {
      const m = mod.state.buildVariantState(runtime[component], doc, registry[component], preset);
      const disabledMembers = mod.state.computeDisabledMembers(m.info, m.options.props, m.options.slots);
      const template = mod.serializeExampleTemplate({ ...m, disabledMembers, verbose: false, indentSpaces: 2 });
      presets.push({ component, preset, template });
    } catch (e) {
      skipped.push({ component, preset, reason: `materialize: ${String(e.message ?? e).split('\n')[0]}` });
    }
  }
}
fs.writeFileSync(outPath, `${JSON.stringify({ combinator, presets, skipped }, null, 1)}\n`);
console.log(JSON.stringify({ presets: presets.length, skipped: skipped.length }));
