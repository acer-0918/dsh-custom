# `@deepseek-ai/dsh-deepseek-usage`

[English](README.md) | 中文

面向 Web profile 的可选 DeepSeek 计费界面组合包。其 [`cordis.patch.yml`](cordis.patch.yml) 会把宿主余额 Remote、每轮与每会话 token 费用插件以及侧栏用量面板作为一个可安装层插入。它不包含会话时间线导航插件。

将已发布的包安装进现有 Web profile：

```sh
dsh plugin --profile web add @deepseek-ai/dsh-deepseek-usage
```

若使用打包后的 tarball，请把包名换成 tarball 路径。移除组合包会移除全部三行，无需修改基础 Web 组合包。宿主余额插件读取 `DEEPSEEK_API_KEY`；刻意静态的账户身份与剩余用量文案仍由浏览器插件拥有。

## 模型体验

### DeepSeek 计费界面

#### 模型看到的内容

无。插入的插件只渲染浏览器界面、维护 `deepseekCostUsage` 会话投影并读取账户余额；它们不会增加 system prompt 段落、工具、工具结果或模型请求。

#### Token 影响

无。该组合包不会向模型请求增加 token。

#### KV Cache 影响

无；该组合包不改变任何模型可见输入。

## 已知限制与后续工作

- **Web profile 需要本次改动提供的两个通用 UI seat。** `conversation.chat.turnTail` 可接收多个贡献，`conversation.composer.stats` 会把插件统计项放在内建 TTFT 与生成速度组之前。未包含这些改动的旧版 dsh 无法正确挂载两处读数。
- **价格与余额限制归插入的包所有。** 价格快照、凭据与端点规则见 token-cost 与宿主余额包 README。
