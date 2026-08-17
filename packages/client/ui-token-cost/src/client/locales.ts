/** `tokenCost` namespace dictionaries. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'tokenCost'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'cost.label': '费用',
  'cost.note': '估算 · {model}',
  'cost.unpriced': '未配置 {model} 价格',
  'session.cost': '费用 {cost}',
  'session.unpriced': '费用 未配置价格',
}

/** English dictionary (same key set). */
export const en: Record<TokenCostKey, string> = {
  'cost.label': 'Cost',
  'cost.note': 'estimate · {model}',
  'cost.unpriced': 'no price for {model}',
  'session.cost': 'Cost {cost}',
  'session.unpriced': 'Cost unavailable: price not configured',
}

/** Union of this namespace's dictionary keys. */
export type TokenCostKey = keyof typeof zh
