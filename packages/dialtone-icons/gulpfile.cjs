//
//  ================================================================================
//  @  SETTINGS
//     Turn different build features on/off
//  ================================================================================
const settings = {
  clean: true, // Turn on/off clean tasks
  svgs: true, // Turn on/off SVG tasks
};

//  ================================================================================
//  @  PACKAGES
//     What makes everything go
//  ================================================================================
//  @@ GENERAL
const { src, dest, series } = require('gulp');
const merge = require('merge-stream');
const rename = require('gulp-rename');
const fs = require('fs');
const { pipeline, Readable, Writable } = require('stream');
const jsonFormat = require('gulp-json-format');
const { glob } = require('glob');
const exec = require('child_process').exec;
const execSync = require('child_process').execSync;
const {
  toExportName,
  checkSources,
  checkBuiltIcons,
  formatProblem,
  githubAnnotation,
  summarizeProblems,
} = require('./icon-checks.cjs');

//  @@ SVGs
const path = settings.svgs ? require('path') : null;
const svgmin = settings.svgs ? require('gulp-svgmin') : null;
const replace = settings.svgs ? require('gulp-replace') : null;
const svgListIllustrations = glob.sync('./src/svg/illustrations/**/*.svg').sort();

//  ================================================================================
//  @  PATHS
//     Where everything is in this project
//  ================================================================================
const paths = {
  clean: {
    dist: './dist/**/*',
    icons: './src/icons/*',
    illustrations: './src/illustrations/*',
  },
  illustrations: {
    input: './src/svg/illustrations/**/*.svg',
    outputSvg: './dist/svg/illustrations/',
  },
  icons: {
    input: './src/svg/icons/**/*.svg',
    outputSvg: './dist/svg/icons/',
  },
  exports: {
    keywordsIcons: './src/keywords-icons.json',
    distKeywordsIcons: './dist/keywords-icons.json',
    keywordsIllustrations: './src/keywords-illustrations.json',
    illustrationsList: './dist/illustrations.js',
    iconsList: './dist/icons.js',
    index: './index.js',
  },
};

//  ================================================================================
//  @   TASKS
//      Where everything happens
//  ================================================================================
//  @@  CLEAN UP
//  ================================================================================
//  --  Clean out ./dist
const cleanDist = (done) => {
  if (settings.clean && fs.existsSync('./dist')) execSync('rm -rf ./dist');
  done();
};

//  --  Clean out ./src/icons
const cleanIcons = (done) => {
  if (settings.clean && fs.existsSync('./src/icons')) execSync('rm -rf ./src/icons');
  done();
};

//  --  Clean out ./src/illustrations
const cleanIllustrations = (done) => {
  if (settings.clean && fs.existsSync('./src/illustrations')) execSync('rm -rf ./src/illustrations');
  done();
};

//  ================================================================================
//  @@  CHECK AND COMPILE ICONS
//      Every icon task works from one snapshot, read once before anything is cleaned:
//      the source SVGs, the keywords they were checked against, and the optimized
//      output. A failing check stops the build with the previous output in place.
//  ================================================================================
const iconSnapshot = {
  sources: [], // [{ file, contents }], file relative to this package
  keywordsText: '', // keywords-icons.json as read, to detect an edit saved during the build
  keywords: null, // parsed and checked keywords-icons.json
  outputs: [], // [{ source, contents }], optimized SVG for each source
};

const reportProblems = (problems, done) => {
  if (!problems.length) return done();
  problems.forEach(problem => {
    console.error(formatProblem(problem));
    if (process.env.GITHUB_ACTIONS) console.log(githubAnnotation(problem));
  });
  return done(new Error(summarizeProblems(problems)));
};

const readIconSources = function (done) {
  const files = glob.sync(paths.icons.input).sort();
  iconSnapshot.sources = files.map(file => ({
    file: path.relative('.', file).split(path.sep).join('/'),
    contents: fs.readFileSync(file),
  }));
  const svgFiles = iconSnapshot.sources.map(({ file, contents }) => ({ file, text: contents.toString('utf8') }));
  iconSnapshot.keywordsText = fs.readFileSync(paths.exports.keywordsIcons, 'utf8');
  const { problems, keywords } = checkSources(svgFiles, iconSnapshot.keywordsText);
  iconSnapshot.keywords = keywords;
  return reportProblems(problems, done);
};

