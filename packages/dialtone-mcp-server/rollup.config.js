import { nodeResolve } from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';
import json from '@rollup/plugin-json';

export default {
  input: 'src/index.ts',
  output: {
    file: 'build/index.js',
    format: 'es',
    banner: '#!/usr/bin/env node',
  },
  external: [/^@modelcontextprotocol\/server(\/|$)/],
  plugins: [
    nodeResolve(),
    json(),
    typescript(),
  ],
};
