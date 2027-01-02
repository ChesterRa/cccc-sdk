# CCCC SDK adaptation boundary

The Python, TypeScript/npm and Rust manifests use **0.4.98**. The reviewed core
revision used by this source tree's compatibility checks is recorded in
[core.json](core.json).

## Product boundary

CCCC owns the native daemon, shared state and authorization. These are three
independent IPC v1 client libraries, not additional daemons. The four mirrored
standards (CCCS, daemon IPC, context operations and Connect) are authoritative.
SDK-owned notes are not copied over by spec synchronization.

## 0.4.98 alignment

- Send the instructions to the user as ordinary messages in the same Group.
  Set an open task's `waiting_on` to `user` and pass the ordered message IDs
  as `user_instructions`. The Web lists the step once it has instructions
  and its dependencies are met. Reopen a closed task before adding links.
  The update helpers apply edits before moving the task.
- Check `task_warnings` when an open task starts waiting on the user without
  instructions or loses its last instruction while still waiting. Other edits
  to an existing wait do not repeat the warning.
- Use the generic `call` for `user_reply_requests_summary` with
  `{"by":"user","group_ids":["g_xxx"],"include_user_tasks":true}` from an
  unbound user client. Check each Group's `user_tasks.state` independently
  of its request count. When fresh, each step in `user_tasks.items` can
  include a `reply_target` with a member ID and a nullable title.
  Membership can change the target without changing the task revision.
  If the target is null or missing, do not guess a recipient.
- Snoozing belongs to the Web. The Web server derives `web_reader` from
  the signed-in user for `user_snooze_set`, `include_snoozes` and
  `user_reply_requests` with `view: "now"`. SDK clients keep the default
  full counts and pages. The three SDKs add no browser identity helpers.

## 0.4.97 alignment

The standards mirrors match CCCC 0.4.97 (unchanged since 0.4.96):

- `actor_list` accepts optional `include_terminal_runtime: true` (since 0.4.96)
  to report `effective_runtime` from a running primary PTY's launch record when
  it matches the member (a running managed session already reports its
  registered runtime regardless of flags). The Web member list requests this
  detail; the MCP member list does not.
- Task writes no longer return `review_reminder` (since 0.4.96). Existing
  `meta.finished_since_review_reminder` values in older Groups are left
  unchanged.

## 0.4.95 alignment

- Read `coordination.constraints_rev` and `coordination.constraint_meta` from
  the same `context_get` result as `coordination.brief.constraints`. Include
  `constraints_rev` with a whole-list update to detect intervening edits.
  Ordinary SDK reads omit private source links.
- Use `context_sync` for a single rule. Set `by` explicitly to the user or
  current foreman. The foreman must supply the full user message `event_id`.
  For `coordination.constraint.keep`, supply `text` and either `constraints_rev`
  to add or `replaces` with the current ID to replace. For
  `coordination.constraint.drop`, supply the current `constraint_id`.
- A local member can include `question` in a `send_files` request addressed
  only to the user in `request_reply` mode. Supply option labels without IDs.
- The daemon handles Group reset and launch limits. Read the details of
  `command_limit_unsupported` and check the current actor state when a
  restart fails. The error alone does not establish whether an actor is running.

## Restarting the daemon

- Keep using `shutdown_preserving_agents` for a planned restart that
  should leave managed agents running. Never retry it as `shutdown`.
  From 0.4.85, Windows can keep managed agents and both Windows and
  macOS can keep Group terminals. Both builds must support the work
  being kept. A shutdown reply acknowledges the request. Before starting
  the replacement daemon, check `${CCCC_HOME}/daemon/shutdown-result.json`
  for the expected daemon PID and request ID. The new daemon clears the
  previous report when it starts.
- Check the service manager's policy before stopping a supervised daemon.
  With systemd's default `KillMode=control-group` or with `KillMode=mixed`,
  stopping the service can terminate agents in its control group even
  after CCCC reports them as retained.
  The receipt describes what CCCC retained at shutdown. It cannot guarantee
  that these processes survive the service stop. With `Restart=always`,
  systemd can restart the old version before you install the new one.

## 0.4.92 alignment

