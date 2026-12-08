<script>
import { compile, getCurrentInstance, h, reactive, watch } from 'vue';

// Compiled slot templates keyed by template string: { render } or { error, warned }.
// Never evicted: Vue's compile() caches every result itself, including the partial render
// of a template that failed, and returns it on a repeat call without reporting the error
// again. Each string must reach compile() only once for its errors to be seen.
const compiledTemplates = new Map();

/**
 * Compiles a slot template once and caches the result, including failures, so a template
 * that doesn't compile never reaches a render. Typing into a slot editor passes through
 * invalid markup (`<dt-text>Hello</dt-t`); compiling it inside a render throws (in
 * production builds) mid-patch and leaves the preview's vnode tree broken for the next render.
 *
 * @param {string} template - Vue template string.
 * @param {object} appContext - App context of the rendering instance; its compiler options apply.
 * @returns {{ render?: Function, error?: Error, warned?: boolean }} Cache entry.
 */
function compileTemplate (template, appContext) {
  if (compiledTemplates.has(template)) return compiledTemplates.get(template);

  const { config } = appContext;
  let error;
  let render;
  try {
    render = compile(template, {
      isCustomElement: config.isCustomElement,
      ...config.compilerOptions,
      onError: compileError => { error ??= compileError; },
    });
  } catch (compileError) {
    error = compileError;
  }

  const entry = error ? { error, warned: false } : { render };
  compiledTemplates.set(template, entry);
  return entry;
}

export default {
  name: 'DtcNode',
  props: {
    template: {
      type: String,
      required: true,
    },
    library: {
      type: Object,
      default: () => {},
    },
    scope: {
      type: Object,
      default: () => ({}),
    },
    scopeName: {
      type: String,
      default: '',
    },
  },
  setup (props) {
    const { appContext } = getCurrentInstance();
    // Last template that compiled: shown while the current one doesn't.
    let lastValidRender = null;
    // Definition for lastValidRender and the current library. Reusing it lets Vue patch the
    // slot's elements on a re-render; a new definition replaces them, losing focus and any
    // state held inside the demo.
    let definition = null;
    // The slot's data. A reused definition's instance outlives one scope, so data follows
    // the scope prop instead of copying it once.
    const data = reactive({});

    watch([() => props.scope, () => props.scopeName], ([scope, scopeName]) => {
      const next = { ...scope, ...(scopeName ? { [scopeName]: scope } : {}) };
      for (const key of Object.keys(data)) {
        if (!Object.hasOwn(next, key)) delete data[key];
      }
      Object.assign(data, next);
    }, { immediate: true });

    return () => {
      const entry = compileTemplate(props.template, appContext);
      if (entry.render) {
        lastValidRender = entry.render;
      } else if (!entry.warned) {
        entry.warned = true;
        console.warn(
          `[DtcNode] Slot template does not compile (${entry.error?.message}); showing the last valid render.`,
          props.template,
        );
      }
      if (!lastValidRender) return null;

      if (definition?.render !== lastValidRender || definition.components !== props.library) {
        definition = { components: props.library, data: () => data, render: lastValidRender };
      }
      // Vue's instance proxy remembers a name it could not find, so a key the scope gains later
      // would stay undefined. A different set of keys gets a new instance.
      return h(definition, { key: Object.keys(data).sort().join() });
    };
  },
};
</script>
