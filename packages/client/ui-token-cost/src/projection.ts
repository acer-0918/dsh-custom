/** Durable DeepSeek billing projection owned by the token-cost plugin. */

import { z } from 'zod'
import type { TokenUsage } from '@deepseek-ai/dsh-llm'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import { priceTier, type PriceTier } from './pricing.ts'

/** Disjoint provider usage buckets used by the billing projection. */
export interface DeepSeekCostBuckets {
  readonly uncachedInputTokens: number
  readonly outputTokens: number
  readonly cacheReadTokens: number
  readonly cacheWriteTokens: number
}

/** One model's durable usage split by DeepSeek price tier. */
export interface DeepSeekTierUsage {
  readonly offPeak: DeepSeekCostBuckets
  readonly peak: DeepSeekCostBuckets
}

/** Durable billed usage keyed by model and price tier. */
export type DeepSeekCostUsageProjection = Readonly<Record<string, DeepSeekTierUsage>>

interface ModelUsageSample {
  turn: number
  step: number
  model: string
  tier: PriceTier
  buckets: DeepSeekCostBuckets
}

interface DeepSeekCostUsageState {
  byModel: Record<string, DeepSeekTierUsage>
  last: ModelUsageSample | null
}

const bucketsSchema = z.object({
  uncachedInputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cacheReadTokens: z.number().int().nonnegative(),
  cacheWriteTokens: z.number().int().nonnegative(),
}).strict()

const projectionSchema = z.record(z.string(), z.object({
  offPeak: bucketsSchema,
  peak: bucketsSchema,
}).strict())

const zeroBuckets = (): DeepSeekCostBuckets => ({
  uncachedInputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
})

const zeroTierUsage = (): DeepSeekTierUsage => ({ offPeak: zeroBuckets(), peak: zeroBuckets() })

const bucketsFrom = (usage: TokenUsage): DeepSeekCostBuckets => ({
  uncachedInputTokens: usage.inputTokens,
  outputTokens: usage.outputTokens,
  cacheReadTokens: usage.cacheReadTokens ?? 0,
  cacheWriteTokens: usage.cacheWriteTokens ?? 0,
})

const bucketsEqual = (left: DeepSeekCostBuckets, right: DeepSeekCostBuckets): boolean =>
  left.uncachedInputTokens === right.uncachedInputTokens
  && left.outputTokens === right.outputTokens
  && left.cacheReadTokens === right.cacheReadTokens
  && left.cacheWriteTokens === right.cacheWriteTokens

const addBuckets = (target: DeepSeekCostBuckets, delta: DeepSeekCostBuckets): DeepSeekCostBuckets => ({
  uncachedInputTokens: target.uncachedInputTokens + delta.uncachedInputTokens,
  outputTokens: target.outputTokens + delta.outputTokens,
  cacheReadTokens: target.cacheReadTokens + delta.cacheReadTokens,
  cacheWriteTokens: target.cacheWriteTokens + delta.cacheWriteTokens,
})

const subtractBuckets = (target: DeepSeekCostBuckets, delta: DeepSeekCostBuckets): DeepSeekCostBuckets => ({
  uncachedInputTokens: target.uncachedInputTokens - delta.uncachedInputTokens,
  outputTokens: target.outputTokens - delta.outputTokens,
  cacheReadTokens: target.cacheReadTokens - delta.cacheReadTokens,
  cacheWriteTokens: target.cacheWriteTokens - delta.cacheWriteTokens,
})

const isEmptyBuckets = (buckets: DeepSeekCostBuckets): boolean =>
  buckets.uncachedInputTokens === 0
  && buckets.outputTokens === 0
  && buckets.cacheReadTokens === 0
  && buckets.cacheWriteTokens === 0

const isEmptyTierUsage = (usage: DeepSeekTierUsage): boolean =>
  isEmptyBuckets(usage.offPeak) && isEmptyBuckets(usage.peak)

/**
 * Finalized provider usage keyed by model and the price tier at message time.
 * Usage chunks are excluded because they do not carry a model id.
 */
export const deepSeekCostUsageProjectionDefinition:
ProjectionDefinition<'deepseekCostUsage', DeepSeekCostUsageState> = {
  key: 'deepseekCostUsage',
  schema: projectionSchema,
  init: () => ({ byModel: {}, last: null }),
  apply: (state, event) => {
    if (event.type !== 'assistant/message' || event.data.usage === undefined) return state
    const { turn, step, usage } = event.data
    const model = event.data.message.source.model
    const tier = priceTier(event.time)
    const buckets = bucketsFrom(usage)
    const previous = state.last !== null
      && state.last.turn === turn
      && state.last.step === step
      ? state.last
      : undefined
    if (previous !== undefined
      && previous.model === model
      && previous.tier === tier
      && bucketsEqual(previous.buckets, buckets)) return state

    let byModel = { ...state.byModel }
    if (previous !== undefined) {
      const tierUsage = byModel[previous.model] ?? zeroTierUsage()
      const reduced = subtractBuckets(tierUsage[previous.tier], previous.buckets)
      const next = { ...tierUsage, [previous.tier]: reduced }
      if (isEmptyTierUsage(next)) {
        byModel = Object.fromEntries(
          Object.entries(byModel).filter(([modelId]) => modelId !== previous.model),
        )
      } else {
        byModel[previous.model] = next
      }
    }
    const tierUsage = byModel[model] ?? zeroTierUsage()
    byModel[model] = { ...tierUsage, [tier]: addBuckets(tierUsage[tier], buckets) }
    return { byModel, last: { turn, step, model, tier, buckets } }
  },
  view: state => state.byModel,
  stateVersion: 1,
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    /** Finalized DeepSeek usage keyed by model and price tier. */
    deepseekCostUsage: DeepSeekCostUsageProjection
  }
}