- A successful `group_start` may report partial startup in `failed_actors`.
  Each reason is an open string. For `actors_not_started` inspect the error
  details. The daemon also supports OMP.
- Use `task_list` with `query` to match checklist text, including completed
  items. The release tests exercise this through the generic IPC call.
- A reply may lack a quote even with a valid parent. Keep the daemon's
  visibility decision. The upstream IPC contract treats `source_*` fields as
  inbound IM provenance, drops them on reply and does not accept them on
  `send_files`. The SDK follows the upstream argument lists.

## 0.4.82 alignment

- Python `task_update` and TypeScript `taskUpdate` send edits and an explicit
  status change in one `context_sync` request. The daemon processes the
  edits before `task.move`. A rejected move leaves the edits unapplied.
  Omit `status` when editing a saved task without changing its state.
  Rust callers can supply the same operations through `context_sync`.
- When `tracked_send` creates a task, `context_result.task` holds the new
  record even if the linked send fails. Retrying the send with an existing
  task returns a null `context_result`. A replay of an accepted message
  omits it. Use `task_list` to read the current task.
- Retry a reply with the same key and parent. When replying to a different
  message, use a new key. Reusing a key from an earlier non-Connect message
  by the same sender in the same Group can return `idempotency_conflict`.
- To include replies to task messages, use `call` with `ledger_search`,
  `group_id`, `kind: "chat"`, `task_id` and `include_task_replies: true`.
  Only rely on reply membership when the returned page carries the same
  marker. Older daemons can ignore the option. A hidden or missing message
  breaks the reply chain.

## 0.4.74 alignment

The SDKs use IPC v1 for the changes since 0.4.72. The generic `call` method
supports these operations in all three languages.

- To read a task with its direct parent, pass `task_id` and
  `include_parent: true` to `task_list`. Check that the result includes
  `parent` before treating a null value as a root task. Both records share
  one snapshot. Each keeps its own revision for subsequent edits.
- For a follow-up from the original sending Group, pass its source event ID
  as `reply_to` to `send_cross_group`. Use the same destination and a new
  `client_id` for the follow-up. If retrying that send, keep the same sender,
  key and arguments. A missing delivered copy can cause
  `reply_target_unavailable`. If a named recipient has been replaced, confirm
  the current recipient before starting a new conversation.
- On a new `tracked_send`, check `send_recipient_advisories` and
  `send_advisory` when present. A replay omits them. The message can be
  recorded even when a member cannot receive it. Check `runtime.delivery`
  for the delivery outcome.

The display hints in the MCP integration and the checks on
`cccc_task(action="move")` belong to the member tools. SDK clients continue
to use ordinary IPC reads and `context_sync` for task edits.

## 0.4.72 alignment

The three clients use existing generic IPC calls. Read `headless_control_state`
and display the current ACP request's `choices` in order. For an explicit
selection, send `headless_control` with the matching request ID, generation,
`action="interaction"` and zero-based `response.choice_index`. A boolean
permission reply can return `io_error` with the question still pending. Check
the current state before acting. A matching completed or failed tool call
can also retire its own permission without a user answer.

Use the exact Actor ID for scoped help and notes. A line beginning with
`##` and whitespace in `actor_notes_set` returns `invalid_args` even inside
a code fence. Use `###` for a heading within a note. The recovery preview's
ordering and member-specific progress lookup are MCP behavior. The SDKs
leave those projections to the host.

## 0.4.71 alignment

Grok Build defaults to a terminal. Select background ACP explicitly with
Python `actor_add(runtime_mode="acp", ...)`, TypeScript `actorAdd` with
`runtimeMode: 'acp'`, or Rust `call` with `actor_add` and `runtime_mode`.
A linked Profile owns the mode. TypeScript maps the Profile input
`runtimeMode` to `runtime_mode`. Pass `runtime_mode` directly in raw
Profile and Actor update payloads. The daemon validates the mode and
derives the runner. When saving an existing ACP Profile, include the mode
again. Omitting it resets the Profile to the default mode. The default
mode may be absent from an Actor record.
A retained session can keep its old mode until restarted. Where present,
use `effective_runtime_mode` and `runner_effective` to describe it.
Profile usage can identify Chet with `consumer: "chet"` and empty Group
and Actor IDs. Deleting a Profile Chet uses fails with
`profile_in_use_by_chet` even if forced detachment was requested.

