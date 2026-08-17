# Agent Note: Web sidebar usage link

Status: implemented

English | [中文](2026-08-14-web-sidebar-usage-link.zh.md)

## Problem

The Web sidebar had no entry point to the platform's usage page, so reaching it meant opening the URL by hand. The sidebar foot already hosts the additive `sidebar.footer.action` seat beside Settings, but the shell laid its entries out in a horizontal flex row while the shipped Cordis panel action occupies the full foot width — a second action therefore crowded it in the wide column and overflowed the 56px rail.

## Decision

Add a sidebar-foot button that opens a dropdown panel. The browser half of a new `@deepseek-ai/dsh-client-ui-usage` package registers one entry into the existing `sidebar.footer.action` list hole; the Node half is empty. The trigger mirrors the Settings trigger geometry (34px compact row / 36px rail circle, 6px effective icon indent) so the two controls align. The panel shows the deliberate account/usage copy (`梁文峰` at peak pricing or `梁文谷` off peak, the `梁` avatar, and `剩余用量` with `1 周` / `100%` / a one-week-ahead date) and three external links; the `余额` field is the live DeepSeek balance.

The balance is fetched by a new Host Remote, `@deepseek-ai/dsh-host-usage-balance`: a `TypertRemoteService` (`usageBalance/getBalance`) that reads `DEEPSEEK_API_KEY`, fetches the DeepSeek `/user/balance` route, validates its JSON fields, and returns the snapshot. The browser plugin mounts the generated Remote directly, then registers the panel in a child fiber that explicitly injects `remote.usageBalance`; teardown withdraws the panel before its package-owned namespace. The panel unwraps the `RemoteResult` and renders `—` while unavailable. The installable `@deepseek-ai/dsh-deepseek-usage` bundle inserts both packages without changing the central `api-remotes` assembly.

The URL is a product constant, and the sidebar shell now stacks `sidebar.footer.action` entries vertically (`.footerActions` gains `flex-direction: column; gap: 8px`) — the enabling change for a second full-width foot action, which also fixes the rail overflow of two side-by-side 36px icons.

## Alternatives considered

### Why not keep the horizontal row and render a compact icon in the wide column?
A compact icon still shares the row with the Cordis panel's full-width badge (`width: 100%; flex: none`), so either it overflows the sidebar edge or pushes the shipped badge off. Vertical stacking is the only layout that lets a second footer action coexist without disturbing the existing one.

### Why not put the link in the settings panel or the shell.overlay?
The settings panel is for preferences, not navigation, and a frame-wide floating button would overlap the Settings trigger. `sidebar.footer.action` is the sanctioned additive seat for a foot-level action beside Settings.

### Why not fetch the balance directly in the client?
`GET https://api.deepseek.com/user/balance` requires the API key and is not CORS-open, so the browser cannot call it; a Host Remote keeps the credential and request on the Host.

### Why not make the URL a Config field?
The usage endpoint is an external product spec, not a deployment-varying tunable; a constant matches how the token-cost price table is handled. A deployment pointing elsewhere edits the constant.

## Consequences

- The sidebar foot now stacks footer actions above Settings in both widths; the usage trigger aligns with Settings and its panel drops to the right of the foot.
- Removing the DeepSeek usage bundle removes its three plugin rows, with no change to the base Web bundle or central Remote assembly.
- The balance needs `DEEPSEEK_API_KEY` and network access to the DeepSeek API; the panel shows `—` when either is unavailable.

## Testing

The component test asserts the trigger, the panel's static copy, the balance success/unavailable render paths, and the three external links; the plugin registration test proves fiber teardown removes the footer action and the dictionaries; the invariant companion test reserves ownership; the `usage-balance` gateway test covers success, transport failure, malformed JSON fields, and an empty balance list against a stubbed fetch/key. Product-visible browser evidence remains required before a pull request is proposed.
