// Runs in the render page (render/browser-render.mjs), after the bundle that sets window.__dt.
// window.__renderItem mounts one Vue template with Dialtone's components in a fresh host element, waits for the
// components' post-mount updates to settle, and returns the host's HTML and any Vue or console warnings.
(function () {
  const { Vue, Dialtone, Icons } = window.__dt;

  // Turns a docs page's <script setup> into a setup() for its examples: imports are bound from @data JSON, the icons
  // package, Dialtone or Vue; page-local example components stay unbound (their examples warn and are skipped).
  // An example's own <script setup> (ownScript) runs in an inner scope after the page's, so it can redeclare a page
  // name (const views = …) and its names win.
  const IMPORTS = /import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?/g;
  const declared = (body) => [
    ...body.matchAll(/^(?:const|let|var|function|async function)\s+([A-Za-z_$][\w$]*)/gm),
  ].map(m => m[1]);
  function pageSetup (script, data, ownScript) {
    script = script ?? '';
    if (!script.trim() && !(ownScript && ownScript.trim())) return undefined;
    const bindings = {};
    for (const m of `${script}\n${ownScript ?? ''}`.matchAll(/import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?/g)) {
      const [, what, from] = m;
      const named = (/\{([\s\S]*)\}/.exec(what)?.[1] ?? '').split(',').map(s => s.trim()).filter(Boolean);
      for (const n of named) {
        const [orig, alias] = n.split(/\s+as\s+/).map(s => s.trim());
        const json = /^@data\/([\w-]+)\.json$/.exec(from);
        if (json && data && data[json[1]]) bindings[alias ?? orig] = data[json[1]][orig];
        else if (/dialtone-icons/.test(from)) bindings[alias ?? orig] = Icons[orig];
        else if (/^@dialpad\/dialtone(\/vue3?)?$/.test(from)) bindings[alias ?? orig] = Dialtone[orig];
        else if (from === 'vue') bindings[alias ?? orig] = Vue[orig];
      }
    }
    const body = script.replace(IMPORTS, '');
    const own = (ownScript ?? '').replace(IMPORTS, '');
    const names = declared(body);
    const ownNames = declared(own);
    const params = Object.keys(bindings);
    const outer = [...new Set([...params, ...names])].join(', ');

    const fn = new Function(...params, `${body}\nconst __own = (() => {\n${own}\nreturn { ${ownNames.join(', ')} };\n})();\nreturn { ${outer}${outer ? ', ' : ''}...__own };`);
    return () => { try { return fn(...params.map(p => bindings[p])); } catch { return {}; } };
  }

  // A PRNG seeded from the template, so components that make random ids or values render the same every run.
  function seeded (text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return () => {
      h = (h + 0x6D2B79F5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  // Mounted hooks, the re-renders they cause, and positioning that runs on the next frames.
  async function settle () {
    for (let i = 0; i < 4; i++) { await Vue.nextTick(); await frame(); }
    await wait(60);
    await Vue.nextTick();
    await frame();
  }

  const BUILT_IN = new Set(['if', 'else', 'else-if', 'for', 'show', 'model', 'bind', 'on', 'html', 'text', 'slot', 'once', 'memo', 'cloak', 'pre']);

  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0;
  };

  // frame: { width, height, click?, layer } renders a state frame: the host is the frame (at the page's origin, the
  // viewport sized to it), an optional click opens a component that has no open prop, layers teleported to the
  // body move into the frame at the same offsets, and the layer selector is checked before the capture.
  // The size the visible content takes in the host (block elements fill its width; a hidden element doesn't count).
  const extent = (host) => {
    const h = host.getBoundingClientRect();
    let w = 0;
    let y = 0;
    for (const el of host.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      w = Math.max(w, r.right - h.left);
      y = Math.max(y, r.bottom - h.top);
    }
    return { width: Math.round(w), height: Math.round(y) };
  };

  // layers: also return, apart from the host's HTML, the layers a component teleported to the body (an open
  // dropdown's menu), so a sweep can see their classes without a state frame.
  // routerLink: a stand-in RouterLink for templates that link with `to` (a Combinator preset's <dt-link to="…">),
  // rendered as vue-router does, an <a> with the href.
  const RouterLink = { props: { to: { type: [String, Object], default: '' } }, template: '<a :href="typeof to === \'string\' ? to : \'#\'"><slot /></a>' };
  window.__renderItem = async function ({
    template,
    script,
    ownScript,
    data,
    width = 640,
    seedText,
    frame,
    layers,
    routerLink,
  }) {
    Math.random = seeded(seedText ?? template);
    const warnings = [];
    let setup;
    try { setup = pageSetup(script, data, ownScript); } catch (e) { return { html: '', warnings: [`script: ${String(e.message ?? e)}`] }; }
    const host = document.createElement('div');
    host.className = 'render-host';
    host.style.width = `${frame ? frame.width : width}px`;
    if (frame) { host.style.height = `${frame.height}px`; host.style.position = 'relative'; }
    document.body.appendChild(host);
    const app = Vue.createApp({ template, setup });
    app.config.warnHandler = (msg) => warnings.push(String(msg).split('\n')[0]);
    app.config.errorHandler = (err) => warnings.push(`error: ${String(err?.message ?? err).split('\n')[0]}`);
    for (const [k, v] of Object.entries(Dialtone)) if (/^Dt[A-Z]/.test(k) && v && typeof v === 'object') app.component(k, v);
    for (const [k, v] of Object.entries(Icons)) if (/^DtIcon|^DtIllustration/.test(k)) app.component(k, v);
    if (routerLink) app.component('RouterLink', RouterLink);
    // Dialtone's directives (v-dt-tooltip, v-dt-scrollbar, v-dt-focustrap…) only add behavior; a static capture keeps
    // the element and leaves the behavior out, as the server render did. v-dt-mode is the exception: it sets the
    // element's mode (data-dt-mode, which clean() turns into data-theme), so it runs as Dialtone ships it.
    const names = new Set(['dt-scrollbar', 'dt-tooltip', 'dt-focustrap']);
    if (Dialtone.DtModeDirective) app.use(Dialtone.DtModeDirective); else names.add('dt-mode');
    for (const m of template.matchAll(/\sv-([a-z][a-z0-9-]*)/g)) if (!BUILT_IN.has(m[1]) && !(m[1] === 'dt-mode' && Dialtone.DtModeDirective)) names.add(m[1]);
    for (const n of names) app.directive(n, {});
    const warn = console.warn;
    const error = console.error;
    console.warn = (...a) => warnings.push(a.map(String).join(' ').split('\n')[0]);
    console.error = (...a) => warnings.push(`error: ${a.map(String).join(' ').split('\n')[0]}`);
    // A checkbox's mixed state is a DOM property (indeterminate) that HTML can't carry: Dialtone styles the same state
    // with its d-checkbox--indeterminate modifier, so the capture adds it to every indeterminate checkbox.
    // A textarea's text is its value property too: DtInput sets it in mounted(), which the textarea's markup doesn't
    // carry. The capture writes each value into the textarea's text, so a filled example keeps its text in the HTML.
    const captureDomState = () => {
      for (const el of host.querySelectorAll('input[type="checkbox"]')) if (el.indeterminate) el.classList.add('d-checkbox--indeterminate');
      for (const el of document.body.querySelectorAll('textarea')) if (el.value !== el.textContent) el.textContent = el.value;
    };
    try {
      app.mount(host);
      await settle();
      captureDomState();
      if (!frame) {
        const out = { html: host.innerHTML, warnings, box: extent(host) };
        if (layers) out.layers = [...document.body.children].filter(n => n !== host && n.tagName !== 'SCRIPT').map(n => n.outerHTML).join('');
        return out;
      }
      if (frame.click) {
        const target = host.querySelector(frame.click);
        if (target) { target.click(); await settle(); captureDomState(); } else warnings.push(`click target not found: ${frame.click}`);
      }
      for (const n of [...document.body.children]) if (n !== host && n.tagName !== 'SCRIPT') host.appendChild(n);
      const layerEl = [...host.querySelectorAll(frame.layer)].find(visible) ?? host.querySelector(frame.layer);
      return { html: host.innerHTML, warnings, layer: { found: !!layerEl, visible: visible(layerEl) } };
    } finally {
      console.warn = warn;
      console.error = error;
      try { app.unmount(); } catch { /* already gone */ }
      host.remove();
      // Anything a component appended to the body (a teleported layer) goes with it.
      for (const n of [...document.body.children]) if (n.tagName !== 'SCRIPT') n.remove();
    }
  };
  window.__ready = true;
})();
