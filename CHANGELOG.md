# Changelog

The Python, npm and Rust packages share the supported CCCC release number.
Equal versions do not imply identical helper coverage; all three use IPC v1.

## [Unreleased]

### 0.4.98 candidate

- Python `task_create` and `task_update` accept `user_instructions`. TypeScript
  `taskCreate` and `taskUpdate` accept `userInstructions`. Pass the IDs of the
  messages that tell the user what to do. Rust callers can supply the same
  IDs in `context_sync`.
- All three SDKs can read the current `reply_target` for a step through
  `user_reply_requests_summary` with `include_user_tasks` enabled.
- Align the CCCS, daemon IPC and context operations mirrors with CCCC 0.4.98.
  The Connect standard is unchanged.

### 0.4.97 candidate

- Align the CCCS, daemon IPC and context operations mirrors with CCCC
  0.4.97. The Connect standard is unchanged.
- Python `actor_list` and TypeScript `actorList` accept optional
  `include_terminal_runtime` / `includeTerminalRuntime` (since CCCC 0.4.96) so
  callers can request `effective_runtime` from a running primary PTY's launch
  record when it matches the member. TypeScript documents `effective_runtime` on
  `ActorInfo`; Rust callers can pass `include_terminal_runtime` via generic
  `call("actor_list", ...)`.
- Task writes no longer return `review_reminder` (since CCCC 0.4.96; older
  `meta.finished_since_review_reminder` values are left unchanged).
- Python and TypeScript callers can pass a constraint revision when editing
  the whole list, so a stale save fails instead of overwriting another edit.
  TypeScript also exposes the revision and per-rule metadata on context reads.
- Python `send_files` and TypeScript `sendFiles` accept a question about
  attached files from a local member to the user. Rust callers can use the
  existing JSON operations for these requests.

### 0.4.92 candidate

- Align the CCCS, daemon IPC and context operations mirrors with CCCC
  0.4.92. The Connect standard is unchanged.
- TypeScript lists OMP and exposes partial startup failures through
  `groupStart().failed_actors` on the resolved result.
- The three release smoke tests now check `task_list` search against
  completed checklist items. Replies may omit a quote for visibility reasons.

## [0.4.82]

Targets CCCC 0.4.82 and updates the context operations and daemon IPC
standards since 0.4.74.

- Python `task_update` and TypeScript `taskUpdate` now apply `status` in
  the same request as any edits. An invalid status rejects the entire
  request. Omit `status` when changing other fields only.
- TypeScript `ActorInfo` describes optional session, manual start and
  working state fields returned by the daemon.
- When `tracked_send` creates a task, read `context_result.task` instead
  of searching `context_result.context.tasks`. Use `task_list` for other tasks.
- Use a new retry key for each new reply. Reusing your earlier non-Connect
  message's key in the same Group for a different reply target can now
  return `idempotency_conflict`.

## [0.4.74]

Targets CCCC 0.4.74 and updates the collaboration and daemon IPC standards
for changes since 0.4.72. The public client methods are unchanged.

- Read a task and its direct parent together with `task_list` via `call`.
- Continue a local cross-Group thread using the sending Group's original
  event ID. Reuse the same `client_id` for a retry of the same send.
- Check a new `tracked_send` result for recipient warnings. A replay
  returns the original identifiers without repeating those warnings.

## [0.4.72]

Targets CCCC 0.4.72 and updates the daemon IPC mirror.

- The package guides show how to answer an ACP request that lists choices
  through the existing `call` method. A yes/no answer can leave the question
  pending. Read `headless_control_state` again before choosing.
- Use the exact member ID for instructions. The daemon rejects a new
  section inside a structured note without overwriting the previous text.
  Each language's release smoke test checks that the original note survives.

## [0.4.71]

Targets CCCC 0.4.71. Updates the CCCS and daemon IPC mirrors.

- Python `actor_add` and TypeScript `actorAdd` can request an explicit
  runtime mode. Grok Build now defaults to a terminal. Select `acp` for
  background delivery. TypeScript Profile writes accept `runtimeMode`
  and no longer require a derived runner.
- TypeScript distinguishes configured and running modes, types the
  `voice_relay` message origin, and describes Chet Profile usage and
  retained Group terminals.
