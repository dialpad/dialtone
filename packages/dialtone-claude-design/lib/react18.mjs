// React 18.3.1 and its server renderer, as Claude Design frames a canvas with, for the mounted components' check
// (lib/mounted.mjs checkMounted). The package's react-18 and react-dom-18 aliases resolve react-dom's own `react` to the
// workspace's React 19, so the two UMD builds run together in a context of their own: react-dom's server build then
// takes that context's React 18 global.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const umd = (pkg, file) => fs.readFileSync(path.join(path.dirname(require.resolve(`${pkg}/package.json`)), 'umd', file), 'utf8');

export function react18 () {
  const context = vm.createContext({});
  // The UMD builds attach their globals to `self`.
  context.self = context;
  vm.runInContext(umd('react-18', 'react.production.min.js'), context);
  vm.runInContext(umd('react-dom-18', 'react-dom-server-legacy.browser.production.min.js'), context);
  return { React: context.React, server: context.ReactDOMServer };
}
