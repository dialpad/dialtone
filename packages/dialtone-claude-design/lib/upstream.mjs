// Findings in Dialtone's own markup that this system shows as Dialtone renders it and doesn't change: each with the
// card it's on, the rule or check it trips, and why. The generator's card check and `role-check.mjs --upstream` list a
// matching finding as upstream instead of failing on it. Anything not listed here fails.
// Recheck each entry when Dialtone changes the component or its docs page. Empty since the accessibility rules came
// out: every entry was for one of them.
export const UPSTREAM = [];

// The card a file belongs to: components/<Name>/preview.html, or a harness page <Name>-<theme>.html.
export const cardOf = (file) => /components\/([^/]+)\/preview\.html/.exec(file)?.[1] ?? /([^/]+)-(light|dark)\.html$/.exec(file)?.[1] ?? '';
export const upstreamFor = ({ card, rule, message = '', inComponent }) => UPSTREAM.find(u => u.card.test(card) && u.rule === rule
  && (!u.message || u.message.test(message)) && (u.inComponent === undefined || u.inComponent === inComponent));
