// Glyph geometry for AI agent avatars.
//
// Coordinates are in glyph units: a 36 x 36 box with its origin at the top-left, centred in the
// avatar's 64-unit viewBox. A dot is a rounded square drawn around its centre point. Geometry
// and motion are ported from the brand team's agentic avatar prototype (Figma "27Q4 Agentic
// Product Language", node 745:7322 and the loader animations of DLT-3622).
//
// A glyph has two versions: `full` for avatars of 32 px and up, and `small` (3 to 5 larger
// dots) below that.
//
// Dots are grouped by how they move while the glyph is active:
//   static    never moves
//   turn      the group turns clockwise, a quarter turn twice per 2 s loop
//   counter   the group turns the other way (a second ring)
//   fold-turn the group turns on the 2.4 s fold timeline
// A dot may also carry its own motion:
//   fold      { dx, dy }: moves out by (dx, dy) and back, twice per 2.4 s loop
//   handOff   { dx, dy, step }: slides once to the next slot, `step` beats after the first dot

export const AVATAR_GLYPH_BOX = 36;
export const AVATAR_GLYPH_VIEWBOX = 64;
export const AVATAR_GLYPH_OFFSET = (AVATAR_GLYPH_VIEWBOX - AVATAR_GLYPH_BOX) / 2;

// Avatar sizes that draw the simplified glyph (3 to 5 larger dots). 100-250 are 16-28 px.
const SMALL_VERSION_SIZES = ['xs', 'sm', '100', '150', '200', '250'];
// 100 (16 px) draws its dots larger still so they hold up at the smallest size.
const SMALLEST_VERSION_SIZES = ['xs', '100'];
// 300 (32 px) draws full-glyph dots at 5 units (2.5 px) so they read.
const MEDIUM_VERSION_SIZES = ['md', '300'];

// Rendered avatar width in px for the sizes that draw the simplified glyph, used to snap dots to whole pixels.
const SMALL_VERSION_PX = { xs: 16, sm: 24, 100: 16, 150: 20, 200: 24, 250: 28 };

const DOT_FULL = 4;
const DOT_MEDIUM = 5;
const DOT_SMALL = 6;
const DOT_SMALLEST = 8;

export const AVATAR_GLYPH_ROLES = {
  STATIC: 'static',
  TURN: 'turn',
  COUNTER: 'counter',
  FOLD_TURN: 'fold-turn',
};

// Hand-off steps. Each dot starts one beat after the last, so the dots never touch.
export const AVATAR_GLYPH_HAND_OFF_STEPS = 8;

const { STATIC, TURN, COUNTER, FOLD_TURN } = AVATAR_GLYPH_ROLES;

// Round away float noise from sums such as 29.31 - 34.
const round = (n) => Math.round(n * 1e6) / 1e6;

const dot = (x, y, motion) => ({ x, y, ...motion });
const dots = (points, motion) => points.map(([x, y]) => dot(x, y, motion));
const fold = (dx, dy) => ({ fold: { dx, dy } });
const ripple = (start) => ({ ripple: start });

// Slots shared by several glyphs (glyph units).
const CENTRE = [18, 18];
const INNER_CARDINALS = [[18, 11], [25, 18], [18, 25], [11, 18]];
const INNER_DIAGONALS = [[11, 11], [25, 11], [25, 25], [11, 25]];
const OUTER_CARDINALS = [[18, 2], [34, 18], [18, 34], [2, 18]];
const POLAR_OUTER_RING = [
  [18, 2], [29.31, 6.69], [34, 18], [29.31, 29.31], [18, 34], [6.69, 29.31], [2, 18], [6.69, 6.69],
];
const LATTICE_CORNERS = [[2, 2], [34, 2], [34, 34], [2, 34]];

// Small version slots (3 x 3 grid, pitch 13).
const SMALL_CARDINALS = [[18, 5], [31, 18], [18, 31], [5, 18]];
const SMALL_CORNERS = [[5, 5], [31, 5], [31, 31], [5, 31]];

const PLUS_FOLD_OUT = 1.175;
const PLUS_FOLD_IN = 3;

// Clockwise ring, each dot slides onto the next slot, one beat later than the last.
const handOffRing = (ring) => ring.map(([x, y], i) => {
  const [nx, ny] = ring[(i + 1) % ring.length];
  return dot(x, y, { handOff: { dx: round(nx - x), dy: round(ny - y), step: i } });
});

// Ring hand-off starts at the left cardinal and runs clockwise.
const RING_ORDER = [6, 7, 0, 1, 2, 3, 4, 5].map((i) => POLAR_OUTER_RING[i]);

