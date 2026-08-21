# @deepseek-ai/dsh-host-usage-balance

[English](README.md) | 中文

面向浏览器侧用量面板读取 DeepSeek 账户余额的 Host Remote。`UsageBalanceGateway` 注册 `usageBalance` 服务，并发布一个由 Typert 生成的直接 Remote：`usageBalance/getBalance`。每次调用经 credentials seam 解析密钥（`DEEPSEEK_API_KEY` 引用，带环境变量回退），请求 `GET https://api.deepseek.com/user/balance`，校验 JSON 响应字段，再返回 `UsageBalanceSnapshot`——币种、总余额与可用性。缺少密钥、请求失败、响应格式错误或余额列表为空时都会返回同一份不可用快照。

该服务仅供 Remote 使用，刻意不声明同进程 Cordis `Context` merge。配套浏览器插件会直接挂载其生成 Remote，因此安装 DeepSeek 用量 bundle 无需修改中央 [`api-remotes`](../../api/remotes/README.zh.md) 组合。

## 模型体验

无，因为这个仅限 Host 的余额拉取不注册提示词、工具、消息或提供方请求。

#### KV Cache 影响

无；本包从不组装模型输入。

## 已知限制与暂缓事项

- **密钥引用固定** —— `DEEPSEEK_API_KEY` 经 credentials seam 解析；使用其他引用名的部署需要自己的常量。
- **端点固定** —— `https://api.deepseek.com/user/balance` 是 DeepSeek API 的路径；指向其他账单后端的部署需要自己的常量。
