// Browser bundle for render/browser-render.mjs: Vue with its template compiler, the workspace's @dialpad/dialtone Vue
// components and @dialpad/dialtone-icons, exposed on window.__dt. Built with esbuild (vue aliased to the full build,
// the two Dialtone packages to the workspace's builds).
import * as Vue from 'vue';
import * as Dialtone from '@dialpad/dialtone/vue';
import * as Icons from '@dialpad/dialtone-icons/vue';

window.__dt = { Vue, Dialtone, Icons };
