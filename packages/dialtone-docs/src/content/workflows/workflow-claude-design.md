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

From one commit, with nothing hand-copied:

| Part | Source |
|------|--------|
| `tokens.json`, the editor's pickers | `packages/dialtone-tokens/tokens/`, built with Dialtone's own Style Dictionary config, Light and Dark |
| `components/bundle.css` | Every token per theme, one class per text style, and dialtone-css built like its no-layers build |
| A card and a README per component | The docs pages' `vue demo` examples and the Combinator's presets, rendered in a headless browser with this workspace's `@dialpad/dialtone` build; API tables, class maps and grids from the Combinator's own code |
| `components/bundle.js` | The icons of `@dialpad/dialtone-icons`, through one React component |
| `README.md` | Usage rules quoted from the use-dialtone skill, the color docs and each component's stylesheet, at the same commit |

## Running it

```bash
pnpm nx run dialtone-claude-design:check
```

`check` runs `dialtone:build`, generates the system into `packages/dialtone-claude-design/out/`, then runs every check headless: sampled token values against the source JSON, every card loading in both themes, an accessibility pass on each card (names, ids, focus, contrast, nested themes), and the role check on the cards and its fixtures. Any failure exits non-zero. `generate` stops after the build.

The generator reads its sources through git at `HEAD` and renders with the build of the same commit, so the same commit always gives the same files. It refuses to run while the sources Dialtone's build reads have uncommitted changes. To build another commit, check it out.

## Keeping private details out

The system belongs to a private Claude Design account, but everything here is public. The package's scrub check (`scrub.mjs`) refuses local paths, `claude.ai` links, artifact and account identifiers, email addresses, private hosts and credentials in the package, this page and anything the build emits. Email addresses in docs examples' sample data become `name@example.com` in the generated system. It runs:

- at commit, through lint-staged, on staged files in those paths;
- before push, through `.husky/pre-push`, on outgoing commits that touch those paths (every other push passes straight through);
- in CI, through the package's tests;
- on every build, as part of `check`.

A finding names the file, line and kind of detail, never the matched text.

## When a Dialtone change breaks it

The build fails rather than shipping a system that's wrong: a renamed docs heading, a token family over Claude Design's caps, a card that breaks a role rule, a layered component whose open frame no longer opens. The package README's "If it breaks" section maps each message to the file to change.
