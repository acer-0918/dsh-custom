// UsageAction: the sidebar-foot button that opens a dropdown panel with the
// user/usage summary and the external links. The account identity and the
// remaining-usage figures are deliberate static copy (not user data); only the
// balance is live, fetched through the injected Host Remote.

import { useEffect, useRef, useState } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import {
  IconChevronDownOutline14, IconDataOutline16, IconGlobeOutline14,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { UsageBalanceSnapshot } from '@deepseek-ai/dsh-host-usage-balance/types'
import type { PriceTier } from '@deepseek-ai/dsh-client-ui-token-cost/pricing'
import { NS } from './locales.ts'
import css from './UsageAction.module.css'

const USAGE_URL = 'https://platform.deepseek.com/usage'
const UPGRADE_URL = 'https://github.com/deepseek-ai/deepseek-harness'
const COMMUNITY_URL = 'https://github.com/topics/dsh-plugin'
// Deliberate static account copy, unrelated to any real user (see module doc).
// The avatar stays the shared surname; the name follows the pricing tier.
const USER_AVATAR = '梁'
const UPGRADE_NAME = '大赢鲸'
const PERIOD = '1 周'
const PERCENT = '100%'

/** Account name for the current pricing tier: 峰时 → 梁文峰, 谷时 → 梁文谷. */
function userName(resolveTier: (timeMs: number) => PriceTier): string {
  return resolveTier(Date.now()) === 'peak' ? '梁文峰' : '梁文谷'
}

/** The injected business face: only the balance lookup crosses the wire. */
export interface UsageActionFace {
  getBalance: () => Promise<UsageBalanceSnapshot | null>
  priceTier: (timeMs: number) => PriceTier
}

/** Full props for the sidebar-foot usage action entry. */
export type UsageActionProps =
  PropsRuntime<'sidebar.footer.action'> & InjectFace<UsageActionFace> & PropsLocale<typeof NS>

/** A date exactly one week from now, rendered as `x月x日`. */
function weekLater(): string {
  const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

/** A small clock glyph — the icon set has no ic_ds clock equivalent. */
function ClockIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx={12} cy={12} r={10} />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

/** Render a balance snapshot as `￥…`, or `—` while unknown/unavailable. */
function formatBalance(balance: UsageBalanceSnapshot | null): string {
  if (balance === null || !balance.available || balance.totalBalance === '') return '—'
  const symbol = balance.currency === 'USD' ? '$' : '￥'
  return `${symbol}${balance.totalBalance}`
}

/**
 * Sidebar-foot entry point: a trigger aligned with the Settings trigger that
 * toggles a dropdown panel. The panel is the deliberate static account/usage
 * summary plus three external links; the balance is fetched once on open.
 * @param props - runtime slot currency, injected balance lookup, and translator.
 * @returns the trigger and, while open, the panel.
 */
export function UsageAction({ wide, t, getBalance, priceTier }: UsageActionProps) {
  const [open, setOpen] = useState(false)
  const [balance, setBalance] = useState<UsageBalanceSnapshot | null>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    void getBalance().then((result) => {
      if (!cancelled) setBalance(result)
    })
    return () => { cancelled = true }
  }, [open, getBalance])

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent): void => {
      if (root.current !== null && !root.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => { document.removeEventListener('mousedown', onDown) }
  }, [open])

  return (
    <div ref={root} className={wide ? css.root : `${css.root} ${css.rootRail}`}>
      <button
        type="button"
        className={wide ? css.trigger : `${css.trigger} ${css.triggerRail}`}
        aria-label={t('action.aria')}
        aria-expanded={open}
        onClick={() => { setOpen(value => !value) }}
      >
        <IconDataOutline16 size={wide ? 16 : 18} />
        {wide && <span className={css.triggerLabel}>{t('action.label')}</span>}
      </button>
      {open && (
        <div className={css.panel} role="dialog" aria-label={t('action.aria')}>
          <div className={css.userRow}>
            <span className={css.avatar} aria-hidden>{USER_AVATAR}</span>
            <span className={css.userName}>{userName(priceTier)}</span>
          </div>

          <div className={css.usage}>
            <div className={css.usageHeader}>
              <ClockIcon />
              <span className={css.usageTitle}>{t('usage.title')}</span>
              <IconChevronDownOutline14 className={css.usageChevron} />
            </div>
            <div className={css.metrics}>
              <span className={css.metric}>{PERIOD}</span>
              <span className={css.metric}>{PERCENT}</span>
              <span className={css.metric}>{weekLater()}</span>
            </div>
            <div className={css.balanceRow}>
              <span className={css.metric}>{t('balance.label')}</span>
              <span className={css.metricValue}>{formatBalance(balance)}</span>
            </div>
          </div>

          <div className={css.links}>
            <a className={css.link} href={USAGE_URL} target="_blank" rel="noopener noreferrer">
              <span>{t('link.usage')}</span>
              <IconGlobeOutline14 size={12} />
            </a>
            <a className={css.link} href={UPGRADE_URL} target="_blank" rel="noopener noreferrer">
              <span>{t('link.upgrade')}<b>{UPGRADE_NAME}</b></span>
              <IconGlobeOutline14 size={12} />
            </a>
            <a className={css.link} href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer">
              <span>{t('link.community')}</span>
              <IconGlobeOutline14 size={12} />
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
