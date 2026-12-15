#!/usr/bin/env node
// Role check: flags Dialtone tokens used outside their role in a design's HTML, plus base colors (tokens and
// utilities), raw values, font shorthands, physical directions and deprecated or unknown tokens; in the markup,
// hand-built controls, inline overrides on Dialtone components, deprecated or legacy classes, physical and unknown
// classes, and a frame without a text style; and the accessibility basics a static check can see: controls without a
// name, repeated ids and references to ids that aren't there, focus styles that hide the ring, and text below 4.5:1 on
// a background the same rule or element sets. Rules: lib/roles.mjs.
//
//   node role-check.mjs <file or folder>… [--bundle <bundle.css>] [--role-data <role-data.json>] [--upstream] [--json]
//
// --upstream is for checking the system's own cards: a finding lib/upstream.mjs lists (Dialtone's markup, with its
// reason) is shown as upstream and doesn't count. Never use it on a design.
//
// A folder is searched for .dc.html and .html files (a canvas saved with read_file `paths`, or fixtures/).
// Folders named ds/ (installed design system copies) are skipped. The role data (deprecated tokens and classes,
// component classes, every known class, Dialtone's captured runtime styles) comes from the generator, beside the
// bundle it was built with: out/role-data.json. Without it, or when it belongs to another build than the bundle, the
// check stops (exit 2) instead of running with fewer rules. Exits 1 when any error is found.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkHtml, themeMapsFromCss } from './lib/roles.mjs';
import { upstreamFor, cardOf } from './lib/upstream.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : undefined; };
const bundlePath = opt('--bundle') ?? path.join(HERE, 'out/project/components/bundle.css');
const roleDataPath = opt('--role-data') ?? path.join(HERE, 'out/role-data.json');
const asJson = argv.includes('--json') && argv.splice(argv.indexOf('--json'), 1);
const allowUpstream = argv.includes('--upstream') && argv.splice(argv.indexOf('--upstream'), 1);
const stop = (msg) => { console.error(`role-check: ${msg}`); process.exit(2); };
if (!argv.length) stop('usage: node role-check.mjs <file or folder>… [--bundle <bundle.css>] [--role-data <role-data.json>] [--json]');
if (!fs.existsSync(bundlePath)) stop(`no bundle at ${bundlePath}`);
if (!fs.existsSync(roleDataPath)) stop(`no role data at ${roleDataPath}: run the generator, or pass --role-data with the file from the same build as the bundle`);

const bundle = fs.readFileSync(bundlePath, 'utf8');
const roleData = JSON.parse(fs.readFileSync(roleDataPath, 'utf8'));
for (const k of ['source', 'deprecatedTokens', 'deprecatedClasses', 'componentBases', 'knownClasses', 'buttonClasses', 'capturedStyles', 'stack', 'fold', 'mounted']) if (!roleData[k]) stop(`the role data has no ${k}: regenerate it`);
// The bundle's header names its source commit; the role data must come from the same one.
const bundleSha = /Generated from dialpad\/dialtone ([0-9a-f]{40})/.exec(bundle)?.[1];
if (!bundleSha) stop('the bundle has no source commit in its header');
if (bundleSha !== roleData.source.sha) stop(`the bundle is from ${bundleSha.slice(0, 9)}, the role data from ${roleData.source.sha.slice(0, 9)}: use the pair from one build`);

const defined = new Set([...bundle.matchAll(/(--dt-[a-z0-9-]+)\s*:/g)].map(m => m[1]));
const options = {
  defined,
  deprecated: new Set(roleData.deprecatedTokens),
  themes: themeMapsFromCss(bundle),
  classData: {
    componentBases: roleData.componentBases,
    deprecatedClasses: roleData.deprecatedClasses,
    knownClasses: new Set(roleData.knownClasses),
    buttonClasses: new Set(roleData.buttonClasses),
    stack: roleData.stack,
    fold: roleData.fold,
    mounted: roleData.mounted,
  },
  captured: new Set(roleData.capturedStyles),
};

const files = [];
const walk = (p) => {
  const st = fs.statSync(p);
  if (st.isDirectory()) { if (path.basename(p) === 'ds') return; for (const f of fs.readdirSync(p).sort()) walk(path.join(p, f)); return; }
  if (/\.html$/.test(p)) files.push(p);
};
argv.forEach(walk);
// A path with no .html file under it checks nothing: that's a mistake, not a pass.
if (!files.length) stop('no .html files to check');

const all = files.flatMap(f => checkHtml(fs.readFileSync(f, 'utf8'), path.relative(process.cwd(), f), options).map(x => ({ ...x, file: f })));
const upstream = allowUpstream ? all.filter(f => f.severity === 'error' && upstreamFor({ card: cardOf(f.file), rule: f.rule, message: f.message })) : [];
const findings = all.filter(f => !upstream.includes(f));
const errors = findings.filter(f => f.severity === 'error').length;
const policy = `Dialtone ${roleData.source.dialtone} at ${roleData.source.sha.slice(0, 9)}, rules ${roleData.rulesVersion}`;
if (asJson) {
  console.log(JSON.stringify({
    policy,
    files: files.length,
    errors,
    warnings: findings.length - errors,
    upstream: upstream.length,
    findings,
  }, null, 2));
}
else {
  for (const f of findings) console.log(`${f.severity === 'error' ? 'ERROR' : 'warn '} ${f.rule.padEnd(14)} ${f.where}\n      ${f.prop}: ${f.value}\n      ${f.message}`);
  for (const f of upstream) console.log(`upstream ${f.rule.padEnd(11)} ${f.where}\n      ${f.message}\n      ${upstreamFor({ card: cardOf(f.file), rule: f.rule, message: f.message }).why}`);
  console.log(`${files.length} files, ${errors} errors, ${findings.length - errors} warnings${allowUpstream ? `, ${upstream.length} upstream` : ''} (checked against ${policy})`);
}
process.exit(errors ? 1 : 0);
