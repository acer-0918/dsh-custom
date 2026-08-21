# @deepseek-ai/dsh-client-ui-conversation-timeline

English | [中文](README.zh.md)

Web conversation-timeline feature owner: contributes one entry to `conversation.session.header.utilities` that renders a rail of bars down the right edge of the conversation column — one bar per loaded user turn. Hovering a bar shows a card holding the bolded user prompt and the markdown-rendered final output, and clicking it scrolls the transcript so that turn begins at the top of the scrollport.

The data arrives entirely through the paged `chat` snapshot that [`dsh-client-runtime`](../runtime/README.md) assembles from the loaded session-log window, so this package issues no RPC and holds no state beyond which bar is hovered. Loading older chat entries extends the rail; it never implies that unloaded turns are already represented. A turn is opened by its `user` node and its output is the last text block of the turn's `assistant-step` node, so an injected-context or goal-continuation turn that never opens a user node does not grow its own bar. The output is rendered with [`MarkdownText`](../ui-primitives/README.md), the same sanitizing GFM renderer the chat view uses; the tooltip is a bounded preview, so long replies are clipped at the card's height rather than scrolled.

The rail renders only when the session has a user turn, so a blank conversation never grows the control. The bars are keyboard-focusable buttons whose accessible name repeats the turn preview, so the same navigation is available without a pointer. Styling uses tokens only; copy goes through the package's own `timeline` locale namespace.

## Model Experience

None, as this package renders the human-facing conversation projection for a person and touches no prompt, message, schema, stream, or tool result.

#### KV Cache effect

None; the package never assembles or sends provider requests.

## Known Limitations and Deferred Work

- **Loaded window only** — bars represent the current paged chat snapshot. Older turns appear after the conversation loads that earlier window.
- **Hover preview is clipped, not scrollable** — the card is `pointer-events: none` (so it stays open while the pointer rests on the bar) and clips to `max-height`; a long markdown reply shows only its top. A scrollable or click-to-pin panel is deferred.
- **No keyboard traversal between bars** — each bar is focusable and scrolls on activation, but arrow-key movement and a `Home`/`End` jump are not implemented.
