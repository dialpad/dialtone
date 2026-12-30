import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerQueryTools, ROUTING_INSTRUCTIONS } from "./query-tools.js";
import { installSkill } from "./install-skill.js";
import { DEFAULT_WAIT_MS, waitForInstalled } from "./setup/installed.js";
import { setupNotice } from "./setup/notice.js";
import { runSetup } from "./setup/run.js";
import pkg from '../package.json' with { type: 'json' };
import clientRules from '../client-rules.json' with { type: 'json' };

import {
  buildCompoundPropertiesSet,
} from '@dialpad/dialtone-query-core';

import { discoverProjectData, resolveProjectData } from '@dialpad/dialtone-query-core/node';

const UPDATE_CHECK_TIMEOUT_MS = 2000;

/**
 * Check if a newer version of the package is available on npm
 * Logs a warning with update instructions if outdated
 * Fails silently if offline or registry unavailable
 */
async function checkVersion(signal: AbortSignal) {
  try {
    const packageName = pkg.name;
    const currentVersion = pkg.version;

    const response = await fetch(`https://registry.npmjs.org/${packageName}/latest`, { signal });
    if (!response.ok) return;
    const data = await response.json();
    const latestVersion = data?.version;
    if (signal.aborted || typeof latestVersion !== 'string' ||
        !/^\d+\.\d+\.\d+(?:-[\da-z.-]+)?(?:\+[\da-z.-]+)?$/i.test(latestVersion)) return;

    if (currentVersion !== latestVersion) {
      console.error('');
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.error('⚠️  Dialtone MCP Server Update Available');
      console.error(`   Current: v${currentVersion}`);
      console.error(`   Latest:  v${latestVersion}`);
      console.error('');
      console.error('   To update:');
      console.error('   1. Follow the update steps for your installation:');
      console.error('      https://dialtone.dialpad.com/guides/mcp-server/#configuration');
      console.error('   2. Restart the server or MCP client');
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.error('');
    } else {
      console.error(`✓ Dialtone MCP Server v${currentVersion} (up to date)`);
    }
  } catch {
    // Fail silently if offline or registry unavailable
    // This ensures the server still starts even without network access
  }
}

/** The routing text, after the setup notice when there is one. A failed check never stops the start. */
function instructions() {
  let notice: string | null = null;
  try {
    notice = setupNotice();
  } catch (error) {
    console.error(`[SETUP] check skipped: ${(error as Error).message}`);
  }
  return notice ? `${notice} ${ROUTING_INSTRUCTIONS}` : ROUTING_INSTRUCTIONS;
}

/**
 * Bundled data unless asked otherwise. Explicit roots select that app's data;
 * otherwise `--installed` or DIALTONE_DATA=installed opts in to finding the
 * nearest installed Dialtone from the working directory.
 */
function selectProjectData() {
  const { DIALTONE_PROJECT_ROOT: projectRoot, DIALTONE_LOOKUP_ROOT: lookupRoot, DIALTONE_DATA: dataSource } = process.env;
  if (dataSource && dataSource !== 'installed')
    console.error(`[DATA] DIALTONE_DATA="${dataSource}" is not recognized; the only value is "installed".`);
  const explicit = projectRoot !== undefined || lookupRoot !== undefined;
  const optedIn = process.argv.includes('--installed') || dataSource === 'installed';
  return !explicit && optedIn ? discoverProjectData(process.cwd()) : resolveProjectData(projectRoot, lookupRoot);
}

