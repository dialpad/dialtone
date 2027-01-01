/**
 * Apps that compile a published stylesheet through Less get no CSS at all if one declaration trips
 * Less, such as arithmetic on two var() inside max() with no calc() of its own.
 * Reads the built files: run `dialtone-css:build` first.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const less = require('node:module').createRequire(path.resolve(__dirname, '../package.json'))('less');

const DIST = path.resolve(__dirname, '../lib/dist');
const STYLESHEETS = ['', 'no-layers/'].flatMap(dir => [
  `${dir}dialtone.css`,
  `${dir}dialtone.min.css`,
  `${dir}dialtone-default-theme.css`,
  `${dir}dialtone-default-theme.min.css`,
]);

for (const file of STYLESHEETS) {
  test(`${file}: compiles through Less`, async () => {
    const filename = path.join(DIST, file);
    const { css } = await less.render(fs.readFileSync(filename, 'utf8'), { filename });
    // An empty or truncated build would compile too.
    assert.match(css, /\.d-avatar-group__item/);
  });
}