Replies that reuse a missing member ID from the parent message fail with
`invalid_recipient`, including cross-Group replies on the same instance.
Choose a current ID explicitly. New sends can still use unique display
names. The optional `chat.message` field `data.origin: "voice_relay"` is
host-provided attribution only. Clients cannot set it when sending.

On Linux, the preserving shutdown can also retain Group terminals. Raw
`ping` may include `retained_group_terminals`. Version 2 of the final stop
receipt adds Group terminal arrays. Chet is absent from member arrays.
An attended update may report `chet_unconfirmed` in its refusal list.
Do not retry a preserving shutdown as a plain shutdown.

Group shell control belongs to the instance administrator. The SDKs do
not acquire an invitation, open a duplex terminal, or add a shell control
probe. Voice relay recording and Chet session ownership stay with the
host. The Web call and Chet endpoints are outside daemon IPC.

## 0.4.70 alignment

ChatGPT browser delivery uses plain text. The daemon returns `unknown_op`
for `web_model_delivery_preferences_get` and
`web_model_delivery_preferences_update`. All three SDKs remove their
wrappers for those operations and any corresponding preference types.
`runtime_wait_next_turn` and `web_model_runtime_recover_turn` omit
`turn.delivery.web_model_mode`.

The recovery operation still rebuilds a previously handed-off turn without
changing delivery state. TypeScript and Rust type its `delivery.mode` as
`recovery_no_delivery_mutation`.

## 0.4.69 alignment

Read the daemon host snapshot through generic `call` with `host_status` and
empty args. The SDKs add no helper for it; the result shape is in the daemon
IPC mirror. It is instance-wide and carries no Group or member identity.

Rows of running members report DeepSeek turns, and CCCC's turns for ChatGPT
Dots, ChatGPT Web Model and Grok Web Model members whose effective runner is
headless, through the existing `effective_working_state` and
`effective_working_reason` fields. A DeepSeek failure can carry diagnostic
text as its reason. The state is
an observation at read time, not a reservation. The new credential-pause codes
(`copilot_login_required`, `kimi_login_required`, `kiro_login_required`,
`droid_login_required`, `grok_login_required`) arrive through the existing
IPC error objects and `runtime_confirmation_pause_reason`.

TypeScript types `web_model_delivery_attention` on `ActorInfo`; Python and Rust
return it in the raw result. All three return
`ledger_statuses.web_model_delivery_status` untyped.

## 0.4.68 alignment

The daemon IPC mirror documents `antigravity_login_required` for an
explicit Antigravity ACP sign-in refusal during session creation or load.
The SDKs expose the daemon's error code and details through their existing
IPC error objects. Read `runtime_confirmation_pause_reason` for a member's
current credential-pause reason, and use an explicit start after signing in.

The daemon IPC and Context Ops mirrors describe the `context_sync` result
as returned by the daemon. The separate `group_space_sync` operation
reads legacy lane status.

## 0.4.67 alignment

Use the generic IPC `call` for these operations. `reply_request_answer` can
include attachments already in the Group's blob store. A replay with the same
`client_id` compares attachment paths and titles in order as well as the
answer. Chet's unattended answer cannot carry files. The Web upload preflight
for `operation: "answer"` has its own argument block and compares staged file
identities before storage. It does not reserve the answer. If the requester
currently uses a session on a paired device, a file-bearing answer fails with
`attachments_unsupported`. Remove the files to answer with text only while
the request is open.

For `actor_runtime_switch` to a paired session, read `source_id` and
`source_revision` through `session_node_source_list` and include that
revision as `expected_source_revision` in a `kind: "device"` target. This
keeps the member's default scope on the hub. The device directory is display
metadata.

The administrator's `local_session_recovery` result for a paired session
includes `remote: true` and an empty command. It can report
`device_access_ended` when persisted grant state proves access ended. A new
local agent Send or reply request to a named member can report the same
reason in `send_recipient_advisories`. Use `runtime.delivery` to determine
the delivery outcome.

## 0.4.66 alignment

