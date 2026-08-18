# Agent Note：首轮锚定 preset

Status: implemented

[English](2026-08-18-first-turn-anchor-preset.md) | 中文

## 问题

短人设和窄工具目录可能为模型提供更清晰的初始策略锚点，而日常编码仍然需要完整的标准模式。直接以极简模式取代标准模式，会失去文件修改、检索、Skills、计划、目标、委派和工作流。进程级全局阶段标记同样不成立，因为一个常驻 preset 挂载会服务多个实时会话；一个会话的响应不能让另一个会话晋升。

首次请求的工具呈现与执行策略必须一致。只移除 schema，仍可能让模型幻觉调用一个从未展示的工具。阶段还必须在持久化与恢复后保持一致，并且不能增加第二套状态存储。

## 决策

`@deepseek-ai/dsh-first-turn-anchor` 是一个仅限 scope 内使用的 agent-preset 行，配置包含必填的确切提示词与非空工具名列表。在首个模型 step 完成之前，其提示词组装监听器用该提示词替换已组装段落、移除 runtime context，并只保留配置的 schema；其单调工具守卫在同一阶段拒绝全部未列出的执行。

晋升由每个 Agent 的持久会话日志独立推导。首个 `step/end` 标记转换；之后的组装与执行原样委托给底层 preset。`step/end` 晚于该 step 的工具执行，因此即使 assistant 响应与 `tool/call` 已写入日志，未展示的调用在锚定 step 内仍会被拒绝。带有已完成 step 的恢复会话直接处于晋升状态，新会话则保持锚定。插件不拥有新的会话事件或可变阶段表。

随附的 `anchored` preset 是标准模式的完整原生组装，末尾追加本行。其平台相关锚定工具在非 Windows 主机上为 `bash` 与 `read`，在 Windows 上为 `pwsh` 与 `read`；提示词为 `You are a helpful software engineer assistant.`。两份组装文件保持自包含，使任一 preset 都可被复制；真实组装测试要求 Anchored 在最终策略行之前的前缀与 Standard 逐字节同步。

本设计注明受 [xiaobright/dsh-anchored-standard](https://github.com/xiaobright/dsh-anchored-standard) 启发，该仓库采用 MIT License。本实现使用当前 Harness 注册表，没有复制该仓库的源码或提示词文本，因此包产物不并入第三方源码声明。

## 验证

包测试在两个 agent scope 之间共享一个常驻策略 scope，钉住确切首轮提示词、缺失的 context、双工具 schema 表面、隐藏工具执行拒绝、`step/end` 后恢复、会话间隔离、缺失工具诊断，以及对无 scope 挂载的拒绝。

随附组装测试启动真实 Web 宿主、挂载 `anchored`、检查平台相关首轮表面、追加一个完成的 step，并观察恢复后的标准工具目录。无密钥 Web replay 从 `anchored` 入口驱动一次真实 agent 请求，快照固定确切提示词与归一化后的 Shell/读取组合，随后验证请求后的标准模式组装。

## 考虑过的替代方案

**直接修改标准模式。** 拒绝，因为锚定是一项实验性的模型侧策略，而标准模式必须保持其稳定首轮请求。

**只隐藏 schema，不增加执行守卫。** 拒绝，因为模型幻觉调用时，呈现会与查找及执行行为不一致。

**在 `assistant/message` 或 `tool/call` 时晋升。** 拒绝，因为这些事件早于该响应工具批次的执行，可能在锚定 step 内解锁隐藏调用。

**保存内存中的已晋升标记。** 拒绝，因为常驻 preset 实例由多个会话共享，而且仅凭内存无法重建恢复状态。

**让 Anchored preset include 标准模式文件。** 拒绝，因为把 Anchored 目录复制为用户 preset 后，相对 include 会指向副本之外。同步的自包含组装保持了创作约定。

## 后果

锚定模式令每个会话恰好发生一次有意的提示词与工具目录转换。首次请求携带更少的提示词和 schema token；后续请求恢复标准模式的普通模型表面。即使首次模型请求或工具执行失败，首个完成的 step 仍会晋升，因为 `step/end` 记录了该次尝试的结束。本模式不进行任务路由，不在压缩后重新锚定，不支持 Code Mode 的合成传输工具，也不能与组装后会被提示词注册表恢复的完整人设组合。

极简 preset 的既有决策继续有效且未被取代：它们拥有永久的裸双工具运行时与确切完整人设，而 Anchored 拥有覆盖标准模式的临时首 step 策略。
