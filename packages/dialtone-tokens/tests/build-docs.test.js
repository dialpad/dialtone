import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import { buildDocs, writeDocs } from '../build-docs.js';

describe('token documentation', () => {
  it('retains zero-valued tokens and the source deprecation reason', () => {
    const write = vi.spyOn(fs, 'writeFile').mockImplementation(() => {});
    try {
      buildDocs('css/variables', 'fixture', { name: 'dt-space-0', value: 0, path: ['space', '0'], $deprecated: 'Use spacing tokens in Dialtone 10.' });
      writeDocs();
      const output = JSON.parse(write.mock.calls[0][1]);
      expect(output.fixture['space/0']['css/variables']).toMatchObject({ value: 0, deprecated: 'Use spacing tokens in Dialtone 10.' });
    } finally {
      write.mockRestore();
    }
  });

  it('writes the same string whatever order the platform builds finish in', () => {
    const write = vi.spyOn(fs, 'writeFile').mockImplementation(() => {});
    const platforms = ['less/variables', 'css/variables', 'android/resources'];
    const token = { name: 'dt-space-100', value: '10px', path: ['space', '100'] };
    const build = (theme, order) => order.forEach(platform => {
      buildDocs(platform, theme, { ...token, path: [...token.path] });
    });
    const written = (theme) => JSON.parse(write.mock.calls.at(-1)[1])[theme];
    try {
      build('fixture-order-a', platforms);
      writeDocs();
      const first = JSON.stringify(written('fixture-order-a'));
      build('fixture-order-b', [...platforms].reverse());
      writeDocs();
      const second = JSON.stringify(written('fixture-order-b'));
      expect(second).toBe(first);
    } finally {
      write.mockRestore();
    }
  });

  it('gives only the CSS entry the deprecation record, with CSS names', () => {
    const write = vi.spyOn(fs, 'writeFile').mockImplementation(() => {});
    const deprecation = {
      migration: 'size-to-layout',
      replacements: [
        { context: 'spacing', token: null, note: 'no spacing token at 164px' },
        { context: 'layout', token: 'layout.250', automated: true, valueChange: '164px → 160px' },
      ],
    };
    const token = { name: 'dt-size-825', value: '164px', path: ['size', '825'], $deprecated: 'Deprecated in Dialtone 10.', $extensions: { dt: { deprecation } } };
    try {
      buildDocs('css/variables', 'fixture-record', { ...token, path: [...token.path] });
      buildDocs('ios-swift/class.swift', 'fixture-record', { ...token, path: [...token.path] });
      writeDocs();
      const output = JSON.parse(write.mock.calls[0][1])['fixture-record']['size/825'];
      expect(output['css/variables']).toMatchObject({
        deprecated: 'Deprecated in Dialtone 10.',
        migration: 'size-to-layout',
        replacements: [
          { context: 'spacing', token: null, note: 'no spacing token at 164px' },
          { context: 'layout', token: '--dt-layout-250', automated: true, valueChange: '164px → 160px' },
        ],
      });
      expect(output['ios-swift/class.swift']).toEqual(expect.objectContaining({ deprecated: 'Deprecated in Dialtone 10.' }));
      expect(output['ios-swift/class.swift']).not.toHaveProperty('replacements');
      expect(output['ios-swift/class.swift']).not.toHaveProperty('migration');
    } finally {
      write.mockRestore();
    }
  });
});
