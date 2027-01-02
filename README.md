# CCCC SDK — Official Client SDKs for CCCC

Version 0.4.98 targets CCCC 0.4.98. For a task waiting on the user,
pass the IDs of the messages with instructions as `user_instructions`
in Python or `userInstructions` in TypeScript. In Rust, include
`user_instructions` in the task operation passed to `context_sync`.

Version 0.4.97 targets CCCC 0.4.97. Check `failed_actors` even when
`group_start` succeeds. A reply can omit `quote_text` when its recipients
cannot read the original message.

Version 0.4.82 targets CCCC 0.4.82. Python `task_update` and TypeScript
`taskUpdate` now apply an explicit `status`. Omit it when editing other
fields only. When `tracked_send` creates a task, read `context_result.task`
instead of searching `context_result.context.tasks`.

Version 0.4.74 targets CCCC 0.4.74. Use the existing `call` method to
read a task with its parent or continue a local cross-Group thread
you started.
A new `tracked_send` result can include recipient warnings. Check
delivery separately, even when no warning appears on a retry.

Version 0.4.72 targets CCCC 0.4.72. When an ACP question includes
`choices`, show them in order and send the user's zero-based
`response.choice_index` with `action="interaction"` through
`call("headless_control", ...)`. See each package guide for the request
fields. Use the exact member ID and `###` for headings inside a member note.

Version 0.4.71 targets CCCC 0.4.71. Grok Build members now use a
terminal by default. To run a member in the background, pass
`runtime_mode="acp"` to Python's `actor_add`, `runtimeMode: 'acp'` to
TypeScript's `actorAdd`, or `"runtime_mode": "acp"` to Rust's
`actor_add` IPC call. If a reply returns `invalid_recipient` after a
member leaves, choose a current member by ID.

0.4.69 aligns the daemon IPC contract with CCCC 0.4.69. Read the daemon host
snapshot with a generic `host_status` call. DeepSeek and Web Model members
report working states from CCCC's turn records, and more runtimes report
sign-in pauses.

0.4.68 aligns the daemon IPC and Context Ops contracts with CCCC 0.4.68.
The daemon can report `antigravity_login_required` when an Antigravity ACP
member needs to sign in.

0.4.67 aligns the daemon IPC contract with CCCC 0.4.67. Use generic IPC calls
for answers with Group attachments, switching to a session on a paired
device, and reading that member's recovery status.

0.4.66 aligns the contracts with CCCC 0.4.66. Read optional `task_revisions`
from the `context_sync` result to guard subsequent task updates.

0.4.65 aligns the contracts with CCCC 0.4.65. Use the generic IPC `send` result
to read the optional `native_session_ended` advisory for native Codex.

0.4.64 aligns the contracts with CCCC 0.4.64. TypeScript describes the optional
terminal program report on `ActorInfo`. Use generic IPC calls for
attachment-only event reads and for reading or saving IM configuration.

0.4.63 aligns the contracts with CCCC 0.4.63. Use generic IPC calls for
choosing the Foreman while a Group is stopped and for message-only ledger
searches. TypeScript describes runtime retirement and startup wait fields.

0.4.62 adds avatar helpers and preserves reply cleanup results in all three
SDKs. Task-filtered history uses generic IPC calls.

0.4.61 aligns the mirrored contracts with CCCC 0.4.61. Hermes helpers send only
current arguments (MCP is injected per session), `shutdown` accepts PID/request
fences, and `shutdown_preserving_agents` never falls back to `shutdown`. New
operations use generic calls.
[0.4.61 migration](spec/SDK_0461_MIGRATION.md) ·
[0.4.60 daemon changes](spec/SDK_0460_MIGRATION.md) ·
[0.4.59 daemon changes](spec/SDK_0459_MIGRATION.md) ·
0.4.57 aligned the mirrored contracts with staged capability operations and personal
reply templates. External-call results and structured error details are preserved;
a skipped state write is not a reason to replay the call. Reply templates and
ID-only skill reads use generic calls. No new automatic update or retry is added.
[0.4.57 migration](spec/SDK_0457_MIGRATION.md) ·
[0.4.56 migration](spec/SDK_0456_MIGRATION.md) ·
[0.4.55 migration](spec/SDK_0455_MIGRATION.md) ·
[Earlier migrations](spec/SDK_0451_MIGRATION.md) ·
[Scope](spec/ADAPTATION_PLAN.md) · [Release procedure](RELEASING.md).

