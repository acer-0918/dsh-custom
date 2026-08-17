/**
 * usage-balance gateway: the DeepSeek balance fetch over a stubbed fetch and
 * key, covering the unavailable/success paths without a network call.
 */
import { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import UsageBalanceGateway from '../src/index.ts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

function gateway(): UsageBalanceGateway {
  return new UsageBalanceGateway(new Context())
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('UsageBalanceGateway', () => {
  it('returns an unavailable snapshot without a key', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', '')
    expect(await gateway().getBalance()).toEqual({ currency: 'CNY', totalBalance: '', available: false })
  })

  it('returns an unavailable snapshot on a non-2xx response', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', 'sk-test')
    vi.stubGlobal('fetch', async () => new Response('', { status: 401 }))
    expect(await gateway().getBalance()).toEqual({ currency: 'CNY', totalBalance: '', available: false })
  })

  it('returns the balance from a successful response', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', 'sk-test')
    vi.stubGlobal('fetch', async () => jsonResponse({
      is_available: true,
      balance_infos: [{ currency: 'CNY', total_balance: '110.00' }],
    }))
    expect(await gateway().getBalance()).toEqual({ currency: 'CNY', totalBalance: '110.00', available: true })
  })

  it('returns an unavailable snapshot when a request throws', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', 'sk-test')
    vi.stubGlobal('fetch', async () => { throw new Error('network') })
    expect(await gateway().getBalance()).toEqual({ currency: 'CNY', totalBalance: '', available: false })
  })

  it('rejects malformed and empty successful payloads at the wire boundary', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', 'sk-test')
    for (const body of [
      { is_available: 'yes', balance_infos: [] },
      { is_available: true, balance_infos: [] },
      { is_available: true, balance_infos: [{ currency: 'CNY', total_balance: 110 }] },
    ]) {
      vi.stubGlobal('fetch', async () => jsonResponse(body))
      expect(await gateway().getBalance()).toEqual({ currency: 'CNY', totalBalance: '', available: false })
    }
  })

  it('resolves the key through the credentials seam when mounted', async () => {
    vi.stubGlobal('fetch', async () => jsonResponse({
      is_available: true,
      balance_infos: [{ currency: 'CNY', total_balance: '88.00' }],
    }))
    const ctx = new Context()
    ctx.provide('credentials', { resolve: async () => ({ value: 'sk-cred', source: 'file' }) })
    expect(await new UsageBalanceGateway(ctx).getBalance()).toEqual({
      currency: 'CNY', totalBalance: '88.00', available: true,
    })
  })
})
