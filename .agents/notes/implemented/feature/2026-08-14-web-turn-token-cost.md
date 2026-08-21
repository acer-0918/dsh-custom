# Agent Note: Web turn and session token-cost estimates

Status: implemented

English | [中文](2026-08-14-web-turn-token-cost.zh.md)

## Problem

The Web chat surface exposes token counts but not their estimated DeepSeek cost. A useful readout must answer both what one user turn cost and what the finalized usage in the session cost, including turns that cross model or peak/off-peak boundaries.

## Decision

`@deepseek-ai/dsh-client-ui-token-cost` owns both displays. It registers a selector-routed per-turn row into `conversation.chat.turnMeta`, the session total into `conversation.composer.stats`, and the durable projection that feeds the total. The independent metadata chain lets the cost row coexist with the produced-files entry in rc.8's restored `conversation.chat.turnTail` chain; both selectors decide before mounting. The installable `@deepseek-ai/dsh-deepseek-usage` bundle loads this package with the sidebar usage feature; removing the bundle removes both readouts and their projection. `ui-conversation` owns only the typed slots and their placement. The session contribution appears before the built-in trailing TTFT and generation-throughput group.

The turn-tail data retains one finalized usage sample per step, including that message's provider id, model id, and event time. `selectTurnCost` prices each sample independently, then sums it, so a multi-step turn can span providers, models, and DeepSeek price tiers without assigning all usage to its closing message. The session total uses this package's durable `deepseekCostUsage` projection, whose provider/model/tier buckets preserve the same distinction across the log. Only the `deepseek-official` provider uses this package's schedule; another provider reusing a DeepSeek model id remains unpriced.

The cordis-free `@deepseek-ai/dsh-client-ui-token-cost/pricing` subpath owns the local DeepSeek price table, Beijing peak/off-peak schedule, formula, and CNY formatter. The table is an external specification rather than deployment configuration and is updated in source when DeepSeek reprices. Cache reads use the hit price; uncached input and cache writes use the miss price; output includes reasoning and uses the output price.

A zero-billing turn renders nothing. Any billed usage with no configured provider/model price makes the containing turn or session show the no-price state; the UI never presents a priced subset as a complete total. The session projection cannot attribute an aborted usage chunk because that event does not carry a provider or model id, so aborted usage remains in the generic token total but not the session cost.

## Alternatives considered

### Why not price only the closing assistant message?

The closing message omits earlier tool-calling steps and can use a different model or price tier. Per-step samples are the smallest record that preserves the provider billing inputs.

### Why not calculate the session total in ui-conversation?

That would make a feature-specific DeepSeek formula part of the generic conversation shell. A typed stats slot gives the feature plugin a stable location while preserving plugin-owned behavior and removal.

### Why not make the price table a Cordis Config field?

The prices and time bands are an external billing specification, not deployment-varying policy. A source module is explicit, testable, and shared by both display paths.

## Consequences

- Each completed billed turn shows its independently calculated CNY estimate and the models represented in it.
- The composer shows one session total before average TTFT and generation throughput.
- Switching providers or models, or crossing a price tier, does not collapse distinct rates into one bucket.
- Unknown prices fail closed to a no-price label instead of producing a partial amount.

## Testing

Pricing unit tests cover tier selection, input buckets, output, and formatting. Turn-selection tests cover zero usage, unknown models, and mixed model/time samples. Session-component tests cover model-and-tier totals and unknown prices. Conversation-node tests preserve each finalized step's model and time, registration tests cover both slots and teardown, and chat-stats tests assert that average TTFT and throughput remain last. Product-visible browser evidence remains required before a pull request is proposed.
