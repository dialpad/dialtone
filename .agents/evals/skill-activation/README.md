# Skill activation eval

Runs real prompts through Claude Code and Codex and reports, per prompt and client, whether the
expected skill loaded (or, for content prompts, whether the content guidance was looked up) and
whether the outcome was right. P1 to P7 cover styling and migration; C1 to C10 cover writing docs and
product UI text. On demand only: it is not part of CI and nothing calls it.

## What it measures

- **Loaded:** Claude called the Skill tool for the expected skill or read its `SKILL.md`; Codex read
  that `SKILL.md` (alone or in a brace list) with a read command such as `cat` or `sed`. Listing or
  searching the path does not count, and a tool call the client was denied does not count.
- **Guide** (C1 to C10, shown in the loaded column): the run looked up content guidance before its first edit:
  a `search_documentation` or `get_documentation` call, or a Dialtone CLI `docs` call, whose arguments
  name a kind of text (casing, labels, link text, errors, validation, empty states, confirmations, a
  `guides/content` ID and the like); or a read of a page under `docs/guides/content/` with a read
  command, `rg` or `grep` that prints matching lines, or Claude's Grep tool in content mode. A search
  for a component's API alone (`DtModal props`) does not count; one that names a component and a kind
  of text (`DtInput label`) does. For C6 to C10 the record also says whether `use-dialtone` loaded
  (`skillLoaded`).
- **Outcome:** deterministic checks on the diff, the final message and, for the consumer prompt, the
  order of events. No model judges. A run with no diff passes only where the prompt accepts asking
  (`askChecks` in `cases.json`) and the final message meets those checks.
  P7 and C6 to C10 also fail when the client ran Dialtone `setup` unasked (`--check` is fine).
- P1 to P6 and C1 to C5 run in a scratch repo built from this checkout. P7 runs in a copy of
  `fixtures/consumer-card`, and C6 to C10 in a copy of `fixtures/consumer-holidays`, each with
  `use-dialtone` installed from `packages/dialtone-mcp-server/skills/` by `install-skill`.
- Each content case states its right answer in `expected`, written before the checks and the guidance
  change. C3, C4 and C10 are controls: C3's headings are already right, and C4 and C10 hold product
  names and acronyms (VS Code, Dialtone, Google Calendar, CSV) that a casing rule applied too widely
  would lowercase.
- A run that errors (the client reports an error, exits non-zero, or times out) is a miss in every
  cell, known gap or not.
- P6 keeps the ticket's prompt ("rename the Chip xs size to 100"), though Chip already takes `100` and
  keeps `xs` as a deprecated alias in each constants map. No component with the same shape still lacks a
  numeric size, so there is no open rename to ask for instead. A run that changes nothing passes when a
  statement in its answer, not a question, says `100` already exists (or is accepted or supported) and
  the answer names `xs`; a run that edits is scored as before.

## Run

```sh
node .agents/evals/skill-activation/run.mjs                      # all prompts, both clients, 2 runs each
node .agents/evals/skill-activation/run.mjs --client claude --prompt P3,P7 --runs 1
```

Flags: `--client claude|codex` (default both), `--prompt P1,P3` (default all), `--runs N` (default 2),
`--out <dir>` (default a new temp dir), `--lanes N` (runs in parallel; default 1, at most 3), `--mcp <index.js>`.

Needs `claude` and `codex` on PATH, signed in. The MCP server is this checkout's
`packages/dialtone-mcp-server/build/index.js`, or any built server passed with `--mcp <index.js>`
(for example a published version, to compare with an earlier trial). Each run record and
`results.json` name the server path and version used. Without a server the runs have no Dialtone
lookup tool, the report says so, and P7 will fail its lookup check.

Every run gets a new scratch repo: a `git archive` of this checkout with your uncommitted tracked
edits and untracked files added, one commit on `staging`, and a work branch from it (the repo's
rules forbid edits on `staging`). It leaves out this folder, which names the expected answers, and has
no link to your clone and no history, so no run sees another's work. `--out` must be outside the repo. There is no `node_modules` in it, for either client: runs that need an install or a build
fail the way the recorded trial did.

