/**
 * Usage-link plugin, browser half: registers a sidebar-foot button that opens a
 * dropdown panel with the account/usage summary and the external links. All
 * copy lives in this package, so composing it out of cordis.yml removes the
 * surface entirely; the owning sidebar renders an empty footer-action list at
 * zero cost.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-ui-token-cost/client'
import type {} from '@deepseek-ai/dsh-host-usage-balance/remote'
import usageBalanceRemote from '@deepseek-ai/dsh-host-usage-balance/remote'
import { UsageAction, type UsageActionFace } from './UsageAction.tsx'
import { en, NS, zh, type UsageKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Usage-link copy. */
    usage: UsageKey
  }
}

export type { UsageActionProps, UsageActionFace } from './UsageAction.tsx'

/** Required service for mounting the package-owned balance Remote. */
export const inject = ['remote']

/** Register the usage UI while its package-owned Remote namespace is available. */
function applyUsageSurface(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-usage: dictionaries')
  ctx.slots.inject(
    'sidebar.footer.action',
    () => ctx.slots.register({
      name: 'sidebar.footer.action',
      id: 'usage-link',
      locale: NS,
      inject: (): UsageActionFace => ({
        getBalance: async () => {
          const result = await ctx.remote.usageBalance.getBalance()
          return result.ok ? result.value : null
        },
        priceTier: ctx.deepseekPricing.priceTier,
      }),
    }, UsageAction),
  )
}

/**
 * Client plugin body: register the dictionary and the footer action.
 * @param ctx - client root context.
 */
export async function apply(ctx: ClientContext): Promise<() => Promise<void>> {
  const disposeRemote = await ctx.remote.$mount(usageBalanceRemote)
  const surface = ctx.inject(
    ['slots', 'locale', 'remote', 'remote.usageBalance', 'deepseekPricing'],
    applyUsageSurface,
  )
  try {
    await surface
  } catch (error) {
    await disposeRemote()
    throw error
  }
  return async () => {
    await surface.dispose()
    await disposeRemote()
  }
}
