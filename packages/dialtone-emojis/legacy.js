import ActivityDefault from './src/activity-default.json' with { type: 'json' };
import ActivityLight from './src/activity-light.json' with { type: 'json' };
import ActivityMediumLight from './src/activity-medium-light.json' with { type: 'json' };
import ActivityMedium from './src/activity-medium.json' with { type: 'json' };
import ActivityMediumDark from './src/activity-medium-dark.json' with { type: 'json' };
import ActivityDark from './src/activity-dark.json' with { type: 'json' };
import Flags from './src/flags.json' with { type: 'json' };
import Food from './src/food.json' with { type: 'json' };
import Nature from './src/nature.json' with { type: 'json' };
import ObjectsDefault from './src/objects-default.json' with { type: 'json' };
import ObjectsLight from './src/objects-light.json' with { type: 'json' };
import ObjectsMediumLight from './src/objects-medium-light.json' with { type: 'json' };
import ObjectsMedium from './src/objects-medium.json' with { type: 'json' };
import ObjectsMediumDark from './src/objects-medium-dark.json' with { type: 'json' };
import ObjectsDark from './src/objects-dark.json' with { type: 'json' };
import PeopleDefault from './src/people-default.json' with { type: 'json' };
import PeopleLight from './src/people-light.json' with { type: 'json' };
import PeopleMediumLight from './src/people-medium-light.json' with { type: 'json' };
import PeopleMedium from './src/people-medium.json' with { type: 'json' };
import PeopleMediumDark from './src/people-medium-dark.json' with { type: 'json' };
import PeopleDark from './src/people-dark.json' with { type: 'json' };
import Symbols from './src/symbols.json' with { type: 'json' };
import Travel from './src/travel.json' with { type: 'json' };

/**
 * The emoji picker's former lists, by category and skin tone, with keywords.
 * Importing this loads all of them up front. Use `emojis` and `importEmojiKeywords` instead.
 * @deprecated
 */
export const emojisGrouped = {
  ActivityDefault,
  ActivityLight,
  ActivityMediumLight,
  ActivityMedium,
  ActivityMediumDark,
  ActivityDark,
  Flags,
  Food,
  Nature,
  ObjectsDefault,
  ObjectsLight,
  ObjectsMediumLight,
  ObjectsMedium,
  ObjectsMediumDark,
  ObjectsDark,
  PeopleDefault,
  PeopleLight,
  PeopleMediumLight,
  PeopleMedium,
  PeopleMediumDark,
  PeopleDark,
  Symbols,
  Travel,
};

/**
 * The emojis of `emojisGrouped` keyed by `unicode_character`.
 * @deprecated Use `emojis`.
 */
export const emojisIndexed = [].concat(...Object.values(emojisGrouped)).reduce((accumulator, item) => {
  accumulator[item.unicode_character] = item;
  return accumulator;
}, {});
