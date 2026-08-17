/** One DeepSeek account balance snapshot, safe to cross the wire. */
export interface UsageBalanceSnapshot {
  /** Balance currency (e.g. `CNY`, `USD`). */
  readonly currency: string
  /** Total balance exactly as the API reports it (string, e.g. `110.00`). */
  readonly totalBalance: string
  /** Whether the account reported an available balance. */
  readonly available: boolean
}
