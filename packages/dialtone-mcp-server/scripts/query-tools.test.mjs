import test from 'node:test';
import assert from 'node:assert/strict';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { components, bundledProvenance } from '@dialpad/dialtone-query-core';
import { resolveProjectData } from '@dialpad/dialtone-query-core/node';
import * as module from '../src/query-tools.ts';
import serverPackage from '../package.json' with { type: 'json' };
test('failed project selection keeps bundled discovery and honest exact/no-match recovery', () => {
  const context = resolveProjectData('relative/app');
  const search = module.executeQueryTool('search_components', { query: 'spinner' }, context);
  assert.match(search.content[0].text, /\*\*DtLoader\*\*/);
  assert.match(search.content[0].text, /Using bundled references/);
  const button = module.executeQueryTool('get_component', { component: 'DtButton' }, context).structuredContent;
  assert.equal(button.match, 'exact');
  assert.equal(button.source.selection, 'bundled');
  assert.ok(button.canonicalIdentity.imports.length > 0);
  assert.ok(button.canonicalIdentity.imports.every(route => route.verification === 'source-export'));
  // Bundled routes name the standalone package; detail must also name the umbrella route apps install.
  assert.ok(button.notes.some(note => note.includes('`@dialpad/dialtone/vue`')), 'bundled detail names the @dialpad/dialtone/vue route');
  const unknown = module.executeQueryTool('get_component', { component: 'DtMadeUp' }, context).structuredContent;
  assert.equal(unknown.match, 'no-match');
  assert.equal(unknown.continuation.tool, 'search_components');
});
test('every bundled answer leads with the bundled package version', () => {
  const context = resolveProjectData();
  const lead = domain => {
    // Documentation names the server release that bundles it, not its never-released package.
    if (domain === 'documentation') return `Bundled documentation: ${serverPackage.name}@${serverPackage.version}. `;
    const { package: name, version } = bundledProvenance.domains[domain];
    return `Bundled data: ${name}@${version}. `;
  };
  for (const [name, args, domain] of [
    ['search_components', { query: 'button' }, 'components'],
    ['search_utility_classes', { query: 'd-p-100' }, 'utilityClasses'],
    ['search_tokens', { query: '--dt-color-foreground-primary', projection: 'themes' }, 'tokens'],
    ['search_icons', { query: 'voicemail' }, 'icons'],
    ['search_documentation', { query: 'checkbox' }, 'documentation'],
    ['get_component', { component: 'DtButton' }, 'components'],
    ['get_documentation', { id: 'components/checkbox' }, 'documentation'],
    ['get_documentation', { id: 'components/checkbox', projection: 'context' }, 'documentation'],
  ]) {
    const text = module.executeQueryTool(name, args, context).content[0].text;
    assert.ok(text.startsWith(lead(domain)), `${name}: ${text.split('\n')[0]}`);
  }
});
test('search_components returns DtRootLayout, whose bare @deprecated props must not break the page', () => {
  const root = components.find(component => component.displayName === 'DtRootLayout');
  assert.ok(root?.props.some(prop => prop.tags?.deprecated?.some(tag => typeof tag.description !== 'string')), 'bundled data has a bare deprecated tag');
  const text = module.executeQueryTool('search_components', { query: 'DtRootLayout' }, resolveProjectData()).content[0].text;
  assert.doesNotMatch(text, /^Error:/m);
  assert.match(text, /\*\*DtRootLayout\*\*/);
  assert.match(text, /`headerHeight` \([^)]*\) \(deprecated\)/);
});
test('search_tokens gives --dt-size-825 per-context advice and the pinned command in both projections', () => {
  const context = resolveProjectData();
  for (const projection of ['summary', 'themes']) {
    const text = module.executeQueryTool('search_tokens', { query: '--dt-size-825', projection }, context).content[0].text;
    assert.match(text, /Replacement by context \(migration: size-to-layout\):/);
    assert.ok(text.includes('layout → ≈ --dt-layout-250 (164px → 160px)'), projection);
    assert.ok(text.includes('spacing → no token: no spacing token at 164px'), projection);
    assert.ok(text.includes('Migrate with: npx --package @dialpad/dialtone-css@9.18.0 dialtone-migrate --only size-to-layout --dry-run'), projection);
  }
});
test('example discovery follows subjects/source sections and unknown IDs retain recovery', () => {
  const context = resolveProjectData();
  for (const query of ['stack', 'layout', 'flex row gap', 'link']) {
    const text = module.executeQueryTool('search_components', { query }, context).content[0].text;
    assert.doesNotMatch(text, /examples\/button-/);
  }
  for (const query of ['button example', 'button with a tooltip', 'tooltip on a disabled button', 'complete button example with setup', 'I need a complete working Vue 3 example of a disabled Dialtone button that shows a tooltip on hover']) {
    const text = module.executeQueryTool('search_components', { query }, context).content[0].text;
    assert.match(text, /examples\/button-/);
  }
  const docs = module.executeQueryTool('search_documentation', { query: 'how do I show a tooltip on a disabled button' }, context).content[0].text;
  assert.match(docs, /examples\/button-disabled-tooltip/);
  const missing = module.executeQueryTool('get_documentation', { id: 'examples/button-defualt' }, context).structuredContent;
  assert.equal(missing.match, 'no-match');
  assert.deepEqual(missing.items, []);
  const ids = missing.notes.flatMap(note => note.match(/examples\/\S+?(?=, |\.(?:\s|$)|$)/g) ?? []);
  assert.ok(ids.length > 0 && ids.length <= 3);
  for (const id of ids) assert.equal(module.executeQueryTool('get_documentation', { id }, context).structuredContent.match, 'exact');
  assert.equal(missing.continuation.tool, 'search_documentation');
});

