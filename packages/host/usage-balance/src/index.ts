/**
 * DeepSeek account balance Remote, node half: reads the account balance from the
 * DeepSeek API for the browser-side usage panel. The key resolves through the
 * optional `credentials` seam (falling back to `DEEPSEEK_API_KEY`); the endpoint
 * is the DeepSeek API's fixed balance route.
 */
import type { Context } from '@deepseek-ai/cordis'
import { z } from 'zod'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import { TypertRemoteService, Remote } from '@deepseek-ai/dsh-typert-protocol'
import type { UsageBalanceSnapshot } from './types.ts'

export type * from './types.ts'

/** DeepSeek API balance endpoint (fixed product route, not a tunable). */
const BALANCE_URL = 'https://api.deepseek.com/user/balance'

const balanceResponseSchema = z.object({
  is_available: z.boolean(),
  balance_infos: z.array(z.object({
    currency: z.string().min(1),
    total_balance: z.string().min(1),
  })),
})

const UNAVAILABLE_BALANCE: UsageBalanceSnapshot = {
  currency: 'CNY',
  totalBalance: '',
  available: false,
}

/** Remote-only service exposing the DeepSeek account balance. */
export class UsageBalanceGateway extends TypertRemoteService {
  constructor(ctx: Context) {
    super(ctx, 'usageBalance')
  }

  /**
   * Fetch the account balance. An absent key, a non-2xx response, a missing
   * balance entry, malformed JSON fields, or any transport failure resolves to
   * an unavailable snapshot rather than throwing, so the panel can render its empty state.
   * @returns the balance snapshot, or an unavailable snapshot when it cannot be read.
   */
  @Remote('getBalance')
  async getBalance(): Promise<UsageBalanceSnapshot> {
    const key = await this.resolveApiKey()
    if (key === undefined || key === '') return UNAVAILABLE_BALANCE
    try {
      const response = await fetch(BALANCE_URL, {
        headers: { Authorization: `Bearer ${key}` },
      })
      if (!response.ok) return UNAVAILABLE_BALANCE
      const parsed = balanceResponseSchema.safeParse(await response.json())
      if (!parsed.success) return UNAVAILABLE_BALANCE
      const info = parsed.data.balance_infos[0]
      if (info === undefined) return UNAVAILABLE_BALANCE
      return {
        currency: info.currency,
        totalBalance: info.total_balance,
        available: parsed.data.is_available,
      }
    } catch {
      // Network and JSON-decoding failures share the Remote's documented unavailable state.
      return UNAVAILABLE_BALANCE
    }
  }

  /**
   * Resolve the DeepSeek API key through the credentials seam when mounted,
   * otherwise from the process environment — one read per call so a changed
   * credential reaches the next operation.
   * @returns the non-empty key, or undefined while unconfigured.
   */
  private async resolveApiKey(): Promise<string | undefined> {
    const credentials = this.ctx.get('credentials')
    if (credentials !== undefined) {
      const hit = await credentials.resolve(credentialRef('DEEPSEEK_API_KEY'))
      if (hit !== undefined) return hit.value
    }
    return process.env.DEEPSEEK_API_KEY
  }
}

export default UsageBalanceGateway
