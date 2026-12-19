//
//  ================================================================================
//  @  SETTINGS
//     Turn different build features on/off
//  ================================================================================
const settings = {
  clean: true, // Turn on/off clean tasks
};

//  ================================================================================
//  @  PACKAGES
//     What makes everything go
//  ================================================================================
//  @@ GENERAL
const { src, dest, series } = require('gulp');
const del = require('del');
const { writeIconEntries } = require('./scripts/lib/umbrella-icon-entries.cjs');

//  ================================================================================
//  @  PATHS
//     Where everything is in this project
//  ================================================================================
const paths = {
  clean: {
    dist: ['./dist/**'],
  },
  input: {
    css: [
      './packages/dialtone-css/lib/dist/**',
      '!./packages/dialtone-css/lib/dist/js/**',
      '!./packages/dialtone-css/lib/dist/svg/**',
      '!./packages/dialtone-css/lib/dist/tokens/**',
    ],
    js: './packages/dialtone-css/lib/dist/js/**',
    tokens: [
      './packages/dialtone-tokens/dist/**',
      '!./packages/dialtone-tokens/dist/less/**',
      '!./packages/dialtone-tokens/dist/android/**',
      '!./packages/dialtone-tokens/dist/ios/**',
    ],
    vue3: './packages/dialtone-vue/dist/**',
    entry: './entry/**',
  },
  output: {
    css: './dist/css',
    js: './dist/js',
    tokens: './dist/tokens',
    vue3: './dist/vue3',
    entry: './dist',
    iconEntries: './dist/icons/vue',
  },
  icons: './packages/dialtone-icons',
};

//  ================================================================================
//  @   TASKS
//      Where everything happens
//  ================================================================================
//  @@  CLEAN UP
//  ================================================================================
//  --  Function to clean out folders / files
const cleanUp = (items) => {
  // Make sure the feature is active before running
  if (!settings.clean) return;

  // Clean dist folders
  return Promise.all([
    del.sync(items),
  ]);
};

//  --  Clean out dist folder
const cleanDist = () => {
  return cleanUp(paths.clean.dist);
};

//  ================================================================================
//  @@ Copy packages files to ./dist
//  ================================================================================
const copyFiles = function (done) {
  const streamDone = (stream) => new Promise((resolve, reject) => {
    stream.on('end', resolve).on('error', reject);
  });

  Promise.all(
    Object.keys(paths.input).map(name => streamDone(
      src(paths.input[name]).pipe(dest(paths.output[name])),
    )),
  ).then(() => done()).catch(done);
};

//  ================================================================================
//  @@ Write the ./icons/vue/* entry points
//  ================================================================================
const iconEntries = function (done) {
  writeIconEntries(paths.icons, paths.output.iconEntries);
  done();
};

//  ================================================================================
//  @   EXPORT TASKS
//  ================================================================================
//  --  CLEAN AND COPY THE FILES

// default build task
exports.default = series(
  cleanDist,
  copyFiles,
  iconEntries,
);
