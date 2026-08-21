/**
 * Turn-cost derivation for the turn-tail chain: read the engine-published
 * turn-tail usage, apply the price table, and decide whether the row mounts.
 */
import type { TurnTailChatData, TurnTailOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { DEEPSEEK_OFFICIAL_PROVIDER, estimateCostCny } from '../pricing.ts'

/** The derived cost for one completed turn; `costCny` is null when unpriced. */
export interface TurnCostEstimate {
  /** Cost in CNY, or null when the model has no price entry. */
  readonly costCny: number | null
  /** Distinct model ids represented by the turn. */
  readonly models: readonly string[]
}

/**
 * Claim the turn-tail chain whenever the turn billed tokens. A turn with no
 * usage or no model declines; a billed turn with an unpriced model still
 * mounts so the row can say "no price" rather than silently hiding.
 * @param owner - turn-tail owner currency.
 * @returns the cost estimate, or null to decline before mount.
 */
export function selectTurnCost(owner: TurnTailOwnerProps): TurnCostEstimate | null {
  const data: Readonly<TurnTailChatData> | undefined = owner.turn.data.get('turn-tail')
  if (data === undefined) return null
  let costCny = 0
  let unpriced = false
  const models = new Set<string>()
  for (const usage of data.tokenUsage) {
    const billed = usage.inputTokens + usage.outputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
    if (billed === 0) continue
    const label = usage.provider === DEEPSEEK_OFFICIAL_PROVIDER
      ? usage.model
      : `${usage.provider}/${usage.model}`
    models.add(label)
    const cost = estimateCostCny(usage, usage.provider, usage.model, usage.time)
    if (cost === null) unpriced = true
    else costCny += cost
  }
  if (models.size === 0) return null
  return { models: [...models], costCny: unpriced ? null : costCny }
}
