import { defineConfig } from 'vite';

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
      fileName: (format, entryName) => `${entryName}.${format === 'es' ? 'js' : 'cjs'}`,
    },
    rolldownOptions: {
      external: ['regex-combined-emojis'],
      output: {
        preserveModules: true,
        exports: 'named',
      },
    },
  },
});