// gulp-replace and gulp-svgmin only need these members of a vinyl file. Feeding the
// snapshot in memory keeps the optimized output tied to the bytes that were checked.
const toMemoryFile = ({ file, contents }) => ({
  path: path.resolve(file),
  contents,
  isNull: () => false,
  isBuffer: () => true,
  isStream: () => false,
});

const optimizeIcons = function (done) {
  //  Make sure this feature is activated before running
  if (!settings.svgs) return done();

  iconSnapshot.outputs = [];
  const collect = new Writable({
    objectMode: true,
    write (file, encoding, callback) {
      iconSnapshot.outputs.push({ source: path.relative('.', file.path).split(path.sep).join('/'), contents: file.contents });
      callback();
    },
  });

  pipeline(
    Readable.from(iconSnapshot.sources.map(toMemoryFile)),
    replace(' fill="none"', ''),
    replace(' fill="#000"', ' fill="currentColor"'),
    replace(' fill="#000000"', ' fill="currentColor"'),
    replace(' fill="black"', ' fill="currentColor"'),
    replace(' fill="#0D0C0F"', ' fill="currentColor"'),
    replace(' fill="#222"', ' fill="currentColor"'),
    replace(' fill="#222222"', ' fill="currentColor"'),
    replace(/<svg.*(width="[0-9]+|height="[0-9]+)"/g, (match) => {
      return match
        .replace(/width="[0-9]+"/, '')
        .replace(/height="[0-9]+"/, '');
    }),
    replace('<svg', function (match) {
      const name = path.parse(this.file.path).name;
      const title = name
        .replace(/\b\S/g, t => t.toUpperCase())
        .replace(/-+/g, ' ');
      return `${match}
      aria-hidden="true"
      focusable="false"
      role="img"
      data-name="${title}"
      class="d-icon d-icon--${name}"`;
    }),
    svgmin(function getOptions () {
      return {
        multipass: true,
        plugins: [
          {
            removeUnknownsAndDefaults: {
              keepRoleAttr: true,
            },
          },
          {
            cleanupIDs: {
              minify: true,
            },
          },
        ],
      };
    }),
    collect,
    (error) => {
      if (error) return done(error);
      const outputs = iconSnapshot.outputs.map(({ source, contents }) => ({ source, text: contents.toString('utf8') }));
      return reportProblems(checkBuiltIcons(iconSnapshot.sources, outputs), done);
    },
  );
};

//  --  Writes the checked output, flattened into dist/svg/icons/
const writeIcons = function (done) {
  //  Make sure this feature is activated before running
  if (!settings.svgs) return done();

  fs.mkdirSync(paths.icons.outputSvg, { recursive: true });
  iconSnapshot.outputs.forEach(({ source, contents }) => {
    fs.writeFileSync(path.join(paths.icons.outputSvg, path.basename(source)), contents);
  });
  return done();
};

const buildIllustrations = function (done) {
  //  Make sure this feature is activated before running
  if (!settings.svgs) return done();

  //  Compile icons
  return src(paths.illustrations.input)
    .pipe(replace('<svg', function (match) {
      const name = path.parse(this.file.path).name;
      const title = name
        .replace(/\b\S/g, t => t.toUpperCase())
        .replace(/-+/g, ' ');
      return `${match}
      aria-hidden="true"
      focusable="false"
      role="img"
      data-name="${title}"
      class="d-illustration d-illustration--${name}"`;
    }))
    .pipe(rename({ dirname: '' }))
    .pipe(dest(paths.illustrations.outputSvg));
};

const transformSVGtoVue = function (done) {
  exec('node ./transformSVGtoVue.cjs', (err, stdout, stderr) => {
    console.error(stderr);
    console.log(stdout);
    done(err);
  });
};

