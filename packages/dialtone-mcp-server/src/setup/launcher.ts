import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ownRoot } from './paths.js';

// What both registrations run: go up from the working folder to the checkout root (outside git, to the
// first folder holding the launcher) and import that folder's launcher, so a nested one can't stand in.
export const FIND = "const f=require('node:fs'),p=require('node:path'),l='.dialtone/mcp-server.mjs',s=[];" +
  "let d=process.cwd();for(;;){s.push(d);if(f.existsSync(p.join(d,'.git'))||d===p.dirname(d))break;d=p.dirname(d)}" +
  "if(!f.existsSync(p.join(d,'.git')))d=s.find((x)=>f.existsSync(p.join(x,l)))||d;" +
  "globalThis.dialtoneLauncher=p.join(d,l);import(require('node:url').pathToFileURL(globalThis.dialtoneLauncher).href)";

/** The launcher for an app at `app`, relative to the checkout root. */
export function launcherSource(app: string): string {
  const template = readFileSync(join(ownRoot(), 'launcher/mcp-server.mjs'), 'utf8');
  const slot = "const APP = '.';";
  if (!template.includes(slot)) throw new Error("The installed server's launcher template is incomplete; reinstall dependencies.");
  // Added here, not in the template: this repo's `eslint --fix` removes a directive it doesn't need.
  return `/* eslint-disable */\n${template.replace(slot, () => `const APP = ${JSON.stringify(app)};`)}`;
}
