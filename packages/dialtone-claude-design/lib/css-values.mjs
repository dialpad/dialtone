// Parses Dialtone's token CSS into maps and resolves values to literals Claude Design's
// tokens.json can hold: var() substitution, simple calc() arithmetic, and
// `oklch(from <color> l c h / <alpha>)` relative colors.

export function parseCustomProperties (css) {
  const map = new Map();
  for (const m of css.matchAll(/(--dt-[a-z0-9-]+)\s*:\s*([^;]+);/g)) map.set(m[1], m[2].trim());
  return map;
}

export function mergeMaps (...maps) {
  const out = new Map();
  for (const m of maps) for (const [k, v] of m) out.set(k, v);
  return out;
}

// --- calc ---------------------------------------------------------------
// Evaluates + - * / over numbers that share at most one unit. Returns null if it can't.
function evalArithmetic (expr) {
  const tokens = expr.match(/-?\d*\.?\d+(?:e-?\d+)?[a-z%]*|[-+*/()]/gi);
  if (!tokens || tokens.join('') !== expr.replace(/\s+/g, '')) return null;
  let i = 0;
  let unit = null;
  const num = (t) => {
    const m = /^(-?\d*\.?\d+(?:e-?\d+)?)([a-z%]*)$/i.exec(t);
    if (!m) return null;
    if (m[2]) {
      if (unit && unit !== m[2]) throw new Error('mixed units');
      unit = m[2];
    }
    return { v: Number(m[1]), u: m[2] || '' };
  };
  const primary = () => {
    const t = tokens[i++];
    if (t === '(') { const r = sum(); i++; return r; }
    if (t === '-') { const r = primary(); return { v: -r.v, u: r.u }; }
    const n = num(t);
    if (!n) throw new Error(`bad token ${t}`);
    return n;
  };
  const product = () => {
    let a = primary();
    while (tokens[i] === '*' || tokens[i] === '/') {
      const op = tokens[i++];
      const b = primary();
      const u = a.u || b.u;
      a = { v: op === '*' ? a.v * b.v : a.v / b.v, u };
    }
    return a;
  };
  const sum = () => {
    let a = product();
    while (tokens[i] === '+' || tokens[i] === '-') {
      const op = tokens[i++];
      const b = product();
      a = { v: op === '+' ? a.v + b.v : a.v - b.v, u: a.u || b.u };
    }
    return a;
  };
  try {
    const r = sum();
    if (i !== tokens.length) return null;
    const v = Math.round(r.v * 10000) / 10000;
    return `${v}${r.u}`;
  } catch {
    return null;
  }
}

function evalCalcs (value) {
  // Innermost calc first.
  let out = value;
  for (let guard = 0; guard < 20 && /calc\(/.test(out); guard++) {
    out = out.replace(/calc\(([^()]*(?:\([^()]*\)[^()]*)*)\)/, (whole, inner) => {
      const r = evalArithmetic(inner.replace(/calc\(/g, '('));
      return r ?? whole.replace(/^calc/, 'CALC_UNRESOLVED');
    });
  }
  return out.replace(/CALC_UNRESOLVED/g, 'calc');
}

// --- relative colors ----------------------------------------------------
function evalRelativeOklch (value) {
  return value.replace(
    /oklch\(\s*from\s+oklch\(\s*([^)]*?)\s*\)\s+l\s+c\s+h\s*(?:\/\s*([0-9.]+%?))?\s*\)/g,
    (whole, inner, alpha) => {
      const [lch] = inner.split('/').map(s => s.trim());
      if (alpha === undefined) return `oklch(${lch})`;
      const a = alpha.endsWith('%') ? Number(alpha.slice(0, -1)) / 100 : Number(alpha);
      return `oklch(${lch} / ${a})`;
    },
  );
}

// --- resolver -----------------------------------------------------------
export function makeResolver (map) {
  const cache = new Map();
  const resolve = (name, stack = []) => {
    if (cache.has(name)) return cache.get(name);
    if (stack.includes(name)) throw new Error(`cycle: ${[...stack, name].join(' -> ')}`);
    const raw = map.get(name);
    if (raw === undefined) return undefined;
    let v = raw.replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^()]*))?\)/g, (whole, ref, fallback) => {
      const r = resolve(ref, [...stack, name]);
      if (r !== undefined) return r;
      return fallback !== undefined ? fallback.trim() : whole;
    });
    v = evalCalcs(v);
    v = evalRelativeOklch(v);
    v = v.replace(/\s+/g, ' ').trim();
    cache.set(name, v);
    return v;
  };
  return resolve;
}

// --- grammar checks mirroring Claude Design's tokens.json rules (format.md) ---
export const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const NUM = '-?\\d*\\.?\\d+';
export const COLOR_RE = new RegExp(`^(#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgba?|hsla?|oklch|oklab|lab|lch)\\(\\s*${NUM}%?(?:\\s*[ ,]\\s*${NUM}%?){2}(?:\\s*[,/]\\s*${NUM}%?)?\\s*\\))$`, 'i');
export const LENGTH_RE = /^(?:-?\d*\.?\d+(?:px|rem|em|%)|0|-?\d*\.?\d+)$/;
export const isColorAlias = (v) => /^\{[A-Za-z0-9][A-Za-z0-9_.-]{0,63}\}$/.test(v);
export const hasForbidden = (v) => /var\(|url\(|color-mix\(|calc\(|from\b/.test(v);
