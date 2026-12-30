# Dialtone Documentation Site Contributing

## VuePress

[VuePress](https://v2.vuepress.vuejs.org/) Vue-powered static site generator, is used as a static site generator for our documentation site.
VuePress's root folder is within the folder `docs` in the Dialtone repository.
Here are some short descriptions of the folders within `docs` and what they are responsible for:

- `docs/.vuepress`: This is where all VuePress-specific files are placed.
  - `baseComponents`: These are components that might be reused across the documentation site.
  - `exampleComponents`: These are example components to be used in the `docs/components` section.
  - `public`: Contains public assets like images.
  - `styles`: Contains VuePress specific styling files.
    - `palette.scss`: This file should be used to override VuePress specific values like breakpoints and to unset undesired margins, paddings, etc... It has higher priority than any other styling file.
  - `theme`: Contains customized dialtone vuepress theme configurations, layouts and components.
    - `components`:  Contains Theme specific components like Navbar, Sidebar, etc.
    - `layouts`: Contains Theme specific [Layouts](https://vuepress.github.io/reference/theme-api.html#layouts).
  - `views`: Contains complex views that couldn't be created with Markdown only.
  - `client.js`: Contains VuePress [client configuration](https://vuepress.github.io/advanced/cookbook/usage-of-client-config.html).
  - `config.ts`: Contains VuePress [global configuration](https://vuepress.github.io/reference/config.html).
- `docs/_data`: Contains json files with data to populate tables, examples and the sidebar items.
- `doc/about`: Contains templates for the "About" section of the website. (About dialtone, Contributing).
- `docs/assets`: Contains doc site specific LESS/CSS and Fonts **Note:** the css and fonts folders within `docs/assets` are output by the Dialtone build and any manual changes will be overwritten.
  - `less/overrides.less`: This file should be used to override styling on documentation site, if you need to unset specific value, please add it to `docs/.vuepress/styles/palette.scss`.
  - `less/hljs-dialpad.less`: Contains code blocks styling rules.
- `docs/components`: Contains templates for the "Components" section of the website. (Form inputs, Avatar, Banner etc).
- `docs/design`: Contains templates for the "Design" section of the website. (Colors, Icons, etc).
- `docs/getting-started`: Contains templates for the "Getting started" section of the website. (Installation, Usage).
- `docs/utilities`: Contains templates for the "Utilities" section of the website. (Utility classes).

Use current spacing and sizing utilities in documentation prose, examples, and the site's responsive configuration. Run `node .agents/evals/deprecated-names.mjs --docs` from the repository root to check for deprecated pixel utilities and selector patterns. Migration guides, What's New posts, and test fixtures are excluded.

We use markdown frontmatter to add metadata to the pages, and we have several functions to extract such data and manipulate it.
Here's an overview of important properties and the values they need/can have:

- title `(required)`: Used as the page title, and also as the component name for [Components overview page].
- shortTitle `(optional)`: This property is used to fix linking issues on [Components overview page] when the title is different from the component name.
- description `(required on component pages)`: Used as the page subtitle and in the page metadata. For component pages, follow [Component page descriptions](#component-page-descriptions).
- status `(required on component pages)` sets CSS readiness on the [Components status page]. Pages and navigation accept `ready`, `planned`, `deprecated` or `beta`. The site derives New for components and guides listed in `new-items.json`.
  - Start a stable component at `status: ready`. Add an entry like `{ "page": "/components/slider.html", "date": "2026-10-27" }` to [new-items.json](../docs/_data/new-items.json). Use the first release date, including prereleases. If it hasn't shipped yet, use the merge date and correct it to the release tag date once the release lands. Insert newest first, above earlier entries for the same day. An optional `label` overrides the Combinator name or page title.
  - The first nine component entries get New badges and appear on the [Components overview page]. Older component entries retire automatically. A guide can have an entry too, such as `/guides/agent-setup/`; it needs `status: ready`, takes none of the nine places and keeps its badge until you withdraw it. Before deprecating or removing any component with an entry, set `"withdrawn": true` to hide it without promoting an older component. If you rename it, update `page` in its entry.
  - In `vuepress dev`, restart after editing `new-items.json` or the components index.
  - While the API settles, use `beta` without an entry in `new-items.json`. Beta pages stay out of CLI/MCP lookup and examples. An example with an explicit ID fails the lookup build unless it has an authored exclusion. When the owner promotes a `beta` component to `ready`, add an entry dated by the release that makes it ready; the lint requires it.
  - If a page appears on the [Components status page] without a `status`, its CSS status is "N/A".
- thumb `(optional)`: Boolean to define if the component in [Components overview page] will have a thumbnail
  - Thumbnails are **auto-generated** from each component's default rendering. Run `pnpm nx run dialtone-documentation:thumbs` to regenerate; output lands at `apps/dialtone-documentation/docs/.vuepress/public/assets/images/components/<slug>-{light,dark}.png` (e.g. `button-group-light.png`).
  - If the default rendering doesn't read well as a thumbnail (overlay components, layout primitives, etc.), author an override `.vue` file at `apps/dialtone-documentation/thumbs/<slug>.vue` — see [`apps/dialtone-documentation/thumbs/README.md`](../thumbs/README.md) for the override-authoring guide and `?gallery` preview URL.
- storybook `(optional)`: It can be a storybook URL or a status.
  - Status options available: `['wip', 'planned', null]`
  if storybook is not defined, the component will have a "N/A" Vue status on [Components status page].
- figma `(optional)`: It can be a figma URL or a status.
  - Status options available: `['wip', 'planned', null]`
  if figma is not defined, the component will have a "N/A" Figma status on [Components status page].
- no_preview `(optional)`: If defined, the page will have no preview section at the top.

### Component page descriptions

This is the canonical rule for the `description` frontmatter of component pages. It applies only to that field: `ai_summary` in the AI docs and Storybook MDX descriptions keep their own rules.

Write one short, consumer-facing statement of the component's role and primary purpose, preferably as "[kind of UI] for [primary task]."

- Example: `Control for selecting a value or range along a scale.`
- Describe the user's task, not the internal data representation. Do not imply numeric-only presentation or value types the component does not accept.
- Use sentence case and end with a period.
- Omit the component name (the page title already shows it), gesture instructions, usage recommendations, API details, and promotional language.
- Add a brief qualifier only when it distinguishes similar components, and keep it when shortening. For example, Prose is "Typography for rendered native HTML…" and Text is "Semantic typography for individual text elements authored in Vue."
- Put gestures, precision advice, and other guidance in the page's Usage section.

**Length.** Aim for 6-12 words, roughly 40-80 characters. Keep it to 90 characters or fewer; the docs build enforces this on component pages.

[Components overview page]: https://dialtone.dialpad.com/components/
[Components status page]: https://dialtone.dialpad.com/components/status/
