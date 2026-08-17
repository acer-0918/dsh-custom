// TurnCostRow: the per-turn cost readout a finished turn ends with. The cost
// derives from the owner's turn-tail data, so this row is pure presentation
// over the derived estimate and reads nothing live beyond the owner.

import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { TurnTailOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { formatCostCny } from '../pricing.ts'
import type { NS } from './locales.ts'
import { selectTurnCost } from './turn-cost.ts'
import css from './TurnCostRow.module.css'

/** Owner turn/seq/opener plus the locale seat; the row reads nothing else. */
export type TurnCostRowProps = TurnTailOwnerProps & PropsLocale<typeof NS>

/**
 * Render one turn's estimated cost with the model the price came from. An
 * unpriced model shows "no price" instead of a wrong number; a turn that
 * billed nothing renders nothing.
 * @param props - owner turn/seq/opener and the locale seat.
 * @returns the cost row, or null when the turn billed nothing.
 */
export function TurnCostRow({ turn, seq, openFile, t }: TurnCostRowProps) {
  const matched = selectTurnCost({ turn, seq, openFile })
  if (matched === null) return null
  const models = matched.models.join(', ')
  const value = matched.costCny === null
    ? t('cost.unpriced', { model: models })
    : formatCostCny(matched.costCny)
  return (
    <div className={css.root}>
      <span className={css.label}>{t('cost.label')}</span>
      <span className={css.value}>{value}</span>
      {matched.costCny !== null && (
        <span className={css.note}>{t('cost.note', { model: models })}</span>
      )}
    </div>
  )
}
