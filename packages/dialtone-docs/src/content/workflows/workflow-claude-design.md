---
type: workflow
category: workflows
keywords: [claude-design, design-system, generator, tokens, dialtone-css, component-cards, role-check, scrub]
ai_summary: How the Claude Design system is generated from this repo, how to run and check it, and the scrub check that keeps private details out.
last_updated: 2026-12-14
related_packages: [dialtone-claude-design, dialtone-tokens, dialtone-css, dialtone-vue, dialtone-icons, combinator]
---

# Claude Design Workflow

The **Dialtone Product Design System** is a Claude Design system built from Dialtone: what an agent needs to draw product UI with Dialtone's own tokens, CSS and components. **Code is the source of truth**: the system is regenerated from this repo, so an edit made on its Claude Design page is overwritten by the next build.

The generator is `packages/dialtone-claude-design`, a private workspace package that's never published to npm. Its README (`packages/dialtone-claude-design/README.md`) has the details for changing it.

## What it builds

It doesn't build Dialtone. It takes what a release published, plus the repo at that release's commit, with nothing hand-copied:

| Part | Source |
|------|--------|
| `tokens.json`, the editor's pickers | The published `@dialpad/dialtone`'s token CSS, Light and Dark, with descriptions and deprecations from `packages/dialtone-tokens/tokens/` |
| `components/bundle.css` | Every token per theme, one class per text style, and the published no-layers dialtone.css |
| A card and a README per component | The docs pages' `vue demo` examples and the Combinator's presets, rendered in a headless browser with the published `@dialpad/dialtone`; API tables, class maps and grids from the Combinator's own code |
| `components/bundle.js` | The icons of the published `@dialpad/dialtone-icons`, through one React component |
| `README.md` | The overview Claude reads every time: usage rules quoted from the use-dialtone skill and the color docs, at the same commit, and an index of the section files |
| Section files (`charts.md`, `component-tokens.md`, `components.md`, `compose.md`, `frames.md`, `utilities.md`) | The reference parts, read when a design needs them: chart palettes, each component's tokens from its stylesheet, the component index, two hand-written guides from the package's `templates/`, and placing open layers in a screen |

## Running it

```bash
pnpm nx run dialtone-claude-design:check
```

`check` generates the system into `packages/dialtone-claude-design/out/`, then runs every check headless: sampled token values against the source JSON, every card loading in both themes, an accessibility pass on each card (names, ids, focus, contrast, nested themes), the role check on the cards and its fixtures, the scrub, and a coverage floor. Any failure exits non-zero. `generate` stops after generating.

The generator reads its sources through git at `HEAD` and fetches the published `@dialpad/dialtone` at `HEAD`'s version from npm, with the `@dialpad/dialtone-icons` and `@dialpad/dialtone-emojis` versions it pins, each checked against the registry's integrity, so the same commit always gives the same files. At a release tag those are the packages the release shipped.

## Keeping private details out

The system belongs to a private Claude Design account, but everything here is public. The package's scrub check (`scrub.mjs`) refuses local paths, `claude.ai` links, artifact and account identifiers, email addresses, private hosts and credentials in the package, this page and anything the build emits. Email addresses in docs examples' sample data become `name@example.com` in the generated system. It runs:

- at commit, through lint-staged, on staged files in those paths;
- in CI, through the package's tests;
- on every build, as part of `check`.

A finding names the file, line and kind of detail, never the matched text.

## When a Dialtone change breaks it

The build fails rather than shipping a system that's wrong: a renamed docs heading, a token family over Claude Design's caps, a card that breaks a role rule, a layered component whose open frame no longer opens. The package README's "If it breaks" section maps each message to the file to change.
