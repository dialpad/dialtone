import '../css/dialtone-globals.less';
import '@dialpad/dialtone-css/lib/dist/dialtone.css';
import 'overlayscrollbars/overlayscrollbars.css';
import { addons } from 'storybook/preview-api';
import { setMode, setBrand, setContrast, initDialtoneTheme } from '@dialpad/dialtone-tokens/themes/config';
import { createThemeController } from './theme-controller.js';
import { installCompareSyncAgent } from './compare-sync-agent.js';

// Storybook shows a representative subset of the full Dialtone theme set, not
// all of it. This list is the only place to edit when that subset changes — the
// toolbar options and the loaded theme map are both derived from it. Paths stay
// literal so Vite can resolve them, and every import starts here at module
// scope, so they load concurrently rather than one after another.
const BRAND_IMPORTS = [
  ['dp', import('@dialpad/dialtone-tokens/themes/dp')],
  ['tmo', import('@dialpad/dialtone-tokens/themes/tmo')],
  ['aegean', import('@dialpad/dialtone-tokens/themes/aegean')],
  ['botany', import('@dialpad/dialtone-tokens/themes/botany')],
  ['buttercream', import('@dialpad/dialtone-tokens/themes/buttercream')],
  ['eucalyptus', import('@dialpad/dialtone-tokens/themes/eucalyptus')],
  ['high-desert', import('@dialpad/dialtone-tokens/themes/high-desert')],
  ['melon', import('@dialpad/dialtone-tokens/themes/melon')],
  ['mulberry', import('@dialpad/dialtone-tokens/themes/mulberry')],
  ['paprika', import('@dialpad/dialtone-tokens/themes/paprika')],
  ['plum', import('@dialpad/dialtone-tokens/themes/plum')],
  ['raincloud', import('@dialpad/dialtone-tokens/themes/raincloud')],
  ['sunflower', import('@dialpad/dialtone-tokens/themes/sunflower')],
  ['verdant-haze', import('@dialpad/dialtone-tokens/themes/verdant-haze')],
  ['prota-deuter', import('@dialpad/dialtone-tokens/themes/prota-deuter')],
  ['trita', import('@dialpad/dialtone-tokens/themes/trita')],
];

// Titles that title-casing the id can't derive.
const BRAND_TITLES = {
  'dp': 'Dialpad',
  'tmo': 'T-Mobile',
  'prota-deuter': 'Protanopia/Deuteranopia',
  'trita': 'Tritanopia',
};

const brandTitle = (id) => BRAND_TITLES[id] ??
  id.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

const highContrastImport = import('@dialpad/dialtone-tokens/themes/high-contrast');
import { MINIMAL_VIEWPORTS } from 'storybook/viewport';
import { setup } from '@storybook/vue3-vite';
import React, { useState, useEffect } from 'react';
import { DocsContainer } from '@storybook/addon-docs/blocks';
import { DARK_MODE_EVENT_NAME } from '@vueless/storybook-dark-mode';
import fixDefaultSlot from '../components/Plugins/FixDefaultSlot';
import { setEmojiAssetUrlSmall, setEmojiAssetUrlLarge, setCustomEmojiUrl, setCustomEmojiJson } from '@/common/emoji';
import customEmojiJson from '@/common/custom-emoji.json';
import { dialtoneDarkTheme, dialtoneLightTheme } from './dialtone-themes.js';
import { DialtoneDocsPage } from './DialtoneDocsPage.js';
import { DtTooltipDirective } from '@/directives/tooltip_directive';
import { DtScrollbarDirective } from '@/directives/scrollbar_directive';
import { DtModeDirective } from '@/directives/mode_directive';
import { DtFocusgroupDirective } from '@/directives/focusgroup_directive';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import { DtStack } from '@/components/Stack';
import { faker } from '@faker-js/faker';

let currentContrast = 'default';
// Initialize dark mode from localStorage (storybook-dark-mode stores it there)
let currentDarkMode = (() => {
  try {
    const storedValue = localStorage.getItem('sb-addon-themes-3');
    if (storedValue) {
      const parsed = JSON.parse(storedValue);
      return parsed.current === 'dark';
    }
  } catch {
    // Ignore errors
  }
  return false; // Default to light mode
})();
let currentBrandTheme = 'dp';
// The controller rejects every update with the same error once a theme chunk fails, so log each
// distinct error once instead of on every story render.
const loggedThemeErrors = new Set();

// initDialtoneTheme is the only source of token CSS here, as Dialtone's setup guide tells
// consumers. Don't also import the static @dialpad/dialtone-tokens/layered/*.css files: every
// token block would then load twice, and the static copy would hide a runtime theming bug.
const themeController = createThemeController({
  brandImports: BRAND_IMPORTS,
  highContrastImport,
  initialize: theme => initDialtoneTheme(theme, 'light', document.documentElement),
  applyMode: mode => setMode(mode, document.documentElement),
  applyBrand: theme => setBrand(theme, document.documentElement),
  applyContrast: theme => setContrast(theme, document.documentElement),
});

const channel = addons.getChannel();

