/**
 * A docs page's `vue demo` examples, read the way the docs site renders them.
 * Run: node --test packages/dialtone-claude-design/test/guidance.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { demoExamples } from '../lib/guidance.mjs';

const fence = (...lines) => ['```vue demo', ...lines, '```'].join('\n');

describe('demoExamples', () => {
  // The docs site renders only the part of a fence above <!-- @code -->; the part below is the code tab
  // (markdown-it-fenced-demo.js). Tabs' Scroll example writes its code tab as a component with its own script.
  it('renders only the part above the @code separator, without the code tab\'s script', () => {
    const md = [
      '### Scroll',
      fence(
        '<dt-tab-group>',
        '  <dt-tab v-for="view in overflowViews" :key="view">{{ view }}</dt-tab>',
        '</dt-tab-group>',
        '<!-- @code -->',
        '<script setup>',
        'const views = [\'Overview\', \'Activity\'];',
        '</script>',
        '',
        '<template>',
        '  <dt-tab-group><dt-tab v-for="view in views" :key="view">{{ view }}</dt-tab></dt-tab-group>',
        '</template>',
      ),
    ].join('\n');
    assert.deepEqual(demoExamples(md), [{
      heading: 'Scroll',
      template: '<dt-tab-group>\n  <dt-tab v-for="view in overflowViews" :key="view">{{ view }}</dt-tab>\n</dt-tab-group>',
      ownScript: '',
    }]);
  });

  it('keeps a demo\'s own script above the separator, and drops the other directives', () => {
    const md = fence(
      '<!-- @wrapper -->',
      '<dt-stack><span>{{ label }}</span></dt-stack>',
      '<script setup>',
      'const label = \'One\';',
      '</script>',
    );
    assert.deepEqual(demoExamples(md), [{
      heading: '',
      template: '<dt-stack><span>{{ label }}</span></dt-stack>',
      ownScript: '\nconst label = \'One\';\n',
    }]);
  });
});
