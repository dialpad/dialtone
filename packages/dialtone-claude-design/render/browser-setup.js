// Runs in the render page (render/browser-render.mjs) before browser-page.js, which calls window.__pageSetup.
// Turns a docs page's <script setup> into a setup() for its examples: imports are bound from @data JSON, the icons
// package, Dialtone or Vue (window.__dt); page-local example components and docs-only composables stay unbound (their
// examples warn and are skipped). An example's own <script setup> (ownScript) runs in an inner scope after the page's, so it can redeclare a
// page name (const views = …) and its names win.
(function () {
  const IMPORTS = /import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?/g;
  // Every name the docs pages import Dialtone by (the docs site resolves each to the same package).
  const DIALTONE = /^(@dialpad\/dialtone(\/vue3?)?|@dialpad\/dialtone-vue|dialtone-vue)$/;
  // A script's top-level names: the declarations at its first line's indentation. A page can indent its whole script
  // (tabs.md does); a declaration indented further is inside a function, and returning it would throw.
  const declared = (body) => {
    const indent = /^([ \t]*)\S/m.exec(body)?.[1] ?? '';
    return [...body.matchAll(new RegExp(`^${indent}(?:const|let|var|function|async function)\\s+([A-Za-z_$][\\w$]*)`, 'gm'))]
      .map(m => m[1]);
  };

  window.__pageSetup = function pageSetup (script, data, ownScript) {
    const { Vue, Dialtone, Icons } = window.__dt;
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
        else if (DIALTONE.test(from)) bindings[alias ?? orig] = Dialtone[orig];
        else if (from === 'vue') bindings[alias ?? orig] = Vue[orig];
      }
    }
    const body = script.replace(IMPORTS, '');
    const own = (ownScript ?? '').replace(IMPORTS, '');
    const names = declared(body);
    const ownNames = declared(own);
    const params = Object.keys(bindings);
    const outer = [...new Set([...params, ...names])].join(', ');

    const fn = new Function(...params, `${body}\nconst __own = (() => {\ntry {\n${own}\nreturn { ${ownNames.join(', ')} };\n} catch (e) { throw { ownScript: e }; }\n})();\nreturn { ${outer}${outer ? ', ' : ''}...__own };`);
    // A script that throws (a docs-only composable it calls isn't bound) leaves its names undefined. Each one throws the
    // cause when read instead, so an example that reads one fails with it (Vue's errorHandler records it) rather than
    // rendering its lists and labels empty, and an example that reads none still renders. The warnings the script raised
    // before it threw (an inject with no provider) are part of that cause, not the examples'.
    return (warnings = []) => {
      const before = warnings.length;
      try {
        return fn(...params.map(p => bindings[p]));
      } catch (e) {
        const ownScript = typeof e === 'object' && e !== null && 'ownScript' in e;
        const thrown = ownScript ? e.ownScript : e;
        const raised = warnings.splice(before);
        const after = raised.length ? ` (after: ${raised.join('; ')})` : '';
        const cause = `${ownScript ? 'example' : 'page'} script: ${String(thrown?.message ?? thrown)}${after}`;
        const fail = { enumerable: true, get () { throw new Error(cause); } };
        return Object.defineProperties({}, Object.fromEntries([...params, ...names, ...ownNames].map(n => [n, fail])));
      }
    };
  };
})();
