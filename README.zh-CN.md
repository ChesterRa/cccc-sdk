# CCCC SDK — CCCC 官方客户端 SDK

0.4.98 面向 CCCC 0.4.98。任务在等用户处理时，可以把说明消息的 ID 列表传给 Python 的 `user_instructions` 或 TypeScript 的 `userInstructions`。Rust 在传给 `context_sync` 的任务操作里填 `user_instructions`。

0.4.97 面向 CCCC 0.4.97。即使 `group_start` 成功，也要检查 `failed_actors`，确认哪些成员未能启动。收件人无权读取原消息时，回复可能省略 `quote_text`。

0.4.82 面向 CCCC 0.4.82。Python 的 `task_update` 和 TypeScript 的 `taskUpdate` 现在会应用传入的 `status`。只改其他字段时请省略它。`tracked_send` 新建任务后，直接读 `context_result.task`，无需再从 `context_result.context.tasks` 中查找。

0.4.74 面向 CCCC 0.4.74。通过现有的 `call` 方法，可以同时读取任务和直属父任务，也可以沿用自己在本机发起的跨组会话继续发信。首次 `tracked_send` 可能返回收件人警告，重放时不会重复提示。请另行确认送达结果。

0.4.72 面向 CCCC 0.4.72。ACP 问题带有 `choices` 时，按原顺序展示选项。用户选定后，通过 `call("headless_control", ...)` 传入 `action="interaction"` 和从 0 开始的 `response.choice_index`。完整字段见各语言包的使用说明。成员 ID 区分大小写，成员指令内的标题用 `###`。

0.4.71 面向 CCCC 0.4.71。Grok Build 成员默认使用终端。需要在后台运行时，Python 的 `actor_add` 传 `runtime_mode="acp"`，TypeScript 的 `actorAdd` 传 `runtimeMode: 'acp'`，Rust 在 `actor_add` 请求里传 `"runtime_mode": "acp"`。如果成员离组后回复旧消息收到 `invalid_recipient`，请按 ID 重新选择在组成员。

0.4.69 将 daemon IPC 规范对齐到 CCCC 0.4.69。daemon 主机快照可用通用 IPC 调用 `host_status` 读取。DeepSeek 和网页模型成员按 CCCC 的回合记录报告工作状态，因需要登录而暂停的 runtime 也更多了。

0.4.68 将 daemon IPC 和上下文操作规范对齐到 CCCC 0.4.68。Antigravity ACP 成员需要登录时，daemon 可以返回 `antigravity_login_required`。

0.4.67 将 daemon IPC 规范对齐到 CCCC 0.4.67。带组内附件的答复、切换到配对设备上的会话和读取恢复状态均使用通用 IPC 调用。

0.4.66 将规范对齐到 CCCC 0.4.66。可从 `context_sync` 结果读取可选的 `task_revisions`，用于后续任务更新的版本检查。

0.4.65 将规范对齐到 CCCC 0.4.65。原生 Codex 会话的 `native_session_ended` 提示可从通用 IPC `send` 的返回值读取。

0.4.64 将规范对齐到 CCCC 0.4.64。TypeScript 为 `ActorInfo` 中可选的终端程序状态提供类型。只读取带附件的事件、读取或保存 IM 配置时，使用通用 IPC 调用。

0.4.63 将规范对齐到 CCCC 0.4.63。停组后选择领班、按消息筛选账本使用通用 IPC 调用。TypeScript 提供运行时退役和启动等待字段的类型。

0.4.62 为 Python、TypeScript 和 Rust 增加头像辅助方法。三个 SDK 都保留未答请求的清理结果，按任务筛选历史消息使用通用 IPC 调用。

0.4.61 将规范镜像对齐到 CCCC 0.4.61：Hermes 辅助方法只发送当前参数（MCP 按会话注入），`shutdown` 支持 PID/请求 ID 校验，`shutdown_preserving_agents` 绝不回退到 `shutdown`；新操作使用通用调用。[0.4.61 迁移说明（英文）](spec/SDK_0461_MIGRATION.md) · 0.4.57 曾将规范镜像对齐到能力分阶段操作和个人回复模板。外部调用的实际结果和结构化错误详情原样保留；状态未写回不代表应重放调用。回复模板和按 ID 读技能正文使用通用调用，不增加自动更新或重试。[0.4.57 迁移说明（英文）](spec/SDK_0457_MIGRATION.md) · [0.4.56 迁移说明（英文）](spec/SDK_0456_MIGRATION.md) · [0.4.55 迁移说明（英文）](spec/SDK_0455_MIGRATION.md) · [此前的迁移说明（英文）](spec/SDK_0451_MIGRATION.md) · [适配范围（英文）](spec/ADAPTATION_PLAN.md)。

[English](README.md) | **中文** | [日本語](README.ja.md)