- The daemon rejects replies that reuse a departed member's ID instead of
  delivering them to another member with that display name. Handle
  `invalid_recipient` by choosing a current member explicitly.

## [0.4.70]

Targets CCCC 0.4.70 and updates the daemon IPC mirror.

- CCCC 0.4.70 retires the experimental GPT Pro browser delivery mode. The
  SDKs remove the delivery-preference helpers and their types. Calls to the
  two retired operations return `unknown_op` on the newer daemon. Stop
  reading `turn.delivery.web_model_mode` from delivery and recovery results.
- The TypeScript and Rust ChatGPT browser recovery results now match the
  daemon, with `delivery.mode` set to `recovery_no_delivery_mutation`. The
  retained recovery operation only describes a previously handed-off turn.

## [0.4.69]

Targets CCCC 0.4.69 and updates the daemon IPC mirror.

- The new `host_status` operation returns an instance-wide, read-only
  snapshot of the operating system visible to the daemon, each reading when
  available: memory, swap, disk space for the file system holding
  `CCCC_HOME`, the Linux cgroup limit with the least estimated headroom, CPU
  busy percent and load averages. Call it through generic `call` with empty
  args. Readers of the same daemon data directory can share a recent snapshot
  for up to two seconds; `sampled_at` gives its time. It carries no Group or
  member identity.
- Running DeepSeek members report their working state from the turn the
  owning process records, with reasons such as `headless_turn_active`,
  `headless_turn_idle` and `headless_turn_failed`; a failure can carry
  diagnostic text instead. Running ChatGPT Dots, ChatGPT Web Model and Grok
  Web Model members whose effective runner is headless report CCCC's turn for
  them (`dots_event_turn`, `web_model_turn`, and the `*_interrupted` and
  `*_state_unavailable` reasons). A working state is an observation at read
  time and does not reserve the member.
- Credential pauses also cover Copilot, Kimi Code, Kiro, Droid and Grok Build:
  `copilot_login_required`, `kimi_login_required`, `kiro_login_required`,
  `droid_login_required` and `grok_login_required`.
- ChatGPT Web Model rows carry `web_model_delivery_attention` (`ambiguous`,
  `blocked`, `failed` or null). `ledger_statuses` can project a message's
  `web_model_delivery_status`, including `submission_evidence` and
  `recovery_closed`.
- On Linux, terminal and managed CLI processes that CCCC launches, including
  native ACP sessions, get a `PATH` that starts with a CCCC-owned directory
  holding only a `cccc` link. Browser Web Model members, attached external
  sessions and processes already running are not affected. If CCCC cannot
  prepare that entry or compose the child's `PATH`, the launch fails with an
  error naming `CCCC_HOME/daemon/path-entry`.
- NotebookLM quiz and flashcard generation accept `options.language`.

## [0.4.68]

Targets CCCC 0.4.68 and updates the daemon IPC and Context Ops mirrors.

- When Antigravity ACP explicitly requires sign-in during session creation
  or load, the daemon can return `antigravity_login_required`. Read
  `runtime_confirmation_pause_reason` for the member's current pause reason.
  Start the member again after signing in.
- The documented `context_sync` result matches the daemon output. It
  omits the unused `space_sync` field. Use the separate `group_space_sync`
  operation to read legacy lane status.

## [0.4.67]

Targets CCCC 0.4.67 and updates the daemon IPC mirror.

- `reply_request_answer` accepts attachments already in the Group's blob
  store and stores them in the answer's `data.attachments`. Replaying the
  same `client_id` compares attachment paths and titles in order, as well
  as the answer. The `message_upload_preflight` operation `"answer"` has
  a separate argument block for staged file identities. A file-bearing
  answer to a requester on a paired device returns
  `attachments_unsupported`. The open request can be answered without files.
- `actor_runtime_switch` accepts `kind: "device"` and
  `expected_source_revision` from the paired target listed by
  `session_node_source_list`. The member keeps its default scope on the hub.
- The administrator recovery result for a paired session includes
  `remote: true` and an empty command. The `device_access_ended` state
  requires persisted evidence that the grant was revoked, replaced or removed.
  The generic IPC `send` result can report this reason in
  `send_recipient_advisories` for an agent's new local Send or reply request
  to a named member. Delivery outcomes remain in `runtime.delivery`.

