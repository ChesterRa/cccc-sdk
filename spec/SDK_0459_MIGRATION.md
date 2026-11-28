# CCCC 0.4.59 daemon changes

These notes cover CCCC 0.4.58 and 0.4.59 daemon changes for SDK users upgrading
from 0.4.57 to 0.4.61. The IPC stays at version 1. See the current helper
signatures in the [SDK 0.4.61 migration guide](SDK_0461_MIGRATION.md).

## Members whose state cannot be observed

A member can keep running in a session owner process outside the
daemon. When the daemon cannot verify such a member, `actor_list` and
`group_show` keep its configured identity but omit `running`, `pid` and actual
runtime observations, and add `effective_working_state: "unknown"`,
`effective_working_reason: "runtime_owner_unavailable"` and
`runtime_observation_error`. `groups` and `group_show` report
`runtime_status.available: false` when Group liveness cannot be fully observed.

Treat a missing `running` as unknown, never as stopped, and do not start a
member or Group automatically because an observation is missing. Python
`actor_list` / `group_show`, TypeScript `actorList` / `groupShow` and Rust
`call` return these rows unchanged.

## Session replacement reports

A successful `actor_start` or `actor_restart` returns
`runtime_session_replaced: { at, reasons, message }` only when that start
replaced a saved conversation; `group_start` returns
`runtime_sessions_replaced`, one entry per affected Actor with `actor_id`. Both
are absent otherwise. Show `message` to the person who started the member; a
replacement recorded by an earlier start is not reported again.

## Startup input gate

A primary terminal whose runtime has a startup input gate may publish
`runtime_startup_input: { generation }` while CCCC waits for the native chat
input before typing its first automatic input. `actor_terminal_ready` with
`{ by: "user", group_id, actor_id, generation }` releases it for that terminal
generation after the person has handled the native startup screen. It is a
user-only operation; call it through generic `call`. `runtime_confirmation_paused`
now also covers a primary terminal that exited before passing this gate and a
Hermes first setup that ended before connection.

## Hermes

From 0.4.59 every Hermes member runs on a CCCC-owned ACP session that receives
the CCCC MCP server per session; no saved `cccc` entry is needed.

- `runtime_hermes_status` returns a new shape: `launch_ready`, `hermes_cli`,
  `config_path`, `config_path_verified`, `config_exists`,
  `mcp: { mode: "injected_per_session", persistent_entry, error? }`, `issues`,
  `commands` and `cccc_home`. The earlier `setup_ready`, `auth_ready`,
  `hermes_home`, `profile`, `auth` and `phase0_gates` fields are gone.
- `runtime_hermes_prepare` takes an optional `cwd`. It removes only a `cccc`
  entry it can recognize as written by earlier CCCC versions, leaves any other
  entry unchanged, and returns `mcp`, `cleanup` and `status`.
- `runtime_hermes_mcp_test` takes no arguments and returns
  `applicable: false` with a `message` explaining how to check a member's tools.

The Python and TypeScript helpers in SDK 0.4.61 use these daemon signatures.

## Chet waits that expired

A Group message addressed to Chet can now end with one `runtime.delivery` for
`actor_id: "svc:chet"`, `transport: "chet_group"`, `state: "failed"`,
`reason: "chet_wait_expired"`, `retryable: false`: the request was never handed
to Chet and did not run (CCCS §6.5). Show it on the source message as not sent.
Chet history `not_started` records read with `resolve_sources: true` may carry
`wait_expired: true`. The Web owner records the expiry through
`chet_group_wait_expired`; ordinary SDK clients only read these facts.

## Shutdown and headless activity

- On 0.4.59 a successful `shutdown` returns `mode: "stop"` and a `request_id`;
  the response acknowledges the request. `shutdown_preserving_agents` is the
  maintenance exit CCCC's updater uses. For the SDK helpers and the receipt
  semantics, see the [SDK 0.4.61 migration guide](SDK_0461_MIGRATION.md).
- On the generic ACP path, tool calls now appear as
  `headless.activity.started` / `headless.activity.completed`, and a cancelled
  prompt settles as cancelled or failed from the prompt's own response. These
  arrive through existing event and history reads.

## Referenced standard not mirrored

The IPC mirror links to `CCCC_SESSION_OWNER_V1.md`, which this repository does
not mirror. Read it in the CCCC repository at the pinned revision
(`docs/standards/CCCC_SESSION_OWNER_V1.md`). Ordinary clients need only the IPC
projections above.

## Regression coverage

Python, TypeScript and Rust tests check that the empty Hermes test arguments,
`runtime_session_replaced` and an `actor_list` row without `running` pass
through unchanged.
