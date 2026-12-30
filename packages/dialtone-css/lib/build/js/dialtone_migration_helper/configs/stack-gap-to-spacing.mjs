// Mapping: old DtStack/DtDescriptionList gap prop values → new spacing stop numbers
// The old gap values used --dt-size-* stop numbers; the new values use --dt-spacing-* stop numbers.
export const GAP_MAP = {
  0: '0',       // 0px
  50: '1',      // 0.5px → 1px
  100: '1',     // 1px
  200: '25',    // 2px
  300: '50',    // 4px
  350: '75',    // 6px
  400: '100',   // 8px
  450: '150',   // 12px
  500: '200',   // 16px
  525: '250',   // 20px
  550: '300',   // 24px
  600: '400',   // 32px
  625: '525',   // 42px
  650: '600',   // 48px
  700: '800',   // 64px
  // 50 (0.5px) maps to 1 (1px) — closest non-subpixel stop
};

export default {
  // What changes is decided by dialtone_migrate/scale_plan.mjs, which dialtone-migrate
  // and dialtone-merge-migrate share. Most values exist on both scales.
  scale: 'gap',
  description:
    'Migrates DtStack and DtDescriptionList gap prop values from old size stops to new spacing stops.\n' +
    '- Changes nothing without --from-9: only use it on an app from Dialtone 9.191 or earlier, not yet converted.\n' +
    '- Replaces gap="400" with gap="100" (8px) and :gap="\'400\'" with :gap="\'100\'".\n' +
    '- Also handles d-stack--gap-*, d-stack--{sm,md,lg,xl}-gap-* and d-description-list--gap-* classes.\n' +
    '- gap="50" (0.5px) maps to gap="1" (1px), the closest non-subpixel stop.\n' +
    '- With --from-9, lists every :gap binding holding a number, to check by hand.\n',
  patterns: ['**/*.{vue,html,js,ts,jsx,tsx,md}'],
  expressions: [],
};
