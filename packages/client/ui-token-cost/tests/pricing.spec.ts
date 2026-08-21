import { describe, expect, it } from 'vitest'
import {
  DEEPSEEK_PRICES, estimateCostCny, formatCostCny, priceTier, tieredCostCny,
} from '../src/pricing.ts'

/** Epoch ms at the given Beijing wall-clock hour. */
const beijing = (hour: number): number => Date.UTC(2026, 0, 1, hour - 8)

const usage = (over: Partial<{
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}> = {}) => ({
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  ...over,
})

describe('priceTier', () => {
  it('classifies the two peak intervals and their boundaries', () => {
    for (const hour of [9, 11, 14, 17]) expect(priceTier(beijing(hour))).toBe('peak')
    for (const hour of [8, 12, 13, 18, 22]) expect(priceTier(beijing(hour))).toBe('offPeak')
  })
})

describe('estimateCostCny', () => {
  it('prices both models at off-peak and peak rates', () => {
    expect(estimateCostCny(usage({ inputTokens: 1_000_000 }), 'deepseek-official', 'deepseek-v4-flash', beijing(8))).toBeCloseTo(1.5, 12)
    expect(estimateCostCny(usage({ cacheReadTokens: 1_000_000 }), 'deepseek-official', 'deepseek-v4-flash', beijing(8))).toBeCloseTo(0.05, 12)
    expect(estimateCostCny(usage({ outputTokens: 1_000_000 }), 'deepseek-official', 'deepseek-v4-flash', beijing(10))).toBeCloseTo(9, 12)
    expect(estimateCostCny(usage({ inputTokens: 1_000_000 }), 'deepseek-official', 'deepseek-v4-pro', beijing(8))).toBeCloseTo(4.5, 12)
    expect(estimateCostCny(usage({ cacheReadTokens: 1_000_000 }), 'deepseek-official', 'deepseek-v4-pro', beijing(8))).toBeCloseTo(0.15, 12)
    expect(estimateCostCny(usage({ outputTokens: 1_000_000 }), 'deepseek-official', 'deepseek-v4-pro', beijing(15))).toBeCloseTo(27, 12)
  })

  it('bills cache writes at the miss rate and sums disjoint buckets', () => {
    const cost = estimateCostCny(usage({
      inputTokens: 1000,
      cacheReadTokens: 2000,
      cacheWriteTokens: 3000,
      outputTokens: 4000,
    }), 'deepseek-official', 'deepseek-v4-flash', beijing(8))
    expect(cost).toBeCloseTo((1000 * 1.5 + 2000 * 0.05 + 3000 * 1.5 + 4000 * 4.5) / 1_000_000, 12)
  })

  it('returns null for an unpriced model and zero for empty usage', () => {
    expect(estimateCostCny(usage({ outputTokens: 1 }), 'deepseek-official', 'unknown-model', beijing(8))).toBeNull()
    expect(estimateCostCny(usage(), 'deepseek-official', 'deepseek-v4-flash', beijing(8))).toBe(0)
    expect(estimateCostCny(usage({ outputTokens: 1 }), 'proxy', 'deepseek-v4-flash', beijing(8))).toBeNull()
  })

  it('keeps off-peak at half of peak', () => {
    expect(DEEPSEEK_PRICES['deepseek-v4-pro']!.peak.output)
      .toBe(2 * DEEPSEEK_PRICES['deepseek-v4-pro']!.offPeak.output)
  })
})

describe('tieredCostCny', () => {
  it('prices both tiers independently', () => {
    const zero = usage()
    expect(tieredCostCny({
      offPeak: usage({ inputTokens: 1_000_000 }),
      peak: usage({ outputTokens: 1_000_000 }),
    }, 'deepseek-official', 'deepseek-v4-flash')).toBeCloseTo(10.5, 12)
    expect(tieredCostCny({ offPeak: zero, peak: zero }, 'deepseek-official', 'unknown-model')).toBeNull()
  })
})

describe('formatCostCny', () => {
  it('preserves small non-zero values and formats ordinary values', () => {
    expect(formatCostCny(0.0024)).toBe('¥0.0024')
    expect(formatCostCny(0.00005)).toBe('¥<0.0001')
    expect(formatCostCny(1.2)).toBe('¥1.20')
    expect(formatCostCny(0)).toBe('¥0.00')
  })
})
