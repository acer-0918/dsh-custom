# @deepseek-ai/dsh-client-ui-usage

[English](README.md) | 中文

面向 Web 的侧栏脚注「用量」按钮，点击展开一个含账户/用量摘要与外部链接的下拉面板。浏览器侧挂载生成的 [`@deepseek-ai/dsh-host-usage-balance`](../../host/usage-balance/README.zh.md) Remote，并把一个入口注册进侧栏的 `sidebar.footer.action` 槽位；Node 侧为空。[`@deepseek-ai/dsh-deepseek-usage`](../../bundle/deepseek-usage/README.zh.md) 组合包会加载这两个包；移除该组合包即同时移除界面及其 Remote。

展开时触发器渲染为与 Settings 触发器对齐的整行（图标 + 「用量」文字）；折叠成 56px 窄栏时渲染为 36px 纯图标按钮。点击切换面板：面板展示刻意设计的账户/用量文案（峰时计价显示「梁文峰」、谷时显示「梁文谷」，以及「剩余用量」的 `1 周`/`100%`/一周后的日期）与三个外部链接；「余额」字段是实时 DeepSeek 余额。

## 模型体验

无。本包只渲染浏览器侧 UI 与一次余额查询；这里没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## Known Limitations and Deferred Work

- **账户身份与剩余用量是设计文案** —— 「梁文峰」/「梁文谷」、「梁」头像与 `1 周`/`100%` 都不是用户数据；只有余额是实时的。
- **余额来自 `DEEPSEEK_API_KEY`** —— 其密钥与端点约束见宿主包的 Known Limitations。
