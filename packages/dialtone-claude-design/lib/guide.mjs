// Build errors the maintenance guide covers (README.md, "When Dialtone changes: what the coding agent does"): each gets
// a pointer to its row of the guide's table, so the agent that runs the build knows what to do. The first row that
// matches wins: keep the catch-all "mounted: " row after the specific ones. An error the guide doesn't cover is left
// as it is. generate.mjs applies it to report.json's errors, and checks.mjs to the coverage gate's failures.
const GUIDE = 'packages/dialtone-claude-design/README.md, "When Dialtone changes"';
const ROWS = [
  [/^mounted: no (API|docs page) /, 'A mounted component was renamed or removed'],
  [/^mounted: .+ has no (string )?prop \S+ (to leave out|with the value \S+ to leave out|to render with others|without values to sample|without values to step|that lists no values, to draw as text)$/, 'Dialtone renamed or removed a prop a MOUNTED entry names'],
  [/^mounted: .*(isn't a value the API lists|is missing from its union|is neither mounted nor left out with a reason|slot is neither a prop nor left out with a reason)/, 'The data or index.d.ts disagrees with Dialtone\'s API'],
  [/^mounted: Dialtone's extractInitialsFromName changed/, 'Dialtone changed how it computes initials'],
  [/^mounted: /, 'The mounted one can\'t draw what Dialtone now draws'],
  [/^the mounted components' part of bundle\.js is /, 'The mounted data outgrew MOUNTED_BYTES'],
  [/^README_LEAVE: /, 'A left-out example\'s heading changed or went'],
  [/'s class table lists \S+ as its base: /, 'Dialtone\'s class table names another component\'s class as this one\'s base'],
  [/^KNOWN_TABLE_BASES names /, 'Dialtone fixed that class table'],
  [/^host: /, 'A dialtone-css selector reaches a mounted component in a new way'],
  [/^README_UNRENDERED: /, 'A docs example named as not rendered renders now, or its heading changed'],
  [/^the \S+ note names \S+, which bundle\.css doesn't define/, 'dialtone-css dropped a class a component note names'],
  [/^EXCLUDED_DOCS_PAGES names /, 'An excluded page was renamed or removed'],
  [/, which EXCLUDED_DOCS_PAGES leaves out/, 'A file mentions an excluded component'],
  [/^coverage: the (docs example|state pair|combinations grid on the) ".*" (card )?is gone/, 'Something the system had no longer reaches it'],
];
export function withGuide (errors) {
  return errors.map((e) => {
    const row = ROWS.find(([re]) => re.test(e));
    return row ? `${e} → ${GUIDE}: ${row[1]}` : e;
  });
}
