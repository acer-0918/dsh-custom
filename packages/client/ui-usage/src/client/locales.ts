/** `usage` namespace dictionaries. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'usage'

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'action.label': '用量',
  'action.aria': '用量',
  'usage.title': '剩余用量',
  'balance.label': '余额',
  'link.usage': '用量和充值',
  'link.upgrade': '升级至',
  'link.community': '社区',
} as const

/** English dictionary, key-identical to the Chinese source of truth. */
export const en: Record<UsageKey, string> = {
  'action.label': 'Usage',
  'action.aria': 'Usage',
  'usage.title': 'Remaining usage',
  'balance.label': 'Balance',
  'link.usage': 'Usage & top-up',
  'link.upgrade': 'Upgrade to',
  'link.community': 'Community',
}

/** Key domain of the `usage` namespace (zh is the source of truth). */
export type UsageKey = keyof typeof zh
