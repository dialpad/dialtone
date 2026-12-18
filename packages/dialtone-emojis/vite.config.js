import { defineConfig } from 'vite';

const LEGACY = /[\\/]legacy\.js$/;

// The deprecated lists ship as their source (legacy.js, legacy.cjs and src/), so they aren't built into dist/:
// the built entry points import them from the package root.
const output = (format, extension) => ({
  format,
  preserveModules: true,
  exports: 'named',
  entryFileNames: `[name].${extension}`,
  paths: id => (LEGACY.test(id) ? `../legacy.${extension}` : id),
});

// Builds the package from its ESM source as ESM (.js) and CommonJS (.cjs). Modules are kept as separate files, so
// bundlers drop the ones an app doesn't use and the keywords stay a separate chunk.
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    target: 'es2020',
    lib: {
      entry: 'index.js',
      formats: ['es', 'cjs'],
    },
    rolldownOptions: {
      external: id => LEGACY.test(id),
      output: [output('es', 'js'), output('cjs', 'cjs')],
    },
  },
});
