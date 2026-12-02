import { expect, it } from 'vitest';
import {
  getCombinatorPresetSlugs,
} from '@workspaceRoot/apps/dialtone-documentation/docs/.vuepress/theme/utils/componentCombinator.js';
import variantBank from './variants.js';

it.each(Object.entries(variantBank()))('%s has nonempty, unique playground preset slugs', (_component, bank) => {
  const namesBySlug = new Map();
  for (const [name, slug] of Object.entries(getCombinatorPresetSlugs(bank))) {
    const names = namesBySlug.get(slug) ?? [];
    names.push(name);
    namesBySlug.set(slug, names);
  }

  expect(namesBySlug.get('') ?? []).toEqual([]);
  expect([...namesBySlug].filter(([, names]) => names.length > 1)).toEqual([]);
});
