/** Package-owned invariant companion for the DeepSeek usage bundle. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-deepseek-usage'

/** Cordis companion plugin name. */
export const name = 'deepseek-usage-bundle-invariant'
/** Service required before the companion can register. */
export const inject = ['invariants']

// No runtime invariant: the bundle is a static patch-list carrier. Each
// inserted plugin owns its runtime relationships and corresponding invariants.
const install: InvariantInstaller = () => {}

/**
 * Register package ownership with the invariant registry.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the registration disposer.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
