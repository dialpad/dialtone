//  ================================================================================
//  @  ICON CHECKS
//     Rules the icon build enforces before it writes anything. Pure functions over
//     file text and parsed JSON; gulpfile.cjs reads the files and reports problems.
//
//     1. Standard icon sources are fill-only and use a small supported SVG subset.
//     2. Built standard icons paint only with currentColor.
//     3. Each SVG sits at src/svg/icons/<category>/<name>.svg, matches one keyword
//        entry, and has a unique name and export name.
//     4. Keywords are lowercase terms, unique within an icon, and don't repeat the name.
//  ================================================================================
const FULL_COLOR_CATEGORIES = ['brand-full-color'];
const KEYWORDS_FILE = 'src/keywords-icons.json';
const ICONS_DIR = 'src/svg/icons/';
const PACKAGE_DIR = 'packages/dialtone-icons/';

const SOURCE_ELEMENTS = ['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line', 'defs', 'clipPath'];
const SOURCE_ATTRIBUTES = ['xmlns', 'viewBox', 'width', 'height', 'fill', 'fill-rule', 'clip-rule', 'clip-path', 'id', 'd',
  'transform', 'x', 'y', 'rx', 'ry', 'cx', 'cy', 'r', 'points'];
const FILL_SHAPES = ['path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline'];
// A <line> has no fill area, so it can't make an icon visible, but its fill still has to be currentColor.
const PAINTED_ELEMENTS = [...FILL_SHAPES, 'line'];
const BUILT_BANNED_ATTRIBUTE = /^(color|stroke|stroke-.+|style|opacity|fill-opacity|visibility|display)$/;
const KEBAB_CASE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const KEYWORD_FORM = /^[\p{Ll}\p{N}]+( [\p{Ll}\p{N}]+)*$/u;

