# @deepseek-ai/dsh-client-ui-conversation-timeline

English | [中文](README.zh.md)

Web conversation-timeline feature owner: contributes one entry to `conversation.session.header.utilities` that renders a fixed rail of bars down the right edge of the conversation — one bar per user turn. Hovering a bar shows a card holding the bolded user prompt and the markdown-rendered final output, and clicking it scrolls the transcript so that turn is centered.

The data arrives entirely through the `chat` snapshot that [`dsh-client-runtime`](../runtime/README.md) assembles from the session log, so this package issues no RPC and holds no state beyond which bar is hovered. A turn is opened by its `user` node and its output is the last text block of the turn's `assistant-step` node, so an injected-context or goal-continuation turn that never opens a user node does not grow its own bar. The output is rendered with [`MarkdownText`](../ui-primitives/README.md), the same sanitizing GFM renderer the chat view uses; the tooltip is a bounded preview, so long replies are clipped at the card's height rather than scrolled.

The rail renders only when the session has a user turn, so a blank conversation never grows the control. The bars are keyboard-focusable buttons whose accessible name repeats the turn preview, so the same navigation is available without a pointer. Styling uses tokens only; copy goes through the package's own `timeline` locale namespace.

## Model Experience

None, as this package renders the human-facing conversation projection for a person and touches no prompt, message, schema, stream, or tool result.

#### KV Cache effect

None; the package never assembles or sends provider requests.

## Known Limitations and Deferred Work

- **Fixed to the right viewport edge** — the rail is `position: fixed`, so it overlaps the details panel's left edge while that column is open rather than tracking the conversation column's own right edge. A layout-aware mount would move it with the column.
- **Hover preview is clipped, not scrollable** — the card is `pointer-events: none` (so it stays open while the pointer rests on the bar) and clips to `max-height`; a long markdown reply shows only its top. A scrollable or click-to-pin panel is deferred.
- **No keyboard traversal between bars** — each bar is focusable and scrolls on activation, but arrow-key movement and a `Home`/`End` jump are not implemented.