The daemon IPC and Context Ops mirrors describe the optional
`task_revisions` result of `context_sync`. The existing SDK methods return
the map when the daemon includes it. Use its revision for a subsequent
`if_task_rev` guard in a `task.update` operation passed to `context_sync`.
When merging with existing fields, read their current values first. Dry runs
and writes with no surviving, directly targeted tasks omit the map.

The `tracked_send` result on successful replay identifies the task created
by the first call. The daemon appends that task's reference after any
caller-supplied references.

The mirrors also document team-rule and instruction-file notices, MCP
`reviewed_body`, and the Web global event stream. The last two are specific
to their respective ports.

## 0.4.65 alignment

The daemon IPC mirror describes `native_session_ended`. A new local Send or
`request_reply` from an agent to a named native Codex member can include that
reason when the member's last receive registration ended with its session.
Clients can read `send_recipient_advisories` and `send_advisory` through the
generic `call` result for `send`. Read `runtime.delivery` for the outcome.

## 0.4.64 alignment

The optional TypeScript `ActorInfo.terminal_program_status` carries the
program's report from the current primary PTY. Order revisions within their
own `session_started_at`. For `actor.activity` events with
`data.terminal_program_only: true`, apply the terminal report projection alone.
Use `effective_working_state` for CCCC's working state.

Use generic IPC calls for attachment-only ledger searches and windows with
`has_attachments: true`. Read public IM configuration with `im_config`. Its
`im.saved_secrets` lists the saved literal credential slots. On `im_set`,
leaving credentials blank retains existing entries for the same platform and
destination. See the [daemon IPC standard](CCCC_DAEMON_IPC_V1.md) for field
validation, destination changes and environment references.

When retrying `task.create` with the same caller and `client_request_id`,
supply the original trimmed title if a title is included. For older records
without a digest, the daemon compares the current title. Refer to the
[Context Ops standard](CCCC_CONTEXT_OPS_V1.md) for replay and error semantics.

## 0.4.63 alignment

Use `group_set_foreman` through a generic `call` with `group_id`, `actor_id`
and `by: "user"`. It needs a stopped Group and a visible member. The daemon
applies the role change and decides which messages remain eligible for delivery.

`ledger_search` and `ledger_window` accept `kind: "messages"`. A nonempty
keyword query matches each whitespace-separated term against the displayed
text of messages or notifications, case-insensitively. Use dedicated arguments
for metadata filters. A delivery receipt can include `reason_code` and a
recipient status can include `delivery_reason_code`. Handle unknown codes as
general delivery status.

Cursor settings remain readable. Use optional `runtime_retired: true` to
identify an affected Actor and use `running` for its observed process state.
The daemon may return `runtime_retired` for an attempted new choice, launch or
explicit delivery. Account for `skipped_retired_actor_ids` when reading
`group_start`. A caller creating a Qoder CLI or Mistral Vibe member can pass
`runtime_mode: "acp"` through `call("actor_add", ...)`.

`ping` now advertises `actor_avatar_update`, so compatibility checks can
confirm support through that capability. The existing avatar helpers continue
to work with daemons that implement the operation.

The daemon applies the `required_env` recipe rules, membership validation for
task holders, and the checks for explicitly enabling an `indexed` capability.
Read `would_enable` from a dry-run import result.

## 0.4.62 alignment

`actor_remove` adds `reply_cleanup` with `closed` and `failed` counts. A system
`chat.reply_request.cancelled` event with `data.reason: "requester_removed"`
identifies the removed requester in `data.actor_id`. A winning removal
cancellation projects `user_request.cancel_reason` in `ledger_statuses` and
`_user_request.cancel_reason` on decorated ledger events. Plain cancellations
and already recorded answers retain their existing fields. Python and Rust
pass the new data through, and TypeScript describes it in the existing Actor
removal and event types. Older daemons may omit `reply_cleanup`. A nonzero
`failed` count means that some cleanup failed after removal was committed.

The daemon adds an optional `task_id` filter to `ledger_search`. Use it through
the SDK's generic `call` with arguments such as
`{"group_id":"g_xxx","task_id":"T001"}`. Task searches exclude inbound copies,
including copies carrying structured task references. A source event carrying
only destination fields remains eligible.

