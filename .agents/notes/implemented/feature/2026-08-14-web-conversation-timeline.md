# Agent Note: Web conversation timeline rail

Status: implemented

English | [中文](2026-08-14-web-conversation-timeline.zh.md)

## Problem

Long Web conversations lack a compact way to inspect earlier user turns and jump directly to one. Scrolling the full transcript makes navigation slow and gives no preview of the destination.

## Decision

Add `@deepseek-ai/dsh-client-ui-conversation-timeline` as the feature owner. Its client contribution registers into the session-scoped `conversation.session.header.utilities` list and renders an absolutely positioned rail at the conversation column's right edge. The header is the positioned containing block and the layout's center column clips overflow, so opening or resizing the details column cannot place the rail over that panel. The rail has one keyboard-focusable button per loaded user turn; hover or focus reveals the user prompt and the final text output, and activation scrolls the corresponding stable chat anchor to the top of the conversation scrollport.

The plugin derives entries entirely from the existing paged `chat` snapshot. A user node opens an entry, the last text block in that turn's assistant-step nodes supplies its output preview, and turns without a user node do not create bars. The rail therefore represents the loaded window; loading older chat entries extends it. The preview uses the shared sanitized GFM `MarkdownText` renderer. The plugin issues no RPC and stores only transient hover/focus presentation state.

The rail renders only when at least one user turn exists. Labels and accessible names come from the plugin's locale namespace, and all styling uses existing design tokens. Removing the plugin's cordis.yml row removes the rail without changing ui-conversation.

## Alternatives considered

### Why not render the rail directly in ui-conversation?

The header utilities list is the documented additive location for optional session tools. A separate plugin preserves independent ownership and removal.

### Why not render a proportional transcript minimap?

A minimap makes short or dense turns difficult to target and does not express the user-prompt unit people navigate by. One equal button per user turn gives a stable target and preview.

### Why not add a data Remote?

The client runtime already reconstructs the required user and assistant nodes from the durable session log. A second endpoint would duplicate authority and synchronization.

## Consequences

- Long conversations gain direct pointer and keyboard activation for each user turn.
- Hover and focus expose a bounded prompt/response preview without changing transcript state.
- The rail covers only loaded chat entries; long previews are clipped, and arrow-key traversal between bars is not implemented.

## Testing

Component tests cover entry derivation, markdown preview, empty-session omission, accessible buttons, and scroll-to-anchor behavior. Registration tests cover the Header utilities contribution and teardown. A real-server GIF demonstrating hover/focus previews and first/last loaded-turn jumps remains required before a pull request is proposed.