// Same conversion the generated Vue exports use: dt-icon-arrow-up → DtIconArrowUp.
function toExportName (name) {
  return `dt-icon-${name}`.toLowerCase()
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

//  @@ SVG TAG WALKER
//     Reads Figma exports and svgo output. Anything outside the supported subset
//     fails as unsupported, so this only needs to read tags and quoted attributes.
const ATTRIBUTE = /\s+([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;

function readAttributes (text) {
  const attributes = new Map();
  let end = 0;
  ATTRIBUTE.lastIndex = 0;
  for (let match; (match = ATTRIBUTE.exec(text)); end = ATTRIBUTE.lastIndex) {
    attributes.set(match[1], match[2] ?? match[3]);
  }
  return text.slice(end).trim() ? null : attributes;
}

function readTag (body, parent) {
  const selfClosing = body.endsWith('/');
  const inner = selfClosing ? body.slice(0, -1) : body;
  const name = inner.match(/^[^\s]*/)[0];
  // Declarations such as <?xml …?> or <!DOCTYPE …> aren't elements; they fail as unsupported.
  const attributes = /^[?!]/.test(name) ? new Map() : readAttributes(inner.slice(name.length));
  return { name, attributes, parent, selfClosing };
}

// Applies one tag to the open-element stack; returns an error message if the markup is malformed.
function applyTag (body, stack, elements) {
  if (body.startsWith('/')) {
    const name = body.slice(1).trim();
    return stack.pop()?.name === name ? null : `</${name}> doesn't close the open element`;
  }
  const element = readTag(body, stack.at(-1) ?? null);
  if (!element.attributes) return `<${element.name}> has attributes that can't be read`;
  elements.push(element);
  if (!element.selfClosing && !/^[?!]/.test(element.name)) stack.push(element);
  return null;
}

function parseSvg (text) {
  const elements = [];
  const stack = [];
  for (const [, body] of text.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<([^<>]*)>/g)) {
    const error = applyTag(body, stack, elements);
    if (error) return { error };
  }
  if (stack.length) return { error: `<${stack.at(-1).name}> is never closed` };
  return { elements };
}

const ancestors = function* (element) {
  for (let node = element.parent; node; node = node.parent) yield node;
};
const isInDefinitions = element => [...ancestors(element)].some(({ name }) => name === 'defs' || name === 'clipPath');

//  @@ PATHS
function readIconPath (file) {
  const segments = file.slice(ICONS_DIR.length, -'.svg'.length).split('/');
  if (segments.length !== 2) return { nested: true, category: segments[0] };
  const [category, name] = segments;
  return { category, name, id: `${category}/${name}` };
}

const isStandard = file => !FULL_COLOR_CATEGORIES.includes(readIconPath(file).category);
const builtPath = file => `dist/svg/icons/${file.split('/').at(-1)}`;

//  @@ CHECK 1: SOURCE SVG
function sourceAttributeProblem (element, attribute, value) {
  if (attribute === 'stroke' || attribute.startsWith('stroke-')) {
    return `stroke: standard icons are fill-only; found ${attribute} on <${element.name}>. ` +
      'Outline strokes in Figma (Edit > Outline Stroke) and re-export.';
  }
  if (!SOURCE_ATTRIBUTES.includes(attribute)) {
    return `unsupported attribute ${attribute} on <${element.name}> in a standard icon. ` +
      'Standard icons are plain filled shapes; remove it and re-export.';
  }
  if (attribute === 'fill' && value === 'none' && element.parent) {
    return `fill="none" on <${element.name}>: the build removes every fill="none", ` +
      'so this shape would render filled. Only the root <svg> may use it.';
  }
  return null;
}

function sourceElementProblems (element) {
  const problems = [];
  if (!SOURCE_ELEMENTS.includes(element.name)) {
    problems.push(`unsupported element <${element.name}> in a standard icon. Allowed: ${SOURCE_ELEMENTS.join(', ')}.`);
  }
  for (const [attribute, value] of element.attributes) problems.push(sourceAttributeProblem(element, attribute, value));
  return problems.filter(Boolean);
}

function sourceSvgMessages (text) {
  const { elements, error } = parseSvg(text);
  if (error) return [`can't read the SVG: ${error}.`];
  // The Vue template wraps the whole file, so anything but one <svg> root breaks the component.
  const roots = elements.filter(element => !element.parent && !/^[?!]/.test(element.name));
  const rootMessages = roots.length === 1 && roots[0].name === 'svg' ? [] : ['the file must be a single root <svg> element.'];
  return [...rootMessages, ...elements.flatMap(sourceElementProblems)];
}

function checkSourceSvg ({ file, text }) {
  if (!isStandard(file)) return [];
  const messages = sourceSvgMessages(text);
  const { id } = readIconPath(file);
  return [...new Set(messages)].map(message => ({ file, icon: id, message }));
}

//  @@ CHECK 2: BUILT SVG
function effectiveFill (element) {
  if (element.attributes.has('fill')) return element.attributes.get('fill');
  for (const node of ancestors(element)) {
    if (node.attributes.has('fill')) return node.attributes.get('fill');
  }
  return undefined;
}

function fillProblem (element) {
  const fill = effectiveFill(element);
  if (fill === 'currentColor') return null;
  if (fill === undefined) {
    return `<${element.name}> has no fill, so it renders black wherever the .d-icon CSS is missing. ` +
      'Set fill="black" on the shape or its group in the source.';
  }
  return `<${element.name}> fill resolves to "${fill}", not currentColor. The build converts only black, #000, ` +
    '#000000, #0D0C0F, #222 and #222222, written with a leading space; normalize the fill to fill="black".';
}

function builtSvgMessages (text) {
  const { elements, error } = parseSvg(text);
  if (error) return [`can't read the built SVG: ${error}.`];
  const messages = [];
  for (const element of elements) {
    for (const [attribute, value] of element.attributes) {
      if (BUILT_BANNED_ATTRIBUTE.test(attribute)) {
        messages.push(`built SVG has ${attribute}="${value}" on <${element.name}>. ` +
          'Standard icons may only paint with fill="currentColor".');
      }
    }
  }
  const painted = elements.filter(element => PAINTED_ELEMENTS.includes(element.name) && !isInDefinitions(element));
  if (!painted.some(element => FILL_SHAPES.includes(element.name))) {
    messages.push('built SVG has no filled shape outside <defs> and <clipPath>.');
  }
  messages.push(...painted.map(fillProblem).filter(Boolean));
  return [...new Set(messages)];
}

// sources: [{ file }]; outputs: [{ source, text }], where source is the source file the output came from.
function checkBuiltIcons (sources, outputs) {
  const problems = [];
  for (const { file } of sources.filter(({ file }) => isStandard(file))) {
    const { id } = readIconPath(file);
    const matches = outputs.filter(({ source }) => source === file);
    if (matches.length !== 1) {
      problems.push({ file, icon: id, message: `the build produced ${matches.length} outputs for this icon, not 1.` });
      continue;
    }
    const where = builtPath(file);
    problems.push(...builtSvgMessages(matches[0].text).map(message => ({ file, where, icon: id, message })));
  }
  return problems;
}

//  @@ CHECK 3: KEYWORD DATA, ENTRIES AND NAMES
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isStringArray = value => Array.isArray(value) && value.every(item => typeof item === 'string');

function keywordShapeProblems (json) {
  if (!isObject(json) || !isObject(json.categories)) return ['categories must be an object.'];
  const messages = [];
  for (const [category, icons] of Object.entries(json.categories)) {
    if (!isObject(icons)) {
      messages.push(`categories.${category} must be an object.`);
      continue;
    }
    for (const [name, keywords] of Object.entries(icons)) {
      if (!isStringArray(keywords)) messages.push(`categories.${category}.${name} must be an array of strings.`);
    }
  }
  return messages;
}

function iconFileProblems (file, icon, categories) {
  if (icon.nested) {
    return [`icons must sit at ${ICONS_DIR}<category>/<name>.svg, one category folder deep.`];
  }
  const messages = [];
  if (!KEBAB_CASE.test(icon.name)) messages.push(`icon name "${icon.name}" must be lowercase kebab-case (a-z, 0-9, single hyphens).`);
  if (!Object.hasOwn(categories[icon.category] ?? {}, icon.name)) {
    messages.push(`no keyword entry at categories["${icon.category}"]["${icon.name}"] in ${KEYWORDS_FILE}. ` +
      'Add one; an empty list is fine.');
  }
  return messages;
}

function uniquenessProblems (file, icon, seen) {
  const messages = [];
  for (const [kind, value] of [['name', icon.name], ['export', toExportName(icon.name)]]) {
    const other = seen.get(`${kind}:${value}`);
    if (other) {
      messages.push(kind === 'name'
        ? `name "${value}" is also used by ${other}; icon names must be unique across categories.`
        : `export name ${value} is also generated by ${other}.`);
    } else {
      seen.set(`${kind}:${value}`, file);
    }
  }
  // A repeated name always repeats its export name too; report the name only.
  return messages.length === 2 ? messages.slice(0, 1) : messages;
}

function checkIconEntries (files, categories) {
  const problems = [];
  const seen = new Map();
  const iconIds = new Set();
  for (const file of files) {
    const icon = readIconPath(file);
    const messages = iconFileProblems(file, icon, categories);
    if (!icon.nested) {
      iconIds.add(icon.id);
      messages.push(...uniquenessProblems(file, icon, seen));
    }
    problems.push(...messages.map(message => ({ file, icon: icon.id ?? file, message })));
  }
  const folders = new Set([...iconIds].map(id => id.split('/')[0]));
  for (const [category, icons] of Object.entries(categories)) {
    if (!folders.has(category)) {
      problems.push({ file: KEYWORDS_FILE, message: `categories["${category}"] has no folder at ${ICONS_DIR}${category}/.` });
    }
    for (const name of Object.keys(icons).filter(name => !iconIds.has(`${category}/${name}`))) {
      problems.push({
        file: KEYWORDS_FILE,
        icon: `${category}/${name}`,
        message: `${category}/${name}: keyword entry has no SVG at ${ICONS_DIR}${category}/${name}.svg. ` +
          'Move it to the icon\'s category or rename it to match.',
      });
    }
  }
  return problems;
}

//  @@ CHECK 4: KEYWORDS
const normalizeKeyword = keyword => keyword.toLowerCase().replace(/-/g, ' ');

// True when the keyword is the name or a contiguous run of its words: "half filled" on circle-half-filled.
function repeatsName (keyword, name) {
  const words = name.split('-');
  const target = normalizeKeyword(keyword).split(' ').join('-');
  for (let start = 0; start < words.length; start++) {
    for (let end = start + 1; end <= words.length; end++) {
      if (words.slice(start, end).join('-') === target) return true;
    }
  }
  return false;
}

function keywordMessages (name, keywords) {
  const messages = [];
  const counts = new Map();
  for (const keyword of keywords) {
    if (!KEYWORD_FORM.test(keyword)) {
      messages.push(`keyword "${keyword}" must be one lowercase term: letters and numbers, ` +
        'with single spaces between words (no hyphens, capitals or punctuation).');
    }
    if (repeatsName(keyword, name)) messages.push(`keyword "${keyword}" repeats the icon name; search already matches the name.`);
    counts.set(normalizeKeyword(keyword), (counts.get(normalizeKeyword(keyword)) ?? 0) + 1);
  }
  for (const [keyword, count] of counts) {
    if (count > 1) messages.push(`keyword "${keyword}" appears ${count} times`);
  }
  return messages;
}

function checkKeywords (categories) {
  return Object.entries(categories).flatMap(([category, icons]) =>
    Object.entries(icons).flatMap(([name, keywords]) => keywordMessages(name, keywords).map(message => ({
      file: KEYWORDS_FILE,
      icon: `${category}/${name}`,
      message: `${category}/${name}: ${message}`,
    }))));
}

//  @@ ENTRY POINTS
// svgFiles: [{ file, text }] with paths relative to the package, e.g. src/svg/icons/alerts/bell.svg.
// Returns the parsed keywords so the build writes exactly the data it checked.
function checkSources (svgFiles, keywordsText) {
  const problems = svgFiles.flatMap(checkSourceSvg);
  let keywords;
  try {
    keywords = JSON.parse(keywordsText);
  } catch (error) {
    return { problems: [...problems, { file: KEYWORDS_FILE, message: `can't parse JSON: ${error.message}` }] };
  }
  const shapeProblems = keywordShapeProblems(keywords).map(message => ({ file: KEYWORDS_FILE, message }));
  if (shapeProblems.length) return { problems: [...problems, ...shapeProblems] };
  problems.push(...checkIconEntries(svgFiles.map(({ file }) => file), keywords.categories));
  problems.push(...checkKeywords(keywords.categories));
  return { problems, keywords };
}

//  @@ REPORTING
// File names and keywords come from the repository, so a line break in them must not start a new
// log line, which GitHub Actions could read as a workflow command.
const formatProblem = ({ file, where, message }) =>
  `${file}${where ? ` (${where})` : ''}: ${message}`.replace(/\r\n|\r|\n/g, '\\n');

const escapeAnnotation = text => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escapeAnnotationProperty = text => escapeAnnotation(text).replace(/:/g, '%3A').replace(/,/g, '%2C');
const githubAnnotation = ({ file, where, message }) =>
  `::error file=${escapeAnnotationProperty(`${PACKAGE_DIR}${file}`)}::` +
  escapeAnnotation(`${where ? `${where}: ` : ''}${message}`);

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
function summarizeProblems (problems) {
  const icons = new Set(problems.map(({ icon, file }) => icon ?? file));
  return `Icon checks failed: ${plural(problems.length, 'problem')} in ${plural(icons.size, 'icon')}`;
}

module.exports = {
  FULL_COLOR_CATEGORIES,
  toExportName,
  checkSources,
  checkBuiltIcons,
  formatProblem,
  githubAnnotation,
  summarizeProblems,
};
