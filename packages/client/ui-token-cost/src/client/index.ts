/**
 * Token-cost plugin, browser half: registers per-turn and session readouts.
 * Pricing, projection, derivation, and copy live in this package, so composing
 * the plugin out removes both surfaces and their durable projection.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { DeepSeekPricing } from '../pricing.ts'
import { priceTier } from '../pricing.ts'
import { TurnCostRow } from './TurnCostRow.tsx'
import { SessionCost } from './SessionCost.tsx'
import { selectTurnCost } from './turn-cost.ts'
import { en, NS, zh, type TokenCostKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Turn-cost readout copy. */
    'tokenCost': TokenCostKey
  }
}

export {
  DEEPSEEK_OFFICIAL_PROVIDER, DEEPSEEK_PRICES, estimateCostCny, formatCostCny,
} from '../pricing.ts'
export { SessionCost, totalCostCny, type SessionCostProps } from './SessionCost.tsx'
export { selectTurnCost, type TurnCostEstimate } from './turn-cost.ts'
export { TurnCostRow, type TurnCostRowProps } from './TurnCostRow.tsx'

/** Required services for the slot registrations and their dictionary. */
export const inject = ['slots', 'locale']

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** DeepSeek pricing schedule shared by companion browser plugins. */
    deepseekPricing: DeepSeekPricing
  }
}

/**
 * Client plugin body: register the dictionary and both cost entries.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.provide('deepseekPricing', { priceTier })
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-token-cost: dictionaries')
  ctx.slots.inject(
    'conversation.chat.turnMeta',
    () => ctx.slots.register({
      name: 'conversation.chat.turnMeta',
      select: selectTurnCost,
      locale: NS,
    }, TurnCostRow),
  )
  ctx.slots.inject(
    'conversation.composer.stats',
    () => ctx.slots.register({
      name: 'conversation.composer.stats',
      id: 'token-cost',
      order: 0,
      locale: NS,
    }, SessionCost),
  )
}
