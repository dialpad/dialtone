---
title: Set up Dialtone for coding agents
description: One command that adds the Dialtone skill, MCP server, CLI and agent rule to an app for Claude Code and Codex.
status: ready
keywords:
  [
    "agent setup",
    "claude code",
    "codex",
    "mcp server",
    "use-dialtone",
    "coding agent",
  ]
---

One command sets up Dialtone for Claude Code and Codex, so everyone who works in your repository gets the same setup, reading the Dialtone your app has installed.

It adds the [Dialtone MCP server](/guides/mcp-server/), which your assistant uses to look up components and tokens, and the [Dialtone CLI](/guides/cli/), for searching Dialtone from your terminal.

## Ask your assistant

Paste this into Claude Code or Codex, started at the repository root:

```text
Set up Dialtone in this repository: run `npx -y @dialpad/dialtone-mcp-server@latest setup`
at the repository root. If the app is in a subfolder, add `--app <app folder>`.
If your sandbox blocks it, ask me to approve running it outside the sandbox.
```

## Run it

Or run it yourself, at the repository root:

```bash
npx -y @dialpad/dialtone-mcp-server@latest setup
```

In a monorepo, name the app that uses Dialtone:

```bash
npx -y @dialpad/dialtone-mcp-server@latest setup --app apps/web
```

The app must declare `@dialpad/dialtone`, `@dialpad/dialtone-vue` or `@dialpad/dialtone-css`, and use npm, pnpm or Yarn. If `setup` can't write somewhere it needs to, it stops, changes nothing and says where.

## Commit and share

