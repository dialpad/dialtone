<script>
import { compile, getCurrentInstance, h, isRef, reactive, toRaw, watch } from 'vue';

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

// Internal prop that carries the slot bindings into the slot instance. DtcNode passes a new
// object on every render, so the instance re-renders whenever DtcNode does, as a remount used to.
const BINDINGS_PROP = 'dtcNodeBindings';

/**
 * Builds the component a slot template renders as. DtcNode keeps it while the template and
 * library are unchanged, so Vue patches the slot's elements instead of replacing them.
 *
 * Each instance holds its own reactive copy of the bindings, starting from the current ones,
 * and replaces values as the bindings change. Template names resolve against it before any
 * data a host's global mixin adds.
 *
 * @param {Function} render - Compiled render function for the slot template.
 * @param {object} library - Components the template can use.
 * @returns {object} Component definition.
 */
function slotDefinition (render, library) {
  return {
    components: library,
    props: { [BINDINGS_PROP]: { type: Object, required: true } },
    setup (props) {
      const state = reactive({});
      watch(() => props[BINDINGS_PROP], bindings => {
        const current = toRaw(state);
        for (const key of Object.keys(bindings)) {
          // Assigning a plain value over a ref writes into the ref, which belongs to whoever passed it.
          if (isRef(current[key]) && !isRef(bindings[key])) delete state[key];
        }
        Object.assign(state, bindings);
      }, { immediate: true });
      return state;
    },
    render,
  };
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
    /**
     * A change rebuilds the slot content, as a Combinator control edit does. DtcNode itself stays,
     * so the last valid render still shows while a slot draft doesn't compile.
     */
    generation: {
      type: Number,
      default: 0,
    },
    history: {
      type: Object,
      default: () => ({}),
    },
  },
  setup (props) {
    const { appContext } = getCurrentInstance();
    // Definition for lastValidRender and the current library. A new one replaces the slot's
    // elements, losing focus and any state held inside the demo.
    let definition = null;

    return () => {
      const { history } = props;
      const entry = compileTemplate(props.template, appContext);
      if (entry.render) {
        history.lastValidRender = entry.render;
      } else if (!entry.warned) {
        entry.warned = true;
        console.warn(
          `[DtcNode] Slot template does not compile (${entry.error?.message}); showing the last valid render.`,
          props.template,
        );
      }
      const { lastValidRender } = history;
      if (!lastValidRender) return null;

      if (definition?.render !== lastValidRender || definition.components !== props.library) {
        definition = slotDefinition(lastValidRender, props.library);
      }
      const bindings = {
        ...props.scope,
        ...(props.scopeName ? { [props.scopeName]: props.scope } : {}),
      };
      return h(definition, {
        // Vue's instance proxy remembers a name it could not find, so a key the bindings gain
        // later would stay undefined. A different set of keys, or a new generation, gets a new instance.
        key: JSON.stringify([props.generation, ...Object.keys(bindings).sort()]),
        [BINDINGS_PROP]: bindings,
      });
    };
  },
};
</script>
