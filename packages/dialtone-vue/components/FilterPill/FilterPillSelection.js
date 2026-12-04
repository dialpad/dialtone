/** Compare the membership of owned selection snapshots without sorting consumer arrays. */
export function sameSelection (first, second) {
  if (!Array.isArray(first) || !Array.isArray(second)) return first === second;
  return first.length === second.length && first.every(value => second.includes(value));
}

export function selectionSnapshot (value) {
  return Array.isArray(value) ? [...value] : value;
}

const ROW_FIELD_TYPES = { disabled: 'boolean', description: 'string', group: 'string' };
const ROW_FIELDS = Object.keys(ROW_FIELD_TYPES);
const FIELD_TYPES = { hidden: 'boolean', ...ROW_FIELD_TYPES };

const read = (option, field) => typeof option[field] === FIELD_TYPES[field] ? option[field] : null;

/** Malformed fields are reported once and read as absent; they never invalidate the options. */
function reportMalformed (records, fields, issues) {
  for (const field of fields) {
    if (records.some(option => option[field] != null && read(option, field) === null)) {
      issues.push(`option ${field} must be a ${FIELD_TYPES[field]} or null; malformed values are ignored.`);
    }
  }
}

/** Derive dropdown row presentation apart from the records, which slots receive unchanged. */
function getOptionRows (records, issues) {
  reportMalformed(records, ROW_FIELDS, issues);
  return records.map(option => ({
    option,
    disabled: read(option, 'disabled') === true,
    description: read(option, 'description') || null,
    group: read(option, 'group') || null,
  }));
}

/** Split rows into runs that share a group, in data order; options are never reordered. */
function getOptionSections (rows, issues) {
  const sections = [];
  for (const row of rows) {
    const current = sections[sections.length - 1];
    if (current && current.group === row.group) {
      current.rows.push(row);
      continue;
    }
    if (row.group && sections.some(section => section.group === row.group)) {
      issues.push(`option group "${row.group}" repeats after other options and renders as a separate group.`);
    }
    sections.push({ group: row.group, rows: [row] });
  }
  return sections;
}

/** Normalize the controlled contract without reading or mutating the legacy model. */
export function getSelectionState (options, selected, { useDropdown, neutralValue } = {}) {
  const issues = [];
  const validOptions = Array.isArray(options) && Array.from(options).every(option =>
    option && typeof option.value === 'string' && typeof option.label === 'string' &&
    (option.shortLabel == null || typeof option.shortLabel === 'string')) &&
    new Set(options.map(option => option.value)).size === options.length;
  if (!validOptions) issues.push('options must contain unique string values and string labels.');
  const resolved = selected === undefined ? (useDropdown ? null : []) : selected;
  const validSelected = useDropdown
    ? resolved === null || typeof resolved === 'string'
    : Array.isArray(resolved) && Array.from(resolved).every(value => typeof value === 'string');
  if (!validSelected) issues.push('selected has the wrong shape for this selection pattern.');
  const validNeutral = !useDropdown || neutralValue == null || typeof neutralValue === 'string';
  if (!validNeutral) issues.push('neutralValue must be a string or null in single selection.');
  const value = validSelected ? (useDropdown ? resolved : [...new Set(resolved)]) : (useDropdown ? null : []);
  if (!useDropdown && validSelected && value.length !== resolved.length) issues.push('selected contains duplicate values.');
  if (!useDropdown && neutralValue != null) issues.push('neutralValue is ignored in multiple selection.');
  const records = validOptions ? options.map(option => Object.freeze({ ...option })) : [];
  reportMalformed(records, ['hidden'], issues);
  // A hidden record still resolves the selection and its label; only the menu leaves it out,
  // so its row fields are moot and stay silent.
  const listedOptions = records.filter(option => read(option, 'hidden') !== true);
  if (!useDropdown && listedOptions.some(option => ROW_FIELDS.some(field => option[field] != null))) {
    issues.push('option disabled, description and group are ignored in multiple selection.');
  }
  // Multiple selection renders checkboxes from the listed records, so only dropdowns have rows.
  const rows = useDropdown ? getOptionRows(listedOptions, issues) : [];
  const sections = getOptionSections(rows, issues);
  const values = useDropdown ? (value === null ? [] : [value]) : value;
  const selectedOptions = records.filter(option => values.includes(option.value));
  const unknownValues = values.filter(value => !records.some(option => option.value === value));
  const isActive = useDropdown ? value !== null && value !== neutralValue : value.length > 0;
  return {
    valid: validOptions && validSelected && validNeutral,
    options: records,
    listedOptions,
    rows,
    sections,
    value,
    values,
    selectedOptions,
    unknownValues,
    isActive,
    issues,
  };
}
