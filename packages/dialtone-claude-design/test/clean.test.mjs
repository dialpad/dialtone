/**
 * Output cleanup: the markup the system ships shows what the rendered component showed.
 * Run: node --test packages/dialtone-claude-design/test/clean.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clean, pretty } from '../render/clean.mjs';

describe('clean', () => {
  it('keeps the whitespace in a code block, a textarea and an attribute value', () => {
    const html = '<pre class="d-prose"><code>function greet() {\n  return 1;\n}</code></pre><textarea>a  b\n\nc</textarea><input value="one  two">';
    assert.equal(clean(html), html);
  });

  it('collapses whitespace runs elsewhere, an SVG path included', () => {
    assert.equal(clean('<p>one\n    two</p>\n  <p>three</p>'), '<p>one two</p> <p>three</p>');
    assert.equal(clean('<svg><path d="\n    M0 0\n    L1 1\n  "></path></svg>'), '<svg><path d=" M0 0 L1 1 "></path></svg>');
  });

  it('cleans attributes, not text or attribute values that look like them', () => {
    const html = '<p class="d-text x" data-qa="t" title="">Chip name here, see &lt;div class="container"&gt;</p><input placeholder="Your name here" name="">';
    assert.equal(clean(html), '<p class="d-text">Chip name here, see &lt;div class="container"&gt;</p><input placeholder="Your name here">');
  });
});

describe('pretty', () => {
  it('breaks lines inside tags, so the text and the code block read as rendered', () => {
    const html = '<p><strong>bold</strong><em>italic</em></p><pre><code>a</code></pre>';
    assert.equal(pretty(html), '<p\n><strong>bold</strong\n><em>italic</em\n></p\n><pre\n><code>a</code\n></pre>');
  });
});
