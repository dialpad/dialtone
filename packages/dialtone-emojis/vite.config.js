import { defineConfig } from 'vite';

// Builds the package from its ESM source as ESM (.js) and CommonJS (.cjs), one build for each format. The ESM build
// keeps modules as separate files, so bundlers drop the ones an app doesn't use.
// regex-combined-emojis is ESM-only: the ESM build imports it, and the CommonJS build bundles it into one file so that
// requiring the package works on Node versions that can't require ESM.
export default defineConfig(({ mode }) => {
  const cjs = mode === 'cjs';

  return {
    build: {
      outDir: 'dist',
      emptyOutDir: !cjs,
      minify: false,
      target: 'es2020',
      lib: {
        entry: 'index.js',
        formats: [cjs ? 'cjs' : 'es'],
        fileName: (format, entryName) => `${entryName}.${format === 'es' ? 'js' : 'cjs'}`,
      },
      rolldownOptions: {
        external: cjs ? [] : ['regex-combined-emojis'],
        output: {
          preserveModules: !cjs,
          exports: 'named',
        },
      },
    },
  };
});
