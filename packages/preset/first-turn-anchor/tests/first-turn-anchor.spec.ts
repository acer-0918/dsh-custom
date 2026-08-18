import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { CallId } from '@deepseek-ai/dsh-llm'
import { bindScopeParent, createScope, scopeOf, type Scope } from '@deepseek-ai/dsh-scope'
import { Session, SessionId } from '@deepseek-ai/dsh-session'
import SystemPrompt, { renderPrompt } from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import { describe, expect, it } from 'vitest'
import * as FirstTurnAnchor from '@deepseek-ai/dsh-first-turn-anchor'

const signal = new AbortController().signal

function tool(name: string): ToolDefinition {
  return {
    name,
    description: `${name} fixture`,
    parameters: { type: 'object', properties: {} },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value as string }],
    },
    execute: () => Promise.resolve(`ran:${name}`),
  }
}

function agent(id: string): Agent {
  const sessionId = SessionId(id)
  return { id: sessionId, session: Session.create(sessionId) } as Agent
}

function completeStep(agent: Agent): void {
  agent.session.append('turn/start', { turn: 1 })
  agent.session.append('step/start', { turn: 1, step: 1 })
  agent.session.append('step/end', { turn: 1, step: 1 })
}

async function execute(ctx: Context, agent: Agent, name: string): Promise<string> {
  const result = await ctx.tools.execute({
    callId: CallId(`call-${name}`),
    name,
    arguments: {},
    agent,
    signal,
  })
  const first = result.content[0]
  return first?.type === 'text' ? first.text : JSON.stringify(result.content)
}

async function harness(): Promise<{ ctx: Context; parent: object }> {
  const ctx = new Context()
  await ctx.plugin(SystemPrompt, { persona: 'Full persona.' })
  await ctx.plugin(ToolRuntime)
  const parent = { preset: 'anchored' }
  let scope!: Scope
  await ctx.plugin(Object.assign((inner: Context) => { scope = createScope(inner, parent) }, {
    inject: ['systemPrompt', 'tools'],
  }))
  scope.ctx.systemPrompt.context({ name: 'runtime', order: 1, text: 'Runtime context.' })
  scope.ctx.tools.register(tool('read'))
  scope.ctx.tools.register(tool('bash'))
  scope.ctx.tools.register(tool('web'))
  await scope.ctx.plugin(FirstTurnAnchor, {
    prompt: 'You are a helpful software engineer assistant.',
    tools: ['bash', 'read'],
  })
  return { ctx, parent }
}

async function assemble(ctx: Context, parent: object, current: Agent) {
  bindScopeParent(current, parent)
  return ctx.systemPrompt.assemble({ scope: current, agent: current })
}

const invalidConfigs: Array<[FirstTurnAnchor.Config, RegExp]> = [
  [{ prompt: '   ', tools: ['read'] }, /prompt must contain non-whitespace text/],
  [{ prompt: 'Anchor.', tools: [] }, /tools must name at least one tool/],
  [{ prompt: 'Anchor.', tools: [' '] }, /tool names must contain non-whitespace text/],
  [{ prompt: 'Anchor.', tools: ['read', 'read'] }, /lists "read" more than once/],
]

describe('first-turn anchor', () => {
  it('anchors one session until its first completed step, then restores the composition', async () => {
    const { ctx, parent } = await harness()
    const current = agent('anchored-one')
    const first = await assemble(ctx, parent, current)

    expect(renderPrompt(first)).toBe('You are a helpful software engineer assistant.')
    expect(first.contexts).toEqual([])
    expect(first.tools.map(tool => tool.name)).toEqual(['bash', 'read'])
    expect(await execute(ctx, current, 'web')).toBe('Error: tool "web" is unavailable until the first model step completes')
    expect(await execute(ctx, current, 'read')).toBe('ran:read')

    completeStep(current)
    const promoted = await ctx.systemPrompt.assemble({ scope: current, agent: current })
    expect(renderPrompt(promoted)).toContain('Full persona.')
    expect(promoted.contexts).toEqual([{ name: 'runtime', text: 'Runtime context.' }])
    expect(promoted.tools.map(tool => tool.name)).toEqual(['bash', 'read', 'web'])
    expect(await execute(ctx, current, 'web')).toBe('ran:web')
  })

  it('keeps promotion independent across agents sharing one standing preset mount', async () => {
    const { ctx, parent } = await harness()
    const promoted = agent('promoted')
    const fresh = agent('fresh')
    bindScopeParent(promoted, parent)
    bindScopeParent(fresh, parent)
    completeStep(promoted)

    expect((await ctx.systemPrompt.assemble({ scope: promoted, agent: promoted })).tools.map(tool => tool.name))
      .toEqual(['bash', 'read', 'web'])
    expect((await ctx.systemPrompt.assemble({ scope: fresh, agent: fresh })).tools.map(tool => tool.name))
      .toEqual(['bash', 'read'])
    expect(await execute(ctx, fresh, 'web')).toContain('unavailable until the first model step completes')
    expect((await ctx.systemPrompt.assemble({ scope: parent })).tools.map(tool => tool.name))
      .toEqual(['bash', 'read', 'web'])
  })

  it('fails loud for a missing configured tool and an unscoped mount', async () => {
    const ctx = new Context()
    await ctx.plugin(SystemPrompt, {})
    await ctx.plugin(ToolRuntime)

    await expect(ctx.plugin(FirstTurnAnchor, { prompt: 'Anchor.', tools: ['read'] }))
      .rejects.toThrow(/unscoped mount/)

    const parent = { preset: 'broken' }
    const scope = createScope(ctx, parent)
    await scope.ctx.plugin(FirstTurnAnchor, { prompt: 'Anchor.', tools: ['missing'] })
    const current = agent('broken')
    bindScopeParent(current, scopeOf(scope.ctx)!)
    await expect(ctx.systemPrompt.assemble({ scope: current, agent: current }))
      .rejects.toThrow(/configured tool "missing" unavailable/)
  })

  it.each(invalidConfigs)('rejects invalid deployment config %#', async (config, expected) => {
    const ctx = new Context()
    await ctx.plugin(SystemPrompt, {})
    await ctx.plugin(ToolRuntime)
    let scope!: Scope
    await ctx.plugin(Object.assign((inner: Context) => { scope = createScope(inner, { preset: 'invalid' }) }, {
      inject: ['systemPrompt', 'tools'],
    }))

    await expect(scope.ctx.plugin(FirstTurnAnchor, config)).rejects.toThrow(expected)
  })

  it('reports every configured tool missing from the composed catalog', async () => {
    const ctx = new Context()
    await ctx.plugin(SystemPrompt, {})
    await ctx.plugin(ToolRuntime)
    const parent = { preset: 'missing-many' }
    let scope!: Scope
    await ctx.plugin(Object.assign((inner: Context) => { scope = createScope(inner, parent) }, {
      inject: ['systemPrompt', 'tools'],
    }))
    await scope.ctx.plugin(FirstTurnAnchor, { prompt: 'Anchor.', tools: ['first', 'second'] })
    const current = agent('missing-many')
    bindScopeParent(current, parent)

    await expect(ctx.systemPrompt.assemble({ scope: current, agent: current }))
      .rejects.toThrow(/configured tools "first", "second" unavailable/)
  })
})
