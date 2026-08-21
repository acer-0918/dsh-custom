# Agent Note: Web 每轮与会话 token 费用估算

Status: implemented

[English](2026-08-14-web-turn-token-cost.md) | 中文

## Problem

Web 聊天界面会显示 token 数，却不显示其 DeepSeek 预估费用。有用的读数需要同时回答一轮用户交互花了多少、会话内已定稿用量共花了多少，并正确处理跨模型或跨峰谷时段的轮次。

## Decision

`@deepseek-ai/dsh-client-ui-token-cost` 同时拥有两处展示。它把由 selector 路由的每轮费用行注册进 `conversation.chat.turnMeta`，把会话总费用注册进 `conversation.composer.stats`，并注册供总费用读取的持久化投影。独立的元数据 chain 让费用行可以与 rc.8 恢复后的 `conversation.chat.turnTail` chain 中的产物文件入口共存；两者都在组件挂载前由 selector 决定。可安装的 `@deepseek-ai/dsh-deepseek-usage` 组合包会把本包与侧栏用量功能一起加载；移除该组合包即同时移除两处读数及其投影。`ui-conversation` 只拥有类型化 slot 及其位置。会话贡献显示在内建末尾的平均 TTFT 与生成吞吐组之前。

turn-tail 数据为每个已终结 step 保留一条用量样本，包括该消息的 provider id、模型 id 与事件时间。`selectTurnCost` 逐样本计价再求和，因此多 step 轮次可以跨 provider、模型和 DeepSeek 价格时段，而不会把全部用量归到收尾消息。会话总费用读取本包的持久化 `deepseekCostUsage` 投影；其「provider × 模型 × 时段」桶会在整份日志中保留同样的区分。只有 `deepseek-official` provider 使用本包价格表；其他 provider 即使复用 DeepSeek 模型 id 也保持未定价。

无 Cordis 依赖的 `@deepseek-ai/dsh-client-ui-token-cost/pricing` 子路径拥有本地 DeepSeek 价格表、北京时间峰谷时段表、公式与人民币格式化。该表是外部规范而非部署配置；DeepSeek 调价时在源码中更新。缓存读取按命中价计费，未缓存输入与缓存写入按未命中价计费，包含 reasoning 的输出按输出价计费。

零计费轮次不渲染。只要存在未配置 provider／模型价格的已计费用量，所属轮次或会话就显示未定价状态；界面不会把已有价格的子集展示成完整总额。中止用量分片不携带 provider 或模型 id，因此会话投影无法为其归属；这类用量保留在通用 token 总量中，但不进入会话费用。

## Alternatives considered

### 为什么不只计算收尾 assistant 消息？

收尾消息会漏掉此前调用工具的 step，并且可能使用不同的模型或价格时段。逐 step 样本是保留 provider 计费输入的最小记录。

### 为什么不在 ui-conversation 中计算会话总费用？

这样会让 DeepSeek 专用公式进入通用对话壳。类型化统计 slot 既为功能插件提供稳定位置，也保留了插件对行为与移除的所有权。

### 为什么不把价格表做成 Cordis Config 字段？

价格与时段是外部计费规范，不是随部署变化的策略。源码模块更显式、可测试，并能由两条展示路径共享。

## Consequences

- 每个已完成的计费轮次显示独立计算的人民币估值和其中包含的模型。
- 编辑器在平均 TTFT 与生成吞吐之前显示一项会话总费用。
- 切换 provider 或模型，或跨越价格时段，不会把不同费率折叠进同一个桶。
- 未知价格会关闭金额计算并显示未定价标签，不会产生部分金额。

## Testing

计价单元测试覆盖时段选择、输入桶、输出与格式化。轮次选择测试覆盖零用量、未知模型以及混合模型／时间样本。会话组件测试覆盖模型／时段总额与未知价格。会话节点测试保证每个已终结 step 的模型和时间，注册测试覆盖两个 slot 及拆卸，聊天统计测试断言平均 TTFT 与吞吐仍位于末尾。在提出 pull request 之前仍需补充面向用户的浏览器证据。
