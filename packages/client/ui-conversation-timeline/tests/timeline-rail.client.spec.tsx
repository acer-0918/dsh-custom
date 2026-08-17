// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import type { ChatSnapshot, ConversationSnapshot } from '@deepseek-ai/dsh-client-runtime/client'
import { TimelineRail, type TimelineRailProps } from '../src/client/TimelineRail.tsx'
import { zh } from '../src/client/locales.ts'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const t = makeTranslate(zh)

interface ExchangeFixture {
  key: string
  input: string
  output: string
}

function exchange(key: string, input: string, output: string): ExchangeFixture {
  return { key, input, output }
}

/** A chat snapshot holding one user node and one settled assistant node per exchange. */
function chatSnapshot(exchanges: readonly ExchangeFixture[]): ChatSnapshot {
  const nodes = new Map<string, unknown>()
  const order: string[] = []
  for (const ex of exchanges) {
    const outputKey = `${ex.key}:out`
    nodes.set(ex.key, {
      key: ex.key,
      kind: 'user',
      data: { content: [{ type: 'text', text: ex.input }] },
      anchorSeq: order.length,
      location: { kind: 'session' },
      visibility: 'visible',
    })
    nodes.set(outputKey, {
      key: outputKey,
      kind: 'assistant-step',
      data: { blocks: [{ kind: 'text', text: ex.output }] },
      anchorSeq: order.length + 1,
      location: { kind: 'session' },
      visibility: 'visible',
    })
    order.push(ex.key, outputKey)
  }
  return {
    order,
    nodes: { get: (key: string) => nodes.get(key), values: () => [] },
    locations: { getTurn: () => [], getStep: () => [] },
    timeline: { turnOrder: [], turns: new Map() },
    legacy: { nodes: [], turnTimings: new Map(), turnEnds: new Map(), partial: null, runningCalls: [] },
  } as unknown as ChatSnapshot
}

function props(exchanges: readonly ExchangeFixture[]): TimelineRailProps {
  const snapshot = { chat: chatSnapshot(exchanges) } as unknown as ConversationSnapshot
  const useSession = <T,>(select: (state: ConversationSnapshot) => T): T => select(snapshot)
  return { useSession, t } as unknown as TimelineRailProps
}

describe('TimelineRail visibility', () => {
  it('renders nothing while the session has no user turn', () => {
    const { container } = render(<TimelineRail {...props([])} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders one bar per user turn', () => {
    render(<TimelineRail {...props([
      exchange('user:1', 'question one', 'answer one'),
      exchange('user:2', 'question two', 'answer two'),
    ])} />)
    expect(screen.getByRole('navigation', { name: zh['rail.aria'] })).toBeDefined()
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })
})

describe('TimelineRail hover preview', () => {
  it('shows the bolded input and the markdown-rendered output', () => {
    render(<TimelineRail {...props([exchange('user:1', 'question one', 'answer one')])} />)
    fireEvent.mouseEnter(screen.getByRole('button'))
    expect(screen.getByText('question one')).toBeDefined()
    expect(screen.getByText('answer one')).toBeDefined()
  })

  it('clears the preview when the pointer leaves the bar', () => {
    render(<TimelineRail {...props([exchange('user:1', 'question one', 'answer one')])} />)
    const bar = screen.getByRole('button')
    fireEvent.mouseEnter(bar)
    expect(screen.getByText('question one')).toBeDefined()
    fireEvent.mouseLeave(bar)
    expect(screen.queryByText('question one')).toBeNull()
  })
})

describe('TimelineRail navigation', () => {
  it('scrolls the matching conversation row into view on click', () => {
    const scrollIntoView = vi.fn()
    const row = document.createElement('div')
    row.setAttribute('data-chat-anchor-key', 'user:1')
    row.scrollIntoView = scrollIntoView
    const scrollport = document.createElement('div')
    scrollport.append(row)
    vi.spyOn(document, 'querySelector').mockImplementation((selector: string) =>
      selector === '[data-conversation-scroll]' ? scrollport : null)

    render(<TimelineRail {...props([exchange('user:1', 'question one', 'answer one')])} />)
    fireEvent.click(screen.getByRole('button'))
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })

  it('does nothing when no conversation scrollport exists', () => {
    vi.spyOn(document, 'querySelector').mockReturnValue(null)
    render(<TimelineRail {...props([exchange('user:1', 'question one', 'answer one')])} />)
    expect(() => { fireEvent.click(screen.getByRole('button')) }).not.toThrow()
  })
})
