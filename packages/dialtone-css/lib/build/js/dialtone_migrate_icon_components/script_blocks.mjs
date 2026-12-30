// Reading a file's script code, so that what's written in a comment or a string
// isn't taken for code.

import { isScriptFile } from '../dialtone_migrate/markup.mjs';

// Comments are matched too, so a commented-out block is skipped.
const SCRIPT_BLOCK = /<!--[\s\S]*?-->|(<script\b(?:[^<>"']|"[^"]*"|'[^']*')*>)([\s\S]*?)<\/script\s*>/g;
// A `/` after a value divides, and after `<` it closes a tag. A keyword isn't a value.
const AFTER_KEYWORD = /(?<=\b(?:return|typeof|case|in|yield|await|delete|void|throw)\s*)/.source;
const NOT_AFTER_VALUE = /(?<!(?:[\w$)\]}.'"`<]|\+\+|--|[\w$)\]]!)\s*)/.source;
const REGEX_START = `(?:${AFTER_KEYWORD}|${NOT_AFTER_VALUE})`;
const REGEX = /\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\//.source;
// Strings and regular expressions are captured so a `//`, `/*` or quote inside one isn't read as code.
const STRING_OR_COMMENT = new RegExp(
  '(' + /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/.source + '|' + REGEX_START + REGEX + ')|' +
  /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/.*/.source,
  'g',
);

// A regular expression after `)`, `}` or `of` isn't recognized above, as a `/` there often divides.
const UNREAD_REGEX = /(?:[)}]|(?<![\w$.])of)\s*(?=\/(?![*/])((?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])*)\/)/g;
/** Whether one of those could hold a quote, a backtick or `/*`, and so hide the code after it. */
export const hasUnreadRegex = code => [...code.matchAll(UNREAD_REGEX)].some(([, body]) => /['"`]|\/\*/.test(body));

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
