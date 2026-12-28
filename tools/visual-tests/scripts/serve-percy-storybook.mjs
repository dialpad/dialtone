import { createRequire } from 'node:module';
import path from 'node:path';
import { repoRoot } from '../lib/provenance.mjs';
const root = path.resolve(process.env.PERCY_PARITY_SOURCE_ROOT || repoRoot);
const { createServer } = createRequire(path.join(root, 'package.json'))(
  'http-server',
);
const server = createServer({
  root: path.join(root, 'packages/dialtone-vue/storybook-static'),
  cache: -1,
});
server.listen(Number(process.argv[2]), '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => server.close(() => process.exit()));