export const AVATAR_GLYPHS = {
  'plus-fold': {
    name: 'Plus fold',
    full: [{
      role: FOLD_TURN,
      dots: [
        dot(...INNER_CARDINALS[0], fold(-PLUS_FOLD_OUT, -PLUS_FOLD_OUT)),
        dot(...INNER_CARDINALS[1], fold(PLUS_FOLD_OUT, -PLUS_FOLD_OUT)),
        dot(...INNER_CARDINALS[3], fold(-PLUS_FOLD_OUT, PLUS_FOLD_OUT)),
        dot(...INNER_CARDINALS[2], fold(PLUS_FOLD_OUT, PLUS_FOLD_OUT)),
        dot(...OUTER_CARDINALS[0], fold(PLUS_FOLD_IN, PLUS_FOLD_IN)),
        dot(...OUTER_CARDINALS[1], fold(-PLUS_FOLD_IN, PLUS_FOLD_IN)),
        dot(...OUTER_CARDINALS[3], fold(PLUS_FOLD_IN, -PLUS_FOLD_IN)),
        dot(...OUTER_CARDINALS[2], fold(-PLUS_FOLD_IN, -PLUS_FOLD_IN)),
      ],
    }],
    small: [{ role: FOLD_TURN, dots: dots([CENTRE, ...SMALL_CARDINALS]) }],
  },

  'ring-turn': {
    name: 'Ring turn',
    full: [
      { role: COUNTER, dots: dots(INNER_DIAGONALS) },
      { role: TURN, dots: dots(OUTER_CARDINALS) },
    ],
    // A diamond, like the full ring (outer cardinals around inner diagonals).
    small: [{ role: TURN, dots: dots(SMALL_CARDINALS) }],
  },

  'ring-hand-off': {
    name: 'Ring hand-off',
    full: [
      { role: STATIC, dots: [dot(...CENTRE)] },
      { role: STATIC, dots: handOffRing(RING_ORDER) },
    ],
    small: [{ role: TURN, dots: dots(SMALL_CARDINALS) }],
  },

  // Grid turn keeps the idle ripple start times of the Figma original.
  'grid-turn': {
    name: 'Grid turn',
    full: [
      {
        role: STATIC,
        dots: [
          dot(...CENTRE, ripple(0.015)),
          dot(...LATTICE_CORNERS[0], ripple(0.2735)),
          dot(...LATTICE_CORNERS[1], ripple(0.2815)),
          dot(...LATTICE_CORNERS[2], ripple(0.289)),
          dot(...LATTICE_CORNERS[3], ripple(0.2965)),
        ],
      },
      {
        role: TURN,
        dots: [
          dot(...OUTER_CARDINALS[0], ripple(0.1875)),
          dot(...OUTER_CARDINALS[1], ripple(0.195)),
          dot(...OUTER_CARDINALS[2], ripple(0.2025)),
          dot(...OUTER_CARDINALS[3], ripple(0.21)),
        ],
      },
    ],
    // The four corners only: with the centre it would draw the same X as Saltire turn.
    small: [{ role: TURN, dots: dots(SMALL_CORNERS) }],
  },

  'saltire-turn': {
    name: 'Saltire turn',
    full: [
      { role: STATIC, dots: dots([CENTRE, ...LATTICE_CORNERS]) },
      { role: TURN, dots: dots([[10, 10], [26, 10], [26, 26], [10, 26]]) },
    ],
    small: [{ role: TURN, dots: dots([CENTRE, ...SMALL_CORNERS]) }],
  },
};

// Idle ripple. While resting, the dots blink once in a wave from the centre outwards, about every 30 s.
// A dot's blink starts `ripple` of a 2 s loop after the wave begins (0.015 + 0.087 per band from the
// centre + 0.0075 per dot clockwise within its band, as in the brand prototype), so `ripple * 2`
// seconds is its animation delay. Bands are distances from the glyph centre, nearest first; the index
// within a band runs clockwise from the top left (the top when the band starts on a cardinal).
export const AVATAR_GLYPH_RIPPLE_LOOP_SECONDS = 2;
export const AVATAR_GLYPH_IDLE_SECONDS = 30;

const GLYPH_CENTRE = AVATAR_GLYPH_BOX / 2;
const radiusOf = ({ x, y }) => Math.round(2 * Math.hypot(x - GLYPH_CENTRE, y - GLYPH_CENTRE)) / 2;
const clockwiseOf = ({ x, y }) => ((Math.atan2(x - GLYPH_CENTRE, GLYPH_CENTRE - y) * 180) / Math.PI + 405) % 360;

function assignRipple (version) {
  const all = version.flatMap((group) => group.dots);
  const bands = [...new Set(all.map(radiusOf))].sort((a, b) => a - b);
  all.forEach((glyphDot) => {
    if (glyphDot.ripple !== undefined) return;
    const band = bands.indexOf(radiusOf(glyphDot));
    const inBand = all.filter((other) => radiusOf(other) === radiusOf(glyphDot)).map(clockwiseOf).sort((a, b) => a - b);
    glyphDot.ripple = round(0.015 + 0.087 * band + 0.0075 * inBand.indexOf(clockwiseOf(glyphDot)));
  });
}

