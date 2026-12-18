# Storybook Rules

Apply to `packages/dialtone-vue/components/**/*.stories.js`, `*.story.vue`, and `*.mdx`.

## Story Coverage

- Include default usage and meaningful variants for public props, slots, and states.
- Use interactive controls for props where practical.
- Keep examples realistic and public-safe.

## Layout

- Lay out stories, docs examples and Combinator presets with DtBox (sizing and surfaces, such as `inline-size` and `max-inline-size`), DtStack (direction and gap) and DtText (text).
- Don't use layout, spacing or size utilities (`d-d-flex`, `d-g-*`, `d-w-*`, `d-wmn-*`, `d-wmx-*`, `d-h-*`, `d-hmx-*` and their legacy pixel-named forms), or story CSS, where a primitive prop expresses it. A utility class that is the subject of the example stays. A grid, or a width a story control sets freely, can stay as a utility or inline style: DtStack has no grid, and DtBox sizes take fixed stops only (layout tokens and percentages such as `50p`), so prefer `inline-size="50p"` to a width utility.

## Docs Pages

- MDX docs should explain usage, variants, accessibility notes, and API examples when the component API changes.
- Keep manually authored design guidance intact when updating existing docs.

## Anti-Patterns

- Do not add placeholder stories.
- Do not document behavior that does not exist in the source component.
- Do not rely on private Dialpad context in examples.

## Opt-in visual pilot

The isolated harness in `tools/visual-tests/README.md` runs alongside Percy.
Keep existing `parameters.percy.args`, inherited parameters and skip decisions
during the pilot. New or removed stories need an explicit inventory decision;
`pending` is visible migration work, not screenshot coverage. Pre-merge public
and fork PRs keep the existing checks; maintainers run the private pilot only on
trusted, merged code. Do not replace the existing visual target, required checks
or credentials as part of pilot authoring.
