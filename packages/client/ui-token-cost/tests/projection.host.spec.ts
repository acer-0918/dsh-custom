import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { createMessage } from '@deepseek-ai/dsh-llm'
import type { TokenUsage } from '@deepseek-ai/dsh-llm'
import SessionStore from '@deepseek-ai/dsh-session'
import type { Session } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import { apply, inject } from '../src/index.ts'
import type { DeepSeekCostUsageProjection } from '../src/projection.ts'

async function harness(): Promise<{ ctx: Context; session: Session; fiber: ReturnType<Context['plugin']> }> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  await ctx.plugin(SessionProjectionRegistry)
  const fiber = ctx.plugin({ inject: [...inject], apply })
  await fiber.await()
  return { ctx, session: ctx.sessions.create(), fiber }
}

function finalize(
  session: Session,
  turn: number,
  step: number,
  provider: string,
  model: string,
  usage: TokenUsage,
): void {
  session.append('step/start', { turn, step })
  session.append('assistant/message', {
    turn,
    step,
    message: createMessage({
      role: 'assistant',
      content: [],
      source: { kind: 'model', provider, model },
    }),
    usage,
  }, { surfaceOp: 'append', sourceEventSeqs: [] })
  session.append('step/end', { turn, step })
}

function projected(ctx: Context, session: Session): DeepSeekCostUsageProjection {
  const value = ctx.sessionProjections.snapshot(session).values.deepseekCostUsage
  if (value === undefined) throw new Error('deepseekCostUsage projection is not registered')
  return value
}

describe('deepseekCostUsage projection', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(Date.UTC(2026, 0, 1, 0)) // 08:00 Beijing, off-peak.
  })

  afterEach(() => { vi.useRealTimers() })

  it('keeps provider, model, and price-tier buckets separate', async () => {
    const { ctx, session } = await harness()
    finalize(session, 1, 1, 'deepseek-official', 'deepseek-v4-flash', {
      inputTokens: 10, outputTokens: 2, cacheReadTokens: 1,
    })
    vi.setSystemTime(Date.UTC(2026, 0, 1, 2)) // 10:00 Beijing, peak.
    finalize(session, 2, 1, 'deepseek-official', 'deepseek-v4-pro', { inputTokens: 20, outputTokens: 5 })
    finalize(session, 3, 1, 'proxy', 'deepseek-v4-pro', { inputTokens: 7, outputTokens: 3 })

    expect(projected(ctx, session)).toEqual({
      'deepseek-official': {
        'deepseek-v4-flash': {
          offPeak: { uncachedInputTokens: 10, outputTokens: 2, cacheReadTokens: 1, cacheWriteTokens: 0 },
          peak: { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
        },
        'deepseek-v4-pro': {
          offPeak: { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
          peak: { uncachedInputTokens: 20, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0 },
        },
      },
      proxy: {
        'deepseek-v4-pro': {
          offPeak: { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
          peak: { uncachedInputTokens: 7, outputTokens: 3, cacheReadTokens: 0, cacheWriteTokens: 0 },
        },
      },
    })
  })

  it('ignores an aborted usage chunk without model attribution and unloads with the plugin', async () => {
    const { ctx, session, fiber } = await harness()
    session.append('step/start', { turn: 1, step: 1 })
    session.append('assistant/chunk', {
      turn: 1,
      step: 1,
      chunk: { type: 'usage', usage: { inputTokens: 9, outputTokens: 1 } },
    })
    session.append('step/end', { turn: 1, step: 1 })
    expect(projected(ctx, session)).toEqual({})

    await fiber.dispose()
    expect(ctx.sessionProjections.snapshot(session).values).not.toHaveProperty('deepseekCostUsage')
  })
})
