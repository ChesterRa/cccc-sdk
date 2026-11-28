# SDK 0.4.61 migration

This release moves the SDK from CCCC 0.4.57 to 0.4.61 (covering the 0.4.58,
0.4.59 and 0.4.60 contract changes). `spec/core.json` pins the reviewed v0.4.61
release commit. The CCCS, daemon IPC and Connect mirrors changed; Context Ops is
unchanged. `CCCC_SESSION_OWNER_V1.md` is a private daemon/session-owner
contract and is deliberately not mirrored.

## Breaking helper changes

### Hermes runtime helpers

Since 0.4.61 every Hermes session receives its own injected CCCC MCP server.
CCCC never saves a `cccc` entry in a Hermes profile; `runtime_hermes_prepare`
only removes the entry earlier CCCC versions wrote.

| Helper | Before | Now |
| --- | --- | --- |
| Python `runtime_hermes_prepare` | `cwd`, `auto_enable_tools`, `force_mcp` | `cwd` only |
| TS `runtimeHermesPrepare` | `{cwd, autoEnableTools, forceMcp}` | `{cwd}` |
| Python `runtime_hermes_mcp_test` | `cwd`, `group_id`, `actor_id` | no arguments |
| TS `runtimeHermesMcpTest` | `{cwd, groupId, actorId}` | no arguments |

Python callers passing removed keywords get a `TypeError`; TypeScript callers
get a compile error. `RuntimeHermesMcpTestOptions` stays exported as a
deprecated empty type. Result shapes also changed (`runtime_hermes_status` now
reports `config_path`, `config_path_verified`, `mcp.persistent_entry`,
`commands`, and `hermes_*` issue codes; `setup_ready`, `auth_ready`,
`phase0_gates` and similar fields are gone). The helpers return the daemon
result unchanged.

## Shutdown

- `shutdown` accepts optional `expected_pid` (positive integer; mismatch returns
  `daemon_owner_mismatch`) and a UUID `request_id`. The result is a receipt
  `{shutting_down: true, request_id, mode: "stop"}`, not proof that members
  stopped. Older daemons may omit `mode` and `request_id`; the SDK does not
  invent them. A second request returns `shutdown_in_progress`.
- New `shutdown_preserving_agents` (Python `shutdown_preserving_agents`, TS
  `shutdownPreservingAgents`; Rust uses `call`). It takes the same fences plus
  an optional attended-update `update` object passed through unchanged. On
  `unknown_op` or `unsupported_platform` preservation is unsupported: the SDK
  never falls back to `shutdown`, and callers must not either.
  `keep_preflight_refused` carries `details.decision.refusals`. Any other error
  is not proof shutdown was never selected; keep the `request_id` and match the
  final receipt in `${CCCC_HOME}/daemon/shutdown-result.json`.
- TypeScript `ErrorCodes` adds `DAEMON_OWNER_MISMATCH`, `SHUTDOWN_IN_PROGRESS`,
  `KEEP_PREFLIGHT_REFUSED` and `UNSUPPORTED_PLATFORM`.

## Reply

`reply.text` is optional in the daemon contract only because an authenticated
unattended Chet answer uses `answer` instead. That path requires a host-supplied
Chet origin that SDK clients do not have (a member gets `permission_denied`, a
user without Chet origin gets `invalid_args`), so the SDK reply helpers keep
`text` required and add no `answer` parameter. Users answer questions with
`reply_request_answer`. The `invalid_question` error code is gone; a non-null
`question` is still rejected.

## Read projections

Fields are additive and returned unchanged; do not treat omissions as false.

- `actor_list` / `group_show`: when a member's session owner cannot be verified,
  `running` and `pid` are omitted and the row has
  `effective_working_state: "unknown"`, `effective_working_reason:
  "runtime_owner_unavailable"` and `runtime_observation_error`. Externally
  owned Actors carry `external_session_kind: "local" | "device"`. The TS
  `ActorInfo` type now allows `running: boolean | null` and these fields.
- `ping` may report `retained_agents[]`; `actor_start`/`actor_restart` may
  report `runtime_session_replaced`; `group_start` may report
  `runtime_sessions_replaced`.
- `debug_snapshot` drops `developer_mode` and the nested `daemon` object and adds
  `implementation`, `version`, `build`, `executable`, `pid`, `home` and `memory`.
- Message obligation status gains `delivery_evidence` and `waiting_reason`;
  `message_history` exact reads accept `with_obligation_status`.
- CCCS `runtime.delivery` may carry `delivery_evidence`; `retryable=true` is no
  longer limited to `local_session`.

## New operations (generic `call`)

No typed wrappers are added; use `call` / `call_raw`. None is in the safe
empty-argument probe set, so `assert_compatible(require_ops=[...])` accepts them
only when the daemon advertises the capability.

- `unattended_get`, `unattended_update` (user only)
- `chet_group_wait_expired` (user only)
- `actor_terminal_ready`
- `browser_resources`, `browser_resource_ensure`, `browser_resource_pages_set`,
  `browser_resource_close` (local, user only)
- `session_node_*` device-session operations
- Connect Direct `connect_direct_copy_invite`, `connect_direct_delete_invite`;
  `connect_direct_invite` accepts `reusable` and `expires_in_seconds: 0`
  (permanent `v:3` invitations)

`mcp_register` targets the session owner's private socket, not the daemon, and
is out of SDK scope.