An unbound IPC caller acting as `user` can call `user_reply_requests_summary`
with `{"group_ids":["g_xxx"],"include_chet_breakdown":true}`. The daemon
rejects the breakdown request from an Actor-bound caller and omits the
breakdown when unattended mode is off. If the breakdown itself is unknown,
the outer group's pending count is still usable when the group state is fresh.

All three SDKs have an avatar update helper. TypeScript describes the optional
Actor badge and the message's sender badge snapshot. The daemon owns avatar
permissions and file validation. Compatibility checks can verify this write
only when `ping` advertises it. CCCC 0.4.62 omits the capability, so requiring
the operation in a compatibility check returns a "cannot safely verify"
error. Handle `unknown_op` from a requested avatar change as an unsupported
operation. See the [Daemon IPC standard](CCCC_DAEMON_IPC_V1.md).

## 0.4.61 alignment

The SDK v0.4.61 tag pins the reviewed 0.4.61 core release. `CCCC_SESSION_OWNER_V1.md` is private to the
daemon and its session owners and is not mirrored. Hermes helpers drop the
removed arguments. Python and TypeScript add the shutdown fences and a
`shutdown_preserving_agents` helper with no fallback to `shutdown`; Rust uses
generic calls. Chet `reply.answer` needs a host-supplied origin, so reply helpers
keep `text` required. Other new operations use generic calls and stay outside
the safe probe set. See [migration guidance](SDK_0461_MIGRATION.md).

The [0.4.60](SDK_0460_MIGRATION.md) notes cover Chet answers, exact-read
obligation status and delivery evidence. The [0.4.59](SDK_0459_MIGRATION.md)
notes cover unobservable runtime state, session replacement and Hermes
per-session injection. The released SDK includes these daemon changes.

## 0.4.57 alignment

The IPC and Context Ops mirrors and core pin match the reviewed 0.4.57 release;
the other two mirrored standards are unchanged. Three-language regression tests
cover the existing pass-through of actual external-call results, skipped state
writeback and structured error details, without adding transport changes or
automatic replay. Personal reply templates and the retained ID-only skill read
use generic calls; no specialized wrapper is added. Quick replies use one ordered
`replies` array with a combined limit of 24, including defaults. The migration
guide covers field overrides, removal and restoring or adding one default over
the revision read; no client injects defaults or silently replays a stale save.

The migration guide also distinguishes optional MCP brief edit times and
MCP-only child-task summaries from daemon SDK reads, and explains enabled counts,
due automation timestamps and executable-name parsing. The daemon owns these
semantics. See [migration guidance](SDK_0457_MIGRATION.md).

## 0.4.56 alignment

Capability search returns summaries; registered skill text uses the existing
ID-only `capability_tool_call` read. Python and TypeScript helpers accept member
projection/localization options, explicit global recipe updates with the preview
fingerprint, preparation and capability-scoped tool names. Their two-stage use
helpers keep one caller identity; without a tool name they return the daemon's
enable result rather than the MCP bridge's skill body. Rust uses generic calls
for these operations.

Recommendation notes from the capability library are content supplied by the
daemon, not rewritten upstream text or an SDK permission gate. The daemon owns private
member/Profile credentials, discovery, cache invalidation and recipe updates.
No automatic update, credential fallback or replay is added by the SDK. See [migration guidance](SDK_0456_MIGRATION.md).

## 0.4.55 alignment

Python `coordination_note_add`, TypeScript `coordinationNoteAdd` and its
options type, the obsolete note-list result fields, and the note-writing
example are removed with the daemon feature. Generic `context_sync` still
passes operations through; the retired operation is rejected by the daemon.
Stored old notes are retained in context files. The shared brief remains
available through its existing update helper.

Exact history reads pass through the daemon's conditional rule preamble;
the SDK adds no frequency tracking. Python and TypeScript task helpers accept
a Backlog source; generic calls expose the Backlog operations in all three
languages. The daemon owns file hashes, permissions and delivery retry policy.
See [migration guidance](SDK_0455_MIGRATION.md). The acceptance records below
describe their named historical versions rather than the current candidate.

