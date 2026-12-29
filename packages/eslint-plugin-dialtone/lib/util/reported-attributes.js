/**
 * @fileoverview Keeps deprecated-props and the older rules from reporting one attribute twice.
 *
 * ESLint doesn't tell a rule which other rules are on. deprecated-props opens a record for the
 * file when it's created, the older rules write to it as they traverse the template, and
 * deprecated-props reads and closes it once the traversal ends. With no record open, which is
 * whenever deprecated-props is off, the older rules behave as if this file didn't exist.
 */
"use strict";

const records = new WeakMap();

// `takesOver` says whether deprecated-props reports an attribute in place of a narrower report.
function openRecord (sourceCode, takesOver) {
  const record = { reported: new WeakSet(), takesOver };
  records.set(sourceCode, record);
  return record;
}

module.exports = {
  openRecord,
  closeRecord: sourceCode => records.delete(sourceCode),
  markReported: (sourceCode, attribute) => records.get(sourceCode)?.reported.add(attribute),
  takenOver: (sourceCode, attribute) => records.get(sourceCode)?.takesOver(attribute) ?? false,
};
