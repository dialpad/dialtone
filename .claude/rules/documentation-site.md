---
paths:
  - "apps/dialtone-documentation/**"
---

# Documentation Site Rules

## Structure

VuePress 2 site at `apps/dialtone-documentation/docs/`. Pages organized under `components/`, `utilities/`, `tokens/`, `design/`.

## Sidebar Navigation

`docs/_data/site-nav.json` (~784 lines). Path-keyed objects (`"/components/"`, `"/utilities/"`, etc.) with `text`/`children`/`link` keys. Page links use `.html` suffix (e.g., `/components/avatar.html`); index pages use trailing slash (e.g., `/components/`). Items alphabetically ordered within groups. `"planned": true` marks upcoming items.

## Required Frontmatter

Every page needs a `title`. Component pages (`docs/components/<name>.md` or `docs/components/<name>/index.md`) also need a `description` and a `status`. Optional: `thumb`, `image`, `storybook`, `figma_url`.

`status`, on any page or `site-nav.json` item, is one of:

- `ready`: shipped and stable.
- `planned`: not built yet.
- `deprecated`: still available, being replaced.
- `new`: recently shipped; renders a "New" badge (see `docs/.vuepress/theme/constants/statusBadges.js`). Move it to `ready` once it's no longer newsworthy.
- `beta`: renders a "Beta" badge, and **keeps the page out of CLI/MCP lookup and examples** until it's promoted. An example with an explicit ID on a `beta` page fails the lookup build unless it has an authored exclusion.

A new component page starts at `new`. Use `beta` only on purpose, while the API settles; the component owner moves it off `beta` in the PR that declares the API stable.

A component page's `description` is 90 characters or fewer, as the component card shows it.

The docs build checks `status` and the component page fields (`dialtone-documentation:lint-frontmatter`), and the docs CI workflow checks that a component page a PR adds starts at `new` or `beta`.

For a component page’s `description`, follow the [component page description guideline](../../apps/dialtone-documentation/.github/CONTRIBUTING.md#component-page-descriptions).

## Global Components

Components registered in `docs/.vuepress/client.js` are available in all markdown pages without imports. Check that file for the current list.

## Build & Verify

- Build: `pnpm nx run dialtone-documentation:build`
- Lint: `pnpm nx run dialtone-documentation:lint`
- After adding a page, add its sidebar entry in `site-nav.json` in correct alphabetical position

## Curated discovery keywords

For documentation examples, read the [shared source-example authoring and maintenance contract](../../.agents/resources/documentation-examples.md). Preserve stable IDs, source-derived setup, representation-specific validation and explicit remaining coverage.

Use page frontmatter `keywords` as the maintained source for alternate names or interaction phrases. Add a nonempty string array only when likely searches are not already covered; do not copy synonyms into component descriptions, export aliases, or agent API inventories. The site search and CLI/MCP discovery reuse these terms. CLI/MCP also recognize complete keyword phrases inside longer requests. Regular plural discovery does not require repeated keywords. Generic filler is not contextual evidence, and separate entries do not form a new phrase. Prefer distinctive, useful concepts; avoid uninformative generic words or another component's name when that would mislead. Related concepts can remain when they help distinguish legitimate choices.

A public component page needs its normal exported identity and a live `<component-vue-api component-name="..." />` association. Keywords apply to the page's documented API components, including separately documented parts; companion-only imports do not inherit them. CSS patterns and directives must use their real identifiers and must not imply a nonexistent Vue component. Update associations when renaming, splitting, or removing components.

Run `pnpm nx run-many -t build -p dialtone-cli dialtone-mcp-server` to regenerate public docs, page associations and bundled lookup data. For a meaningful new synonym, record a representative `dialtone search "<term>" --bundled` and `dialtone docs "<term>" --bundled` against the rebuilt candidate, checking the leading supported subjects and any legitimate ambiguity. Selected API lookup still needs a canonical component name.

Documentation keywords are bundled latest references. Joining them to installed component data does not establish installed API compatibility or add absent components. Docs-only keyword edits are eligible for CLI/MCP releases through the existing release process, but can reach the site before package publication. Verify publication, update the installed tools and restart MCP; a source merge or local build does not publish keywords.
