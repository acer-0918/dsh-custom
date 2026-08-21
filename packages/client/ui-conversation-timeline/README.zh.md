# @deepseek-ai/dsh-client-ui-conversation-timeline

[English](README.md) | 中文

Web 会话时间轴功能所有者：向 `conversation.session.header.utilities` 贡献一个入口，在会话列右缘渲染一条竖排小横杠——每个已加载用户轮次一条。悬停一条横杠会弹出卡片，卡片内是加粗的用户提问和 Markdown 渲染后的最终输出；点击会把该轮起点滚动到滚动区顶部。

数据全部来自 [`dsh-client-runtime`](../runtime/README.zh.md) 从已加载会话日志窗口组装的分页 `chat` 快照，因此本包不发任何 RPC，除了「当前悬停哪条横杠」之外也不保存状态。加载更早的聊天条目会扩展横杠条；尚未加载的轮次不会被假装为已经表示。一轮由它的 `user` 节点开启，输出取该轮 `assistant-step` 节点的最后一个文本块；因此注入上下文或 goal 续跑轮这类没有 `user` 节点的轮不会单独成条。输出用聊天视图同款的、带消毒的 GFM 渲染器 [`MarkdownText`](../ui-primitives/README.zh.md) 渲染；弹层是有界预览，过长的回复按卡片高度截断而不是滚动。

只有当会话存在用户轮时横杠条才会出现，所以空白会话不会多出这个控件。每条横杠都是可聚焦的按钮，其无障碍名称重复该轮预览，因此不借助指针也能完成同样的导航。样式只使用 token；文案走本包自己的 `timeline` 语言命名空间。

## Model Experience

无——本包只面向人类渲染会话投影，不接触 prompt、消息、schema、流或工具结果。

#### KV Cache effect

无——本包从不组装或发送 provider 请求。

## Known Limitations and Deferred Work

- **仅覆盖已加载窗口**——横杠表示当前分页聊天快照；会话加载更早窗口后，相应的旧轮次才会出现。
- **悬停预览是截断而非可滚动**——卡片为 `pointer-events: none`（这样指针停留在横杠上时弹层不消失），并按 `max-height` 截断；较长的 Markdown 回复只显示开头。可滚动或点击钉住的弹层暂缓实现。
- **横杠之间没有键盘遍历**——每条横杠都可聚焦并在激活时滚动，但尚未实现方向键移动与 `Home`/`End` 跳转。
