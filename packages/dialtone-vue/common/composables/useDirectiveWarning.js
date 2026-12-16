import { camelize, capitalize, getCurrentInstance, watch } from 'vue';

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
// Keyed by app context, not app: a component rendered with Vue's render() and no app has a shared context whose
// app is null.
const notedByAppContext = new WeakMap();

// Bundlers replace process.env.NODE_ENV with a string, and most don't define process in the browser, so a
// typeof process check would also silence development builds. With no bundler the read throws: stay silent.
function isProduction () {
  try {
    return process.env.NODE_ENV === 'production';
  } catch {
    return true;
  }
}

// The names Vue's directive lookup accepts for a kebab-case name.
function isRegistered (directives, name) {
  const camelName = camelize(name);
  return directives[name] || directives[camelName] || directives[capitalize(camelName)];
}

/**
 * Dev-only: notes, once per directive per app, that a component needs a directive the app hasn't registered. Vue's own warning
 * names the directive but not what's lost or how to register it.
 *
 * @param {string} componentName - shown in the message, e.g. 'DtModal'
 * @param {'dt-focustrap' | 'dt-scrollbar' | 'dt-tooltip'} directive - the name the component resolves
 * @param {() => unknown} isUsed - truthy while the component's props make it use the directive
 */
export function useDirectiveWarning (componentName, directive, isUsed = () => true) {
  if (isProduction()) return;

  const { appContext } = getCurrentInstance();
  const needsNote = () => !isRegistered(appContext.directives, directive) &&
    !notedByAppContext.get(appContext)?.has(directive);
  // The usual case, a registered directive, needs no watcher.
  if (!needsNote()) return;

  watch(isUsed, (used) => {
    if (!used || !needsNote()) return;

    if (!notedByAppContext.has(appContext)) notedByAppContext.set(appContext, new Set());
    notedByAppContext.get(appContext).add(directive);
    const { lost, register } = DIRECTIVES[directive];
    console.info(`[Dialtone] ${componentName}: this app hasn't registered v-${directive}, so ${lost(componentName)}. ` +
      `Register it once with ${register}.`);
  }, { immediate: true });
}
