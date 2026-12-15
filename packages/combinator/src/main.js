import { createApp } from 'vue';
import App from './App.vue';
import * as dialtoneVue from '@dialpad/dialtone-vue';
import * as dialtoneIcons from '@dialpad/dialtone-icons/vue';

import '@dialpad/dialtone-css';
import './assets/transitions.less';

import '@dialpad/dialtone-tokens/layered/tokens-core.css';
import '@dialpad/dialtone-tokens/layered/tokens-base-colors.css';
import '@dialpad/dialtone-tokens/layered/tokens-dp-colors.css';
import '@dialpad/dialtone-tokens/themes/dp';
import { setMode } from '@dialpad/dialtone-tokens/themes/config';

import 'overlayscrollbars/overlayscrollbars.css';

const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
setMode(prefersDark ? 'dark' : 'light');

const app = createApp(App);

// Install every directive plugin, and register all Dt* components globally. Directives first: a directive plugin
// such as DtScrollbarDirective also has a name, which would otherwise register it as a component.
Object.entries(dialtoneVue).forEach(([name, component]) => {
  if (name.endsWith('Directive')) {
    app.use(component);
  } else if (name.startsWith('Dt') && typeof component === 'object' && component.name) {
    app.component(name, component);
  }
});

// Register all DtIcon* components globally
Object.entries(dialtoneIcons).forEach(([name, component]) => {
  if (name.startsWith('DtIcon')) {
    app.component(name, component);
  }
});

app.mount('#app');
