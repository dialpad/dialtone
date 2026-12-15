// Runs in the render page (render/browser-render.mjs) before browser-page.js, which calls window.__pageSetup.
// Turns a docs page's <script setup> into a setup() for its examples: imports are bound from @data JSON, the icons
// package, Dialtone or Vue (window.__dt); page-local example components stay unbound (their examples warn and are
// skipped). An example's own <script setup> (ownScript) runs in an inner scope after the page's, so it can redeclare a
// page name (const views = …) and its names win.
(function () {
  const IMPORTS = /import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?/g;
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
  };
})();
