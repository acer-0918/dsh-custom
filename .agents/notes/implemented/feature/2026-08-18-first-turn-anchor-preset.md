# Agent Note: First-turn anchor preset

Status: implemented

English | [中文](2026-08-18-first-turn-anchor-preset.zh.md)

## Problem

A short persona and narrow tool catalog may give a model a cleaner initial policy anchor, while the full Standard agent remains necessary for ordinary coding work. Replacing Standard with Minimal loses file mutation, search, skills, planning, goals, delegation, and workflows. A process-global phase flag is also invalid because one standing preset mount serves many live sessions; one session's response must not promote another session.

The first request's tool presentation and execution policy must agree. Removing schemas alone would let a hallucinated call reach a tool the model was not shown. The phase must also survive persistence and resume without adding a second state store.

## Decision

`@deepseek-ai/dsh-first-turn-anchor` is a scope-only agent-preset row configured with a required exact prompt and non-empty tool-name list. It is an opt-in technical experiment and makes no empirical claim about cache hit rate, response quality, or task success. Before the first successful model request completes, its prompt-assembly listener replaces the assembled sections with that prompt, preserves an active `plan:policy` section, removes runtime contexts, and retains only the configured schemas. Preserving Plan guidance avoids turning the anchor into an implicit Plan-mode escape; enforcement remains with the independently configured sandbox and approval policies. Its monotonic tool guard denies every unlisted execution during the same phase.

Promotion is derived independently for each Agent from the durable session log. A non-interrupted `assistant/message` plus its matching `step/end` marks the transition; later assemblies and executions delegate unchanged to the underlying preset. Requiring the message excludes provider failures, interrupted cancellation prefixes, and synthetic crash closure without successful output. Requiring `step/end` keeps an unpresented call denied while the successful response's tool batch is still executing. Resumed sessions with a completed successful request begin promoted, while fresh, failed, and interrupted sessions remain anchored. The plugin owns no new session event or mutable phase table.

The shipped `anchored` preset is Standard's complete native composition followed by this row. Its platform-specific anchor pair is `bash` plus `read` on non-Windows hosts and `pwsh` plus `read` on Windows. The prompt is `You are a helpful software engineer assistant.` The two composition files remain self-contained so either preset can be copied; a real-composition test requires the Anchored prefix to stay byte-for-byte synchronized with Standard before the final policy row.

The design credits [xiaobright/dsh-anchored-standard](https://github.com/xiaobright/dsh-anchored-standard), whose repository is MIT-licensed. The implementation uses current Harness registries and contains no copied source or prompt prose from that repository, so no third-party source notice is incorporated into the package artifact.

## Verification

Package tests mount one standing policy scope shared by two agent scopes. They pin the exact first prompt, retained Plan guidance, absent context, two-tool schema surface, execution denial for hidden tools, restoration after a successful assistant message and matching `step/end`, refusal to promote interrupted or output-less attempts, per-session independence, missing-tool diagnostics, and rejection of an unscoped mount.

The shipped-composition test boots the real Web host, mounts `anchored`, checks the platform-specific first surface, completes a successful request, and observes the restored Standard catalog. The keyless Web replay drives an actual agent request from the `anchored` entry, snapshots the exact prompt and normalized Shell/read pair, then verifies the post-request Standard assembly.

## Alternatives considered

**Change Standard itself.** Rejected because the anchor is an experimental model-facing policy and Standard must retain its stable first request.

**Hide schemas without an execution guard.** Rejected because presentation would disagree with lookup and execution for hallucinated calls.

**Promote on `assistant/message` alone or on `tool/call`.** Rejected because those events precede execution of the response's tool batch and could unlock a hidden call inside the anchored step. Pairing a successful assistant message with its `step/end` retains successful-request semantics without that gap.

**Store an in-memory promoted flag.** Rejected because the standing preset instance is shared across sessions and memory alone cannot reconstruct resumed state.

**Include Standard's file from the Anchored preset.** Rejected because copying the Anchored directory into a user preset would leave a relative include pointing outside the copy. A synchronized self-contained composition preserves the authoring contract.

## Consequences

Anchored mode makes at most one deliberate prompt and tool-catalog transition per session. Requests remain anchored until one provider call produces a non-interrupted assistant message and that step finishes; failures and interruption without such a completion remain anchored. The first request carries fewer prompt and schema tokens, but no provider cache reuse or model-quality benefit is guaranteed. Later requests have Standard's ordinary model surface. The mode does not route tasks, re-anchor after compaction, support Code Mode's synthetic transport, or combine with a complete persona that the prompt registry restores after assembly.

The Minimal preset decisions remain active and unsuperseded: they own a permanently bare two-tool runtime and exact complete persona, while Anchored owns a temporary first-request policy over Standard.
