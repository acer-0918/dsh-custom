# dsh-first-turn-anchor

English | [中文](README.zh.md)

An agent-preset row that gives each fresh session one anchored model request, then restores the preset's ordinary prompt, runtime context, and complete tool catalog. The shipped `anchored` preset applies it to Standard mode.

Anchored mode is an opt-in technical experiment. This package makes no empirical claim that it improves cache hit rate, response quality, or task success; deployments must evaluate those outcomes against their own workloads.

## Config

| Field | Default | Meaning |
|---|---|---|
| `prompt` | required | Exact system-prompt template for the first model request |
| `tools` | required | Non-empty list of tool names presented and executable for that request |

Mount this row last in an [agent preset](../agent-presets/README.md), after every tool it names. The row rejects an unscoped mount, blank prompt, empty or duplicate tool list, and a configured tool absent from the first assembled request.

Promotion is session-local and replayable. Before every model request and tool execution, the plugin reads that agent's durable session events. It promotes only after a non-interrupted `assistant/message` and its matching `step/end`; a provider failure, an interrupted cancellation prefix, or a synthetic crash close does not promote by itself. Waiting for `step/end` keeps tools omitted from the first request unavailable throughout that step, including hallucinated calls and later calls in the same parallel batch. While Plan mode is active, its `plan:policy` system section is retained alongside the anchor; the mode remains soft guidance and its independent sandbox and approval settings remain authoritative.

## Prior art and license

The design is inspired by [xiaobright/dsh-anchored-standard](https://github.com/xiaobright/dsh-anchored-standard), published under the MIT License. This package is an independent implementation against current DeepSeek Harness extension points; it copies no source or prompt text from that repository. Its package license remains this repository's MIT License, while this attribution records the design provenance.

## Model Experience

### First model request

#### What the model sees

One anchor system-prompt section containing exactly `prompt`, no dynamic runtime-context snapshot, and only the schemas named by `tools`. An active `plan:policy` section is retained. Prompt variables still resolve through the underlying prompt registry. The transcript and user message are unchanged.

#### Token effect

The first request removes the underlying system sections, runtime context, and unlisted tool schemas. Every later request has the same token surface as the underlying preset.

#### KV Cache effect

The first request uses a shorter prefix than the underlying Standard composition. Promotion deliberately changes the following request's prompt and tool catalog once; after that transition the underlying preset is stable again. Whether a provider reuses either prefix is outside this package's guarantees.

## Known Limitations and Deferred Work

- **Native tool presentation only** — an anchor list names end-capability tools. Code Mode's synthetic `run_code` transport is not an end-capability tool and is not supported by the shipped anchored preset.
- **One transition, not routing** — the plugin does not classify tasks, select personas, or re-anchor after compaction. It changes requests until the first successful model request and matching step completion.
- **Complete prompt providers win** — the prompt registry restores a registered `complete` section after assembly. Use this row with a composable persona such as Standard's, not with Minimal's complete persona.
