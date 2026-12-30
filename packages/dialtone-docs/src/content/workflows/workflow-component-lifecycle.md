---
type: workflow
category: workflows
keywords: [component-lifecycle, status, ready, beta, planned, deprecated, component-status, frontmatter, vuepress, dialtone-documentation]
ai_summary: How to set component readiness and how Dialtone selects up to nine components for New badges.
last_updated: 2026-12-30
related_packages: [dialtone-vue, dialtone-documentation]
---

# Component Lifecycle

Each component in the Dialtone documentation site has a `status` field in its frontmatter that reflects its implementation maturity. This status is surfaced on the public component status page and used by teams to decide whether a component is safe to adopt.

## Status Values

The `status` field in component markdown frontmatter (`apps/dialtone-documentation/docs/components/*.md`) accepts four values. Any other value fails the docs build.

| Value | Meaning |
|-------|---------|
| `ready` | Stable and recommended for production use. |
| `beta` | Implementation exists but the API may still change. Shows a "Beta" badge. A `beta` page is left out of CLI/MCP lookup and examples until it's promoted. |
| `planned` | Not yet implemented. Appears in the status table to signal intent. |
| `deprecated` | No longer recommended. The page stays published but is left off the Components overview. |

### Rules the docs build enforces

The docs build checks component page frontmatter (`apps/dialtone-documentation/scripts/lint-frontmatter.mjs`) and fails on:

- a missing `status` or `description` on a component page
- a `status` outside the four values above on any page or navigation item
- an invalid entry in `docs/_data/new-items.json`
- a component page `description` longer than 90 characters. `apps/dialtone-documentation/.github/CONTRIBUTING.md` (Component page descriptions) says how to write one.

A PR that adds a component page must use `ready` with a non-withdrawn entry in `new-items.json` or `beta` without one. When the owner promotes a `beta` component to `ready`, add an entry dated by the release that makes it ready; the lint requires it. Branch-sync PRs from a long-lived branch in this repository (`staging`, `next`, `alpha`, `beta`, `production`) skip both checks.

## Where Status Is Set

Each component has a markdown file in `apps/dialtone-documentation/docs/components/`. The frontmatter controls status:

```yaml
---
title: Button
description: Buttons are interactive UI elements...
status: ready
thumb: true
image: assets/images/components/button.png
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-button--default
figma_url: https://www.figma.com/design/...
---
```

The fields that together determine full component readiness:

- `status` — CSS readiness: `ready`, `beta`, `planned`, or `deprecated`
- `storybook` — Vue readiness: a valid URL means Vue is ready; the string `"planned"` means Vue is planned; absent means N/A
- `figma_url` or `figma` — Figma readiness: a URL means ready; absent or `"planned"` means planned or N/A

## Component Status Page

The `/components/status/` page in the documentation site displays a table of all components with their status across three platforms: CSS, Vue, and Figma.

The table is rendered by `ComponentHealthStatusTable.vue` using color-coded icons:

| Icon | Color | Meaning |
|------|-------|---------|
| Check circle | Green (`d-fc-positive`) | Ready |
| Tools | Orange (`d-fc-warning`) | In progress (a `wip` value) |
| Box select | Red (`d-fc-critical`) | Planned |
| Box | Gray (`d-fc-muted`) | N/A |

The CSS column comes from `status`: `planned` shows Planned, `wip` shows In progress, and any other value, including `beta` and `deprecated`, shows Ready. Components with a New badge still show Ready. The Vue and Figma columns come from `storybook` and `figma_url`/`figma`.

The status page is populated automatically from the frontmatter of all component markdown files during the VuePress build. No manual data entry is needed — updating the frontmatter is enough.

## Navigation: `planned: true`

In `apps/dialtone-documentation/docs/_data/site-nav.json`, some navigation entries have `"planned": true`:

```json
{
  "text": "Design Principles",
  "link": "/guides/design-principles/",
  "planned": true
}
```

This marks a **navigation item** (not a component) as not yet available. It is different from the component `status` field. The VuePress theme uses this flag to render the navigation entry in a disabled or visually distinct state in the sidebar.

## Lifecycle Stages in Practice

There is no formally documented promotion ceremony, but the implicit workflow is:

**Planned → Beta or Ready**

1. Component is scaffolded with the Yeoman generator (`pnpm exec yo dialtone`)
2. Initial Vue implementation and Storybook story added
3. CSS classes added to `dialtone-css`
4. Add the Storybook URL and use `status: beta` while the API settles, or `status: ready` with an entry in `new-items.json` for a stable component.
5. PR merged to `staging`

**Beta → Ready**

1. Vue component API is stabilized (no more breaking prop changes expected)
2. Full Storybook coverage exists (default + variants stories)
3. Component documentation page is complete in VuePress
4. `figma_url` is populated
5. Accessibility tests pass
6. Set `status: ready` and add the release entry to `new-items.json`.
7. PR merged to `staging`

The transition to `ready` signals to consuming teams that the component API is stable and the component is safe to use in production.

## Current Counts

This page doesn't keep counts, because they go stale with every promotion. To count them, tally the `status:` values in `apps/dialtone-documentation/docs/components/*.md`. The component status page at `dialtone.dialpad.com/components/status/` can't give them: its CSS column shows Ready for every status except `planned`.

## The "New" Badge

Component pages and guides can get New. A guide entry uses its path (`/guides/agent-setup/`), needs `status: ready`, takes none of the nine component places and stays out of the Newest components grid. A guide's badge doesn't retire by itself: set `"withdrawn": true` to remove it. For a component, keep `status: ready` and add an entry to `apps/dialtone-documentation/docs/_data/new-items.json` using the first release date, including prereleases. If it hasn't shipped yet, use the merge date and correct it to the release tag date once the release lands.

```json
{ "page": "/components/slider.html", "date": "2026-10-27" }
```

Keep one entry per page, newest first. Insert a same-day addition above the others for that date. The first nine component entries supply the Newest components grid and their badges in headers, the sidebar and overview cards. Older component entries retire automatically, with no time limit or manual edits.

Don't delete entries. Before deprecating or removing any component with an entry, set `"withdrawn": true` to hide it without promoting an older component. If you rename it, update `page` in its entry. Leave beta pages off the list.
