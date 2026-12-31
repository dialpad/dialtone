---
type: workflow
category: workflows
keywords: [figma, figma-sync, sync-scripts, design-tokens, figma-variables, style-dictionary, figma-api, personal-access-token, tokens-studio]
ai_summary: How Dialtone tokens reach Figma variables — the resolver, the scope policy, the CSS check, how to run it locally, and how CI triggers it.
last_updated: 2026-12-29
related_packages: [dialtone-tokens]
---

# Figma Sync Workflow

Design tokens are written from the repo into a Figma variables collection. **Code is the source of truth**: the tokens in `packages/dialtone-tokens/tokens/` decide what Figma contains, not the other way round.

## Where Tokens Studio fits

`tokens/` is in Tokens Studio format, and the plugin's own bookkeeping lives there: `$themes.json`, `$metadata.json`, `{reference}` values, and `$extensions["studio.tokens"]` modifiers. **The plugin still works for authoring and nothing here changes that.**

What this replaces is only the plugin's *push to Figma variables*. Tokens Studio flattens references past a couple of hops, which is why so many semantic variables in Figma today hold a hard-coded value instead of a link. `sync:variables` keeps the reference at any depth.

The directory that was removed, `figma_tokens/`, was never a plugin sync target. It had no `$themes.json`, and it was the output of `sync_figma_to_tokens.ts`.

## Editing or adding a token

`tokens/` is JSON, so editing it by hand is a normal path and needs no plugin. Use whatever you use for the rest of the repo.

The Tokens Studio plugin is an alternative for the same job, and it earns its place in one specific case: adding a whole new **set** or **theme** means updating `tokens/$metadata.json` (which holds `tokenSetOrder`, and decides precedence) and `tokens/$themes.json` (which says which sets each theme uses, and whether each is emitted or reference-only). The plugin maintains both. Adding a token to a set that already exists touches neither, so a plain edit is fine.

Either way the change lands as a pull request and gets reviewed like anything else.

### Getting it into Figma

