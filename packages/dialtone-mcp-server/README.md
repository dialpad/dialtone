# Dialtone MCP Server

A [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server that provides AI assistants with search access to Dialtone's design system: utility classes, design tokens, Vue components, and icons.

Filters deprecated items from general discovery (except `d-ji-*` and `d-js-*` left and right, which stay listed, marked deprecated), retains exact legacy-name matches with migration guidance, swaps discouraged patterns with recommended alternatives, and provides AI-optimized search results.

See [the retrieval contract](./RETRIEVAL.md) for readable searches, structured component/API and prose detail, compatible search inputs, provenance and continuation. Searches return Markdown text; only the two selected detail tools advertise structured output.

Lookups use bundled data by default, and each answer from bundled data starts by naming the bundled package versions (for documentation, the server release that bundles it); a reply whose `limit` was capped says so first. To use the project's installed Dialtone, start the server with `--installed` (or set `DIALTONE_DATA=installed`): it uses the nearest `package.json` declaring Dialtone at or above its working directory, within the repository. Or set `DIALTONE_PROJECT_ROOT` to an absolute application dependency directory; explicit roots take precedence. See [installed project selection](./RETRIEVAL.md#installed-project-selection) for lookup boundaries, hoisting and restart behavior.

## Set up an app for coding agents

At the repository root (add `--app <folder>` in a monorepo):

```bash
npx -y @dialpad/dialtone-mcp-server@latest setup
```

It adds this server and the CLI as dev dependencies, registers the server for Claude Code and Codex, adds the skill and rule, and approves the lookup tools for everyone who trusts the folder. In a set-up repository, the server tells the assistant when setup is out of date. In a repository with no setup, it says setup is missing only if you added the server for yourself. The message tells the assistant to ask before running anything. See [agent setup](https://dialtone.dialpad.com/guides/agent-setup/). The sections below wire the server by hand.

## Installation

Install a locked project dependency from the application directory:

```bash
npm install --save-dev --save-exact @dialpad/dialtone-mcp-server
```

Installation does not register a client connection. Follow the [MCP setup guide](https://dialtone.dialpad.com/guides/mcp-server/#installation) for Claude Code's `.mcp.json`/local/user scopes and Codex's complete user `config.toml` entry. It includes a package-manager runner and a resolved-entry alternative that handles hoisted installations. A bare local bin is not guaranteed to be on the client's PATH.

A launcher's cwd or prefix does not select installed data unless the server is started with `--installed` or `DIALTONE_DATA=installed`. Check a detail response's selected source/version and fallback reason after connecting.

Keep existing trust, approvals and tool allowlists. Connection, raw server inventory, client-filtered exposure and actual tool calls are separate checks. Other clients, including the Claude Desktop development recipe below, need their own verification; no all-client compatibility claim is made here.

In headless or scripted runs, allow the server's tools up front, or the first lookup is refused and the agent carries on without Dialtone; the run still exits 0. In Claude Code, for a server named `dialtone`, pass `--allowedTools mcp__dialtone`, and in CI check that `--output-format json` reports no `permission_denials`. In Codex, if `codex exec` cancels the call for approval, set `default_tools_approval_mode = "approve"` in the server's `[mcp_servers.<name>]` entry.

For ongoing assistant use, add the `use-dialtone` skill to the project (see [Skills](#skills)). The connected server supplies the MCP routing instructions during initialization. The skill names the tools and refines a few steps; keep the routing instructions with the server rather than copying them into project rules. Confirm actual lookup calls and selected source/version in the consuming session.

## Skills

The package ships the `use-dialtone` skill in `skills/use-dialtone/`. It tells an assistant to look Dialtone up before writing UI code, to read the content guides before writing UI text, to prefer existing components, utilities and tokens, and to say when a lookup failed. Claude Code reads project skills from `.claude/skills/` and Codex from `.agents/skills/`.

Run this from the directory where you start your assistant:

```bash
npx -y @dialpad/dialtone-mcp-server install-skill
npx -y @dialpad/dialtone-mcp-server install-skill --check   # exit 1 if a copy is missing, edited or stale
```

`npx` runs the package installed in that folder or a parent, then a global install, and only then downloads the latest release. Versions from before this command start the server instead: you'll see `Dialtone MCP Server running on stdio` and no `Wrote` lines, and where stdin is closed (CI, an agent's shell) it exits 0 having copied nothing. Update that install, or run `npx -y @dialpad/dialtone-mcp-server@latest install-skill`. In a monorepo whose root has no install of its own (pnpm's default), `npx` from the root downloads the latest release; to use one app's version and still write at the root, run `npm exec --prefix apps/web -- dialtone-mcp-server install-skill` from the root.

The command copies the skill into `.claude/skills/use-dialtone` and `.agents/skills/use-dialtone` and adds a line naming the package version to each copied `SKILL.md`, so a stale copy shows. Commit the copies; they do not update with the package, so run the command again after updating and review the diff. It replaces a copy only if it made that copy and nobody has edited it since, or if the copy matches the shipped files. Any other copy, including one you have edited, is left alone with a message that says what it found; `--force` replaces it. If `.claude`, its `skills` folder or the copy itself is a link, that target is skipped too. With `--force`, a linked `.claude` or `skills` folder is written through, and a linked copy is replaced with a local copy; what it pointed to is left unchanged. Keep app-specific notes outside the `use-dialtone` folders. Start a new assistant session to load the skill.

Also add this line to the file your assistant always loads (`CLAUDE.md` or `AGENTS.md`). Skills load when the assistant judges them relevant, and small edits are where they get skipped:

```text
This app uses Dialtone. Before any UI, layout or style change, use the use-dialtone skill. If it isn't available, look up the installed Dialtone API and reuse a component, primitive or utility before writing CSS with var(--dt-*) tokens.
```

## Updating

From the project installation directory:

```bash
npm install --save-dev --save-exact @dialpad/dialtone-mcp-server@latest
```

Review and commit the manifest/lockfile change. Update a dedicated personal installation in its directory; use `npm install -g @dialpad/dialtone-mcp-server@latest` for a global one. `npx` can use a local or cached package or download one; it does not guarantee the latest release. Update any configured version pin deliberately.

If your startup notice suggests a project-dev install without `--save-exact`, use the command for your installation mode above to preserve the intended pin and installation directory.

Restart the server or reconnect/restart the client after package, configuration or Dialtone dependency changes. A new conversation alone may reuse the old process. The advisory startup check does not install updates and writes notices to stderr, preserving MCP stdout. See [updates and connection checks](https://dialtone.dialpad.com/guides/mcp-server/#configuration).

## What You Can Search

### 1. Utility Classes

Find CSS utility classes for styling HTML elements.

**Example queries:**
- `padding 8px` → d-p-100, d-pbs-100, d-pie-100, d-pbe-100, d-pis-100, d-px-100, d-py-100
- `display flex` → d-d-flex, d-d-inline-flex
- `width 100%` → d-w100p
- `margin block start auto` → d-mbs-auto
- `text align center` → d-ta-center

### 2. Design Tokens

Search for design tokens (CSS variables).

**Example queries:**
- `color foreground primary` → --dt-color-foreground-primary
- `spacing 100` → --dt-spacing-100, --dt-spacing-100-negative
- `font family` → --dt-font-family-body, --dt-font-family-expressive
- `font weight bold` → --dt-font-weight-bold

### 3. Components

Discover Vue components with props, events, and slots.

**Example queries:**
- `button` → DtButton, DtButtonGroup, DtBanner
- `modal` → DtModal, DtBanner, DtDropdown
- `checkbox` → DtCheckbox, DtCheckboxGroup, DtRadio

### 4. Icons

Find icons from Dialtone's icon library.

**Example queries:**
- `notification` → bell, bell-ring, bell-off, bell-plus
- `arrow up` → arrow-up, arrow-up-down, arrow-up-left
- `profile` → user
- `calendar` → calendar, calendar-plus, calendar-event

## Troubleshooting

**Version check shows an old version:**
- Check the actual package selected by the configured runner or entry path.
- Restart the server/client after updating; a new conversation may reuse a process.

**MCP server not connecting:**
1. Check the client-specific configuration and its selected scope. Claude Code uses project `.mcp.json` or local/user entries in `~/.claude.json`; Codex uses its TOML configuration.
2. For a project or dedicated installation, run `npm ls @dialpad/dialtone-mcp-server` from its installation directory; use `npm ls -g @dialpad/dialtone-mcp-server` for a global installation. For `npx`, check the connected server version; `npm ls` does not identify a cached selection. A workspace may hoist the package outside the application's own `node_modules`.
3. Inspect client status/logs and available tools. `claude mcp list` and `claude mcp get dialtone` inspect registration and can health-check a server; Codex has its own MCP status. Neither proves model tool selection.
4. Check absolute installed-data roots and the selected source/fallback in a detail reply. Preserve existing trust, permission and exposure settings.

## Resources

- [MCP Documentation](https://modelcontextprotocol.io)
- [Dialtone Docs](https://dialtone.dialpad.com)

---

## Development

For contributors working in the Dialtone monorepo.

### Build

From the monorepo root:

```bash
pnpm install
pnpm nx run dialtone-mcp-server:build
```

### Test Interactively

Try out search queries (must be run from the package directory):

```bash
cd packages/dialtone-mcp-server
pnpm run interactive
```

Or use tsx directly from anywhere:
```bash
npx tsx packages/dialtone-mcp-server/interactive-search.ts
```

**Query Format:** Use keywords only, not questions.
- ✓ Good: `padding 8px`, `color primary`, `button`
- ✗ Bad: `how do I add padding?`, `what button component exists?`

### Run Tests

Startup and shutdown regressions build the server and its prerequisites first:

```bash
pnpm nx run dialtone-mcp-server:test-startup
```

From the package directory, `pnpm run test:startup` invokes `node --test` directly
and requires an existing server build. Use the Nx target above to build first.
Protocol checks likewise build first with `pnpm nx run dialtone-mcp-server:test-protocol`.
The package-level `pnpm run test:protocol` is a direct Node/tsx runner and requires
a current build; CI builds both adapters before invoking it.
Release-path regressions run with `pnpm run test:release-paths`.
Both regression suites run in the path-filtered Unit Tests workflow.

From the package directory:
```bash
cd packages/dialtone-mcp-server
pnpm run test
```

Or from monorepo root:
```bash
node packages/dialtone-mcp-server/test-search.js
```

Expected: `Overall Success Rate: 100%` (77/77 tests)

### Configure with Claude Desktop (development reference)

This recipe has not been verified in a Claude Desktop session. For the repository build, build the server first and use its actual absolute entry path. Follow the client's current setup instructions; the locations below are client-specific, not Claude Code configuration.

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%/Claude/claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "dialtone": {
      "command": "node",
      "args": [
        "/ABSOLUTE/PATH/TO/dialtone/packages/dialtone-mcp-server/build/index.js"
      ]
    }
  }
}
```

**Important:**
- Use the absolute path to your dialtone repo
- Restart Claude Desktop completely after updating the config
- Check client status and available tools after restarting

**Finding your absolute path:**
```bash
cd /path/to/dialtone
pwd
# Use the output + /packages/dialtone-mcp-server/build/index.js
```

### Project Structure

```
packages/dialtone-mcp-server/
├── src/
│   ├── index.ts              # MCP server setup
│   ├── types.ts              # TypeScript interfaces
│   ├── data.ts               # Data imports
│   ├── utils/filters.ts      # Smart filtering
│   └── tools/                # Search implementations
│       ├── utility-classes.ts
│       ├── tokens.ts
│       ├── components.ts
│       └── icons.ts
├── build/                    # Compiled output
├── test-search.js           # Automated tests
├── interactive-search.ts    # Interactive CLI tool
└── README.md
```

### Additional Documentation

- [Search Implementation Details](./MCP_CONTEXT.md)
- [Icon Search Summary](./ICON_SEARCH_SUMMARY.md)
