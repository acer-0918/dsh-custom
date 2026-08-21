/**
 * DeepSeek price table and pure cost calculations over provider token usage.
 *
 * Prices are a local copy of DeepSeek's published schedule and are never
 * fetched automatically. Update this module when the published rates change.
 *
 * @module @deepseek-ai/dsh-client-ui-token-cost/pricing
 */

/** One model's CNY prices per 1,000,000 tokens for one time tier. */
export interface ModelPrice {
  /** Input tokens served from the prompt cache. */
  readonly inputHit: number
  /** Input tokens not served from cache, including cache writes. */
  readonly inputMiss: number
  /** Output tokens; reasoning tokens are already included. */
  readonly output: number
}

/** Peak and off-peak prices for one model. */
export interface ModelTierPrice {
  readonly offPeak: ModelPrice
  readonly peak: ModelPrice
}

/** The two time tiers of DeepSeek's pricing schedule. */
export type PriceTier = 'offPeak' | 'peak'

/** Provider whose published schedule is represented by this module. */
export const DEEPSEEK_OFFICIAL_PROVIDER = 'deepseek-official'

/** Local DeepSeek prices in CNY per 1,000,000 tokens. */
export const DEEPSEEK_PRICES: Readonly<Record<string, ModelTierPrice>> = {
  'deepseek-v4-flash': {
    offPeak: { inputHit: 0.05, inputMiss: 1.5, output: 4.5 },
    peak: { inputHit: 0.10, inputMiss: 3.0, output: 9.0 },
  },
  'deepseek-v4-pro': {
    offPeak: { inputHit: 0.15, inputMiss: 4.5, output: 13.5 },
    peak: { inputHit: 0.30, inputMiss: 9.0, output: 27.0 },
  },
}

/**
 * Resolve the DeepSeek tier at one instant. Peak hours are Beijing time
 * 09:00-12:00 and 14:00-18:00; every other instant is off-peak.
 * @param timeMs - Unix epoch milliseconds.
 * @returns the applicable price tier.
 */
export function priceTier(timeMs: number): PriceTier {
  const hour = (new Date(timeMs).getUTCHours() + 8) % 24
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18) ? 'peak' : 'offPeak'
}

/** Disjoint token buckets for one model call or aggregate. */
export interface TokenCostInput {
  readonly inputTokens: number
  readonly outputTokens: number
  readonly cacheReadTokens: number
  readonly cacheWriteTokens: number
}

/** Disjoint token buckets split across DeepSeek's two price tiers. */
export interface TieredTokenUsage {
  readonly offPeak: TokenCostInput
  readonly peak: TokenCostInput
}

/**
 * Price one usage sample against explicit unit prices.
 * @param usage - disjoint token buckets.
 * @param price - CNY unit prices per 1,000,000 tokens.
 * @returns cost in CNY.
 */
export function costForPrice(usage: TokenCostInput, price: ModelPrice): number {
  return (
    usage.cacheReadTokens * price.inputHit
    + (usage.inputTokens + usage.cacheWriteTokens) * price.inputMiss
    + usage.outputTokens * price.output
  ) / 1_000_000
}

/**
 * Price one model usage sample at the tier active at its completion time.
 * @param usage - disjoint token buckets.
 * @param provider - model-provider id.
 * @param model - provider-owned model id.
 * @param timeMs - Unix epoch milliseconds selecting the tier.
 * @returns cost in CNY, or null when the model has no price entry.
 */
export function estimateCostCny(
  usage: TokenCostInput,
  provider: string,
  model: string,
  timeMs: number,
): number | null {
  if (provider !== DEEPSEEK_OFFICIAL_PROVIDER) return null
  const prices = DEEPSEEK_PRICES[model]
  return prices === undefined ? null : costForPrice(usage, prices[priceTier(timeMs)])
}

/**
 * Price one model's peak and off-peak aggregates at their respective rates.
 * @param usage - token buckets separated by tier.
 * @param provider - model-provider id.
 * @param model - provider-owned model id.
 * @returns cost in CNY, or null when the model has no price entry.
 */
export function tieredCostCny(usage: TieredTokenUsage, provider: string, model: string): number | null {
  if (provider !== DEEPSEEK_OFFICIAL_PROVIDER) return null
  const prices = DEEPSEEK_PRICES[model]
  if (prices === undefined) return null
  return costForPrice(usage.offPeak, prices.offPeak) + costForPrice(usage.peak, prices.peak)
}

/**
 * Format CNY without rounding a non-zero sub-cent value to zero.
 * @param cny - cost in CNY.
 * @returns a compact display string.
 */
export function formatCostCny(cny: number): string {
  if (cny <= 0) return '¥0.00'
  if (cny < 0.0001) return '¥<0.0001'
  if (cny < 0.01) return `¥${cny.toFixed(4)}`
  return `¥${cny.toFixed(2)}`
}

/** Browser service shared with companion DeepSeek presentation plugins. */
export interface DeepSeekPricing {
  /** Resolve the tier at one Unix epoch millisecond instant. */
  priceTier: (timeMs: number) => PriceTier
}
