import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { DeepSeekCostBuckets, DeepSeekCostUsageProjection } from '../projection.ts'
import { formatCostCny, tieredCostCny, type TokenCostInput } from '../pricing.ts'
import type { NS } from './locales.ts'

/** Full props for the inline session-cost statistics contribution. */
export type SessionCostProps =
  PropsRuntime<'conversation.composer.stats'> & PropsLocale<typeof NS>

/** Adapt cumulative projection buckets to the pricing input. */
function toCostInput(buckets: DeepSeekCostBuckets): TokenCostInput {
  return {
    inputTokens: buckets.uncachedInputTokens,
    outputTokens: buckets.outputTokens,
    cacheReadTokens: buckets.cacheReadTokens,
    cacheWriteTokens: buckets.cacheWriteTokens,
  }
}

/**
 * Price every model and tier in one durable session total. Any billed model
 * without a price makes the total unavailable instead of returning a partial
 * value.
 * @param byProvider - usage separated by provider, model, and DeepSeek price tier.
 * @returns total CNY, null for an unpriced billed model, or zero before usage.
 */
export function totalCostCny(byProvider: DeepSeekCostUsageProjection): number | null {
  let total = 0
  for (const [provider, byModel] of Object.entries(byProvider)) {
    for (const [model, tierUsage] of Object.entries(byModel)) {
      const cost = tieredCostCny({
        offPeak: toCostInput(tierUsage.offPeak),
        peak: toCostInput(tierUsage.peak),
      }, provider, model)
      if (cost === null) return null
      total += cost
    }
  }
  return total
}

/** Render the plugin-owned total cost inside ui-conversation's statistics row. */
export function SessionCost({ useProjection, separator, t }: SessionCostProps) {
  const usage = useProjection('deepseekCostUsage')
  if (usage === undefined) return null
  const cost = totalCostCny(usage)
  if (cost === 0) return null
  const label = cost === null ? t('session.unpriced') : t('session.cost', { cost: formatCostCny(cost) })
  return <>{separator}<span>{label}</span></>
}
