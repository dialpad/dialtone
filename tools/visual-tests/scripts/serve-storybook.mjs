import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../../../package.json', import.meta.url));
const { createServer } = require('http-server');
const root = fileURLToPath(new URL('../../../packages/dialtone-vue/storybook-static/', import.meta.url));
const server = createServer({ root, cache: -1 });
server.listen(Number(process.argv[2]), '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit()));
