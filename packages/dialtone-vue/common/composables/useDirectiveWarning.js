import { getCurrentInstance, watch } from 'vue';

// The directives components resolve by name from the app: what a component loses without one, and how to register it.
const DIRECTIVES = {
  'dt-focustrap': {
    lost: (name) => `Tab moves focus out of ${name}`,
    register: 'app.use(DtFocustrapDirective)',
  },
  'dt-scrollbar': {
    lost: (name) => `${name} keeps the native scrollbar`,
    register: 'app.use(DtScrollbarDirective) and import \'overlayscrollbars/overlayscrollbars.css\'',
  },
  'dt-tooltip': {
    lost: (name) => `${name}'s tooltips don't show`,
    register: 'app.use(DtTooltipDirective)',
  },
};

// The directives each app has already been told about: one note per directive, from the first component that needs it.
const notedByApp = new WeakMap();

/**
 * Dev-only: notes, once per app, that a component needs a directive the app hasn't registered. Vue's own warning
 * names the directive but not what's lost or how to register it.
 *
 * @param {string} componentName - shown in the message, e.g. 'DtModal'
 * @param {'dt-focustrap' | 'dt-scrollbar' | 'dt-tooltip'} directive - the name the component resolves
 * @param {() => unknown} isUsed - truthy while the component's props make it use the directive
 */
export function useDirectiveWarning (componentName, directive, isUsed = () => true) {
  if (process.env.NODE_ENV === 'production') return;

  const { app, directives } = getCurrentInstance().appContext;

  watch(isUsed, (used) => {
    if (!notedByApp.has(app)) notedByApp.set(app, new Set());
    const noted = notedByApp.get(app);
    if (!used || directives[directive] || noted.has(directive)) return;

    noted.add(directive);
    const { lost, register } = DIRECTIVES[directive];
    console.info(`[Dialtone] ${componentName}: this app hasn't registered v-${directive}, so ${lost(componentName)}. ` +
      `Register it once with ${register}.`);
  }, { immediate: true });
}
