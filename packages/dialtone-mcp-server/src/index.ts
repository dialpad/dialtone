import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { loadSkills } from "@modelcontextprotocol/server/ext/skills/node";
import { fileURLToPath } from "node:url";
import { registerQueryTools, ROUTING_INSTRUCTIONS } from "./query-tools.js";
import { installSkill } from "./install-skill.js";
import pkg from '../package.json' with { type: 'json' };
import clientRules from '../client-rules.json' with { type: 'json' };

import {
  buildCompoundPropertiesSet,
} from '@dialpad/dialtone-query-core';

import { resolveProjectData } from '@dialpad/dialtone-query-core/node';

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

    // A prerelease (test or next channel) is ahead of or beside latest by design; comparing would only mislead.
    if (currentVersion.includes('-')) {
      console.error(`✓ Dialtone MCP Server v${currentVersion} (prerelease build)`);
      return;
    }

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

async function main() {
  const context = resolveProjectData(process.env.DIALTONE_PROJECT_ROOT, process.env.DIALTONE_LOOKUP_ROOT);
  for (const warning of context.data.warnings) console.error(`[DATA] ${warning}`);
  const { utilityClasses, tokens, components, icons, documentation } = context.data;
  const sourceMeta = (domain: string) =>
    ({ dialtone: { source: context.provenance.domains[domain], installedCompatibility: "not_checked" } });
  // Build compound properties set from utility classes data (done once at startup)
  const compoundProperties = buildCompoundPropertiesSet(utilityClasses);
  console.error(`[INIT] Built compound properties set: ${compoundProperties.size} properties`);

  // Serve the shipped use-dialtone skill (Skills extension). Resolves from build/index.js (or src/) to the
  // package's skills folder, the same one install-skill copies from. Lookups must not depend on it: if the
  // folder cannot be read, say so and serve without the skill.
  let skills: Awaited<ReturnType<typeof loadSkills>> | undefined;
  try {
    skills = await loadSkills(fileURLToPath(new URL('../skills', import.meta.url)), {
      onWarning: warning => console.error(`[SKILLS] ${warning.path}: ${warning.message}`),
    });
  } catch (error) {
    console.error(`[SKILLS] not served: ${error instanceof Error ? error.message : String(error)}`);
  }

  // One server per connection: the stdio entry picks the protocol era from the opening exchange.
  const createServer = () => {
    const server = new McpServer({
      name: "dialtone-mcp-server",
      version: pkg.version,
    }, {
      instructions: ROUTING_INSTRUCTIONS,
      capabilities: {
        resources: {},
        tools: {},
      },
    });

    // Register resources
    server.registerResource("Dialtone Utility Classes", "dialtone://utility-classes", {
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

    server.registerResource("Dialtone Design Tokens", "dialtone://tokens", {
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

    server.registerResource("Dialtone Vue Components", "dialtone://components", {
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

    server.registerResource("Dialtone Icons", "dialtone://icons", {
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

    server.registerResource("Dialtone Documentation", "dialtone://documentation", {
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

    server.registerResource("Dialtone Client Rules", "dialtone://client-rules", {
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
    skills?.attach(server);
    return server;
  };

  // Start the server
  const connection = serveStdio(createServer, { onerror: error => console.error(error) });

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
      await connection.close();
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
  process.stdin.once('end', shutdown);
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

// `install-skill` copies the shipped skill into the current project instead of starting the server.
if (process.argv[2] === 'install-skill') {
  process.exitCode = installSkill(process.argv.slice(3), pkg.version);
} else {
  main().catch(console.error);
}
