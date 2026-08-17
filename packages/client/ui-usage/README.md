# @deepseek-ai/dsh-client-ui-usage

English | [中文](README.zh.md)

A sidebar-foot button that opens a dropdown panel with the account/usage summary and the external links for Web. The browser half mounts the generated [`@deepseek-ai/dsh-host-usage-balance`](../../host/usage-balance/README.md) Remote and registers one action into the sidebar's `sidebar.footer.action` hole; the Node half is empty. The [`@deepseek-ai/dsh-deepseek-usage`](../../bundle/deepseek-usage/README.md) bundle loads both packages; removing the bundle removes the surface and its Remote.

Wide renders the trigger as a full-width row (icon + `用量` label) aligned with the Settings trigger; the collapsed 56px rail renders it as a 36px icon-only button. Clicking toggles the panel, which shows the deliberate account/usage copy (`梁文峰` at peak pricing or `梁文谷` off peak, `剩余用量` with `1 周`/`100%`/a one-week-ahead date) and three external links; the `余额` field is the live DeepSeek balance.

## Model Experience

None, as the package renders only browser-side UI and one balance lookup; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **The account identity and remaining-usage figures are designed copy** — `梁文峰`/`梁文谷`, the `梁` avatar, and `1 周`/`100%` are not user data; only the balance is live.
- **The balance comes from `DEEPSEEK_API_KEY`** — its key and endpoint constraints are the host package's Known Limitations.