//  ================================================================================
//  @@ Rewrites keywords-icons.json sorted by icon file, and writes the icon name list.
//  The checks guarantee every icon has exactly one entry, so this only reorders and
//  reformats the checked keywords; illustrations still get [] for a missing entry.
//  ================================================================================
const updateIconsJSON = function () {
  const keywordsJSON = iconSnapshot.keywords.categories;
  const iconsList = [];

  const updatedKeywords = iconSnapshot.sources.reduce((acc, { file }) => {
    const [category, fileName] = file.split('/').slice(-2);
    const iconName = fileName.replace('.svg', '');
    const keywords = keywordsJSON[category][iconName];
    acc[category] = { ...acc[category], [iconName]: keywords };

    iconsList.push(iconName);

    return acc;
  }, {});

  iconsList.sort();

  const keywordsText = JSON.stringify({ categories: { ...updatedKeywords } });
  fs.writeFileSync(paths.exports.iconsList, `export default ${JSON.stringify(iconsList)}`);
  // dist/ gets the checked keywords, never a file edited after the checks ran.
  fs.writeFileSync(paths.exports.distKeywordsIcons, keywordsText);

  // Copies the icons.js to dist/
  const copyStream = src(paths.exports.iconsList)
    .pipe(dest('./dist/'));

  // Keep a keyword edit saved after the build read the file; the next build checks it.
  if (fs.readFileSync(paths.exports.keywordsIcons, 'utf8') !== iconSnapshot.keywordsText) {
    console.warn(`${paths.exports.keywordsIcons} changed during the build; kept your edit. Build again to check it.`);
    return copyStream;
  }
  fs.writeFileSync(paths.exports.keywordsIcons, keywordsText);

  // Prettifies the JSON to improve readability and easier keyword adding.
  const prettifyStream = src(paths.exports.keywordsIcons)
    .pipe(jsonFormat(2))
    .pipe(dest('./src/'));

  return merge(copyStream, prettifyStream);
};

const updateIllustrationsJSON = function () {
  const rawData = fs.readFileSync(paths.exports.keywordsIllustrations);
  const keywordsJSON = JSON.parse(rawData).categories;
  const illustrationsList = [];

  const updatedKeywords = svgListIllustrations.reduce((acc, file) => {
    const [category, fileName] = file.split('/').slice(-2);
    const illustrationName = fileName.replace('.svg', '');
    const keywords = keywordsJSON[category][illustrationName] || [];
    acc[category] = { ...acc[category], [illustrationName]: keywords };

    illustrationsList.push(illustrationName);

    return acc;
  }, {});

  illustrationsList.sort();

  fs.writeFileSync(paths.exports.keywordsIllustrations, JSON.stringify({ categories: { ...updatedKeywords } }));
  fs.writeFileSync(paths.exports.illustrationsList, `export default ${JSON.stringify(illustrationsList)}`);

  // Copies the illustrations.js and keywords-illustrations.json to dist/
  const copyStream = src([paths.exports.keywordsIllustrations, paths.exports.illustrationsList])
    .pipe(dest('./dist/'));

  // Prettifies the JSON to improve readability and easier keyword adding.
  const prettifyStream = src(paths.exports.keywordsIllustrations)
    .pipe(jsonFormat(2))
    .pipe(dest('./src/'));

  return merge(copyStream, prettifyStream);
};

const updateExports = function (done) {
  let exportsListIcons = 'export const icons = import.meta.glob(\'./src/icons/*.vue\', { eager: true, import: \'default\' });\n';
  let exportsListIllustrations = 'export const illustrations = import.meta.glob(\'./src/illustrations/*.vue\', { eager: true, import: \'default\' });\n';

  iconSnapshot.sources.forEach(({ file }) => {
    const fileName = file.split('/').slice(-2)[1].split('.')[0];
    const iconName = toExportName(fileName);
    exportsListIcons += `export { default as ${iconName} } from './src/icons/${fileName}.vue';\n`;
  });

  svgListIllustrations.forEach(file => {
    const fileName = file.split('/').slice(-2)[1].split('.')[0];
    const illustrationName = `dt-illustration-${fileName}`.toLowerCase()
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join('');
    exportsListIllustrations += `export { default as ${illustrationName} } from './src/illustrations/${fileName}.vue';\n`;
  });

  fs.writeFileSync(paths.exports.index, '/* eslint-disable max-lines */\n' + exportsListIcons + exportsListIllustrations);

  return done();
};

//  ================================================================================
//  @   EXPORT TASKS
//  ================================================================================
//  --  CLEAN, BUILD, EXPORT THE ICONS AND COPY THE FILES

// default build task
exports.default = series(
  readIconSources,
  optimizeIcons,
  cleanDist,
  cleanIcons,
  cleanIllustrations,
  writeIcons,
  buildIllustrations,
  transformSVGtoVue,
  updateIconsJSON,
  updateIllustrationsJSON,
  updateExports,
);