const updateTheme = (isDark, isHighContrast, brandTheme = 'dp') => {
  currentDarkMode = isDark;
  currentContrast = isHighContrast ? 'high' : 'default';
  currentBrandTheme = brandTheme;

  themeController.update({
    mode: isDark ? 'dark' : 'light',
    brand: brandTheme,
    highContrast: isHighContrast,
  }).catch((error) => {
    if (loggedThemeErrors.has(error)) return;

    loggedThemeErrors.add(error);
    console.error(
      '[Storybook] A Dialtone theme failed to load, so mode, brand and contrast switching won\'t apply until you reload.',
      error,
    );
  });
};

channel.on(DARK_MODE_EVENT_NAME, (isDark) => {
  updateTheme(isDark, currentContrast === 'high', currentBrandTheme);
});

// Initialize theme on load with current dark mode state
updateTheme(currentDarkMode, currentContrast === 'high', currentBrandTheme);

// The sync mode of dialtone-react's comparison Storybook. Inert unless that page
// frames this preview and turns sync on.
installCompareSyncAgent();

setEmojiAssetUrlSmall('https://static.dialpadcdn.com/joypixels/png/unicode/32/', '.png');
setEmojiAssetUrlLarge('https://static.dialpadcdn.com/joypixels/svg/unicode/', '.svg');
setCustomEmojiUrl('https://github.githubassets.com/images/icons/emoji/');
setCustomEmojiJson(customEmojiJson);

const StoryRouteView = { render: () => null };

// Stories that set `parameters.router` get a memory router; other stories keep their no-router
// behavior. Pass `true`, or `{ routes, start }` to add routes and push `start` after `/`.
const installStoryRouter = async (app, { routes = [], start } = {}) => {
  const { createMemoryHistory, createRouter } = await import('vue-router');
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [...routes, { path: '/:pathMatch(.*)*', component: StoryRouteView }],
  });
  router.afterEach((to) => {
    console.info(`[storybook-router] ${to.fullPath}`);
  });
  app.use(router);
  await router.push('/');
  if (start) {
    await router.push(start);
  }
};

setup(async (app, storyContext) => {
  app.use(fixDefaultSlot);
  app.use(DtTooltipDirective);
  app.use(DtScrollbarDirective);
  app.use(DtModeDirective);
  app.use(DtFocusgroupDirective);
  app.use(DtFocustrapDirective);
  app.component('DtStack', DtStack);
  // global seed, to make sure results are reproducible on percy and don't change on every reload too.
  faker.seed(6687422389464139);
  const routerOptions = storyContext?.parameters?.router;
  if (routerOptions) {
    await installStoryRouter(app, routerOptions === true ? {} : routerOptions);
  }
});

export default {
  name: 'StorybookPreview',
  globalTypes: {
    theme: {
      description: 'Brand theme',
      defaultValue: 'dp',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: BRAND_IMPORTS.map(([value]) => ({ value, title: brandTitle(value) })),
        dynamicTitle: true,
      },
    },
    contrast: {
      description: 'Contrast level',
      toolbar: {
        title: 'Contrast',
        icon: 'contrast',
        items: [
          { value: 'default', icon: 'circlehollow', title: 'Default contrast' },
          { value: 'high', icon: 'circle', title: 'High contrast' },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    throwPlayFunctionExceptions: true,
    a11y: {
      config: {
        // This is a legitimate color contrast issue that needs to be fixed by the design team in the future.
        rules: [
          {
            id: 'color-contrast',
            reviewOnFail: true,
          },
        ],
      },
    },

    controls: {
      expanded: true,
      sort: 'requiredFirst',
    },

    viewport: {
      options: MINIMAL_VIEWPORTS,
    },

    options: {
      showPanel: 'bottom',
      storySort: {
        method: 'alphabetical',
        // Make sure the docs come first
        order: [
          'Welcome',
          'Docs',
          [
            'Component Driven Development',
            [
              'Yeoman Generator',
              'Unit Tests',
            ],
            'Storybook',
            [
              'Getting Started',
              'File Structure',
              'Writing Stories',
              'Addons',
              'Writing Documentation',
            ],
            'Templates',
            [
              'Component',
              'SFC Component Story Template',
              'Stories',
              'MDX Documentation',
              'Unit Tests',
              'Pull Request',
            ],
          ],
        ],
      },
    },

    backgrounds: { disabled: true },
    docs: {
      page: DialtoneDocsPage,
      container: ({ children, ...props }) => {
        const [isDark, setDark] = useState(false);
        const channel = addons.getChannel();

        channel.on(DARK_MODE_EVENT_NAME, (isDark) => {
          setMode(isDark ? 'dark' : 'light', document.documentElement);
        });

        useEffect(() => {
          channel.on(DARK_MODE_EVENT_NAME, setDark);
          return () => {
            channel.off(DARK_MODE_EVENT_NAME, setDark);
          };
        }, [channel, setDark]);

        return React.createElement(
          DocsContainer,
          { theme: isDark ? dialtoneDarkTheme : dialtoneLightTheme, context: props.context },
          children,
        );
      },
    },

    percy: { globalShow: true },
  },
  decorators: [
    (story, context) => {
      const isHighContrast = context.globals.contrast === 'high';
      const brandTheme = context.globals.theme || 'dp';
      updateTheme(currentDarkMode, isHighContrast, brandTheme);
      return story();
    },
  ],

  // Hold the first render until the base theme's tokens are in the page.
  beforeAll: () => themeController.ready,

  tags: ['autodocs'],
};
