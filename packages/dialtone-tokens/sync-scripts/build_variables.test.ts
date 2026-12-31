// @vitest-environment node
import { expect, it } from 'vitest'

import { convert, resolveCollectionTokens } from './build_variables.js'
import { resolveModes } from './resolve_tokens.js'
import { generatePostVariablesPayload } from './token_import.js'
import { classify } from './variable_policy.js'

it('doubles only the standalone blur scale when exporting Figma variables', async () => {
  const { tokens } = await resolveModes('base', ['light', 'dark'])
  const { emit } = classify(tokens)
  const { files } = convert(emit, { name: 'Test', fileKey: undefined })

  for (const mode of ['Light', 'Dark']) {
    const variables = files[`Test.${mode}.json`]
    expect(variables['blur/0'].$value).toBe(0)
    expect(variables['blur/50'].$value).toBe(8)
    expect(variables['blur/100'].$value).toBe(16)
    expect(variables['blur/200'].$value).toBe(32)
    expect(variables['blur/1600'].$value).toBe(256)
    expect(variables['blur/50'].$extensions?.['com.figma']?.codeSyntax?.WEB).toBe('var(--dt-blur-50)')
    expect(variables['shadow/small/1/blur'].$value).toBe(4)
    expect(variables['spacing/50'].$value).toBe(4)
  }
}, 30_000)

it('passes Figma export checks and creates blur between shadows and component variables', async () => {
  const { emit, violations } = classify(await resolveCollectionTokens())
  expect(violations).toEqual([])

  const { files, unconvertible, unresolvedFonts } = convert(emit, { name: 'Test', fileKey: undefined })
  expect(unconvertible).toEqual([])
  expect(unresolvedFonts).toEqual([])

  const payload = generatePostVariablesPayload(files, {
    status: 200,
    error: false,
    meta: { variableCollections: {}, variables: {} },
  })

  const names = payload.variables!.filter(v => v.action === 'CREATE').map(v => v.name)
  const blur = [0, 1, 25, 50, 75, 100, 200, 250, 400, 600, 800, 1200, 1600].map(stop => `blur/${stop}`)
  const start = names.indexOf('blur/0')
  expect(names[start - 1]).toMatch(/^shadow\//)
  expect(names.slice(start, start + blur.length)).toEqual(blur)
  expect(names[start + blur.length]).toMatch(/^inputs\//)
}, 30_000)