Commit what `setup` wrote. **Committing approves the Dialtone lookups for everyone who trusts the folder.** See [approvals](#approvals).

Then each person installs the app's dependencies, trusts the folder and starts a new session.

## Keep it current

Your assistant offers the next step and waits for your yes.

- In a set-up repository, it says when the setup files are older than the installed server, and when the server is older than your Dialtone.
- In a repository with no setup, it says that setup is missing only if you added the Dialtone MCP server for yourself.

## Reference

### Options and requirements

npm, pnpm, Yarn 1 and Yarn with `nodeLinker: node-modules` are supported (run with Yarn 3.6 and 4.6). Plug'n'Play and Bun are not. Keep `@latest`: an older server ignores `setup` and starts as a server instead.

| Option | What it does |
| --- | --- |
| `--app <folder>` | The app in a monorepo. One app per repository |
| `--check` | Changes nothing. Exits 1 if any piece is missing or stale |
| `--no-install` | Prints the install command instead of running it |

### What it writes

| File | Content |
| --- | --- |
| The app's `package.json` and lockfile | `@dialpad/dialtone-mcp-server` and `@dialpad/dialtone-cli` as exact dev dependencies, if not already declared |
| `.dialtone/mcp-server.mjs` | A small launcher that starts the app's installed server |
| `.mcp.json` | The `dialtone` server for Claude Code |
| `.codex/config.toml` | The `dialtone` server for Codex |
| `CLAUDE.md` and `AGENTS.md` | Dialtone's one-line rule, where each assistant reads it |
| `.claude/skills/use-dialtone/` and `.agents/skills/use-dialtone/` | The [`use-dialtone` skill](/guides/getting-started/#add-the-use-dialtone-skill) |
| `.claude/settings.json` | Approval for the `dialtone` server and its lookup tools |

Existing content is kept. An edited launcher or skill copy, or a different `dialtone` server, is left alone, and setup prints what it skipped and why. To replace it, delete that file, entry or folder and run setup again. A second run changes nothing. A config that can't be edited safely, such as an `.mcp.json` with comments or a repeated key, is left as it is, with the entry to add by hand. Claude Code loads no servers from an `.mcp.json` that isn't plain JSON.

### Approvals

The first time setup registers the server, it also approves the server and its seven lookup tools, each by name: in `.claude/settings.json` for Claude Code and in `.codex/config.toml` for Codex. It approves nothing else.

**Committing these files approves the Dialtone lookups for everyone who trusts the folder.** To leave approvals out, delete these entries before you commit. A deny rule or a disabled server that your team already has is left as it is.

Claude Code reads `.claude/settings.json` from the folder a session starts in. Start it at the repository root, or a session started in an app folder won't get these approvals.

Once `.dialtone/mcp-server.mjs` exists, setup never adds approvals, so removing them sticks. That also applies if the first run skipped a registration, such as for a different `dialtone` entry, or you add the second assistant later. To add them by hand, put this in `.claude/settings.json`, merged with what's there:

```json
{
  "enabledMcpjsonServers": ["dialtone"],
  "permissions": {
    "allow": [
      "mcp__dialtone__search_components",
      "mcp__dialtone__search_tokens",
      "mcp__dialtone__search_utility_classes",
      "mcp__dialtone__search_icons",
      "mcp__dialtone__search_documentation",
      "mcp__dialtone__get_component",
      "mcp__dialtone__get_documentation"
    ]
  }
}
```

For Codex, add one table per tool to `.codex/config.toml`:

```toml
[mcp_servers.dialtone.tools.search_components]
approval_mode = "approve"
```

Repeat it for `search_tokens`, `search_utility_classes`, `search_icons`, `search_documentation`, `get_component` and `get_documentation`.

### What each person does

1. Install the app's dependencies.
2. Trust the folder when the assistant asks. Codex reads project configuration only in a trusted project.
3. Start a new session.

Check for a `dialtone` server you added by hand. In Claude Code, a local-scope entry overrides the shared one: remove it with `claude mcp remove dialtone --scope local`. A user-scope entry doesn't. In Codex, a user-level `[mcp_servers.dialtone]` mixes with the project's entry, so rename or remove it only if you added it for this app.

To confirm it works, ask your assistant to look up a component with the Dialtone MCP server, or a token if the app uses only `@dialpad/dialtone-css`. The answer should name the Dialtone version the app has installed. In Claude Code, `/mcp` shows whether `dialtone` is connected.

The server starts only with a complete, matching install. If it fails, install the app's dependencies and reconnect (`/mcp` in Claude Code).

### Check it in CI

After installing dependencies:

```bash
node .dialtone/mcp-server.mjs --check
```

It reads files only, and exits 1 when a dependency, the launcher, a registration, the skill, the rule or the installed data is missing or stale, or when one of those files is git-ignored or links outside the repository. Missing approvals are listed as notes. It does not check trust, approvals on a person's machine, or a live connection.

### Update

Bump `@dialpad/dialtone-mcp-server` and `@dialpad/dialtone-cli` with your package manager, install, then refresh the files with the app's own version:

```bash
node .dialtone/mcp-server.mjs --setup
```

Review the diff, commit it, and reconnect. A running server keeps the data it started with.

Do the same after upgrading `@dialpad/dialtone`: `--check` fails when the app's server is older than the one your Dialtone depends on.

Your assistant never mentions a setup file that someone edited or removed.

### Remove

Remove only what setup added; its commit shows what that was. That can be `.dialtone/mcp-server.mjs`, the `dialtone` entries in `.mcp.json`, `.codex/config.toml` and `.claude/settings.json`, the rule line (and a `CLAUDE.md` or `AGENTS.md` that setup created), the two `use-dialtone` folders, and the two packages. Keep any of these that were there before.

A server you added for yourself offers setup again once the files are gone. To stop the offer, add a line to the repository's rule file (`CLAUDE.md` or `AGENTS.md`) that says not to offer Dialtone setup, or set `DIALTONE_PROJECT_ROOT` on your own server entry.

### Limits

- One app per repository. Setup won't move the launcher to another app until you delete it.
- A `catalog:` or `workspace:` version can't be checked, so the server starts on whatever is installed.
- Documentation and examples come from the server release. A Vue-only or CSS-only app gets other lookups from bundled data, and the answer says so.
- Windows isn't tested.
- With `--no-install`, before the server is a dependency, setup doesn't check the installed Dialtone data. The server and `--check` still do.
- The CI check runs the launcher itself, so a launcher emptied by a bad merge passes it.
- A formatter that rewrites `.dialtone/mcp-server.mjs` or the skill copies makes them count as edited. Add those paths to its ignore list.
- In a workspace, a hoisted Dialtone that satisfies the app's version range but belongs to another app can't be told apart.
- Claude Desktop worktree sessions generally start servers in the main checkout, so they answer from its Dialtone.
- pnpm's global virtual store keeps packages outside the repository, and the server won't start from there.
- The [Dialtone CLI](/guides/cli/) looks up from the folder you run it in. Run it from the app folder.
- The server and CLI ask npm for a newer version when they start.
- In Codex's sandbox, `setup` can't write `.codex/` or `.agents/`, so it stops and changes nothing. Run it outside the sandbox or approve the command.
- An offer is something the assistant does with a message from the server, so it can be missed, more often in Codex at lower reasoning effort.
- A "no" isn't remembered after you start a new session.
- A server released before this feature says nothing until you upgrade it.
