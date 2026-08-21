import { useMemo, useState } from 'react'
import type { ChatSnapshot } from '@deepseek-ai/dsh-client-runtime/client'
import { MarkdownText } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { NS } from './locales.ts'
import css from './TimelineRail.module.css'

/** Full props for the session-header timeline-rail entry. */
export type TimelineRailProps =
  PropsRuntime<'conversation.session.header.utilities'> & PropsLocale<typeof NS>

/** One user turn collapsed into its hover-preview material. */
interface Exchange {
  key: string
  input: string
  output: string
}

/** First text block's text; user ContentBlocks use `type`, AssistantBlocks use `kind`. */
function firstText(blocks: readonly unknown[] | undefined): string {
  if (blocks === undefined) return ''
  for (const block of blocks) {
    if (typeof block !== 'object' || block === null) continue
    const candidate = block as { kind?: unknown; type?: unknown; text?: unknown }
    const isText = candidate.kind === 'text' || candidate.type === 'text'
    if (isText && typeof candidate.text === 'string') {
      const text = candidate.text.trim()
      if (text !== '') return text
    }
  }
  return ''
}

/** Last text block's text — the final answer after any tool results. */
function lastText(blocks: readonly unknown[] | undefined): string {
  if (blocks === undefined) return ''
  let out = ''
  for (const block of blocks) {
    if (typeof block !== 'object' || block === null) continue
    const candidate = block as { kind?: unknown; type?: unknown; text?: unknown }
    const isText = candidate.kind === 'text' || candidate.type === 'text'
    if (isText && typeof candidate.text === 'string') {
      const text = candidate.text.trim()
      if (text !== '') out = text
    }
  }
  return out
}

/** One bar per loaded user turn: input from the user node, output from the assistant step. */
function buildExchanges(chat: ChatSnapshot): Exchange[] {
  const exchanges: Exchange[] = []
  if (typeof chat.nodes.get !== 'function') return exchanges
  let current: Exchange | null = null
  for (const key of chat.order) {
    const node = chat.nodes.get(key)
    if (node === undefined) continue
    if (node.kind === 'user') {
      const data = node.data as { content?: readonly unknown[] } | undefined
      current = { key: node.key, input: firstText(data?.content), output: '' }
      exchanges.push(current)
    } else if (node.kind === 'assistant-step' && current !== null) {
      const data = node.data as { blocks?: readonly unknown[] } | undefined
      const text = lastText(data?.blocks)
      if (text !== '') current.output = text
    }
  }
  return exchanges
}

/** Collapse all whitespace to one line and hard-cut with an ellipsis. */
function oneLine(text: string, max: number): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length <= max ? line : `${line.slice(0, max)}\u2026`
}

/** Hard-cut preserving line breaks; the card's line-clamp bounds the visual height. */
function clip(text: string, max: number): string {
  const trimmed = text.trim()
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max)
}

/**
 * Scroll the conversation scrollport so the row bearing `key` sits at the top.
 * The session header lives above `[data-conversation-scroll]` (not sticky) and
 * the composer seat is sticky at the bottom, so `block: 'start'` pins the input
 * just under the header with nothing overlapping it.
 */
function scrollToKey(key: string): void {
  const scrollport = document.querySelector('[data-conversation-scroll]')
  if (scrollport === null) return
  for (const row of scrollport.getElementsByTagName('*')) {
    if (row.getAttribute('data-chat-anchor-key') !== key) continue
    row.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
}

/**
 * Session-header entry point for the loaded conversation timeline rail. Renders
 * nothing until the session has a user turn, so a blank conversation never
 * grows the rail. Each bar hovers a card holding the bolded user prompt and
 * the markdown-rendered final output; clicking scrolls to that turn.
 * @param props - runtime slot currency plus the namespace translator.
 * @returns the rail, or null when there is nothing to show.
 */
export function TimelineRail({ useSession, t }: TimelineRailProps) {
  const chat = useSession(state => state.chat)
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const exchanges = useMemo(() => buildExchanges(chat), [chat])

  if (exchanges.length === 0) return null

  return (
    <nav className={css.rail} aria-label={t('rail.aria')}>
      {exchanges.map((exchange, index) => {
        const hovered = hoverKey === exchange.key
        const label = t('turn.aria', {
          index: index + 1,
          input: oneLine(exchange.input, 40),
          output: oneLine(exchange.output, 40),
        })
        const clear = (): void => {
          setHoverKey(current => (current === exchange.key ? null : current))
        }
        return (
          <div
            key={exchange.key}
            className={css.item}
            onMouseEnter={() => { setHoverKey(exchange.key) }}
            onMouseLeave={clear}
          >
            <button
              type="button"
              className={css.bar}
              aria-label={label}
              onClick={() => { scrollToKey(exchange.key) }}
              onFocus={() => { setHoverKey(exchange.key) }}
              onBlur={clear}
            />
            {hovered ? (
              <div className={css.tip} aria-hidden>
                <div className={css.tipInput}>
                  {exchange.input === '' ? '\u2014' : clip(exchange.input, 240)}
                </div>
                <div className={css.tipOutput}>
                  {exchange.output === '' ? '\u2026' : <MarkdownText text={exchange.output} />}
                </div>
              </div>
            ) : null}
          </div>
        )
      })}
    </nav>
  )
}