async function main() {
  // Waits for a whole, matching install instead of serving bundled data for the session.
  let validated = null;
  if (process.argv.includes('--require-installed')) {
    const until = Number(process.env.DIALTONE_WAIT_UNTIL) || Date.now() + DEFAULT_WAIT_MS;
    const installation = await waitForInstalled(process.cwd(), until);
    if (installation.problems.length) {
      for (const problem of installation.problems) console.error(`[DATA] ${problem}`);
      console.error('Installed Dialtone is not ready: install dependencies, then reconnect.');
      process.exitCode = 1;
      return;
    }
    // Serve what was validated; never resolve a second time.
    validated = installation.context;
  }
  const context = validated ?? selectProjectData();
  for (const warning of context.data.warnings) console.error(`[DATA] ${warning}`);
  const { utilityClasses, tokens, components, icons, documentation } = context.data;
  const sourceMeta = (domain: string) =>
    ({ dialtone: { source: context.provenance.domains[domain], installedCompatibility: "not_checked" } });
  // Build compound properties set from utility classes data (done once at startup)
  const compoundProperties = buildCompoundPropertiesSet(utilityClasses);
  console.error(`[INIT] Built compound properties set: ${compoundProperties.size} properties`);

  // Create server instance
  const server = new McpServer({
    name: "dialtone-mcp-server",
    version: pkg.version,
  }, {
    instructions: instructions(),
    capabilities: {
      resources: {},
      tools: {},
    },
  });

  // Register resources
  server.resource("utility-classes", "dialtone://utility-classes", {
    name: "Dialtone Utility Classes",
    description: "Complete documentation of Dialtone CSS utility classes",
    mimeType: "application/json",
  }, async () => {
    return {
      _meta: sourceMeta("utilityClasses"),
      contents: [{
        uri: "dialtone://utility-classes",
        mimeType: "application/json",
        text: JSON.stringify(utilityClasses, null, 2)
      }]
    };
  });

  server.resource("tokens", "dialtone://tokens", {
    name: "Dialtone Design Tokens",
    description: "Complete documentation of Dialtone design tokens",
    mimeType: "application/json",
  }, async () => {
    return {
      _meta: sourceMeta("tokens"),
      contents: [{
        uri: "dialtone://tokens",
        mimeType: "application/json",
        text: JSON.stringify(tokens, null, 2)
      }]
    };
  });

  server.resource("components", "dialtone://components", {
    name: "Dialtone Vue Components",
    description: "Complete documentation of Dialtone Vue components",
    mimeType: "application/json",
  }, async () => {
    return {
      _meta: sourceMeta("components"),
      contents: [{
        uri: "dialtone://components",
        mimeType: "application/json",
        text: JSON.stringify(components, null, 2)
      }]
    };
  });

  server.resource("icons", "dialtone://icons", {
    name: "Dialtone Icons",
    description: "Complete documentation of Dialtone icon library",
    mimeType: "application/json",
  }, async () => {
    return {
      _meta: sourceMeta("icons"),
      contents: [{
        uri: "dialtone://icons",
        mimeType: "application/json",
        text: JSON.stringify(icons, null, 2)
      }]
    };
  });

  server.resource("documentation", "dialtone://documentation", {
    name: "Dialtone Documentation",
    description: "Bundled public docs site corpus — sections of usage prose, recipes, accessibility, migrations, and design principles",
    mimeType: "application/json",
  }, async () => {
    return {
      _meta: sourceMeta("documentation"),
      contents: [{
        uri: "dialtone://documentation",
        mimeType: "application/json",
        text: JSON.stringify(documentation)
      }]
    };
  });

  server.resource("client-rules", "dialtone://client-rules", {
    name: "Dialtone Client Rules",
    description: "Bundled guidelines and rules for AI clients when working with Dialtone",
    mimeType: "application/json",
  }, async () => {
    return {
      contents: [{
        uri: "dialtone://client-rules",
        mimeType: "application/json",
        text: JSON.stringify(clientRules, null, 2)
      }]
    };
  });

  registerQueryTools(server, context);

  // Start the server
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error("Dialtone MCP Server running on stdio");

  // Registry availability must not delay protocol readiness. Bound both fetch and body reads.
  const updateController = new AbortController();
  const updateTimeout = setTimeout(() => updateController.abort(), UPDATE_CHECK_TIMEOUT_MS);
  updateTimeout.unref();
  void checkVersion(updateController.signal).finally(() => {
    clearTimeout(updateTimeout);
    updateController.abort();
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    updateController.abort();
    let exitCode = 0;
    try {
      await server.close();
    } catch (error) {
      console.error(error);
      exitCode = 1;
    }
    // Flush queued protocol messages/notices before terminating lingering connection handles.
    await Promise.all([process.stdout, process.stderr].map(stream =>
      new Promise<void>(resolve => stream.write('', () => resolve())),
    ));
    process.exit(exitCode);
  };
  // Also exit if the transport closes before any shutdown trigger.
  server.server.onclose = () => void shutdown();
  process.stdin.once('end', shutdown);
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

// `install-skill` copies the shipped skill into the current project, and `setup` wires up the whole app,
// instead of starting the server.
if (process.argv[2] === 'install-skill') {
  process.exitCode = installSkill(process.argv.slice(3), pkg.version);
} else if (process.argv[2] === 'setup') {
  process.exitCode = runSetup(process.argv.slice(3), pkg.version);
} else {
  main().catch(console.error);
}
