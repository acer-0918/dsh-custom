# @deepseek-ai/dsh-client-ui-token-cost

[English](README.md) | 中文

面向 Web 的 DeepSeek token 费用估算。浏览器侧把每轮读数注册进由 selector 路由的 `conversation.chat.turnMeta` chain，把会话总费用注册进 `conversation.composer.stats`；Node 侧注册供总费用使用的持久化 `deepseekCostUsage` 投影。[`@deepseek-ai/dsh-deepseek-usage`](../../bundle/deepseek-usage/README.zh.md) 组合包会加载此包；移除该组合包即同时移除两处读数和该投影。

轮次费用来自引擎发布的 `turn-tail` 轮次数据。每个已终结 step 都保留 provider id、provider 用量、模型 id 与事件时间，因此 `selectTurnCost` 会逐样本计算混合模型、混合峰谷时段的轮次，而不会把整轮归到收尾模型。只有 provider 为 `deepseek-official` 时才应用价格；其他 provider 即使复用同一模型 id 也保持未定价。零计费轮次不渲染；只要任一已计费样本的 provider／模型组合没有价格，整轮就显示「未配置价格」，不会给出误导性的部分合计。

`TurnCostRow` 渲染在收尾消息正文与其 IconActions 页脚之间。`SessionCost` 汇总本包拥有的持久化投影，并在编辑器统计条末尾的 TTFT 与生成速度之前渲染。两者都使用本包的 DeepSeek 价格表和北京时间峰谷时段表；价格只是本地快照，不会联网更新。

## Model Experience

### Token-cost readout

#### 模型看到什么

什么都看不到。本包不注册任何 prompt 段、工具或工具结果；它只基于已落盘的 `tokenUsage` 渲染一个浏览器侧读数。

#### Token 影响

无。本包不会向任何模型请求追加 token。

#### KV Cache 影响

无。本包不改变任何模型可见内容，因此可复用的 prompt 前缀不受影响。

## Known Limitations and Deferred Work

- **价格是本地快照，不是实时来源。** 本包 `/pricing` 导出中的 `DEEPSEEK_PRICES` 必须手动更新。
- **未定价用量会阻止部分合计。** 如果某轮或某会话中存在 `deepseek-official` 之外的已计费用量，或模型不在 `DEEPSEEK_PRICES` 中，就显示「未配置价格」，不会把已有价格的子集伪装成完整总额。
- **中止用量没有模型归属。** `deepseekCostUsage` 读取已定稿的 `assistant/message`，因为用量分片不携带模型 id；中止 step 可以进入通用 token 总量，但不能进入会话费用。
- **缓存写入 token 按未命中价计费。** DeepSeek 不返回该值，因此这一项目前恒为零；其他 provider 复用前需要各自补充写入价。
