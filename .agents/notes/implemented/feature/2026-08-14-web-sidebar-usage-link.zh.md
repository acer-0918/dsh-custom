# Agent Note: Web sidebar usage link

Status: implemented

[English](2026-08-14-web-sidebar-usage-link.md) | 中文

## Problem

Web 侧栏没有通往平台用量页面的入口，要访问只能手动打开 URL。侧栏脚注本就有 Settings 旁的增量 `sidebar.footer.action` 席位，但外壳把它里面的条目排成横向 flex 行，而出厂的 Cordis 面板操作又占满整个脚注宽度——第二个操作因此会在展开栏里和它挤作一团，在 56px 窄栏里则横向溢出。

## Decision

新增一个点击即展开下拉面板的侧栏脚注按钮。新包 `@deepseek-ai/dsh-client-ui-usage` 的浏览器侧把一条入口注册进既有的 `sidebar.footer.action` 列表槽位；Node 侧为空。触发器沿用 Settings 触发器的几何（34px 紧凑行 / 36px 窄栏圆、6px 有效图标缩进），使两个控件对齐。面板展示刻意设计的账户/用量文案（峰时计价显示「梁文峰」、谷时显示「梁文谷」、「梁」头像，以及「剩余用量」的 `1 周`/`100%`/一周后的日期）与三个外部链接；「余额」字段是实时 DeepSeek 余额。

余额由新的 Host Remote `@deepseek-ai/dsh-host-usage-balance` 拉取：一个 `TypertRemoteService`（`usageBalance/getBalance`）读取 `DEEPSEEK_API_KEY`、请求 DeepSeek `/user/balance` 路径、校验 JSON 字段并返回快照。浏览器插件直接挂载生成的 Remote，再在显式注入 `remote.usageBalance` 的子 fiber 中注册面板；卸载时先撤下面板，再撤下本包拥有的 namespace。面板解包 `RemoteResult`，不可用时渲染 `—`。可安装的 `@deepseek-ai/dsh-deepseek-usage` 组合包会插入这两个包，而不修改中央 `api-remotes` 组合。

URL 是产品常量；侧栏外壳现在把 `sidebar.footer.action` 条目竖向堆叠（`.footerActions` 增加 `flex-direction: column; gap: 8px`）——这是第二个整行脚注操作得以共存的前置改动，同时也修复了窄栏下两个 36px 图标横向溢出的问题。

## Alternatives considered

### 为什么不保留横向排列、在展开栏里只渲染一个紧凑图标？
紧凑图标仍与 Cordis 面板的整行徽标（`width: 100%; flex: none`）共用同一行，要么溢出侧栏边缘，要么把出厂徽标顶出去。竖向堆叠是唯一能让第二个脚注操作与既有操作互不干扰地共存的布局。

### 为什么不放进设置面板或 `shell.overlay`？
设置面板放的是偏好而非导航；框架级浮动按钮则会叠在 Settings 触发器上。`sidebar.footer.action` 是 Settings 旁脚注级操作被认可的增量席位。

### 为什么不在客户端直接拉余额？
`GET https://api.deepseek.com/user/balance` 需要 API 密钥且未开放 CORS，浏览器无法直接调用；Host Remote 会把凭据与请求留在 Host。

### 为什么 URL 不做成 Config 字段？
用量端点是外部产品规范，不是随部署而变的可调参数；用常量与 token-cost 价格表的处理方式一致。指向别处的部署直接改常量即可。

## Consequences

- 侧栏脚注现在在两种宽度下都把脚注操作堆在 Settings 上方；用量触发器与 Settings 对齐，其面板在脚注右侧展开。
- 移除 DeepSeek 用量组合包即可移除其中三个插件行，而不修改基础 Web 组合包或中央 Remote 组合。
- 余额依赖 `DEEPSEEK_API_KEY` 与到 DeepSeek API 的网络访问；两者任一不可用时面板显示 `—`。

## Testing

组件测试断言触发器、面板的静态文案、余额成功／不可用渲染路径与三个外部链接；插件注册测试证明 fiber 拆卸会移除脚注操作与字典；invariant 伴生测试保留包归属；`usage-balance` gateway 测试用桩 fetch/key 覆盖成功、传输失败、JSON 字段错误与空余额列表。在提出 pull request 之前仍需补充面向用户的浏览器证据。