## Included alignment

- 0.4.54 adds optional nullable TypeScript Actor fields for a saved conversation
  that was not resumed. Reason strings remain open; all three clients preserve
  the daemon's fields. It does not change conversation selection or add resume
  helpers. The mirrors also include 0.4.52 diagnostics and 0.4.53 message-write
  argument/provenance checks. See [migration guidance](SDK_0454_MIGRATION.md).
- 0.4.51 adds TypeScript read types for structured questions and V1/V2 answers;
  writing an answer uses generic `call` in all three languages, with exact notes
  and caller-owned retry keys. See [migration examples](SDK_0451_MIGRATION.md).
  Capability filtering, source URL redaction and DeepSeek settings remain owned
  by the daemon. SDK messaging retains explicit modes; MCP defaults are separate.
- Python, TypeScript and Rust expose manual runs of saved notification rules,
  Group activity and an optional message sender filter. Older daemons silently
  ignore the sender filter. Python and TypeScript no longer expose the removed
  Group memory operations; see [memory migration](SDK_LOCAL_MEMORY_API.md).
- 0.4.41 adds Voice document library read/update/delete helpers in all three
  languages. Empty root ordering and move destinations are preserved; the daemon
  owns validation, permissions, files, archive/restore and deletion tombstones.
- `grok_web_model` uses native Webhook Routines and a remote MCP connector;
  ChatGPT browser login and delivery follow their separate Web-owned path. See
  [0.4.47 migration](SDK_0447_MIGRATION.md). The SDK adds no browser controller,
  Actor credential store or automatic retry.
- Exact message reads and Group Inbox summaries are exposed in all three
  languages; Python/TypeScript Actor creation accepts `model_label`. Five retired
  Voice helpers retain their signatures and fail locally with migration guidance.

- Actor creation omits the retired selectable `runner` field; Runtime determines
  its runner. Python previously sent `runner=pty` even for an ordinary create.

- Current `send` / `request_reply` / `mail` semantics, one audience domain per
  message, non-consuming history and consuming Mail Inbox reads. Published older
  Python/npm versions still sent removed legacy delivery fields; upgrade callers
  to explicit message modes. Replies default to Send and cannot request a reply.
- Qualified Connect catalog, message and file helpers. Remote instance and Group
  IDs plus a caller-owned retry key are explicit. `accepted:true` means durable
  local acceptance, not confirmed remote delivery. Replies use the locally
  received event ID. A remote `#Group` reference never sends a message itself.
- Context version preconditions and terminal render cursors preserve concurrency
  and paginated rendering. Rust retains `context_sync` and provides
  `context_sync_checked` for a precondition and/or dry run.
- Compatibility checks consult exact advertised capabilities and a finite set of
  audited, harmless empty-argument probes. Unadvertised operations without a safe
  probe fail explicitly; they are never called or silently certified. Transport
  failures propagate. `by` identifies a local caller; it is not authentication.
- TypeScript transport fixes from PR #4: bounded stream lines, complete UTF-8
  decoding and absolute request/handshake deadlines. No automatic replay after
  bytes may have been sent. The PR's separate identity/reliability framework is
  outside this adaptation; the daemon owns durable Connect delivery.

## Explicit exclusions and migration

- Retired daemon Presentation browser operations and Voice model installation
  report a local migration error. Use CCCC Web's corresponding surface; the SDK
  does not silently switch to HTTP or acquire a browser controller.
- Direct/account administration, Web-only Files/Git APIs, browser/terminal duplex
  upgrades and provider internals are not mechanically mirrored as typed helpers.
  Supported daemon operations remain accessible through `call` / `call_raw`.
- Rust does not provide a streaming iterator yet. Do not infer feature support
  from equal package versions or from the daemon's implementation label.

## Release gates

1. `check_release_versions.py`: all manifests, lockfiles, core version and release
   tag agree. Runtime compatibility still uses protocol/capabilities, not exact
   daemon-version equality.
2. Supported-release CI checks out the reviewed revision in `spec/core.json` and
   compares all four standards byte for byte. Nightly upstream-main drift is a
   separate maintenance warning and downloadable diff; infrastructure failures
   remain failures. Integrations exercise the pinned core, not a moving branch.