## [0.4.66]

Targets CCCC 0.4.66 and updates the daemon IPC and Context Ops mirrors.
Successful `context_sync` writes can return `task_revisions`, which clients
can use for subsequent `if_task_rev` guards. Dry runs omit the field.
With `tracked_send`, a successful replay returns the original event and
the task that the first send created, even when the message also carries
caller-supplied task references.

## [0.4.65]

Targets CCCC 0.4.65 and updates the daemon IPC mirror. A new local message
from an agent to a named native Codex member can include `native_session_ended`
in `send_recipient_advisories` when the member's last receive registration
ended with its session. Read the advisory through the generic IPC `send`
result.

## [0.4.64]

Targets CCCC 0.4.64 and updates the daemon IPC and Context Ops mirrors.

- TypeScript describes the optional `terminal_program_status` on `ActorInfo`,
  including the PTY identity, revision, state and wait kind.
- Use generic IPC calls for attachment-only event reads and IM configuration.
  `im_config` returns public configuration and identifies saved literal
  credential slots with `saved_secrets`. Use this operation for IM settings
  previously read from a Group projection.
- Task creation retries with a supplied title check the original trimmed
  title. Older tasks without a stored digest use their current title. The
  daemon also checks the target runtime when changing the Foreman.

## [0.4.63]

Targets the CCCC 0.4.63 release. The collaboration, daemon IPC and Context
Ops mirrors are updated. The Connect mirror is unchanged.

- Use generic calls for `group_set_foreman`, message-only ledger searches and
  indexed capability imports. Updated delivery and task rules apply in the daemon.
- TypeScript recognizes the current runtime choices and describes the optional
  `runtime_retired`, startup pause reason and manual release fields. Saved Cursor
  members remain readable. New Cursor choices and starts are refused by CCCC.
- All three SDKs preserve new optional results and structured error codes in
  generic calls, including group start's `skipped_retired_actor_ids`.

## [0.4.62]

Targets the CCCC 0.4.62 release.

- Pass through the counts from `actor_remove.reply_cleanup` and the removal
  reason on cancelled reply requests.
- Document the new optional `ledger_search.task_id` filter and its exclusion of
  inbound copies.
- Add Python, TypeScript and Rust helpers for setting or resetting member avatars.
  TypeScript describes the optional `avatar_badge` on Actors and the
  `sender_avatar_badge` snapshot on messages.
- The Python shutdown helpers require a positive integer for `expected_pid`.
- Add migration notes for the intervening daemon changes and correct the Hermes
  change date and `invalid_question` guidance in the 0.4.61 guide.
- Build the integration daemon with Rust 1.91 and run npm release jobs with
  Node 24.19.0 and its bundled npm.

## [0.4.61]

- Align the CCCS, daemon IPC and Connect mirrors and core pin with CCCC 0.4.61
  (covering 0.4.58-0.4.60). Context Ops is unchanged; the private session-owner
  contract is not mirrored. All three package versions target 0.4.61.
- Breaking: Hermes helpers send only current arguments. `runtime_hermes_prepare`
  takes only `cwd`; `runtime_hermes_mcp_test` takes none. CCCC now injects MCP
  per session and only removes the legacy `cccc` profile entry.
- Python/TS `shutdown` accept optional `expected_pid` and `request_id` and return
  the receipt unchanged. Add `shutdown_preserving_agents`, which never falls
  back to `shutdown`. TS `ErrorCodes` adds the shutdown error codes.
- TS `ActorInfo` allows `running: null` and the runtime-owner-unavailable and
  `external_session_kind` fields. New operations (unattended mode, Chet wait
  expiry, terminal ready, browser resources, session nodes, Connect invite
  copy/delete) use generic calls and are never probed with empty arguments.
  See the [migration guide](spec/SDK_0461_MIGRATION.md).

## [0.4.57]

- Align the IPC and Context Ops mirrors and core pin with CCCC 0.4.57. The other
  two mirrored standards are unchanged. All three package versions target 0.4.57.
