# `@deepseek-ai/dsh-deepseek-usage`

English | [中文](README.zh.md)

An optional Web-profile bundle for DeepSeek billing surfaces. Its [`cordis.patch.yml`](cordis.patch.yml) inserts the host balance Remote, the per-turn and per-session token-cost plugin, and the sidebar usage panel as one installable layer. It does not include the conversation timeline navigation plugin.

Install a published package into an existing Web profile with:

```sh
dsh plugin --profile web add @deepseek-ai/dsh-deepseek-usage
```

For a packed tarball, replace the package name with the tarball path. Removing the bundle removes all three rows without changing the base Web bundle. The host balance plugin reads `DEEPSEEK_API_KEY`; the deliberate static account identity and remaining-usage copy stay browser-owned.

## Model Experience

### DeepSeek billing UI

#### What the model sees

Nothing. The inserted plugins render browser UI, maintain the `deepseekCostUsage` session projection, and fetch account balance; they add no prompt section, tool, tool result, or provider request.

#### Token effect

None. The bundle adds no token to a model request.

#### KV Cache effect

None; the bundle changes no model-visible input.

## Known Limitations and Deferred Work

- **The Web profile needs the two generic UI seats supplied by this change.** `conversation.chat.turnTail` accepts multiple contributions, and `conversation.composer.stats` places plugin statistics before the built-in TTFT and throughput group. An older unmodified dsh release cannot mount both readouts correctly.
- **Pricing and balance constraints belong to the inserted packages.** See the token-cost and host balance package READMEs for their source snapshots, credential, and endpoint rules.
