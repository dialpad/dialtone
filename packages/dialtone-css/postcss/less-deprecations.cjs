const path = require('path');
const { readdirSync, readFileSync } = require('node:fs');

// Less `//` comments are gone from the built CSS the docs build reads, so a class marked
// `// @deprecated <note>` in the Less source is found here, from the rule the comment sits above.
// Not a longer tag name such as `@deprecated-values`.
const LESS_DEPRECATED = /^\s*\/\/\s*@deprecated(?![\w-])\s*(.*)$/;
const PLAIN_CLASS_SELECTOR = /^\.[\w-]+$/;

function lessFiles (folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap(item => {
    const file = path.join(folder, item.name);
    if (item.isDirectory()) return lessFiles(file);
    return item.name.endsWith('.less') ? [file] : [];
  });
}

/**
 * The classes of the rule that opens right below line `index`, or null when a blank line or another
 * comment comes first or any selector is not a plain class.
 */
function classesBelow (lines, index) {
  let selector = '';
  for (let next = index + 1; next < lines.length && !selector.includes('{'); next++) {
    if (!lines[next].trim() || lines[next].trim().startsWith('//')) return null;
    selector += ` ${lines[next]}`;
  }
  if (!selector.includes('{')) return null;
  const parts = selector.split('{')[0].split(',').map(part => part.trim());
  return parts.every(part => PLAIN_CLASS_SELECTOR.test(part)) ? parts.map(part => part.slice(1)) : null;
}

/**
 * Classes whose Less rule carries a `// @deprecated` comment on the line above, with their metadata.
 * Only an unindented note above an unindented rule whose selectors are all plain classes is read; rules
 * inside the unindented `@layer` wrappers the Less source uses count. A note
 * inside another rule (indented), above a nested `&--x`, a compound or pseudo selector, or anything but
 * the rule's first line lands in `unmatched`, so a test can fail instead of the class staying silently
 * current. Classes named in the note (`Use .d-input--critical`) become the alternatives.
 * @param {string} folder - Less source folder
 * @returns {{ marked: Map<string, object>, unmatched: string[] }}
 */
function lessDeprecations (folder = path.resolve(__dirname, '../lib/build/less')) {
  const marked = new Map();
  const unmatched = [];
  for (const file of lessFiles(folder)) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      const comment = LESS_DEPRECATED.exec(line);
      if (!comment) return;
      // An indented note sits inside another rule, whose compiled selector the docs build catalogs instead.
      const classes = /^\s/.test(line) ? null : classesBelow(lines, index);
      if (!classes) {
        unmatched.push(`${path.relative(folder, file)}:${index + 1}`);
        return;
      }
      const note = comment[1].trim();
      const named = [...note.matchAll(/\.(d-[\w-]+)/g)].map(match => match[1]);
      for (const className of classes) {
        marked.set(className, {
          deprecated: true,
          category: 'deprecated',
          reason: note || 'Marked deprecated in the Dialtone CSS source.',
          alternatives: named.filter(name => name !== className),
        });
      }
    });
  }
  return { marked, unmatched };
}

module.exports = { lessDeprecations };
