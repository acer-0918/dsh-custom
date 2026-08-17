// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import type { UsageBalanceSnapshot } from '@deepseek-ai/dsh-host-usage-balance/types'
import { UsageAction, type UsageActionProps } from '../src/client/UsageAction.tsx'
import { zh } from '../src/client/locales.ts'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const t = makeTranslate(zh)

function props(wide: boolean, balance?: UsageBalanceSnapshot): UsageActionProps {
  const getBalance = async (): Promise<UsageBalanceSnapshot> =>
    balance ?? { currency: 'CNY', totalBalance: '110.00', available: true }
  const priceTier = (timeMs: number) => new Date(timeMs).getUTCHours() === 2 ? 'peak' as const : 'offPeak' as const
  return { wide, t, getBalance, priceTier } as unknown as UsageActionProps
}

describe('UsageAction trigger', () => {
  it('shows the label in wide mode and keeps an accessible name in the rail', () => {
    const { unmount } = render(<UsageAction {...props(true)} />)
    expect(screen.getByText(zh['action.label'])).toBeTruthy()
    unmount()

    render(<UsageAction {...props(false)} />)
    expect(screen.queryByText(zh['action.label'])).toBeNull()
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe(zh['action.aria'])
  })
})

describe('UsageAction panel', () => {
  it('opens the panel on click and shows the static account/usage copy', () => {
    vi.useFakeTimers()
    vi.setSystemTime(Date.UTC(2026, 0, 1, 0)) // 08:00 Beijing = off-peak
    render(<UsageAction {...props(true)} />)
    fireEvent.click(screen.getByRole('button'))

    expect(screen.getByText('梁文谷')).toBeTruthy()
    expect(screen.getByText(zh['usage.title'])).toBeTruthy()
    expect(screen.getByText('1 周')).toBeTruthy()
    expect(screen.getByText('100%')).toBeTruthy()
    expect(screen.getByText(zh['balance.label'])).toBeTruthy()
    expect(screen.getByText(zh['link.usage'])).toBeTruthy()
    expect(screen.getByText(zh['link.community'])).toBeTruthy()
  })

  it('shows the peak name during peak hours', () => {
    vi.useFakeTimers()
    vi.setSystemTime(Date.UTC(2026, 0, 1, 2)) // 10:00 Beijing = peak
    render(<UsageAction {...props(true)} />)
    fireEvent.click(screen.getByRole('button'))

    expect(screen.getByText('梁文峰')).toBeTruthy()
  })

  it('fetches and renders the balance once the panel is open', async () => {
    render(<UsageAction {...props(true, { currency: 'CNY', totalBalance: '42.50', available: true })} />)
    fireEvent.click(screen.getByRole('button'))
    expect(await screen.findByText('￥42.50')).toBeTruthy()
  })

  it('renders the unavailable placeholder while the balance cannot be read', async () => {
    render(<UsageAction {...props(true, { currency: 'CNY', totalBalance: '', available: false })} />)
    fireEvent.click(screen.getByRole('button'))
    expect(await screen.findByText('—')).toBeTruthy()
  })

  it('links to the three external targets', () => {
    render(<UsageAction {...props(true)} />)
    fireEvent.click(screen.getByRole('button'))
    const links = screen.getAllByRole('link')
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      'https://platform.deepseek.com/usage',
      'https://github.com/deepseek-ai/deepseek-harness',
      'https://github.com/topics/dsh-plugin',
    ])
  })
})