3. Run three-language unit/type/transport gates and build wheel, npm tarball and
   crate. Test installed artifacts against an isolated real daemon, including
   unknown-outcome handling, non-mutating compatibility checks and context conflicts.
4. Record exact evidence after final validation. No hosted CI, Windows/macOS,
   registry publication or production service acceptance is implied by Linux tests.

Rollback is repository-local; SDK maintenance never rewrites the user's CCCC_HOME.

## Local 0.4.54 acceptance — 2026-11-11

- Core pin: `66e26c85ce0871ee5241e4ce01793f0b4a0f0f8c`; the four mirrored
  standards match that revision byte for byte. Python, npm and Rust manifests
  and lockfiles agree with `spec/core.json` on 0.4.54.
- Python 3.12: 89 tests, compile and Ruff checks. Node 24.19.0: 129 tests,
  exported TypeScript type fixtures and package build. Rust 1.88.0 and the
  1.74.0 minimum: 22 tests each; formatting and all-target Clippy pass.
- Built and inspected the wheel/sdist, npm tarball and Rust crate, including
  their metadata and licenses. Installed the wheel and npm tarball in clean
  consumers, checked the installed TypeScript declarations, and built the
  Rust example against the extracted crate with its own target.
- All three installed-artifact smoke programs passed against the same
  SHA-checked CCCC 0.4.54 Linux package, in separate temporary homes with
  paused fixture Groups and no real provider. Each checks the two nullable
  Actor fields and the exact `unknown_arguments` details without adding Mail;
  existing messaging, structured-answer and configuration assertions also pass.
- Tested core binary SHA-256:
  `f617efcae0617c5ac4e1fedfa24c4680e450ad78cf01d5f0a3181c992b70fff6`.
  It came from `cccc-v0.4.54+66e26c85-x86_64-unknown-linux-gnu.tar.gz`, archive
  SHA-256 `b93ab4b50c10e992cb97be4f59214e64c9974032c960efc86975596d46d34015`.
- Final mirror, coordinated-version and diff checks pass. This is local Linux
  acceptance of candidate artifacts, not hosted CI, real-provider recovery,
  Windows/macOS or registry publication.

## Local 0.4.51 acceptance — 2026-11-09

- Core pin: `e81bbfc80e563f4fc2ad27f2b6bf4592e85ea88a`; all four mirrored
  standards match that release byte for byte. Three package manifests and both
  lockfiles agree on 0.4.51.
- Python 3.12: 89 tests, compile and Ruff checks. Node 24.19.0: 129 tests,
  exported TypeScript type fixtures and package build. Rust 1.88.0 and the
  1.74.0 minimum: 22 tests each; formatting and all-target Clippy pass.
- Wheel/sdist, npm tarball and crate built, with license files present. The
  initial Python build without isolation lacked `setuptools.build_meta`;
  rebuilding with the declared isolated build requirements succeeded.
- Fresh wheel/npm consumers and the extracted crate passed against the same
  isolated local CCCC 0.4.51 package (SHA-256
  `94ddab1c8126ab4986793ce2afd545b9f8930d12ae2bdc39a35f9a4b30e180cb`).
  Each language exercised generic V1/V2 answers, exact note/receipt text,
  same-key retries, a changed-note conflict and refusal after request closure.
  The installed npm declarations also passed a separate consumer type check.
- The installed Python package verified skill source privacy in import/dry-run,
  overview, search and state, including an old catalog record kept unchanged on
  disk. Historical search snapshots were excluded; explicitly imported records,
  `sync_state` and the overview's unverified flag remained available.
- All fixture Groups stayed paused. No providers or user services were started.
  Hosted CI, Windows/macOS consumers, real providers and registry publication
  are not covered by these local Linux checks.

## Local 0.4.41 acceptance — 2026-09-28

- Core contract pin: `0d73fceddef5928bd1d2b8faf8d879d9b056c99a`, the maintained
  0.4.41 revision, including fixes after the original release tag. All four
  standards match byte for byte; three manifests and both lockfiles agree.
