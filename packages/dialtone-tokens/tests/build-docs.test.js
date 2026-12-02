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
