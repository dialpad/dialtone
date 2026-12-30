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
- `beta`: renders a "Beta" badge, and **keeps the page out of CLI/MCP lookup and examples** until it's promoted. An example with an explicit ID on a `beta` page fails the lookup build unless it has an authored exclusion.

Start a component page at `status: ready` and add an entry to `apps/dialtone-documentation/docs/_data/new-items.json`: `{ "page": "/components/slider.html", "date": "2026-10-27" }`. `page` is always `/components/<name>.html`, including for `<name>/index.md` pages. `date` is the first release date, prereleases included. If it hasn't shipped yet, use the merge date and correct it to the release tag date once the release lands. Insert the entry at the top; the list is newest first. An optional `"label"` overrides the card name. While the API settles, use `beta` and add no entry. When the owner promotes a `beta` component to `ready`, add an entry dated by the release that makes it ready; the lint requires it.

Only the first nine component entries get New, and their badges retire automatically. A guide can have an entry too (`"page": "/guides/<name>/"`, with `status: ready` in its frontmatter); it takes none of the nine places, stays out of the Newest components grid and keeps its badge until you set `"withdrawn": true`. Before deprecating or removing any component with an entry, set `"withdrawn": true` to hide it without promoting an older component. When renaming any component with an entry, update `page` in that entry. Never author `status: new` on pages or nav items.

A component page's `description` is 90 characters or fewer, as the component card shows it.

`dialtone-documentation:lint-frontmatter` checks page fields, nav statuses and the full list. PR checks also enforce the starting status for added components and list membership for additions and promotions.

For a component page’s `description`, follow the [component page description guideline](../../apps/dialtone-documentation/.github/CONTRIBUTING.md#component-page-descriptions).

## Links and Images

- In Markdown, link to another page's source file with `.md` (for example `modal.md`); VuePress rewrites it. For a page that is an `index.md`, link to its directory path.
- An inline image beside text that already says what it shows takes `alt=""`, unless it's the only content of a link or button, which then needs a name.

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