**English** | [中文](README.zh-CN.md) | [日本語](README.ja.md)

> Status: **contract-first SDK for CCCC daemon IPC v1**. Source packages on
> `main` target the current CCCC daemon contract. Publishing remains a separate release step.
> See `CHANGELOG.md` and `spec/ADAPTATION_PLAN.md` for exact scope.

CCCC SDK provides **client SDKs** for building applications on top of the CCCC platform.

## Relationship to CCCC Core

- CCCC core repository: https://github.com/ChesterRa/cccc
- `cccc` (core) ships one native Rust daemon/web/CLI product and owns runtime
  state in `CCCC_HOME`.
- `cccc-sdk` (this repo) provides Python, TypeScript, and Rust clients for **Daemon IPC v1**.
- SDK language is independent of the daemon implementation: Python and
  TypeScript applications connect to the same native daemon as Rust applications.
- The SDK is not a standalone framework. It always talks to a running CCCC daemon.

If SDK clients and CCCC Web use the same `CCCC_HOME`, all writes are shared immediately
(messages, Inbox reads, context operations, automation updates, etc.).

## What This Repo Contains

- `python/` — Python package (`cccc-sdk`, import name `cccc_sdk`)
- `ts/` — TypeScript package (`cccc-sdk`)
- `rust/` — Rust crate (`cccc-sdk`, crate name `cccc_sdk`)
- `spec/CCCC_*.md` and `spec/CCCS_V1.md` — mirrored CCCC contract docs
- `spec/SDK_*.md` — SDK-owned surface notes that are not yet core standards

Typical use cases:
- Reactive UI / IDE plugins that need real-time updates (`events_stream`)
- Bots/services that watch groups and respond automatically
- Internal tools that create/manage groups, actors, shared context, capability policy, and Group Space programmatically
- Workflow integrations that use `tracked_send`, Context Ops v3 task/agent state updates, and capability discovery

For language-specific details:
- Python SDK: `python/README.md`
- TypeScript SDK: `ts/README.md`
- Rust SDK: `rust/README.md`

---

## Quick start (Python)

1) Start CCCC (daemon + web):

```bash
cccc
```

2) Install the SDK (stable):

```bash
pip install -U cccc-sdk

# RC channel (optional, TestPyPI first)
pip install -U --pre --index-url https://pypi.org/simple \
  --extra-index-url https://test.pypi.org/simple \
  cccc-sdk
```

3) Compatibility check (recommended):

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

4) Run demos (from this repo):

```bash
# send a message
python python/examples/send.py --group g_xxx --text "hello" --mode send

# subscribe to the live event stream
python python/examples/stream.py --group g_xxx

# put useful non-urgent information in the recipient Inbox
python python/examples/send.py --group g_xxx --text "FYI" --mode mail
```

## Quick start (Rust)

```toml
[dependencies]
cccc-sdk = "0.4.98"
```

```rust
use cccc_sdk::{CCCCClient, CompatibilityRequirements};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = CCCCClient::discover()?;
    client.assert_compatible(&CompatibilityRequirements {
        minimum_ipc_version: 1,
        operations: vec!["groups", "send", "reply", "context_get"],
        ..Default::default()
    })?;
    println!("{:#?}", client.groups()?);
    Ok(())
}
```

---

## Versioning and compatibility

SDK releases follow daemon contracts, not strict daemon version strings:
- Python, TypeScript/npm and Rust SDK releases all match the supported CCCC
  release number. This version targets **0.4.98**. `spec/core.json` records
  the core release revision used for contract validation.
- Use `assert_compatible(...)` with required capabilities/ops for runtime gating.

Compatibility is enforced by **contracts**, not by strict version string matching:
- IPC version (`ipc_v`)
- capability discovery (`capabilities`)
- operation probing (reject `unknown_op`)

The bundled CCCC daemon reports `implementation="rust"`. Third-party compatible
daemons still need to satisfy the same IPC and capability contract; clients do
not infer compatibility from the implementation label alone.

See `python/examples/compat_check.py`.

## Specs (contracts)

For the current CCCC daemon line, the canonical contract documents live in the main CCCC repo (so spec and daemon evolve together).
This repo keeps a mirror under `spec/`:

```bash
./scripts/sync_specs_from_cccc.sh ../cccc
```

The sync command intentionally replaces only the four mirrored standards.

---

## Security note

CCCC daemon IPC has **no authentication**. Only expose it on local transports, or use a secure tunnel/VPN.
