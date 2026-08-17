# @deepseek-ai/dsh-host-usage-balance

English | [中文](README.zh.md)

Host Remote that reads the DeepSeek account balance for the browser-side usage panel. `UsageBalanceGateway` registers the `usageBalance` service and publishes one generated direct Remote, `usageBalance/getBalance`. Each call resolves the key through the credentials seam (the `DEEPSEEK_API_KEY` reference, with an environment fallback), fetches `GET https://api.deepseek.com/user/balance`, validates the JSON response fields, and returns a `UsageBalanceSnapshot` — currency, total balance, and availability. A missing key, failed request, malformed payload, or empty balance list returns the same unavailable snapshot.

The service is Remote-only and deliberately declares no same-process Cordis `Context` merge. The companion browser plugin mounts its generated Remote directly, so installing the DeepSeek usage bundle does not modify the central [`api-remotes`](../../api/remotes/README.md) assembly.

## Model Experience

None, as this Host-only balance fetch registers no prompt, tool, message, or provider request.

#### KV Cache effect

None; this package never assembles model input.

## Known Limitations and Deferred Work

- **The key reference is fixed** — `DEEPSEEK_API_KEY` is resolved through the credentials seam; a deployment using a different reference name would need its own constant.
- **The endpoint is fixed** — `https://api.deepseek.com/user/balance` is the DeepSeek API route; a deployment pointing at a different billing backend needs its own constant.
