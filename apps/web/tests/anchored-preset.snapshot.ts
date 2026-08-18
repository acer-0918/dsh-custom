import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { AgentHandle } from '@deepseek-ai/dsh-agent'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-agent-presets'
import type {} from '@deepseek-ai/dsh-system-prompt'
import { assertFixtureInventory, launchWebScaffold, type WebScaffold } from './scaffold.ts'

const SNAPSHOT_DIR = fileURLToPath(new URL('./snapshots/anchored-preset', import.meta.url))
const FIXTURE = join(SNAPSHOT_DIR, 'session.jsonl')
const PROMPT = 'Reply exactly ANCHORED_PRESET_REQUEST_OK and stop.'

describe('anchored agent preset', () => {
  let scaffold: WebScaffold
  let agentHandle: AgentHandle

  beforeAll(async () => {
    scaffold = await launchWebScaffold({ replayFixture: FIXTURE })
    agentHandle = await scaffold.ctx.agents.create({
      sessionId: SessionId('anchored-preset-smoke'),
      meta: { cwd: scaffold.workspaceCwd, agentPreset: 'anchored' },
      agentOptions: { provider: 'deepseek-official', model: 'deepseek-v4-flash' },
      setup: agentCtx => scaffold.ctx.agentPresets.mount(agentCtx, 'anchored').then(() => undefined),
    })
  })

  afterAll(async () => {
    const failures: unknown[] = []
    await agentHandle?.dispose().catch((error: unknown) => failures.push(error))
    await scaffold?.close().catch((error: unknown) => failures.push(error))
    if (failures.length === 1) throw failures[0]
    if (failures.length > 1) throw new AggregateError(failures, 'anchored preset smoke teardown failed')
  })

  it('uses the short anchor once, then restores the Standard composition', async () => {
    agentHandle.agent.followup(createUserMessage({
      content: [{ type: 'text', text: PROMPT }],
      source: { kind: 'user' },
    }))
    await agentHandle.agent.whenIdle()

    const requestHeader = agentHandle.agent.session.requestHeader()
    if (requestHeader === undefined) throw new Error('the anchored agent issued no model request')
    const firstTools = requestHeader.tools?.map(tool =>
      tool.name === 'bash' || tool.name === 'pwsh' ? '<shell>' : tool.name)
    expect({ prompt: requestHeader.system, tools: firstTools }).toMatchInlineSnapshot(`
      {
        "prompt": "You are a helpful software engineer assistant.",
        "tools": [
          "<shell>",
          "read",
        ],
      }
    `)

    const promoted = await scaffold.ctx.systemPrompt.assemble({
      scope: agentHandle.agent,
      agent: agentHandle.agent,
    })
    expect(promoted.tools.length).toBeGreaterThan(10)
    expect(promoted.sections.some(section => section.name === 'anchor:first-turn')).toBe(false)
    await assertFixtureInventory(SNAPSHOT_DIR, ['session.jsonl'])
  })
})
