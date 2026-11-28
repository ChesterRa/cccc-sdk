# CCCC 0.4.60 daemon changes

These notes cover 0.4.60 daemon changes for SDK users upgrading from 0.4.57 to
0.4.61. The IPC stays at version 1. See the current helper signatures in the
[SDK 0.4.61 migration guide](SDK_0461_MIGRATION.md).

## Requests answered by Chet for the user

CCCC 0.4.60 adds an instance-wide unattended mode. While the user has it on,
Chet can answer a member's `request_reply` to the user. The answer is a reply
event with `by: "svc:chet"`, the Group's Chet provenance and the host-owned
field `data._cccc_chet_on_behalf_of: "user"` (CCCS §6.4). It carries a
structured `answer` only when the request held a readable structured question;
a plain `request_reply` can be answered and closed with text alone, so do not
require `answer` to recognize the closure. An ordinary Chet reply without the
marker keeps ordinary reply semantics and does not close the request.

- Treat a recorded Chet answer on behalf of the user as closing the user's
  obligation, as a reply by the user does. `obligation_status.user` and
  `user_reply_requests` already apply this rule.
- `ledger_statuses` reports `user_request.reply_by: "user" | "svc:chet"` next
  to `reply_event_id`, so a client can show who closed the request.
- When replying to a Chet answer in the same Group, a member's default
  recipient is `user`, and the user's default recipient is the original
  requester.
- Only an authenticated Chet session can submit `answer` through `reply`. A
  member receives `permission_denied`, and a user reply with `answer` receives
  `invalid_args`; the user keeps answering with `reply_request_answer`.

`unattended_get` (no arguments) reads the mode. `unattended_update` with
`{ by: "user", enabled }` changes it and is user-only. Call both through
generic `call`. The mode is not recorded in any Group ledger. Chet history
results read with `resolve_sources: true` may carry `copy: true`: the source is
a message to the user registered as an unattended copy. It marks the source,
not that Chet's Runtime received it.

## Delivery evidence and waiting reasons

- An accepted `runtime.delivery` receipt may carry `delivery_evidence`:
  `terminal_written` (CCCC wrote the terminal input) or `channel_accepted`
  (the runtime's delivery path accepted it). Neither establishes that the
  model acted. Receipts without it keep generic acceptance; do not infer
  evidence from `transport` or current Actor settings (CCCS §6.5).
- `obligation_status` entries in `ledger_statuses` repeat that
  `delivery_evidence`. For a local recipient with no receipt yet, or whose
  latest receipt is `failed` with `retryable: true`, they may add the first
  applicable `waiting_reason`: `group_paused`, `group_stopped`,
  `member_disabled`, `runtime_switch`, or `not_submitted` (the retryable
  failed receipt only). Reading a status never schedules or retries
  delivery.
- `retryable: true` on a failed receipt is no longer limited to
  `local_session` transports: any failed attempt the daemon knows stopped
  before runtime submission can carry it, and the work stays pending.

## Status on exact message reads

`message_history` takes `with_obligation_status: true` for an exact visible
chat read and returns `obligation_status` beside the message. An Agent reading
a message it received sees only its own entry; on its own outgoing message it
sees its recipients' entries, without `delivery_reason`. A visibility failure
returns the same `event_not_found` as an exact read without status.

## Send now and stops

- `message_deliver` on work already queued in a delivery worker now returns
  `delivery_in_progress`; the waiting work keeps its slot. Recipients that are
  switching runtimes return `delivery_blocked` without a claim.
- After a session-owner takeover, `actor_stop` can stop an observed running
  member of a verified owner while a different owner is unavailable. The
  Group's running intent is preserved when a remaining enabled member's state
  is unknown.

## Developer diagnostics

`debug_snapshot` (developer mode only) has a new shape: `implementation`,
`version`, `build`, `executable`, `pid`, `home`, `observability`, and a
`memory` object with ledger-index cache counters and `process`, which is
always present with each field `null` where the platform does not report it.
With `group_id`, `group` (`running` is a boolean) and `actors` appear; each
Actor has `running` and `pid` that can be `null`, and
`runtime_owner_available`. The earlier `developer_mode`, `daemon` and
`delivery` fields are gone. It is diagnostic only; do not gate behavior on
it.

## Regression coverage

Python, TypeScript and Rust tests check that an `unattended_get` result, a
question card's `user_request.reply_by` status and, on a separate member
message, `obligation_status` entries with `delivery_evidence` and
`waiting_reason` pass through unchanged.
