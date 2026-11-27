'use strict';

const ActivityDefault = require('./src/activity-default.json');
const ActivityLightDiff = require('./src/tones/activity-light.json');
const ActivityMediumLightDiff = require('./src/tones/activity-medium-light.json');
const ActivityMediumDiff = require('./src/tones/activity-medium.json');
const ActivityMediumDarkDiff = require('./src/tones/activity-medium-dark.json');
const ActivityDarkDiff = require('./src/tones/activity-dark.json');
const Flags = require('./src/flags.json');
const Food = require('./src/food.json');
const Nature = require('./src/nature.json');
const ObjectsDefault = require('./src/objects-default.json');
const ObjectsLightDiff = require('./src/tones/objects-light.json');
const ObjectsMediumLightDiff = require('./src/tones/objects-medium-light.json');
const ObjectsMediumDiff = require('./src/tones/objects-medium.json');
const ObjectsMediumDarkDiff = require('./src/tones/objects-medium-dark.json');
const ObjectsDarkDiff = require('./src/tones/objects-dark.json');
const PeopleDefault = require('./src/people-default.json');
const PeopleLightDiff = require('./src/tones/people-light.json');
const PeopleMediumLightDiff = require('./src/tones/people-medium-light.json');
const PeopleMediumDiff = require('./src/tones/people-medium.json');
const PeopleMediumDarkDiff = require('./src/tones/people-medium-dark.json');
const PeopleDarkDiff = require('./src/tones/people-dark.json');
const Symbols = require('./src/symbols.json');
const Travel = require('./src/travel.json');

// Keep this file in step with index.js.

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

const emojisGrouped = {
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
 * This is a Proxy, as in index.js, rather than a getter on module.exports: a getter would run as soon as
 * a consumer destructures `const { emojisIndexed } = require(...)`, so the index would not stay lazy.
 * Each trap fills the plain object behind it on first use, then forwards to it.
 */
function createLazyIndex (groups) {
  // The lists as they are at require time, so later writes to emojisGrouped don't reach the index,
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

const emojisIndexed = createLazyIndex(emojisGrouped);

module.exports = {
  emojisGrouped,
  emojisIndexed,
};