- Document actual external-call results with skipped state writeback, structured
  error details and the no-replay boundary. Add regression coverage for these
  existing pass-through paths; client production behavior is unchanged.
- Document generic calls for revision-checked personal reply templates and the
  retained ID-only skill read. Also document the optional MCP brief edit time
  and due automation timestamps.
  The MCP-only child-task summary projection does not change daemon SDK reads.
  See the [migration guide](spec/SDK_0457_MIGRATION.md).
- Sync the unified quick-reply contract: one ordered `replies` array, at most
  24 entries including defaults, field overrides, removal and single-default
  restoration with revision-checked saves. These use the existing generic calls;
  client production behavior is unchanged.

## [0.4.56]

- Align capability search summaries, member availability and localized overview
  requests with the daemon. Search no longer carries skill bodies; the existing
  ID-only IPC read remains available. See the [migration guide](spec/SDK_0456_MIGRATION.md).
- Python and TypeScript capability search helpers accept an optional `recommended`
  filter to browse member-eligible release recommendations. A query narrows them;
  omitting the filter or passing `false` keeps catalog search unchanged. Browsing
  does not enable or install entries.
- Add Python and TypeScript explicit global recipe updates with the previewed
  fingerprint, member Bearer preparation options and capability-scoped real-name
  tool calls. The two-stage use helpers keep the same caller identity and avoid
  redundant discovery when immediately calling a tool. No automatic update or
  replay is added; Rust continues to use generic calls.
- Mirror release recommendation notes and the distinction between configured,
  discovered and successful tool-call state. Credential values stay daemon-owned.

## [0.4.55]

This version aligns with the CCCC 0.4.55 contracts. See the
[migration guide](spec/SDK_0455_MIGRATION.md) for removed helpers and direct
upgrades from 0.4.47. The reviewed core revision is recorded in `spec/core.json`.

- Remove Python `coordination_note_add`, TypeScript `coordinationNoteAdd` and
  `CoordinationNoteAddOptions`, and TypeScript `ContextGetResult`'s `recent_decisions` and
  `recent_handoffs` fields. The daemon no longer supports `coordination.note.add` or
  returns coordination notes. Generic context operations remain available,
  but callers must remove that retired operation; it fails as unknown rather
  than being redirected. Old stored notes stay in the daemon's context file.
  Examples now use the retained coordination-brief update helper. This is a
  breaking change for callers of the removed helpers or result fields.
- Exact native message reads follow the daemon's conditional Group-rule
  preamble: a member's later own reads may return just the receiving-context
  header and message. SDK helpers pass through `delivery_text` unchanged and
  add no rule cache or delivery acknowledgment.

- Python and TypeScript task create/update helpers accept a workspace backlog
  `source`. Omitting it preserves the association on update; explicit null clears
  it. TypeScript exports `BacklogSource`. These fields require the corresponding
  daemon implementation; they do not negotiate support with older daemons.
- Repository-backlog operations use generic `call` / `call_raw` (`callRaw` in
  TypeScript) in all three SDKs.
  Their scope, file hash, partial-write and retry rules remain daemon-owned.
- Compatibility checks recognize the backlog operations through audited empty
  requests. Every such request requires a Group before it can read or write;
  probing support does not create a backlog or run work.

- Task reads preserve the daemon's read-only `open_blocked_by` projection of
  unresolved dependencies. The stored `blocked_by` relationship is unchanged;
  missing dependencies remain unresolved. A running headless process without an
  authoritative turn observation reports `unknown`, with no invented idle time.
- Mirror safe connector creation and explicit credential rotation, and the Dots
  completed-wake diagnostics. These results use the existing generic JSON calls;
  no SDK polling, recovery policy or retry is added.
- Mirror failed-delivery receipts with explicit `retryable: false`: automatic
  dispatch leaves an exhausted retry budget closed, while an explicit
  `message_deliver` request may retry it. Receipts without the flag keep their
  existing daemon recovery behavior; the SDK adds no retry policy.
- Connect sends reject unknown top-level arguments before acceptance and file
  handling. Generic calls use the canonical `client_id` and qualified destination;
  internal reply references remain owned by the daemon.

## [0.4.54]

This version targets the CCCC 0.4.54 revision in `spec/core.json`.

