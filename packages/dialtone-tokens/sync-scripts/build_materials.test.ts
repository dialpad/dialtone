// @vitest-environment node
import { expect, it } from 'vitest'
import { overridesFor } from './build_materials.js'
import type { ResolvedToken } from './resolve_tokens.js'

function token (name: string, dark: string): ResolvedToken {
  return {
    name, type: 'dimension', filePath: 'test', cssName: name.replaceAll('.', '-'),
    modes: {
      light: { raw: '2px', resolved: '2px', alias: null },
      dark: { raw: dark, resolved: dark, alias: null },
    },
  }
}

it('doubles standalone blur but preserves shadow blur in material overrides', () => {
  const names = ['blur.50', 'shadow.small.1.blur']
  const parent = new Map(names.map(name => [name, token(name, '2px')]))
  const material = names.map(name => token(name, '4px'))

  expect(overridesFor(parent, material, new Map(names.map(name => [name, 'FLOAT'])))).toEqual({
    overrides: [
      { name: 'blur.50', mode: 'dark', value: 8 },
      { name: 'shadow.small.1.blur', mode: 'dark', value: 4 },
    ],
    unconvertible: [],
  })
})