CI does it. Open the pull request, and if you want to see the change in Figma before it merges, comment `/sync-tokens` on it: that syncs to a separate preview file. Merging to `staging` syncs the main file. See [CI, in detail](#ci-in-detail).

The local commands are for debugging, or for writing to a scratch file with `--file-key`:

```bash
cd packages/dialtone-tokens
pnpm sync:variables

# Always run, not gated on which files changed — a material override can go
# stale from a PARENT token changing, without tokens/base/material/* itself
# being touched. The sync is idempotent, so this costs an extra diff, never
# a wrong write.
pnpm sync:materials
```

The sync resolves the token sets itself, so it does not need `dialtone-tokens:build` first. Both checks do, since they read the built CSS. `sync:variables:check` compares every resolved value against it and needs no Figma access, which makes it the quickest way to tell a resolution problem apart from a Figma one. `sync:materials:check` also reads the file to verify what a frame pinned to a material actually sees, so it needs the same credentials as the sync.

`sync:materials` writes the five material collections, which extend the main one. It reads the main collection to find the variables it overrides, so run it after `sync:variables`, never before.

`sync:variables` writes one parent collection, "Dialtone 2026", to the file in `FILE_KEY`. It keeps each token's `hiddenFromPublishing` flag, so tokens meant for internal use stay out of the published library. `sync:materials` reads that parent and writes the five material collections that extend it ("Dialtone 2026 / Steel", and so on). When `COLLECTION_NAME` is set, as in the preview file, it replaces the base name. `--file-key` points either script at another file, such as a scratch file. `sync:materials:check` verifies the file; `sync:variables:check` only compares the resolved values with the built CSS and never reads Figma, so it says nothing about the published collection.

### Matching blur across Figma and CSS

For Layer blur and Background blur, use the same token stop in Figma and CSS. For example, bind `blur/50` in Figma and use `--dt-blur-50` in CSS. The sync doubles the source radius so that a Figma value of 8 visually matches a CSS blur of 4 px at the reference font size.

For shadows, bind the Blur field to a `shadow/*` variable such as `shadow/small/1/blur` to keep the source radius. A `blur/*` variable would apply the doubled value even on a shadow.

`sync:variables:check` compares resolved values with CSS before this conversion. To verify the exported radius locally, run `pnpm exec vitest run sync-scripts/build_variables.test.ts` from `packages/dialtone-tokens`.

### What stays manual

**Publishing the library.** Figma's REST API has no endpoint that publishes one. Someone has to click publish before any consuming file sees the change, and again after every update. CI writing variables does not put them in front of anyone on its own.

**Pruning.** Deleting a variable whose token is gone is deliberate rather than automatic, because a rename is indistinguishable from a delete plus an add. See [Renaming a token needs care](#renaming-a-token-needs-care).

## Two things to avoid

**Do not use the plugin to push variables.** Use it to author, then let `sync:variables` write. The plugin's own push flattens references.

**Do not edit variables in Figma.** The sync diffs against the file and overwrites anything that differs from the token source, so a hand-edit lasts until the next run and no longer.

## Renaming a token needs care

The sync matches variables to tokens **by name**. Rename `color.surface.bold` to `color.surface.emphasis` and the sync sees one variable gone and one new, which with pruning on is a delete plus a create. Every Figma binding to the old name breaks, silently.

A rename in code is indistinguishable from a delete plus an add, so treat it as a breaking change: check what would be removed before running a prune, and expect to rebind in Figma.

## The pieces

Everything lives in `packages/dialtone-tokens/sync-scripts/`.

| File | What it does |
|------|--------------|
| `resolve_tokens.ts` | Uses Style Dictionary to resolve each mode from the same token sets as the CSS build. Resolved values match CSS after unit normalization, before the export applies Figma-specific conversions |
| `variable_policy.ts` | Two tables: which tokens are excluded, and which Figma pickers each variable appears in |
| `build_variables.ts` | Converts the resolved tokens into a Figma payload, diffs it against the file, and posts the difference |
| `build_materials.ts` | Writes the five material palettes as collections extending the main one |
| `check_against_css.ts` | Compares every resolved value against the built CSS. Needs no Figma access |
| `check_materials.ts` | Same per material, including what a frame pinned to one actually sees |
| `figma_api.ts` | The REST client. Two calls: read local variables, write variables |

## Flags

| Flag | Effect |
|------|--------|
| `--dry-run` | Report what would change and post nothing |
| `--file-key KEY` | Override `FILE_KEY`, for pointing at a scratch file |
| `--out FILE` | Also write the output to a file, for inspection: the payload for `build_variables.ts`, or each material's desired overrides plus its write and delete records for `build_materials.ts` |
| `--local-snapshot FILE` | Skip the REST read of existing variables and use this JSON dump instead, shaped like the `/variables/local` response. A recovery path for when that endpoint returns a stale or wrong view; build the file from the Plugin API's live state, not from another REST call |

The sync is idempotent. It reads the file first and sends only the difference, so a second run reports nothing to post.

## Credentials

| Variable | Description |
|----------|-------------|
| `PERSONAL_ACCESS_TOKEN` | Figma personal access token. Needs both `file_variables:read` and `file_variables:write`, which are Enterprise-only, and the account needs an Editor seat |
| `FILE_KEY` | From the Figma URL: `figma.com/design/{FILE_KEY}/...` |

Locally, put both in `packages/dialtone-tokens/.env`, which is gitignored and loaded via `dotenv/config`.

In CI they come from a GitHub environment rather than a plain repo secret, which keeps `figma-tokens-sync-main` and `figma-tokens-sync-preview` as two separate credential scopes. Neither environment currently has a required-reviewer rule configured — the actual gate on a pull-request-started run is the `authorize` job's commenter-permission and same-repo checks (see below), not an environment approval.

## CI, in detail

`.github/workflows/sync-variables-to-figma.yml` runs from `staging`, the default branch. `issue_comment` triggers (the `/sync-tokens` comment below) only evaluate the workflow definition on the default branch, so a change to the file on a feature branch has no effect until it merges:

| Trigger | Writes to | Environment |
|---------|-----------|-------------|
| Push to `staging` touching `packages/dialtone-tokens/tokens/**` or `packages/dialtone-tokens/sync-scripts/**` | the main file | `figma-tokens-sync-main` |
| A `/sync-tokens` comment on a pull request | the preview file | `figma-tokens-sync-preview` |

The comment trigger requires write access to the repo, so an outside pull request cannot start a run that holds a Figma token, and the workflow definition is read from the default branch (`staging`) rather than the pull request.

**Preview runs share one Figma file.** The REST API has no endpoint that creates a file, so there is no way to give each pull request its own. Two people syncing different branches will overwrite each other; the run log names the commit that wrote last.

## What does not cross

Not everything in the token source can be a Figma variable.

| Excluded | Why |
|----------|-----|
| Tokens marked `$deprecated` | The source names its own retirements. A new collection should not be seeded with them |
| `space.*` and the `size.*` numeric ladder | Deprecated in favour of `spacing.*` and `layout.*`. `size.radius.*` and `size.border.*` are kept: they are current and have no equivalent on either scale |
| Negative dimensions | Nothing in Figma consumes one |
| Percentages | A Figma variable holds a number, not a percentage |
| Gradients | A Figma `COLOR` variable holds one solid value |
| `avatar.hue`, `.lightness`, `.chroma`, `.anchor` | Inputs to a colour computation, not design properties |
| Shadow composites | Light and dark have different numbers of layers, and a variable needs a value in every mode |

Two more things change on the way across:

- **Font families.** A token holds a CSS stack. Figma needs one resolvable family, so the stack is mapped to the face it renders as on macOS.
- **Colours outside sRGB.** Tokens are authored in OKLCH, which is wider than the sRGB a Figma variable stores. Those values are gamut-mapped by clipping each channel independently — measured against Chromium, that matches what a browser actually paints for an out-of-gamut `oklch()` far more often than reducing chroma while holding lightness and hue does.

## The other direction

`sync_figma_to_tokens.ts` still exists and pulls Figma variables back into the repo. Since code owns tokens, it is **not** authoritative, and running both directions risks whichever ran last winning. Treat it as a migration tool rather than part of the normal workflow.