The 0.4.50 and 0.4.51 alignments were not published as SDK packages.
Upgrading from 0.4.47 also requires the [earlier migration steps](spec/SDK_0451_MIGRATION.md#upgrading-directly-from-0447)
for removed helpers and arguments.

- Add optional nullable `runtime_session_replaced_at` and
  `runtime_session_replaced_reasons` fields to TypeScript's exported `ActorInfo`.
  Reasons remain an open string array. Generic result handling and the
  `actorList` method's return type are unchanged.
- Mirror the current daemon IPC contract, including saved-conversation
  replacement records, 0.4.52 memory diagnostics and 0.4.53 message-write
  validation and provenance boundaries. Context reads now omit working-state
  entries for removed members. The SDK adds no recovery helper or automatic
  retry and does not change conversation selection.
- Document `unknown_arguments` for generic message writes and the existing
  `client_id` replay rules. See the [migration guide](spec/SDK_0454_MIGRATION.md).

## [0.4.51]

This version targets the CCCC 0.4.51 release revision in `spec/core.json`.

- Export TypeScript types for stored V1 questions, V1 answers and V2 answers
  with a selected option and a note. Structured answers use the existing
  generic call in all three languages; see [migration examples](spec/SDK_0451_MIGRATION.md).
- Document capability search's exclusion of unverified historical SkillsMP
  snapshots, the overview's `legacy_search_unverified` flag, and skill-source
  URL privacy. The SDK passes these fields through; filtering and redaction
  stay in the daemon.
- Document DeepSeek private connection settings and the distinction between
  missing and rejected credentials. Runtime configuration remains daemon-owned.
- Keep SDK message modes explicit. MCP's new conditional defaults and its
  `path` argument do not replace IPC `message_mode` and `paths`.

## [0.4.50]

This version targets the CCCC 0.4.50 release revision in `spec/core.json`.

- Remove the Python and TypeScript Group memory and ReMe helpers: CCCC 0.4.50
  removes those operations. Existing Group memory files remain under
  `CCCC_HOME/groups/<group_id>/state/memory/`; the daemon no longer searches them.
  Keep shared team rules in the Group Context constraints when appropriate.
- Remove capability search filters that the daemon did not apply: `kind`,
  `source_id`, `trust_tier`, `qualification_status`, `include_external` and
  `limit` (camelCase in TypeScript). Search by `query` remains available.
  TypeScript's `capabilitySearch` now requires `groupId`.
- Add Group activity and the optional `message_history` sender filter in all
  three languages. The filter requires CCCC 0.4.50 or later; older daemons
  silently ignore it. Context sync results retain the optional review reminder.
- Add the optional `max_runs` field to TypeScript interval and cron rule types.
- Add a run-now helper for saved notification rules in all three languages.
  It can wake recipients and use model credits, and does not change the rule's
  schedule or run limit. An uncertain result is not retried automatically.

## [0.4.47]

This version targets the CCCC 0.4.47 release revision in `spec/core.json`.

### Added

- Non-consuming exact message history reads and Group-wide Inbox summaries in
  Python, TypeScript and Rust. Exact reads reject older daemon list responses
  instead of silently returning a different event.
- Optional `model_label` on Python and TypeScript Actor creation. Daemons
  before 0.4.46 silently ignore the field.

### Changed

- The four mirrored standards reflect the CCCC 0.4.47 release.
  Grok Bot guidance describes native Webhook Routines and separates them from
  ChatGPT browser delivery.
- Five removed Voice Secretary IPC helpers now raise a local migration error
  instead of sending an operation that current daemons reject.
- The Python package now requires Python 3.10 or newer. Python 3.9 reached its
  end of life in October 2025, and the Ubuntu 26.04 CI runners no longer provide
  it. CI now tests Python 3.10 through 3.15.

## [0.4.41]

Targets the maintained CCCC 0.4.41 contract at the immutable revision in the
[0.4.41 core pin](https://github.com/ChesterRa/cccc-sdk/blob/v0.4.41/spec/core.json).
Python, npm and Rust packages all use 0.4.41.

### Added

- Voice document library read, metadata update and permanent deletion helpers
  across all three SDKs, with exported TypeScript/Rust library types.
- Folder creation, renaming, removal, mixed root ordering, document display-name
  changes, moves and archive restoration. Empty ordering and root destinations
  retain their meaning on the wire.
- Safe compatibility probes for the new operations and installed-artifact
  lifecycle checks in Python, npm and Rust integration workflows.
- Explicit TypeScript `grok_web_model` and `deepseek` runtime literals.

### Updated

- Four mirrored public standards, including shared ChatGPT connectors, multiple
  Web Model Actors, Grok Bot routing, generation isolation and Voice deletion.
- Migration guidance distinguishes recoverable archive from permanent deletion,
  Web-owned browser setup from daemon IPC, and MCP file tools from SDK file sends.
- Incorporates the upstream npm/crates.io Trusted Publishing workflows; publishing
  remains a separate authorized release step.

### Fixed

- Include the repository's Apache-2.0 license text in npm and Rust packages.

## [0.4.40]

This coordinated release includes the earlier unpublished 0.4.33–0.4.36 source
work. It targets CCCC 0.4.40; the exact reviewed revision is in the
[0.4.40 core pin](https://github.com/ChesterRa/cccc-sdk/blob/v0.4.40/spec/core.json).
Rust moves from 0.0.1 to 0.4.40 under the same versioning policy.

### Added

- Qualified Connect catalog, message and file helpers in all three languages,
  with explicit destination identity and caller-owned retry keys. Acceptance
  means durable local acceptance, not confirmed remote delivery.
- Context version preconditions and terminal render cursors. Rust exposes
  `context_sync_checked` while retaining the existing `context_sync` entry point.
- Current terminal snapshots, Web Model delivery preferences and recovery,
  group preamble, Voice Secretary documents/prompts, IM, Remote Access and
  Notebook controls where supported by each language's helper surface.
- Daemon-owned file delivery via `send_files` / `sendFiles`, without direct SDK
  writes to the Group blob store.

### Changed

- Python, npm and Rust versions now match CCCC 0.4.40. CI verifies manifests,
  lockfiles and the stable release tag together.
- Mirror all four public standards, including Connect. Supported-release CI
  uses the reviewed core SHA; nightly upstream-main changes produce a separate
  maintenance warning and diff artifact.
- Messages use atomic Send / Send + Reply / Mail modes. Mail targets Agents;
  consuming Inbox reads are distinct from non-consuming message history.
  Legacy delivery fields emitted by older published clients are no longer sent.
- Context helpers support the current projection, task deletion and expanded
  task filters. Group Space synchronization is read-only; ingestion and source
  operations remain explicit mutation paths.
- Compatibility checks use audited harmless probes or explicit advertised
  support. Unknown unsafe probes fail locally, advertised exclusions are
  respected, and transport failures propagate instead of claiming support.
- TypeScript requests and stream handshakes have absolute deadlines and strict
  UTF-8/line-size handling. Failed exchanges report an unknown outcome without
  automatically replaying a potentially accepted request. Endpoint rediscovery
  remains limited to failures before an exchange begins. Cancelling an established
  event subscription completes normally; unexpected stream errors still propagate.
- Waiting for a reply observes stream failures while a send is pending and stops
  reading after the matching reply; an early disconnect no longer causes an
  unhandled rejection or a duplicate send.
- Runnable TypeScript examples use current Runtime/Group contracts, clean up
  their temporary resources and return nonzero on failure. Examples are included
  in type checking, and the Mail/reply example runs in native integration CI.
- The Python build backend minimum now supports the declared SPDX license
  metadata; documented npm packaging runs in the package directory.
- Terminal resize uses `term_resize`, falling back to the older alias only on
  `unknown_op`. Current operation names, argument scopes and field types are
  aligned for runtime, memory, IM and remote-access helpers.

### Migration

- Actor creation no longer accepts a selectable `runner`; Runtime determines
  it. Ordinary Python creation previously sent the rejected `runner=pty` field.
- Retired Presentation browser, Voice model-install and transcription IPC
  helpers fail locally with guidance to CCCC Web; they do not silently change
  transport or acquire browser control.
- Removed the never-functional `blueprint_generate` helpers. Generic calls
  remain available for supported operations without a typed SDK helper.
- CI now exercises installed wheel/npm/crate artifacts against an isolated
  daemon as well as unit, type and transport regression tests.

## Rust crate [0.0.1] — 2026-08-03

### Added

- Initial `cccc-sdk` Rust crate with Unix Socket/TCP endpoint discovery,
  Daemon IPC v1 NDJSON transport, structured protocol errors, response limits,
  and configurable timeouts.
- Generic non-streaming operation calls plus focused helpers for compatibility,
  groups, chat, inbox, and context workflows.
- Unit tests, a live compatibility example, crate documentation, and Rust CI.

## [0.4.32] — 2026-07-19

### Added

- First-class Python and TypeScript wrappers for `memory_search`, `memory_get`,
  `memory_write`, `memory_profile_get`, and `memory_health`.
- Explicit `memory_reme_search` / `memory_reme_get` compatibility helpers
  (TypeScript: `memoryRemeSearch` / `memoryRemeGet`) for lower-level ReMe
  result shapes and source controls.
- Optional structured `insight` support on send, reply, cross-group send, and
  tracked send operations.
- Fresh-session control for Claude, Codex, and Grok actors via
  `actor_new_session`; guarded clean group replacement via `group_reset`.
- Cursor-paginated `terminal_history` diagnostics and file-backed
  `group_copy_export_file` for large copy packages.
- TypeScript event typing for `chat.cross_group_receipt` and current runtime
  literals (`antigravity`, `copilot`, `cursor`, `devin`, `kiro`, `kilo`,
  `grok`, and `opencode`).
- `suggested_user_message` support on send/reply (TypeScript:
  `suggestedUserMessage`).

### Changed

- Local-memory `group_id` / `groupId` is required, matching the daemon's real
  validation behavior.
- First-class memory search preserves the daemon's recall and threshold
  controls instead of dropping them.
- Resynced the three mirrored standards files from current CCCC core; SDK-only
  local-memory notes now live in `spec/SDK_LOCAL_MEMORY_API.md`.
- Group-copy preview/import now accept exactly one of an inline base64 package
  or a daemon-local package path.

### Removed

- Removed the defunct PET decision wrappers and PET internal-actor literal;
  CCCC removed the PET mechanism in 0.4.27 and now returns `unknown_op` for
  those operations.
- Removed `gemini` and `neovate` from the documented known-runtime catalog;
  arbitrary runtime strings remain forward-compatible in TypeScript.
- Removed `resume_hint` / `resumeHint` from agent-state updates. Current
  Context Ops uses `open_loops` for unfinished-work and resume notes.

## [0.4.18] — Aligned with CCCC 0.4.18

Focused compatibility release for the CCCC 0.4.18 daemon line.

### Added

- **Hermes runtime setup** — `runtime_hermes_status`,
  `runtime_hermes_prepare`, and `runtime_hermes_mcp_test` in both Python and
  TypeScript clients.
- **Voice Secretary recording lease** —
  `assistant_voice_recording_lease` for the daemon-owned cross-tab recording
  guard.

### Changed

- Resynced the standards snapshots from the current CCCC repo.
- Reconciled the remote 0.4.17 contract-alignment work with the local broader
  wrapper surface, retaining Context Ops v3 helpers, `capability_use`, and
  ReMe `memory_search` / `memory_get`.
- `tracked_send` now emits `reply_required=true` by default, matching the
  daemon contract and current CCCC behavior.
- Removed TS-only `file_send` / `ledger_tail` wrappers from the merge result
  because they are not current Daemon IPC ops.

### Tests

- Added Python and TypeScript parity coverage for the 0.4.18 Hermes and
  Voice Secretary lease wrappers.

## [0.4.17] — Aligned with CCCC 0.4.17

Refresh of the SDK against the CCCC daemon's current IPC surface. Coverage of
public daemon ops moves from ~58 to ~108 ops.

### Specs
- Resynced `spec/CCCC_DAEMON_IPC_V1.md`, `spec/CCCC_CONTEXT_OPS_V1.md`, and
  `spec/CCCS_V1.md` from the CCCC daemon repo.
- Added `spec/ADAPTATION_PLAN.md` documenting the gap analysis and staged
  roadmap.

### Added — new daemon ops wrapped

- **Tracked delegation** — `tracked_send`, `task_list`. Atomic
  `task.create + send` with idempotency replay and structured `task_ref`.
- **Headless runtime control** — `headless_status`, `headless_set_status`,
  `headless_ack_message`. Used by Claude / Codex / generalized headless
  runners.
- **Copy Groups** — `group_copy_export`, `group_copy_preview_import`,
  `group_copy_import`.
- **Capability Center extensions** — `capability_visibility`,
  `capability_install_target`, `capability_source_delete`.
- **Presentation workspace** — `presentation_get`, `presentation_publish`,
  `presentation_clear`, `presentation_browser_open`,
  `presentation_browser_info`, `presentation_browser_close`. Streaming
  attach variants (`*_attach`, `*_vnc_attach`) deferred until a
  bidirectional transport helper lands.
- **Built-in assistant lifecycle** — `assistant_state`,
  `assistant_settings_update`, `assistant_status_update`.
- **Daemon core** — `shutdown`, `observability_get`, `observability_update`,
  `branding_get`, `branding_update`.
- **Diagnostics** — `debug_snapshot`, `debug_tail_logs`,
  `debug_clear_logs`, `terminal_tail`, `terminal_clear`.
- **Maintenance** — `ledger_snapshot`, `ledger_compact`.
- **Low-level chat / notify** — `stream_emit`, `system_notify`.
- **Registry / admin** — `registry_reconcile`, `group_detach_scope`.
- **PET assistant decisions** — `pet_decisions_get`,
  `pet_decisions_replace`, `pet_decisions_clear`.

### Changed — existing ops extended

- `send`, `reply`, `send_cross_group` now accept structured `refs`
  (e.g. `task_ref`, `presentation_ref`) and `attachments`. `send` / `reply`
  also accept `client_id` for client-side idempotency.
- `actor_add` now accepts `capability_hidden`, `profile_scope`,
  `profile_owner`. `runtime_state_source` is settable via
  `actor_update.patch` (per the daemon's allowed-patch keys).
- TypeScript `AgentRuntime` literal widened to include
  `amp | auggie | droid | kimi | neovate | web_model | custom` alongside
  `claude | codex | gemini`. Plain strings still accepted.
- `assert_compatible` (Py) and `assertCompatible` (TS) skip lists expanded
  so streaming socket-special ops (`*_browser_attach`, `*_browser_vnc_attach`,
  `term_attach`, `term_resize`) no longer surface as `unknown_op` false
  negatives.
- New shared TS types: `MessageRef`, `MessageAttachment`,
  `AsyncResultEnvelope`, `HeadlessStatus`, `AgentRuntime`,
  `ActorInternalKind`, `ActorRuntimeStateSource`, `AssistantLifecycle`,
  `PresentationCardType`.

### Not yet wrapped (planned for follow-up releases)

- **Voice Secretary** — 21 ops (document/transcribe/prompt-draft/feedback).
- **Memory (ReMe)** — 8 ops (per-actor persistent memory CRUD + search).
- **ChatGPT Web Model runtime** — 7 ops (wait/complete-turn + browser
  surface).
- **IM bridge management** — `im_bind_chat`, `im_list_*`,
  `im_reject_pending`, `im_revoke_chat`.
- **Remote Access** — `remote_access_*` (Tailscale / manual tunnel).
- **Streaming socket-special ops** — `*_browser_attach`,
  `*_browser_vnc_attach`, `term_attach`, `term_resize`. Need a bidirectional
  transport helper distinct from `events_stream`.

### Async-result envelope

Long-running ops now merge fields from `build_async_result_fields()` into
their result (`accepted`, `completed`, `queued?`, `background?`,
`completion_signal?`, `recommended_next_action?`, `polling_discouraged?`,
`wait_guidance?`). Prefer subscribing to `events_stream` for
`completion_signal` over polling.

### Tests
- Python: 37 tests (added 17 new ops + contract extensions).
- TypeScript: 50 tests (added 17 new ops + contract extensions).

## [0.4.3] — 2026-03-15

Last sync against CCCC 0.4.3 (actor profiles, group space, automation,
capability allowlist).