Object.values(AVATAR_GLYPHS).forEach((definition) => {
  assignRipple(definition.full);
  assignRipple(definition.small);
});

/**
 * Seconds to wait before an avatar's first idle ripple, so avatars on one screen don't ripple in step.
 * Stable for a given seed. Between 6 and 30 s (20 to 100 % of the idle interval).
 * @param {string} seed - A seed or id
 * @returns {number}
 */
export function getGlyphIdleDelay (seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash = hash & hash;
  }
  const min = AVATAR_GLYPH_IDLE_SECONDS * 0.2;
  return min + (Math.abs(hash) % (AVATAR_GLYPH_IDLE_SECONDS - min + 1));
}

export const AVATAR_GLYPH_NAMES = Object.keys(AVATAR_GLYPHS);

export const AVATAR_GLYPH_VALIDATOR = (glyph) => AVATAR_GLYPH_NAMES.includes(glyph);

/**
 * Resolve what to draw for a glyph at an avatar size: the dot side and the dot groups.
 * @param {string} glyph - A key of AVATAR_GLYPHS
 * @param {string|number} size - The avatar size
 * @returns {{ side: number, groups: Array<{ role: string, dots: Array<object> }> } | null}
 */
export function getGlyphRender (glyph, size) {
  const definition = AVATAR_GLYPHS[glyph];
  if (!definition) return null;

  const sizeKey = String(size);
  const isSmall = SMALL_VERSION_SIZES.includes(sizeKey);

  let side = DOT_FULL;
  if (isSmall) {
    side = SMALLEST_VERSION_SIZES.includes(sizeKey) ? DOT_SMALLEST : DOT_SMALL;
  } else if (MEDIUM_VERSION_SIZES.includes(sizeKey)) {
    side = DOT_MEDIUM;
  }

  if (!isSmall) return { side, groups: definition.full };
  return snapToPixels(definition.small, side, SMALL_VERSION_PX[sizeKey] / AVATAR_GLYPH_VIEWBOX);
}

/**
 * Snap the small glyph's dots, and the distance they travel, to whole screen pixels so the
 * dots stay crisp instead of blurring across pixel edges at 16 to 28 px.
 *
 * The glyph turns about its centre, so the snapped pattern must stay symmetric about it, or a
 * quarter turn ends one pixel off where it started and the loop jumps on restart. Every small
 * avatar is an even number of pixels wide, which puts the centre on a pixel edge. That needs an even
 * dot width, and positions rounded the same way on both sides of the centre.
 * @param {Array<{ role: string, dots: Array<object> }>} groups
 * @param {number} side - Dot side in glyph units
 * @param {number} pxPerUnit - Screen pixels per glyph unit
 * @returns {{ side: number, groups: Array<{ role: string, dots: Array<object> }> }}
 */
function snapToPixels (groups, side, pxPerUnit) {
  const snappedSide = Math.max(2, 2 * Math.round(side * pxPerUnit / 2)) / pxPerUnit;
  // Half pixels round away from zero, so a dot snaps the same distance on either side of the centre.
  const snapPx = (px) => Math.sign(px) * Math.round(Math.abs(px));
  const snapDistance = (units) => snapPx(units * pxPerUnit) / pxPerUnit;
  const centre = AVATAR_GLYPH_BOX / 2;
  const snapCentre = (units) => centre + snapDistance(units - centre);

  return {
    side: snappedSide,
    groups: groups.map((group) => ({
      ...group,
      dots: group.dots.map((dot) => {
        const snapped = { ...dot, x: snapCentre(dot.x), y: snapCentre(dot.y) };
        if (dot.fold) snapped.fold = { dx: snapDistance(dot.fold.dx), dy: snapDistance(dot.fold.dy) };
        if (dot.handOff) {
          snapped.handOff = { ...dot.handOff, dx: snapDistance(dot.handOff.dx), dy: snapDistance(dot.handOff.dy) };
        }
        return snapped;
      }),
    })),
  };
}

export default {
  AVATAR_GLYPH_BOX,
  AVATAR_GLYPH_VIEWBOX,
  AVATAR_GLYPH_OFFSET,
  AVATAR_GLYPH_ROLES,
  AVATAR_GLYPH_HAND_OFF_STEPS,
  AVATAR_GLYPH_RIPPLE_LOOP_SECONDS,
  AVATAR_GLYPH_IDLE_SECONDS,
  AVATAR_GLYPHS,
  AVATAR_GLYPH_NAMES,
  AVATAR_GLYPH_VALIDATOR,
  getGlyphIdleDelay,
  getGlyphRender,
};
