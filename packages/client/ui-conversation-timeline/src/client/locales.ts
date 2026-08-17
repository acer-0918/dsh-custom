/** `timeline` namespace dictionaries. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'timeline'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'rail.aria': '会话时间轴',
  'turn.aria': '第{index}轮：{input} → {output}',
} as const

/** English dictionary, key-identical to the Chinese source of truth. */
export const en: Record<TimelineKey, string> = {
  'rail.aria': 'Conversation timeline',
  'turn.aria': 'Turn {index}: {input} → {output}',
}

/** Key domain of the `timeline` namespace (zh is the source of truth). */
export type TimelineKey = keyof typeof zh
