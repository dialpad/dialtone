/**
 * @fileoverview Look up installed Dialtone components' declared props, from consumer-component-data's metadata.
 */
"use strict";

function tagNameToPascal (name) {
  if (/^[A-Z]/.test(name)) return name;
  return name.split("-").map(s => s.charAt(0).toUpperCase() + s.slice(1)).join("");
}

// The resolver returns one cached array per consumer, so each lookup is built once.
const propsMapCache = new WeakMap();

// displayName → Set of declared prop names. Missing/malformed prop sets remain
// unknown, rather than proving removal.
function componentPropsMap (components) {
  let map = propsMapCache.get(components);
  if (map) return map;
  map = new Map();
  for (const component of components) {
    if (!component || typeof component.displayName !== "string") continue;
    if (!Array.isArray(component.props)) continue;
    const propNames = component.props.map(p => p?.name).filter(s => typeof s === "string");
    map.set(component.displayName, new Set(propNames));
  }
  propsMapCache.set(components, map);
  return map;
}

module.exports = { componentPropsMap, tagNameToPascal };