0.4.57 到 0.4.61 之间的核心变化，见 [0.4.59 daemon 变更（英文）](spec/SDK_0459_MIGRATION.md)和 [0.4.60 daemon 变更（英文）](spec/SDK_0460_MIGRATION.md)。

> 状态：**面向 CCCC Daemon IPC v1 的契约优先 SDK**。`main` 上的源码包面向
> 当前 CCCC daemon 契约。发布仍是独立的 release 步骤。具体范围见 `CHANGELOG.md`
> 与 `spec/ADAPTATION_PLAN.md`。

CCCC SDK 是一套用于 CCCC 平台的**客户端 SDK**。

## 与 CCCC 本体的关系

- CCCC 本体仓库：https://github.com/ChesterRa/cccc
- `cccc`（本体）提供唯一的原生 Rust daemon/web/CLI，并负责 `CCCC_HOME` 下的运行时状态。
- `cccc-sdk`（本仓库）提供 Python、TypeScript 和 Rust 客户端，调用 **Daemon IPC v1**。
- SDK 语言与 daemon 实现无关：Python、TypeScript 和 Rust 应用连接的是同一个原生 daemon。
- SDK 不是独立框架，必须连接到已运行的 CCCC daemon。

只要 SDK 与 CCCC Web 指向同一个 `CCCC_HOME`，写入会立即互通
（消息、Inbox 读取、context 操作、automation 配置等）。

## 本仓库包含

- `python/` — Python 包（PyPI 名称 `cccc-sdk`，import 名称 `cccc_sdk`）
- `ts/` — TypeScript 包（`cccc-sdk`）
- `rust/` — Rust crate（`cccc-sdk`，crate 名称 `cccc_sdk`）
- `spec/` — SDK 开发使用的合约文档镜像

典型场景：
- 需要实时更新的 Web/IDE 插件（`events_stream`）
- 监听工作组并自动响应的 bot/service
- 以编程方式创建/管理 group、actors、共享 context、capability 策略与 Group Space 的内部工具
- 使用 `tracked_send`、Context Ops v3 任务/agent state 和 capability discovery 的工作流集成

语言细分文档：
- Python SDK：`python/README.md`
- TypeScript SDK：`ts/README.md`
- Rust SDK：`rust/README.md`

---

## 快速开始（Python）

1) 启动 CCCC（daemon + web）：

```bash
cccc
```

2) 安装 SDK（稳定版）：

```bash
pip install -U cccc-sdk

# RC 通道（可选，通常先发 TestPyPI）
pip install -U --pre --index-url https://pypi.org/simple \
  --extra-index-url https://test.pypi.org/simple \
  cccc-sdk
```

3) 兼容性检查（推荐先跑一次）：

```bash
python - <<'PY'
from cccc_sdk import CCCCClient

c = CCCCClient()
c.assert_compatible(
    require_ipc_v=1,
    require_ops=["groups", "send", "reply", "inbox_read", "context_get", "context_sync"],
)
print("OK: daemon is compatible")
PY
```

4) Demo（在本仓库内运行）：

```bash
# 发送消息
python python/examples/send.py --group g_xxx --text "hello" --mode send

# 订阅实时事件流
python python/examples/stream.py --group g_xxx

# 将有用但不紧急的信息放进收件方 Inbox
python python/examples/send.py --group g_xxx --text "FYI" --mode mail
```

## 快速开始（Rust）

```toml
[dependencies]
cccc-sdk = "0.4.98"
```

Rust 客户端会自动发现 `CCCC_HOME` 下的 Unix Socket/TCP daemon，并提供通用
`call` 以及常用的 group、chat、inbox、context 方法。完整示例见 `rust/README.md`。

---

## 版本策略与兼容性

SDK 发布跟随 daemon 合约，而不是硬匹配 daemon 版本号：
- Python、TypeScript/npm 和 Rust SDK 统一使用对应本体的版本号。本版面向 **0.4.98**。`spec/core.json` 记录用于契约验证的本体发布版本。
- 运行时兼容请用 `assert_compatible(...)` 指定所需 capability/op。

我们保证兼容性的手段是“契约/能力”，而不是字符串版本号硬匹配：
- IPC 版本（`ipc_v`）
- capability discovery（`capabilities`）
- op probing（拒绝 `unknown_op`）

参考：`python/examples/compat_check.py`。

## 合约文档（contracts）

当前 CCCC daemon 主线上，合约文档的“唯一真源”在 CCCC 主仓库（保证 spec 与 daemon 同步演进）。
本仓库的 `spec/` 是镜像，可用脚本刷新：

```bash
./scripts/sync_specs_from_cccc.sh ../cccc
```

---

## 安全提示

CCCC daemon IPC **没有鉴权**。请只在本地使用，或通过可信 VPN/隧道暴露。
