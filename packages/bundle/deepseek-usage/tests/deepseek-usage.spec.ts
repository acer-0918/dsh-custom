import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as yaml from 'js-yaml'
import { entryListSchema } from '@deepseek-ai/cordis-plugin-include'

describe('dsh-deepseek-usage bundle', () => {
  it('declares one parseable layer containing all three owned plugin rows', () => {
    const root = fileURLToPath(new URL('..', import.meta.url))
    const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>
      dsh?: { bundle?: { patch?: string } }
    }
    expect(manifest.dsh?.bundle?.patch).toBe('./cordis.patch.yml')
    const parsed = yaml.load(
      readFileSync(resolve(root, manifest.dsh!.bundle!.patch!), 'utf8'),
      { schema: entryListSchema },
    ) as Array<{ insert?: Array<{ id: string; name: string }> }>
    expect(parsed.flatMap(entry => entry.insert ?? [])).toEqual([
      { id: 'usage-balance', name: '@deepseek-ai/dsh-host-usage-balance' },
      { id: 'ui-token-cost', name: '@deepseek-ai/dsh-client-ui-token-cost' },
      { id: 'ui-usage', name: '@deepseek-ai/dsh-client-ui-usage' },
    ])
    expect(Object.keys(manifest.dependencies ?? {})).toEqual([
      '@deepseek-ai/dsh-client-ui-token-cost',
      '@deepseek-ai/dsh-client-ui-usage',
      '@deepseek-ai/dsh-host-usage-balance',
    ])
  })
})
