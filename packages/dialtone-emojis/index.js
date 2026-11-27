import ActivityDefault from './src/activity-default.json';
import ActivityLightDiff from './src/tones/activity-light.json';
import ActivityMediumLightDiff from './src/tones/activity-medium-light.json';
import ActivityMediumDiff from './src/tones/activity-medium.json';
import ActivityMediumDarkDiff from './src/tones/activity-medium-dark.json';
import ActivityDarkDiff from './src/tones/activity-dark.json';
import Flags from './src/flags.json';
import Food from './src/food.json';
import Nature from './src/nature.json';
import ObjectsDefault from './src/objects-default.json';
import ObjectsLightDiff from './src/tones/objects-light.json';
import ObjectsMediumLightDiff from './src/tones/objects-medium-light.json';
import ObjectsMediumDiff from './src/tones/objects-medium.json';
import ObjectsMediumDarkDiff from './src/tones/objects-medium-dark.json';
import ObjectsDarkDiff from './src/tones/objects-dark.json';
import PeopleDefault from './src/people-default.json';
import PeopleLightDiff from './src/tones/people-light.json';
import PeopleMediumLightDiff from './src/tones/people-medium-light.json';
import PeopleMediumDiff from './src/tones/people-medium.json';
import PeopleMediumDarkDiff from './src/tones/people-medium-dark.json';
import PeopleDarkDiff from './src/tones/people-dark.json';
import Symbols from './src/symbols.json';
import Travel from './src/travel.json';

// Keep this file in step with index.cjs.

/**
 * Rebuilds a skin-tone list from its default list and the tone's difference file in `src/tones/`.
 * The format is documented in `scripts/build-tone-diffs.mjs`: `[start, length]` copies a run of default
 * entries (the same objects, not clones), and an object is an entry of its own.
 */
function applyToneDiff (defaultList, diff) {
  const list = [];
  for (const part of diff) {
    if (Array.isArray(part)) {
      const [start, length] = part;
      for (let index = start; index < start + length; index++) list.push(defaultList[index]);
    } else {
      list.push(part);
    }
  }
  return list;
}

export const emojisGrouped = {
  ActivityDefault,
  ActivityLight: applyToneDiff(ActivityDefault, ActivityLightDiff),
  ActivityMediumLight: applyToneDiff(ActivityDefault, ActivityMediumLightDiff),
  ActivityMedium: applyToneDiff(ActivityDefault, ActivityMediumDiff),
  ActivityMediumDark: applyToneDiff(ActivityDefault, ActivityMediumDarkDiff),
  ActivityDark: applyToneDiff(ActivityDefault, ActivityDarkDiff),
  Flags,
  Food,
  Nature,
  ObjectsDefault,
  ObjectsLight: applyToneDiff(ObjectsDefault, ObjectsLightDiff),
  ObjectsMediumLight: applyToneDiff(ObjectsDefault, ObjectsMediumLightDiff),
  ObjectsMedium: applyToneDiff(ObjectsDefault, ObjectsMediumDiff),
  ObjectsMediumDark: applyToneDiff(ObjectsDefault, ObjectsMediumDarkDiff),
  ObjectsDark: applyToneDiff(ObjectsDefault, ObjectsDarkDiff),
  PeopleDefault,
  PeopleLight: applyToneDiff(PeopleDefault, PeopleLightDiff),
  PeopleMediumLight: applyToneDiff(PeopleDefault, PeopleMediumLightDiff),
  PeopleMedium: applyToneDiff(PeopleDefault, PeopleMediumDiff),
  PeopleMediumDark: applyToneDiff(PeopleDefault, PeopleMediumDarkDiff),
  PeopleDark: applyToneDiff(PeopleDefault, PeopleDarkDiff),
  Symbols,
  Travel,
};

const LAZY_INDEX_TRAPS = [
  'get', 'set', 'has', 'deleteProperty', 'defineProperty', 'ownKeys', 'getOwnPropertyDescriptor', 'preventExtensions',
];

/**
 * Returns an object keyed by `unicode_character` that is only filled on first access.
 * An ESM named export can't be a lazy getter, so this is a Proxy: each trap fills the plain object
 * behind it on first use, then forwards to it. Reads, `in`, `Object.keys`, spreading and writes
 * behave as on a plain object.
 */
function createLazyIndex (groups) {
  // The lists as they are at import time, so later writes to emojisGrouped don't reach the index,
  // as with the eager index this replaces.
  const lists = Object.values(groups);
  const index = {};
  let isFilled = false;

  const fill = () => {
    if (isFilled) return;
    isFilled = true;
    for (const list of lists) {
      for (const item of list) index[item.unicode_character] = item;
    }
  };

  return new Proxy(index, Object.fromEntries(LAZY_INDEX_TRAPS.map((trap) => [trap, (target, ...args) => {
    fill();
    return Reflect[trap](target, ...args);
  }])));
}

// Marked pure so bundlers can drop the index when a consumer only uses emojisGrouped.
export const emojisIndexed = /* #__PURE__ */ createLazyIndex(emojisGrouped);