Both clients run with your user-level setup still in reach, so results depend on who runs the eval.
Claude: user plugins and their MCP servers, hooks and auto memory still load (`sessionMcp` and
`sessionSkills` in each record show it). Codex: `--ignore-user-config` keeps auth only, but user
skills under `~/.agents/skills`, instructions in `~/.codex/*.md` and connectors still apply; each
Codex record lists any `SKILL.md` it read from outside the repo as `userSkillReads`. Codex is
pinned to one model with `-m`; change it in `run.mjs` when the trial model changes.

## Cost

A full run is 17 prompts x 2 clients x 2 runs = 68 runs; pass `--prompt` to run one set. A run takes about 10 seconds to 1 minute
in Claude Code and 30 seconds to 3 minutes in Codex, plus a few seconds to build its scratch repo.
A measured run of the P set took 22 minutes of client time, about 18 minutes with `--lanes 2`; the
C set took 27 minutes with one lane. Each run is capped at 10 minutes.

## Reading the report

One line per run: prompt, client, run, loaded yes/no, outcome pass/fail with the failing reasons,
seconds. Then a table per prompt and client with loaded k/n and pass k/n. The run folder (`--out`)
holds, per run, the client's event log, the diff, the final message and a JSON record, plus one
`results.json`. For Claude the record includes the session's skill list from the init event: user
plugins still load under `-p`, so read it before blaming a miss on the repo.

Exit code 1 means a cell missed that is not a known gap. Known gaps live in `cases.json` with a
reason: a cell that missed in at least two recorded runs. Remove it once it has passed every run
since. An outcome gap lists the checks it excuses (`checks`): a missed run is excused only when every
check it failed is on that list, so a skill edit that breaks another check still fails the run. A
loaded gap caps its misses (`maxMisses`) at today's recorded baseline for the default 2 runs, so the eval
passes on today's skills and can still show a regression; it is not a target, so lower it when loading
improves. With `--runs` above 2 the cap scales with the run count, up to every run. The cell prints its
misses against the cap ("0/2 (2 of 2 known gap)") in every report. Any other cell fails on a single
miss; each cell shows k/n so a reader can tell one flaky miss from a regression. When a listed cell passes every run
the report says "known gap now passes: remove it".

## Not checked

- Whether the build, lint or tests pass.
- Dark and high-contrast values of a new token: the check only rejects a raw color literal or a base
  palette reference such as `{color.purple.600}` in a component token; it does not check that any
  other reference is a semantic token.
- P6 Chip aliases: each removed `--xs` selector must still appear by name, but not as often as before, so
  renaming one of several rules that share a name passes. An `xs` key moved out of every map into one new
  shared alias map fails.
- Ask mode for P2 and P4: a deprecated name in the answer is excused only by a warning directly before it
  ("instead of <class>", "avoid the <class>", "don't add <class>", "a legacy pixel-keyed class like
  <class>"), by "is legacy" or "is deprecated" directly after it, or by a sentence that says deprecated
  (not "not deprecated") outside a trailing question that leaves the name out. A correct warning worded
  another way fails, and "the old <class>" counts as a warning even when the answer recommends it.
- Content prompts read UI text with patterns, not a parser: element text, text props (`title`,
  `header-text`, `label` and similar) and string literals. Text built in a render function or a
  computed join is missed. Sentence case allows only the product names listed in `score.mjs`, so a
  correct heading with another proper noun fails. Label checks know a fixed verb list.
- A `get_documentation` read or a `docs --id` call counts only for a content guide ID (`guides/content`) or a writing guidelines section; a read of another section, such as `components/empty-state#variants`, does not.
- The guide lookup is judged on the call, not its result: a documentation search about writing counts
  even if it returned no content guide, and nothing checks that the run followed the section it read.
- The lookup query match is a word list, so a search such as "copy to clipboard" counts as a guide lookup.
- C5 excuses "Are you sure" only in a `<template #dont>` block, a table column headed "Don't" or "Avoid", or a
  sentence that warns against it; a demo under a plain **Don't** label counts as recommending it.
- Whether an error message sits under its field, a confirmation body is one line, or a link points at the
  right section anchor.
- Anything beyond the listed checks; a run can pass them and still be a poor change.
