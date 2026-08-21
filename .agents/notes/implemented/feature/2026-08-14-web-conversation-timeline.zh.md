# Agent Note: Web 会话时间轴横杠

Status: implemented

[English](2026-08-14-web-conversation-timeline.md) | 中文

## Problem

较长的 Web 会话缺少紧凑的方式来查看早先的用户轮次并直接跳转。滚动整份 transcript 既慢，也无法预览目的位置。

## Decision

新增 `@deepseek-ai/dsh-client-ui-conversation-timeline` 作为功能所有者。其客户端贡献注册进会话作用域的 `conversation.session.header.utilities` 列表，并在会话列右缘渲染绝对定位的横杠条。Header 是定位包含块，布局的中心列会裁剪溢出，因此打开或调整详情列不会让横杠覆盖该面板。每个已加载用户轮次对应一个可用键盘聚焦的按钮；悬停或聚焦会显示用户提示词与最终文本输出，激活则把对应的稳定聊天锚点滚动到会话滚动区顶部。

插件完全从既有分页 `chat` 快照派生条目。user 节点开启一条记录，该轮 assistant-step 节点中的最后一个文本块提供输出预览；没有 user 节点的轮次不会生成横杠。因此横杠只表示已加载窗口；加载更早的聊天条目会扩展它。预览使用共享的消毒 GFM `MarkdownText` 渲染器。插件不发 RPC，只保存瞬时的悬停／聚焦展示状态。

只有至少存在一个用户轮次时才渲染横杠条。标签与无障碍名称来自插件自己的 locale 命名空间，样式全部使用既有设计 token。删除插件的 cordis.yml 行即可移除横杠条，无需改动 ui-conversation。

## Alternatives considered

### 为什么不直接在 ui-conversation 中渲染横杠条？

Header utilities 列表是可选会话工具的既有增量位置。独立插件可以保留独立的所有权与移除能力。

### 为什么不渲染按 transcript 比例缩放的 minimap？

minimap 会让较短或密集的轮次难以点击，也无法表达用户实际导航所用的「用户提示词轮次」单位。每轮一个等尺寸按钮能提供稳定目标与预览。

### 为什么不增加数据 Remote？

客户端 runtime 已经从持久会话日志重建所需的 user 与 assistant 节点。第二个端点会重复权威数据与同步工作。

## Consequences

- 较长会话可以通过指针或键盘直接激活任一用户轮次。
- 悬停与聚焦会显示有界的提示词／回答预览，不改变 transcript 状态。
- 横杠只覆盖已加载聊天条目；较长预览会截断；横杠间尚无方向键遍历。

## Testing

组件测试覆盖条目派生、Markdown 预览、空会话省略、无障碍按钮与滚动到锚点。注册测试覆盖 Header utilities 贡献及拆卸。在提出 pull request 之前，仍需补充真实服务 GIF，展示悬停／聚焦预览和已加载首尾轮次跳转。
