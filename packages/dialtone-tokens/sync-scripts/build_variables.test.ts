// @vitest-environment node
import { expect, it } from 'vitest'

import { convert } from './build_variables.js'
import { resolveModes } from './resolve_tokens.js'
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
