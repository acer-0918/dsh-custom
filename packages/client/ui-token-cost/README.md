# @deepseek-ai/dsh-client-ui-token-cost

English | [中文](README.zh.md)

DeepSeek token-cost estimates for Web. The browser half registers a per-turn readout into the selector-routed `conversation.chat.turnMeta` chain and a session total into `conversation.composer.stats`; the Node half registers the durable `deepseekCostUsage` projection used by that total. The [`@deepseek-ai/dsh-deepseek-usage`](../../bundle/deepseek-usage/README.md) bundle loads this package; removing the bundle removes both readouts and the projection.

The turn cost comes from the engine-published `turn-tail` Turn data. Each finalized step retains its provider id, provider usage, model id, and event time, so `selectTurnCost` prices mixed-model and mixed-tier turns sample by sample rather than assigning the whole turn to its closing model. Prices apply only when the provider is `deepseek-official`; another provider using the same model id remains unpriced. A zero-billing turn renders nothing; any billed sample whose provider/model pair has no price makes the entire turn show a no-price note instead of a misleading partial total.

`TurnCostRow` renders between the closing message body and its IconActions footer. `SessionCost` sums the package-owned durable projection and renders in the composer's stats strip before its trailing TTFT and throughput group. Both use this package's DeepSeek price table and Beijing peak/off-peak schedule; prices are a local snapshot and never update over the network.

## Model Experience

### Token-cost readout

#### What the model sees

Nothing. This package registers no prompt section, no tool, and no tool result; it only renders a browser-side readout over the already-logged `tokenUsage`.

#### Token effect

None. No token is added to any model request by this package.

#### KV Cache effect

None. The package changes no model-visible content, so the reusable prompt prefix is unaffected.

## Known Limitations and Deferred Work

- **Prices are a local snapshot, not a live source.** `DEEPSEEK_PRICES` in this package's `/pricing` export must be updated by hand.
- **Unpriced usage suppresses partial totals.** A turn or session containing billed usage outside `deepseek-official` or for a model absent from `DEEPSEEK_PRICES` shows "no price" instead of presenting the priced subset as a complete total.
- **Aborted usage has no model attribution.** `deepseekCostUsage` reads finalized `assistant/message` events because usage chunks do not carry a model id; an aborted step can contribute to the generic token total but not the session cost.
- **Cache-write tokens are billed at the miss rate.** DeepSeek reports none, so the term is always zero today; other providers would need their own write-rate before reuse.