- Python: 88 tests and compile check. TypeScript: 130 tests, exported API type
  fixtures and build. Rust: 18 tests, all-target formatting/Clippy and Rust
  1.74.0 minimum-version tests. Wheel/sdist, npm tarball and crate build.
- Installed wheel (Python 3.9), npm tarball (Node 24.19.0) and packaged Rust crate
  passed against an isolated native CCCC 0.4.41 daemon. New coverage exercises
  folder creation/renaming/removal, document renaming/moves, mixed root ordering
  and clearing, archive/restore, permanent deletion and rejected restoration.
  Archive retains the actual file; delete removes it. Wire tests preserve empty
  values and daemon errors without replay.
- Safe compatibility probes pass for the three new operations. Existing Python
  and TypeScript Mail/reply, conflict and compatibility checks pass; TypeScript
  also consumes the real event stream. Each language configures two ChatGPT
  Actors and one Grok Bot Actor in a paused Group without starting providers.
- Evidence: `/tmp/cccc-sdk-0441-1ory14nl/` on the validation host. The isolated
  daemon was stopped and its runtime directory removed. No user services or
  provider accounts were used. Hosted CI, native Windows/macOS, real ChatGPT/Grok
  operation and registry publication are not covered by this local acceptance.

## Local acceptance — 2026-09-19

- Python: 85 tests; TypeScript: 128 tests plus exported type fixtures and examples; Rust:
  16 tests and all-target Clippy. Wheel/sdist, npm tarball and crate build.
- Installed artifacts exercised against two isolated CCCC 0.4.40 instances:
  local Actor creation, Mail/read/reply/files, context conflicts, qualified
  catalog, Direct delivery/reply, and repeated retry keys without duplicate
  remote events. File retry succeeds after the original source file is removed.
- The repository CI smoke scripts also pass locally from installed artifacts,
  including the real event stream. Caller cancellation of an idle TypeScript
  stream was reproduced as an error, then corrected; malformed input still fails.
- Four mirrored standards match core byte for byte. Version validation rejects
  mismatched tags and stale lockfiles; actionlint accepts all workflows.
- Evidence directory: `/tmp/cccc-cross-repo-audit-20260919/` on the validation
  host. Hosted CI, native Windows/macOS SDK execution and registry publication
  have not run for this candidate. No user runtime was modified.

## Follow-up delivery audit — 2026-09-19

The wider audit reproduced and repaired four integration gaps beyond the first
alignment pass:

- The documented `tracked_send` compatibility requirement was missing from the
  audited probe set. Its empty arguments are rejected before any mutation by
  core; all three clients and native smoke checks now include it.
- `sendAndWaitForReply` could leave a rejected stream promise unobserved while
  sending, terminating Node before the caller could handle the error. It now
  observes that promise immediately, still propagates the failure, and does not
  read ahead after the matching reply. No automatic resend was introduced.
- The TypeScript send example used retired `external` Runtime semantics and
  returned exit code zero on failure. It now uses a temporary paused Group and
  custom Actor, cleans up in `finally`, and sends/replies without provider work.
  Example types and the native Mail/reply path are covered by existing CI jobs.
  README quick start uses an existing Group/Agent; Profile examples use the
  supported Codex command rather than `codex exec`.
- The declared setuptools floor could not parse the package's SPDX metadata;
  it is now 77.0.3. The release command `(cd ts && npm pack)` was verified to
  package the SDK, unlike `npm --prefix ts pack` from another directory.

Final checks passed: Python 3.9 wheel/sdist build and install with 85 tests;
Node 18.0.0 installed-artifact smoke and independent NodeNext consumer type
checking; Rust 1.74.0 all-target tests and current-toolchain Clippy/package.
All three final artifacts passed two-daemon Direct/message/file/retry checks.
The installed Python Profile flow passed linked-field rejection, explicit
conversion and environment preservation without starting an Actor. SDK
versions, four standards and workflow lint still agree.

Evidence: `/tmp/cccc-ecosystem-review-20260919/` (`artifact-results.json`,
language-floor logs, `sdk-before.log`, `sdk-after.log`, `stream-before.log`,
`profile-smoke.log`). Linux acceptance is complete for this scope; hosted CI,
native Windows/macOS consumers and registry publication remain separate.
