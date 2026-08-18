# dsh-first-turn-anchor

[English](README.md) | 中文

这是一个 agent preset 行：每个新会话先获得一次锚定模型请求，随后恢复该 preset 原本的提示词、runtime context 与完整工具目录。随附的 `anchored` preset 将它应用于标准模式。

## 配置

| 字段 | 默认值 | 含义 |
|---|---|---|
| `prompt` | 必填 | 首次模型请求使用的确切系统提示词模板 |
| `tools` | 必填 | 该请求中可见且可执行的非空工具名列表 |

请把本行放在 [agent preset](../agent-presets/README.md) 的最后，并置于它所引用的所有工具之后。若挂载位置没有 scope、提示词为空白、工具列表为空或重复，或配置的工具未出现在首次组装结果中，本行都会明确报错。

晋升按会话隔离，并可由日志重放。每次模型请求与工具执行前，插件都会读取该 agent 的持久会话事件：不存在 `step/end` 时处于锚定阶段；首个 `step/end` 写入后恢复底层组装。执行守卫会在整个首个 step 内继续禁止未展示的工具，包括模型幻觉调用以及同一并行批次中较晚出现的调用。

## 思想来源与许可证

本设计受采用 MIT License 发布的 [xiaobright/dsh-anchored-standard](https://github.com/xiaobright/dsh-anchored-standard) 启发。本包针对当前 DeepSeek Harness 扩展点独立实现，没有复制该仓库的源码或提示词文本；包许可证继续沿用本仓库的 MIT License，本段署名用于记录设计来源。

## 模型体验

### 首次模型请求

#### What the model sees

一个仅含 `prompt` 的系统提示词段落、没有动态 runtime-context 快照，并且只含 `tools` 所列 schema。提示词变量仍由底层提示词注册表解析；对话记录与用户消息不变。

#### Token effect

首次请求移除底层系统段落、runtime context 与未列出的工具 schema。之后每次请求的 token 表面与底层 preset 相同。

#### KV Cache effect

首次请求建立较短的锚定前缀。晋升会有意让下一次请求的提示词与工具目录发生一次变化；此后底层 preset 重新保持稳定。

## 已知限制与暂缓事项

- **仅支持原生工具呈现** —— 锚定列表填写最终能力工具；Code Mode 合成的 `run_code` 传输工具并非最终能力工具，随附的锚定模式不支持它。
- **只做一次转换，不做路由** —— 插件不会分类任务、选择人设，也不会在压缩后重新锚定；它只改变首个完成的模型 step。
- **完整提示词提供方优先** —— 提示词注册表会在组装后恢复已登记的 `complete` 段落。请把本行用于标准模式这类可组装人设，而不要与极简模式的完整人设组合。