test('utility discovery links its selected static source example', () => {
  const utility = module.executeQueryTool('search_utility_classes', { query: 'd-ww-normal' }, resolveProjectData());
  assert.match(utility.content[0].text, /examples\/utility-word-wrap-normal/);
});

async function fixture(run) {
  const server = new McpServer(
    { name: 'test-dialtone', version: '1.5.0' },
    { instructions: module.ROUTING_INSTRUCTIONS, capabilities: { tools: {} } },
  );
  module.registerQueryTools(server, resolveProjectData());
  const client = new Client({
    name: 'dialtone-protocol-fixture',
    version: '1.0.0',
  });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  let protocol;
  const send = serverTransport.send.bind(serverTransport);
  serverTransport.send = (message) => {
    if (message.result?.protocolVersion)
      protocol = message.result.protocolVersion;
    return send(message);
  };
  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    assert.equal(protocol, '2025-06-18');
    await client.listTools();
    await run(client);
  } finally {
    await client.close();
    await server.close();
  }
}
function structured(result) {
  assert.ok(result.structuredContent, 'Structured output must be delivered');
  const text = result.content.find((item) => item.type === 'text').text;
  assert.deepEqual(
    JSON.parse(text.slice(text.indexOf('\n') + 1)),
    result.structuredContent,
  );
  return result.structuredContent;
}
test('initialization delivers bounded routing instructions and complete selected Button kind', async () =>
  fixture(async (client) => {
    assert.equal(client.getInstructions(), module.ROUTING_INSTRUCTIONS);
    assert.ok(module.ROUTING_INSTRUCTIONS.split(/\s+/).length <= 100);
    for (const route of [
      'get_component',
      'get_documentation',
      'bundled data',
      'installed compatibility is not checked',
    ])
      assert.ok(module.ROUTING_INSTRUCTIONS.slice(0, 512).includes(route));
    const tools = (await client.listTools()).tools;
    for (const name of ['get_component', 'get_documentation'])
      assert.ok(tools.find((tool) => tool.name === name).outputSchema);
    const result = structured(
      await client.callTool({
        name: 'get_component',
        arguments: {
          component: 'DtButton',
          projection: 'props',
          field: 'kind',
        },
      }),
    );
    const button = components.find(
      (component) => component.displayName === 'DtButton',
    );
    assert.equal(result.canonicalIdentity.canonicalName, 'DtButton');
    assert.deepEqual(
      result.items[0].contract,
      button.props.find((prop) => prop.name === 'kind'),
    );
    assert.equal(
      result.source.domains.components.hash,
      bundledProvenance.domains.components.hash,
    );
    assert.equal(result.source.installedCompatibility, 'not_checked');
  }));
test('every tool lists a title and read-only, closed-world, idempotent annotations', async () =>
  fixture(async (client) => {
    const expected = [
      ['search_utility_classes', 'Search utility classes'],
      ['search_tokens', 'Search design tokens'],
      ['search_components', 'Search components'],
      ['search_icons', 'Search icons'],
      ['search_documentation', 'Search documentation'],
      ['get_component', 'Get component details'],
      ['get_documentation', 'Get documentation'],
    ];
    const annotations = { readOnlyHint: true, openWorldHint: false, idempotentHint: true };
    assert.deepEqual(
      (await client.listTools()).tools.map(tool => [tool.name, tool.title, tool.annotations]),
      expected.map(([name, title]) => [name, title, annotations]),
    );
  }));
