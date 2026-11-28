# SDK 0.4.61 migration

This release moves the SDK from CCCC 0.4.57 to 0.4.61 (covering the 0.4.58,
0.4.59 and 0.4.60 contract changes). The SDK v0.4.61 tag pins the reviewed
core release and its CCCS, daemon IPC, Context Ops and Connect standards.
The preceding daemon changes are described in the
[0.4.59 notes](SDK_0459_MIGRATION.md) and [0.4.60 notes](SDK_0460_MIGRATION.md).

## Breaking helper changes

### Hermes runtime helpers

Since CCCC 0.4.59, every Hermes session receives its own injected CCCC MCP
server, and `runtime_hermes_prepare` removes the `cccc` entry earlier CCCC
versions wrote. SDK 0.4.61 updates the helpers to match those daemon arguments.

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
`reply_request_answer`. A non-null `question` in a reply is rejected with
`invalid_question`.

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

## Sender reminders

When a `request_reply` is accepted by the recipient's runtime and stays open
past `reply_notice_after_seconds`, CCCC can send `reply_sender_notice` to the
original sender. The sender must be an enabled, running Actor whose current
registration wrote the local request. A zero timeout disables both the sender
and recipient reminders.

One notice groups newly due obligations. `context.obligations` includes each
recipient's `recipient_actor_id`, `recipient_actor_created_at`,
`source_event_id` and the delivery receipt's `accepted_at`.
`context.source_event_ids` lists the distinct requests. Runtime delivery and
exact `message_history` reads address only the notice's `target_actor_id`.
Read the routing rules in [Daemon IPC v1](CCCC_DAEMON_IPC_V1.md).

## Sessions from another computer

The experimental LAN session-node extension lets a Group use registered Codex,
Claude Code, Pi and OpenCode sessions from a paired computer. `actor_list`
reports `external_session_kind: "local" | "device"` for externally owned Actors.
`local_session_list` lists local sessions. The trusted local administrator can
list device sources with `session_node_source_list` and select an eligible
device source through `local_session_join` or `local_session_conversation`.
Pairing tickets returned by `session_node_invite` are private. Treat source IDs
as opaque and keep tickets out of logs.

The device can send text and reply within the Groups that admitted it. The
receiver protocol also carries `actor_generation`, and device offers carry
`source_revision`. An `unavailable` acknowledgement for a remote source
records that its adapter did not submit the delivery. Timeouts and disconnects
with unknown outcomes leave the offer `ambiguous`.

## Permanent Direct invitations

`connect_direct_invite` with `reusable: true` and an omitted or zero lifetime
creates a permanent v3 invitation. A single-use invitation lasts 30 minutes.
`connect_direct_copy_invite` retrieves an existing permanent key for an
administrator, and `connect_direct_delete_invite` retires its pending and
approved grants. Status exposes a metadata list and capabilities. Every new
admission still requires approval, with up to eight pending grants per key.
Read the invitation contract in [Connect v1](CCCC_CONNECT_V1.md).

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
