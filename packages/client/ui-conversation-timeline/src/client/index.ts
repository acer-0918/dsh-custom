/**
 * Conversation-timeline plugin, browser half: contributes one session-header
 * utility that renders the timeline rail over the conversation snapshot. All
 * data arrives through the `chat` snapshot, so the plugin issues no RPC and
 * holds no state beyond which bar is hovered.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import { TimelineRail } from './TimelineRail.tsx'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { en, NS, zh, type TimelineKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Conversation timeline rail copy. */
    'timeline': TimelineKey
  }
}

export type { TimelineRailProps } from './TimelineRail.tsx'

/** Required services for locale registration and header-slot contribution. */
export const inject = ['sessions', 'slots', 'locale']

/**
 * Client plugin body: register the dictionaries and the header utility.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'ui-conversation-timeline: dictionaries')
  ctx.slots.inject(
    'conversation.session.header.utilities',
    () => ctx.slots.register({
      name: 'conversation.session.header.utilities',
      id: 'conversation-timeline',
      locale: NS,
    }, TimelineRail),
  )
}
