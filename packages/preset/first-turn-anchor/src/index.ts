/**
 * First-request anchor policy for an agent-preset composition.
 *
 * The policy replaces one fresh session's first model request with a short
 * prompt and a configured tool subset. The first successful assistant message
 * and its matching step completion are the durable promotion marker; later
 * requests delegate to the composition the preset would otherwise expose.
 * This is an opt-in technical experiment and makes no empirical claim about
 * cache hit rate or model quality.
 * @module @deepseek-ai/dsh-first-turn-anchor
 */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { scopeOf } from '@deepseek-ai/dsh-scope'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-tools'

/** Cordis plugin name. */
export const name = 'first-turn-anchor'

/** Registries whose model presentation and execution policy this row extends. */
export const inject = ['systemPrompt', 'tools']

/** Plugin config for the exact first-request prompt and tool subset. */
export interface Config {
  /** Exact first-request system-prompt template. */
  prompt: string
  /** Tool names presented and executable until the first model request succeeds. */
  tools: string[]
}

/** Runtime schema for the first-turn anchor row. */
export const Config: z<Config> = z.object({
  prompt: z.string().required(),
  tools: z.array(z.string()).required(),
})

/** Whether an agent has durably completed at least one successful model request. */
function isPromoted(agent: Agent): boolean {
  const completedSteps = new Set(
    agent.session.events
      .filter(event => event.type === 'step/end')
      .map(event => `${event.data.turn}:${event.data.step}`),
  )
  return agent.session.events.some(event => event.type === 'assistant/message'
    && event.data.interrupted !== true
    && completedSteps.has(`${event.data.turn}:${event.data.step}`))
}

/** Validate the deployment-authored anchor fields before registering effects. */
function validateConfig(config: Config): ReadonlySet<string> {
  if (config.prompt.trim().length === 0) {
    throw new Error('first-turn-anchor: prompt must contain non-whitespace text')
  }
  if (config.tools.length === 0) {
    throw new Error('first-turn-anchor: tools must name at least one tool')
  }
  const names = new Set<string>()
  for (const tool of config.tools) {
    if (tool.trim().length === 0) throw new Error('first-turn-anchor: tool names must contain non-whitespace text')
    if (names.has(tool)) throw new Error(`first-turn-anchor: tools lists "${tool}" more than once`)
    names.add(tool)
  }
  return names
}

/**
 * Register the per-session first-request presentation and execution policy.
 * @param ctx - standing preset scope inherited by every agent on that preset.
 * @param config - exact anchor prompt and bootstrap tool names.
 */
export function apply(ctx: Context, config: Config): void {
  if (scopeOf(ctx) === undefined) {
    throw new Error('first-turn-anchor: refusing an unscoped mount; place this row inside an agent preset')
  }
  const allowedTools = validateConfig(config)

  ctx.on('system-prompt/assemble', async (_assembly, context, next) => {
    const composed = await next()
    const agent = context.agent
    if (agent === undefined || isPromoted(agent)) return composed

    const available = new Set(composed.tools.map(tool => tool.name))
    const missing = [...allowedTools].filter(tool => !available.has(tool))
    if (missing.length > 0) {
      throw new Error(`first-turn-anchor: configured tool${missing.length > 1 ? 's' : ''} ${missing.map(tool => `"${tool}"`).join(', ')} unavailable in this agent composition`)
    }
    return {
      ...composed,
      sections: [
        { name: 'anchor:first-request', text: config.prompt },
        ...composed.sections.filter(section => section.name === 'plan:policy'),
      ],
      contexts: [],
      tools: composed.tools.filter(tool => allowedTools.has(tool.name)),
    }
  }, { prepend: true })

  ctx.tools.guard((execution) => {
    // A guard in this scoped layer is reached only while ToolRuntime walks an
    // explicit agent's scope chain; subject-less executions never visit it.
    // oxlint-disable-next-line typescript/no-non-null-assertion -- scoped ToolRuntime traversal supplies the owning Agent.
    const agent = execution.agent!
    if (isPromoted(agent) || allowedTools.has(execution.name)) return undefined
    return `tool "${execution.name}" is unavailable until the first model request completes`
  })
}
