// Reading a file's script code, so that what's written in a comment or a string
// isn't taken for code.

import { isScriptFile } from '../dialtone_migrate/markup.mjs';

// Comments are matched too, so a commented-out block is skipped.
const SCRIPT_BLOCK = /<!--[\s\S]*?-->|(<script\b(?:[^<>"']|"[^"]*"|'[^']*')*>)([\s\S]*?)<\/script\s*>/g;
// Strings are captured so a `//` inside one isn't read as a comment.
const STRING_OR_COMMENT = new RegExp(
  /('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)/.source + '|' +
  /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/.*/.source,
  'g',
);

/** Spaces in place of `text`, so that offsets into the file are kept. */
export const blank = text => text.replace(/[^\r\n]/g, ' ');
export const withoutComments = code => code.replace(STRING_OR_COMMENT, (match, string) => string ?? blank(match));
/** The code with comments and strings blanked. */
export const bare = code => code.replace(STRING_OR_COMMENT, blank);

/**
 * The matches of an `import` pattern in the code, without its comments. One written
 * inside a string or template literal is not a statement, so it isn't returned.
 */
export function importMatches (code, pattern) {
  const executable = bare(code);
  return [...withoutComments(code).matchAll(pattern)]
    .filter(match => executable.startsWith('import', match.index + match[0].indexOf('import')));
}

export function scriptBlocks (content, filePath) {
  if (isScriptFile(filePath)) return [{ start: 0, code: content, setup: false }];
  return [...content.matchAll(SCRIPT_BLOCK)].filter(match => match[1]).map(match => ({
    start: match.index + match[1].length,
    code: match[2],
    setup: /\ssetup(?=[\s=>])/.test(match[1]),
  }));
}