test('scoped bindings and event payloads match the generated Combobox data', async () =>
  fixture(async (client) => {
    const record = components.find(
      (component) => component.displayName === 'DtComboboxWithPopover',
    );
    for (const projection of ['events', 'slots']) {
      const result = structured(
        await client.callTool({
          name: 'get_component',
          arguments: { component: record.displayName, projection, limit: 50 },
        }),
      );
      assert.deepEqual(
        result.items.map((item) => item.contract),
        record[projection] ?? [],
      );
    }
  }));
function readable(result) {
  assert.notEqual(result.isError, true);
  assert.equal(result.structuredContent, undefined);
  assert.ok(result.content.every((item) => item.type === 'text'));
  return result.content.map((item) => item.text).join('\n');
}
function pageSubjects(text, name, recordPattern) {
  return name === 'search_documentation'
    ? [...text.matchAll(/get_documentation\((\{[^`\n]+\})\)/g)].map(
        (match) => JSON.parse(match[1]).id,
      )
    : [...text.matchAll(recordPattern)].map((match) => match[1]);
}
function nextCall(text) {
  const match = text.match(/\*\*Continue:\*\* `([^(`]+)\(([^\n]+)\)`/);
  return match ? { name: match[1], arguments: JSON.parse(match[2]) } : null;
}
test('readable searches execute default 15, explicit limits and compatible inputs with progressing pages', async () =>
  fixture(async (client) => {
    for (const [name, query, recordPattern] of [
      ['search_utility_classes', 'padding', /^\d+\. \*\*([^*]+)\*\*/gm],
      ['search_tokens', 'color', /^\d+\. \*\*([^*]+)\*\*/gm],
      ['search_components', 'button', /^\d+\. \*\*([^*]+)\*\*/gm],
      ['search_icons', 'arrow', /^ {2}• \*\*([^*]+)\*\*/gm],
      ['search_documentation', 'accessibility', /^### /gm],
    ]) {
      const tool = (await client.listTools()).tools.find(
        (tool) => tool.name === name,
      );
      assert.equal(tool.inputSchema.properties.limit.type, 'number');
      assert.equal(tool.inputSchema.properties.limit.default, 15);
      assert.equal(tool.inputSchema.properties.query.maxLength, undefined);
      assert.notEqual(tool.inputSchema.additionalProperties, false);
      for (const [arguments_, count] of [
        [{ query }, 15],
        [{ query, limit: 2.5, unused: 'accepted' }, 2],
        [{ query, limit: '2' }, 2],
      ]) {
        const text = readable(
          await client.callTool({ name, arguments: arguments_ }),
        );
        assert.equal([...text.matchAll(recordPattern)].length, count, name);
        const next = nextCall(text);
        assert.ok(next, name);
        assert.equal(next.arguments.offset, count);
        const following = readable(await client.callTool(next));
        assert.ok(following.includes(`offset ${count}.`));
        if (name !== 'search_documentation') {
          assert.match(following, /Showing \d+ of \d+/);
          if (name !== 'search_icons')
            assert.ok(following.includes(`\n${count + 1}. **`));
        }
        const firstSubjects = pageSubjects(text, name, recordPattern);
        const nextSubjects = pageSubjects(following, name, recordPattern);
        assert.ok(nextSubjects.length > 0);
        assert.ok(
          nextSubjects.every((subject) => !firstSubjects.includes(subject)),
        );
      }
      const negative = readable(
        await client.callTool({ name, arguments: { query, limit: -1 } }),
      );
      assert.ok([...negative.matchAll(recordPattern)].length > 0);
      assert.equal(nextCall(negative), null);
      const larger = readable(
        await client.callTool({ name, arguments: { query, limit: 40 } }),
      );
      assert.ok([...larger.matchAll(recordPattern)].length > 15, name);
      const blank = readable(
        await client.callTool({ name, arguments: { query: '   ' } }),
      );
      assert.match(blank, /no (?:match|.*found)/i);
      const long = readable(
        await client.callTool({ name, arguments: { query: 'x'.repeat(257) } }),
      );
      assert.match(long, /no (?:match|.*found)/i);
      assert.equal(
        (await client.callTool({ name, arguments: { query, offset: -1 } }))
          .isError,
        true,
      );
    }
  }));
test('selected component detail pagination makes progress and missing selectors are actionable', async () =>
  fixture(async (client) => {
    const first = structured(
      await client.callTool({
        name: 'get_component',
        arguments: { component: 'DtButton', projection: 'props', limit: 1 },
      }),
    );
    assert.equal(first.counts.returned, 1);
    assert.equal(first.continuation.arguments.offset, 1);
    const next = structured(
      await client.callTool({
        name: first.continuation.tool,
        arguments: first.continuation.arguments,
      }),
    );
    assert.notEqual(next.items[0].contract.name, first.items[0].contract.name);
    const missing = structured(
      await client.callTool({
        name: 'get_component',
        arguments: {
          component: 'DtButton',
          projection: 'props',
          field: 'definitely-missing',
        },
      }),
    );
    assert.equal(missing.match, 'no-match');
    assert.ok(missing.detail.available.includes('kind'));
    const absent = structured(
      await client.callTool({
        name: 'get_component',
        arguments: { component: 'DtDefinitelyMissing' },
      }),
    );
    assert.equal(absent.match, 'no-match');
    assert.equal(absent.continuation.tool, 'search_components');
  }));
test('detail limits above 50 are capped and say so at the top of the text', async () =>
  fixture(async (client) => {
    const tools = (await client.listTools()).tools;
    for (const [name, args] of [
      // DtSplitButton has more than 50 records, so the cap changes the page.
      ['get_component', { component: 'DtSplitButton', limit: 200 }],
      ['get_documentation', { id: 'examples/toggle-base-styles', projection: 'context', limit: '100' }],
    ]) {
      // A schema maximum would let a validating client reject the call before the cap applies.
      assert.equal(tools.find((tool) => tool.name === name).inputSchema.properties.limit.maximum, undefined);
      const result = await client.callTool({ name, arguments: args });
      assert.ok(!result.isError, name);
      assert.match(result.content[0].text, /^limit capped at 50\. /, name);
      const envelope = structured(result);
      assert.ok(envelope.notes.includes('limit capped at 50'), name);
      assert.ok(envelope.counts.returned <= 50, name);
      if (envelope.continuation) assert.equal(envelope.continuation.arguments.limit, 50, name);
    }
  }));
test('detail limits of zero or below use the default, and numeric strings are read as numbers', async () =>
  fixture(async (client) => {
    for (const [limit, returned] of [[0, 20], [-1, 20], ['30', 30], [50, 50]]) {
      const result = await client.callTool({ name: 'get_component', arguments: { component: 'DtSplitButton', limit } });
      assert.equal(structured(result).counts.returned, returned, `limit ${JSON.stringify(limit)}`);
      assert.doesNotMatch(result.content[0].text, /limit capped/);
    }
  }));
test('exact documentation retrieval preserves guidance beyond the discovery excerpt', async () =>
  fixture(async (client) => {
    const { documentation } = await import('@dialpad/dialtone-query-core');
    const record = documentation.find(
      (record) =>
        record.docId === 'components/checkbox' &&
        record.content.includes('aria-describedby'),
    );
    assert.ok(record);
    let args = { id: record.id, textLimit: 500 };
    let content = '';
    for (let page = 0; page < 20; page++) {
      const result = structured(
        await client.callTool({ name: 'get_documentation', arguments: args }),
      );
      assert.equal(result.match, 'exact');
      content += result.items[0].content;
      if (!result.continuation) break;
      args = result.continuation.arguments;
    }
    assert.equal(content, record.content);
    assert.ok(content.includes('aria-describedby'));
  }));
test('all five searches retain readable domain facts, notes and provenance without structured output', async () =>
  fixture(async (client) => {
    const core = await import('@dialpad/dialtone-query-core');
    for (const [name, query, domain] of [
      ['search_utility_classes', 'd-divide-y', 'utilityClasses'],
      ['search_tokens', '--dt-color-foreground-primary', 'tokens'],
      ['search_components', 'DtButton', 'components'],
      ['search_icons', 'voicemail', 'icons'],
      ['search_documentation', 'checkbox accessibility', 'documentation'],
    ]) {
      const tool = (await client.listTools()).tools.find(
        (tool) => tool.name === name,
      );
      assert.equal(tool.outputSchema, undefined, name);
      const text = readable(
        await client.callTool({ name, arguments: { query } }),
      );
      const stamp = core.bundledProvenance.domains[domain];
      for (const fact of [
        stamp.package,
        stamp.version,
        stamp.hash,
        'bundled',
        'installed compatibility not checked',
      ])
        assert.ok(text.includes(fact), `${name}: ${fact}`);
      if (domain === 'utilityClasses') {
        assert.ok(core.utilityClasses[query].values.length > 2);
        for (const record of core.utilityClasses[query].values) {
          assert.ok(text.includes(`${record.prop}: ${record.value}`));
          if (record.description) assert.ok(text.includes(record.description));
        }
        assert.ok(text.includes('class="d-divide-y"'));
      } else if (domain === 'tokens') {
        const themes = Object.entries(core.tokens[query]).filter(
          ([theme]) => theme !== 'metadata',
        );
        for (const [theme, contract] of themes.slice(0, 3))
          assert.ok(text.includes(`${theme}: ${contract.value}`));
        assert.ok(text.includes('Usage:'));
        assert.ok(text.includes('projection'));
        assert.ok(text.includes('themes'));
        assert.match(text, /sample|preview/i);
      } else if (domain === 'components') {
        const record = core.components.find(
          (component) => component.displayName === 'DtButton',
        );
        for (const prop of record.props.slice(0, 5)) {
          assert.ok(
            text.includes(`\`${prop.name}\` (${prop.type?.name || 'unknown'})`),
          );
          if (prop.description) assert.ok(text.includes(prop.description));
          for (const value of prop.values?.slice(0, 3) ?? [])
            assert.ok(text.includes(value));
        }
        for (const section of ['events', 'slots'])
          for (const record_ of record[section]?.slice(0, 3) ?? [])
            assert.ok(text.includes(record_.name));
        assert.ok(
          text.includes(`import { DtButton } from '@dialpad/dialtone-vue'`),
        );
        assert.ok(text.includes('get_component'));
        assert.ok(text.includes('- examples/button-default: `get_documentation({"id":"examples/button-default"})`'));
        assert.ok(!text.includes('dialtone docs --id'));
        assert.match(text, /sample|preview/i);
      } else if (domain === 'icons') {
        assert.ok(text.includes('**voicemail**'));
        assert.ok(text.includes('DtIconVoicemail'));
        assert.ok(text.includes(`from '@dialpad/dialtone-icons/vue'`));
      } else {
        assert.ok(text.includes('Checkbox'));
        assert.ok(text.includes('get_documentation'));
        assert.ok(text.includes('components/checkbox#'));
      }
    }
    const notes = readable(
      await client.callTool({
        name: 'search_components',
        arguments: { query: 'ariaLabel' },
      }),
    );
    assert.match(notes, /No component named/);
  }));
test('readable exact token themes retrieve all source records and migration metadata', async () =>
  fixture(async (client) => {
    const { tokens } = await import('@dialpad/dialtone-query-core');
    const query = '--dt-color-foreground-primary';
    const expected = Object.entries(tokens[query]).filter(
      ([name]) => name !== 'metadata',
    );
    assert.ok(expected.length > 17, 'fixture must span multiple pages');
    const seen = [];
    let call = {
      name: 'search_tokens',
      arguments: { query, projection: 'themes', limit: 17 },
    };
    for (let page = 0; page < 10; page++) {
      const text = readable(await client.callTool(call));
      const records = [...text.matchAll(/^\d+\. \*\*([^*]+)\*\*/gm)];
      const themes = records.map((match) => match[1]);
      assert.ok(themes.length > 0);
      for (const [index, record] of records.entries()) {
        const block = text.slice(record.index, records[index + 1]?.index);
        const contract = tokens[query][record[1]];
        for (const [field, value] of Object.entries(contract))
          assert.ok(
            block.includes(
              `${field}: ${typeof value === 'string' ? value : JSON.stringify(value)}`,
            ),
          );
      }
      seen.push(...themes);
      const next = nextCall(text);
      if (!next) break;
      assert.ok(next.arguments.offset > (call.arguments.offset ?? 0));
      call = next;
    }
    assert.deepEqual(
      seen,
      expected.map(([theme]) => theme),
    );
    const deprecated = '--dt-font-size-root';
    const text = readable(
      await client.callTool({
        name: 'search_tokens',
        arguments: { query: deprecated, projection: 'themes' },
      }),
    );
    for (const [field, value] of Object.entries(tokens[deprecated].metadata))
      assert.ok(
        text.includes(
          `${field}: ${typeof value === 'string' ? value : JSON.stringify(value)}`,
        ),
      );
    for (const query_ of [
      'color foreground primary',
      'definitely-missing',
      'constructor',
    ]) {
      const missing = readable(
        await client.callTool({
          name: 'search_tokens',
          arguments: { query: query_, projection: 'themes' },
        }),
      );
      assert.match(missing, /No exact/);
      assert.ok(missing.includes('search_tokens'));
    }
  }));
test('selected detail tools retain strict schemas and budgets', async () =>
  fixture(async (client) => {
    for (const [name, arguments_] of [
      ['get_component', { component: 'DtButton', limit: 1.5 }],
      ['get_component', { component: 'DtButton', ignored: true }],
      [
        'get_documentation',
        { id: 'components/checkbox#accessibility', textLimit: 0 },
      ],
      ['get_documentation', { id: ' ', ignored: true }],
    ]) {
      const result = await client.callTool({ name, arguments: arguments_ });
      assert.equal(result.isError, true);
    }
    const detail = structured(
      await client.callTool({
        name: 'get_component',
        arguments: {
          component: 'DtButton',
          projection: 'props',
          field: 'kind',
        },
      }),
    );
    assert.ok(
      detail.budget.estimatedTokens <= detail.budget.maximumEstimatedTokens,
    );
  }));

test('documentation context paginates real references and preserves legacy content/default handling', () => {
  const context = resolveProjectData();
  const id = 'examples/toggle-base-styles';
  const content = module.executeQueryTool('get_documentation', { id, textLimit: 40 }, context).structuredContent;
  assert.deepEqual(content.continuation.arguments, { id, textOffset: 40, textLimit: 40 });
  assert.deepEqual(content.detail.contextRequest, { tool: 'get_documentation', arguments: { id, projection: 'context' } });
  let args = { id, projection: 'context', limit: 1, offset: 0, textOffset: 0, textLimit: 6000 };
  const items = [];
  for (let count = 0; count < 100; count++) {
    const result = module.executeQueryTool('get_documentation', args, context).structuredContent;
    assert.equal(result.match, 'exact');
    assert.equal(result.source.selection, 'bundled');
    assert.equal(result.source.installedCompatibility, 'not_checked');
    assert.ok(result.budget.estimatedTokens <= result.budget.maximumEstimatedTokens);
    items.push(...result.items);
    if (!result.continuation) break;
    assert.equal(result.continuation.arguments.projection, 'context');
    assert.ok(result.continuation.arguments.offset > args.offset);
    args = result.continuation.arguments;
  }
  assert.ok(items.some(item => item.kind === 'documentation' && item.relation === 'source'));
  assert.ok(items.some(item => item.kind === 'component-api' && item.component === 'DtToggle'));
  const access = items.find(item => item.kind === 'documentation' && /accessibility/.test(item.id));
  assert.ok(access);
  assert.equal(module.executeQueryTool('get_documentation', { id: access.id }, context).structuredContent.match, 'exact');
  for (const bad of [{ projection: 'context', textOffset: 1 }, { projection: 'context', textLimit: 40 }, { limit: 2 }, { projection: 'context', extra: true }]) {
    assert.equal(module.executeQueryTool('get_documentation', { id, ...bad }, context).isError, true);
  }
  const utility = module.executeQueryTool('get_documentation', { id: 'examples/utility-word-wrap-normal', projection: 'context' }, context).structuredContent;
  const target = utility.items.find(item => item.kind === 'utility');
  assert.equal(target.name, 'd-ww-normal');
  assert.match(module.executeQueryTool('search_utility_classes', { query: target.name }, context).content[0].text, /d-ww-normal/);
});
test('a component-class pointer credits the component data, and a plain utility result does not', () => {
  const context = resolveProjectData('relative/app');
  const pointer = module.executeQueryTool('search_utility_classes', { query: 'd-link' }, context).content[0].text;
  assert.match(pointer, /\*\*Source:\*\* .*dialtone-css/);
  assert.match(pointer, /\*\*Component source:\*\* bundled; .*dialtone-vue/);
  assert.match(pointer, /bundled component catalog/);
  const utility = module.executeQueryTool('search_utility_classes', { query: 'd-p-100' }, context).content[0].text;
  assert.doesNotMatch(utility, /Component source/);
});
