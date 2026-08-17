/** Token-cost plugin, Node half: owns the durable DeepSeek billing projection. */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-session-projection'
import { deepSeekCostUsageProjectionDefinition } from './projection.ts'

export type * from './pricing.ts'
export type * from './projection.ts'

/** Required Host service for the plugin-owned billing projection. */
export const inject = ['sessionProjections']

/**
 * Register the durable per-model and per-tier billing projection.
 * @param ctx - Host context carrying the session projection registry.
 */
export function apply(ctx: Context): void {
  ctx.sessionProjections.register(deepSeekCostUsageProjectionDefinition)
}
