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

/** Durable billed usage keyed first by provider, then by model and price tier. */
export type DeepSeekCostUsageProjection = Readonly<
  Record<string, Readonly<Record<string, DeepSeekTierUsage>>>
>

interface ModelUsageSample {
  turn: number
  step: number
  provider: string
  model: string
  tier: PriceTier
  buckets: DeepSeekCostBuckets
}

interface DeepSeekCostUsageState {
  byProvider: Record<string, Record<string, DeepSeekTierUsage>>
  last: ModelUsageSample | null
}

const bucketsSchema = z.object({
  uncachedInputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cacheReadTokens: z.number().int().nonnegative(),
  cacheWriteTokens: z.number().int().nonnegative(),
}).strict()

const projectionSchema = z.record(z.string(), z.record(z.string(), z.object({
  offPeak: bucketsSchema,
  peak: bucketsSchema,
}).strict()))

const projectionStateSchema = z.object({
  byProvider: projectionSchema,
  last: z.object({
    turn: z.number().int().nonnegative(),
    step: z.number().int().nonnegative(),
    provider: z.string(),
    model: z.string(),
    tier: z.enum(['offPeak', 'peak']),
    buckets: bucketsSchema,
  }).strict().nullable(),
}).strict()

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
export const deepSeekCostUsageProjectionDefinition = {
  key: 'deepseekCostUsage',
  stateSchema: projectionStateSchema,
  init: () => ({ byProvider: {}, last: null }),
  apply: (state, event) => {
    if (event.type !== 'assistant/message' || event.data.usage === undefined) return state
    const { turn, step, usage } = event.data
    const { provider, model } = event.data.message.source
    const tier = priceTier(event.time)
    const buckets = bucketsFrom(usage)
    const previous = state.last !== null
      && state.last.turn === turn
      && state.last.step === step
      ? state.last
      : undefined
    if (previous !== undefined
      && previous.provider === provider
      && previous.model === model
      && previous.tier === tier
      && bucketsEqual(previous.buckets, buckets)) return state

    let byProvider = Object.fromEntries(
      Object.entries(state.byProvider).map(([providerId, byModel]) => [providerId, { ...byModel }]),
    )
    if (previous !== undefined) {
      const previousModels = byProvider[previous.provider] ?? {}
      const tierUsage = previousModels[previous.model] ?? zeroTierUsage()
      const reduced = subtractBuckets(tierUsage[previous.tier], previous.buckets)
      const next = { ...tierUsage, [previous.tier]: reduced }
      if (isEmptyTierUsage(next)) {
        const remainingModels = Object.fromEntries(
          Object.entries(previousModels).filter(([modelId]) => modelId !== previous.model),
        )
        byProvider = Object.keys(remainingModels).length === 0
          ? Object.fromEntries(
            Object.entries(byProvider).filter(([providerId]) => providerId !== previous.provider),
          )
          : { ...byProvider, [previous.provider]: remainingModels }
      } else {
        previousModels[previous.model] = next
      }
    }
    const models = byProvider[provider] ?? {}
    const tierUsage = models[model] ?? zeroTierUsage()
    models[model] = { ...tierUsage, [tier]: addBuckets(tierUsage[tier], buckets) }
    byProvider[provider] = models
    return { byProvider, last: { turn, step, provider, model, tier, buckets } }
  },
  wire: {
    viewSchema: projectionSchema,
    view: state => state.byProvider,
  },
  stateVersion: 2,
} satisfies ProjectionDefinition<'deepseekCostUsage', DeepSeekCostUsageState>

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionStateMap {
    deepseekCostUsage: DeepSeekCostUsageState
  }

  interface SessionProjectionMap {
    /** Finalized usage keyed by provider, model, and DeepSeek price tier. */
    deepseekCostUsage: DeepSeekCostUsageProjection
  }
}
