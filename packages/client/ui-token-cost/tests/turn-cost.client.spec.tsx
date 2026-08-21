// @vitest-environment jsdom
/**
 * ui-token-cost browser half: the derivation contract of `selectTurnCost` over
 * engine-published turn-tail data, the row's rendering, and the plugin
 * registrations' fiber-teardown removal (HMR safety) against the real
 * SlotRegistry.
 */
import { Context } from '@deepseek-ai/cordis'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { SlotRegistry } from '@deepseek-ai/dsh-client-runtime/client'
import type {
  ConversationLocationDataStore, ConversationTurnDataMap, TurnLocation,
} from '@deepseek-ai/dsh-client-runtime/client'
import { apply as applyLocale, inject as localeInject } from '@deepseek-ai/dsh-client-locale/client'
import type { TurnTailChatData, TurnTailOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { makeTranslate, stubSettingsScope } from '@deepseek-ai/dsh-client-test-runtime'
import { apply, inject } from '../src/client/index.ts'
import { zh } from '../src/client/locales.ts'
import { selectTurnCost } from '../src/client/turn-cost.ts'
import { SessionCost, totalCostCny, type SessionCostProps } from '../src/client/SessionCost.tsx'
import { TurnCostRow } from '../src/client/TurnCostRow.tsx'
import { apply as applyInvariant } from '../src/invariant.ts'

class TestTurnDataStore implements ConversationLocationDataStore<ConversationTurnDataMap> {
  private readonly values = new Map<string, unknown>()

  get<Key extends Extract<keyof ConversationTurnDataMap, string>>(
    key: Key,
  ): Readonly<ConversationTurnDataMap[Key]> | undefined {
    return this.values.get(key) as Readonly<ConversationTurnDataMap[Key]> | undefined
  }

  set<Key extends Extract<keyof ConversationTurnDataMap, string>>(
    key: Key,
    value: ConversationTurnDataMap[Key],
  ): void {
    this.values.set(key, value)
  }
}

// Default time is 10_000 ms = 08:00 Beijing (off-peak).
const tailData = (
  tokenUsage: TurnTailChatData['tokenUsage'],
): TurnTailChatData => ({
  turn: 1,
  seq: 10,
  time: 10_000,
  closing: null,
  branchUnavailable: false,
  tokenUsage,
})

const turnLocation = (data?: TurnTailChatData): TurnLocation => {
  const store = new TestTurnDataStore()
  if (data !== undefined) store.set('turn-tail', data)
  return { turn: 1, start: undefined, end: undefined, status: 'closed', steps: [], data: store }
}

const owner = (data?: TurnTailChatData): TurnTailOwnerProps => ({
  seq: 10,
  openFile: () => {},
  turn: turnLocation(data),
})

const usage = (
  model: string,
  time = 10_000,
  over: Partial<Omit<TurnTailChatData['tokenUsage'][number], 'model' | 'time'>> = {},
): TurnTailChatData['tokenUsage'][number] => ({
  provider: 'deepseek-official',
  model,
  time,
  inputTokens: 1000,
  outputTokens: 2000,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  ...over,
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('selectTurnCost', () => {
  it('estimates a priced turn and carries the model it priced with', () => {
    const result = selectTurnCost(owner(tailData([usage('deepseek-v4-pro')])))
    expect(result?.models).toEqual(['deepseek-v4-pro'])
    // 08:00 Beijing is off-peak: miss 4.5, output 13.5.
    expect(result?.costCny).toBeCloseTo((1000 * 4.5 + 2000 * 13.5) / 1_000_000, 12)
  })

  it('prices a turn at its peak tier when it ran in peak hours', () => {
    const peakTime = Date.UTC(2026, 0, 1, 2) // 10:00 Beijing
    const result = selectTurnCost(owner(tailData([usage('deepseek-v4-pro', peakTime)])))
    expect(result?.costCny).toBeCloseTo((1000 * 9 + 2000 * 27) / 1_000_000, 12)
  })

  it('declines when the turn has no data or usage samples', () => {
    expect(selectTurnCost(owner())).toBeNull()
    expect(selectTurnCost(owner(tailData([])))).toBeNull()
  })

  it('declines when the turn billed no tokens', () => {
    expect(selectTurnCost(owner(tailData([usage('deepseek-v4-pro', 10_000, {
      inputTokens: 0,
      outputTokens: 0,
    })])))).toBeNull()
  })

  it('mounts an unpriced model with a null cost instead of declining', () => {
    expect(selectTurnCost(owner(tailData([usage('unknown-model')])))).toEqual({
      models: ['unknown-model'],
      costCny: null,
    })
  })

  it('does not apply official prices to the same model id from another provider', () => {
    expect(selectTurnCost(owner(tailData([{
      ...usage('deepseek-v4-pro'),
      provider: 'proxy',
    }])))).toEqual({ models: ['proxy/deepseek-v4-pro'], costCny: null })
  })

  it('prices each model in a mixed-model turn at its own rate and time', () => {
    const peakTime = Date.UTC(2026, 0, 1, 2)
    const result = selectTurnCost(owner(tailData([
      usage('deepseek-v4-flash'),
      usage('deepseek-v4-pro', peakTime),
    ])))
    expect(result?.models).toEqual(['deepseek-v4-flash', 'deepseek-v4-pro'])
    expect(result?.costCny).toBeCloseTo(
      (1000 * 1.5 + 2000 * 4.5 + 1000 * 9 + 2000 * 27) / 1_000_000,
      12,
    )
  })
})

describe('TurnCostRow', () => {
  it('renders the label, cost, and the model the price came from', () => {
    const t = makeTranslate(zh)
    const data = tailData([usage('deepseek-v4-pro', 10_000, { inputTokens: 0, outputTokens: 400 })])
    const view = render(<TurnCostRow matched={selectTurnCost(owner(data))!} t={t} />)
    expect(view.getByText('费用')).toBeTruthy()
    expect(view.getByText('¥0.0054')).toBeTruthy()
    expect(view.getByText('估算 · deepseek-v4-pro')).toBeTruthy()
  })

  it('renders an unpriced-model note instead of a wrong number', () => {
    const t = makeTranslate(zh)
    const view = render(
      <TurnCostRow matched={selectTurnCost(owner(tailData([usage('unknown-model')])))!} t={t} />,
    )
    expect(view.getByText('费用')).toBeTruthy()
    expect(view.getByText('未配置 unknown-model 价格')).toBeTruthy()
    expect(view.queryByText('估算 · unknown-model')).toBeNull()
  })

  it('renders nothing for a turn that billed no tokens', () => {
    expect(selectTurnCost(owner(tailData([usage('deepseek-v4-pro', 10_000, {
      inputTokens: 0,
      outputTokens: 0,
    })])))).toBeNull()
  })
})

describe('SessionCost', () => {
  const zero = { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }

  it('sums models and tiers and renders through the injected row separator', () => {
    const byModel = {
      'deepseek-official': {
        'deepseek-v4-flash': {
          offPeak: { ...zero, uncachedInputTokens: 1_000_000 },
          peak: zero,
        },
        'deepseek-v4-pro': {
          offPeak: zero,
          peak: { ...zero, outputTokens: 1_000_000 },
        },
      },
    }
    expect(totalCostCny(byModel)).toBeCloseTo(28.5, 12)
    const props = {
      useProjection: () => byModel,
      separator: <span>| </span>,
      t: makeTranslate(zh),
    } as unknown as SessionCostProps
    expect(render(<SessionCost {...props} />).container.textContent).toBe('| 费用 ¥28.50')
  })

  it('refuses a partial total when any billed model is unpriced', () => {
    const byModel = {
      'deepseek-official': {
        'unknown-model': { offPeak: { ...zero, outputTokens: 1 }, peak: zero },
      },
    }
    expect(totalCostCny(byModel)).toBeNull()
    const props = {
      useProjection: () => byModel,
      separator: <span>| </span>,
      t: makeTranslate(zh),
    } as unknown as SessionCostProps
    expect(render(<SessionCost {...props} />).container.textContent).toBe('| 费用 未配置价格')
  })

  it('refuses official pricing for the same model id under another provider', () => {
    expect(totalCostCny({
      proxy: {
        'deepseek-v4-pro': { offPeak: { ...zero, outputTokens: 1 }, peak: zero },
      },
    })).toBeNull()
  })
})

describe('package shells', () => {
  it('the invariant companion registers ownership', async () => {
    const registered: string[] = []
    const ctx = new Context()
    ctx.provide('invariants')
    ctx.set('invariants', {
      register: (pkg: string) => { registered.push(pkg); return () => {} },
    } as never)
    const dispose = await applyInvariant(ctx)
    expect(registered).toEqual(['@deepseek-ai/dsh-client-ui-token-cost'])
    expect(dispose).toBeTypeOf('function')
  })
})

describe('plugin registration', () => {
  it('registers the turn and session entries and fiber disposal removes both', async () => {
    const ctx = new Context()
    await ctx.plugin(SlotRegistry).await()
    // The owning view's child declaration, stood up by a bench root entry.
    ctx.slots.register({
      name: 'root',
      children: {
        'conversation.chat.turnMeta': { kind: 'chain', scope: 'session' },
        'conversation.composer.stats': { kind: 'list', scope: 'session' },
      },
    } as never, () => null)
    // applyLocale injects `connection` plus the two durable-scope bindings.
    ctx.provide('connection', {
      api: { settings: {} },
      isLoopback: false,
      hostDescription: { getSnapshot: () => undefined, subscribe: () => () => {} },
    } as never)
    ctx.provide('remote', { $on: () => () => {} } as never)
    ctx.provide('settingsScope', { bind: () => stubSettingsScope().scope } as never)
    await ctx.plugin({ inject: localeInject, apply: applyLocale }).await()

    const fiber = ctx.plugin({ inject: [...inject], apply })
    await fiber.await()
    expect(ctx.deepseekPricing.priceTier(Date.UTC(2026, 0, 1, 2))).toBe('peak')
    const [entry] = ctx.slots.entries('conversation.chat.turnMeta')
    expect(entry).toBeDefined()
    expect(entry?.select).toBe(selectTurnCost)
    expect(ctx.slots.entries('conversation.composer.stats')[0]?.options.id).toBe('token-cost')

    await fiber.dispose()
    expect(ctx.slots.entries('conversation.chat.turnMeta')).toHaveLength(0)
    expect(ctx.slots.entries('conversation.composer.stats')).toHaveLength(0)
  })
})
