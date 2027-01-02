# CCCC TypeScript SDK

TypeScript/Node.js client for the CCCC daemon (IPC v1).

This version targets CCCC 0.4.98.

For a step the user needs to take, send the instructions to `["user"]` with
`mode: "send"`. On an open task, use `taskCreate` or `taskUpdate` with
`waitingOn: "user"` and `userInstructions: [eventId]`.
Use message IDs from the same Group, in the order the user should read them.
Omit the list on an edit to keep it, or pass `[]` to clear it.

An unbound user client can call `user_reply_requests_summary` with
`{"by":"user","group_ids":["g_xxx"],"include_user_tasks":true}`.
When a Group's `user_tasks.state` is `fresh`, its `items` list contains
the ready steps. Check each step's current `reply_target` before replying.
If it is null or absent, do not guess a recipient.

To replace the Group's constraints, read `coordination` with `contextGet`.
Pass its `constraints_rev` (including zero) as `constraintsRev` to
`coordinationBriefUpdate` with the edited list. Omitting the revision can overwrite
someone else's edits. On `version_conflict`, reread the list before reconciling
changes. Each `constraint_meta` entry describes the rule at the same index in
`brief.constraints` in that snapshot.

To ask about a file, a local member can call `sendFiles` with
`mode` set to `request_reply`, `to` set to `["user"]`, and a `question`
such as `{"v": 1, "prompt": "Which sections need changes?"}`. The daemon
assigns option IDs when you supply choices.

Check `failed_actors` on a successful `group_start` result. Each entry names
an `actor_id` and a `reason`. A missing list means no such failures were
reported. Replies can omit `quote_text` when the parent is not visible to
everyone involved. Use `reply_to` to identify the parent.

When `tracked_send` creates a task, read `context_result.task` instead of
searching `context_result.context.tasks`. The daemon no longer includes
the Group snapshot. Use `task_list` for other tasks.

To read a task and its direct parent together, use `call` with `task_list`,
`group_id`, `task_id` and `include_parent` set to true. A root task returns
`parent: null`. A missing `parent` field means the result does not say.

To continue a thread you started in another local Group, use `call` with
`send_cross_group`. Set `reply_to` to the source event ID in your Group.
Use a new `client_id` for each message. If you retry, keep that same key,
sender, destination and message.

Check a new `tracked_send` result for `send_recipient_advisories` and
`send_advisory`. The daemon omits them on replay. A recorded message
can still be waiting for delivery.

For an ACP permission with `choices`, show the list in its original order.
Read `state.permissions` and `state.generation` from `headless_control_state`
when a session exists. After the user picks an option, use `call` with
`headless_control`. Include `by: 'user'`, `group_id`, `actor_id`, the matching
`request_id` and the exact `generation` from that state.
For the second option, include these fields in the same argument object:

```json
{"action":"interaction","response":{"choice_index":1}}
```

The index starts at zero. A yes/no reply to this kind of question can
return `io_error` and leave it pending. Read `headless_control_state` again
before answering. A finished tool call may have closed the request.

Use the exact member ID for `actor_notes_set`. A line starting with `##`
followed by whitespace starts a new section and causes `invalid_args`.
The old text stays intact. Use `###` for a heading within a note.

Grok Build members use a terminal by default.
For background delivery, pass `runtime: 'grok', runtimeMode: 'acp'`
to `actorAdd` or set those fields on the Profile in `actorProfileUpsert`.
Include the mode on every Profile update to keep ACP mode. The daemon
derives the runner. The Actor list can report a different
`effective_runtime_mode` while the previous session is still running.

A reply to a departed member's ID can fail with `invalid_recipient`.
Choose a current recipient by ID before trying again. A message with
`data.origin` set to `voice_relay` carries a transcript from a voice call.
Only the voice host can supply this field.

Use generic `call()` with `host_status`
to read the daemon host snapshot. DeepSeek and Web Model members report
working states from CCCC's turn records, and Copilot, Kimi Code, Kiro, Droid
and Grok Build members can report sign-in pauses.

`ActorInfo` includes optional fields for saved session status, resume
eligibility, the last resume error and a settings refusal. For runtimes
that report a turn ID in `effective_active_task_id`, use `taskList` to
look up coordination tasks separately. To check whether a member needs
a manual start, use the generic call
`client.call('actor_list', { group_id: groupId, include_manual_start: true })`.
Only a confirmed requirement adds `runtime_manual_start_required: true`.

In 0.4.68, the daemon can report `antigravity_login_required` when an
Antigravity ACP member needs to sign in.

In 0.4.67, use generic `call()` for answering with existing Group
attachments, switching a member to a paired device session, and reading
device recovery status.

In 0.4.66, `contextSync()` can return `task_revisions` for a committed
write. To guard a subsequent update, pass the revision as `if_task_rev`
in its `task.update` operation in `contextSync()`.

In 0.4.65, the result of calling `send` through `call()` can include
`native_session_ended` in `send_recipient_advisories`.

In 0.4.64, `ActorInfo` describes the optional terminal program report from the
current PTY. Use generic calls for attachment-only event reads and IM
configuration.

In 0.4.63, `ActorInfo` describes runtime retirement and startup wait fields.
Use generic calls for `group_set_foreman` and `ledger_search` with
`kind: 'messages'`.

In 0.4.62, use `actorAvatarUpdate` to set or reset a member avatar.
Removal results include the daemon's reply cleanup counts, and
`ledger_search` accepts `task_id` through the generic IPC call.

In 0.4.61, the Hermes helpers send only current arguments because CCCC injects
MCP per session, `shutdown` accepts optional PID/request fences, and
`shutdownPreservingAgents` never falls back to `shutdown`. New operations use generic calls;
see the [0.4.61 migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0461_MIGRATION.md).

For runtime state and session replacement, see the
[0.4.59 daemon changes](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0459_MIGRATION.md).
For Chet answers, exact-read status and delivery evidence, see the
[0.4.60 daemon changes](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0460_MIGRATION.md).

In 0.4.57, staged external-call results and structured error details still pass
through unchanged, now covered by regression tests. The personal reply-template
operations use one ordered list of personal and default replies through generic calls.
A skipped state write is not a reason to replay a
call. Use generic calls for ID-only skill reads too; see the [0.4.57 migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0457_MIGRATION.md).

The 0.4.56 capability alignment covers search summaries and member availability,
and adds explicit recipe updates and managed-member Bearer preparation options.
Read skill text by ID rather than from search results. Without a tool name, the
SDK use helper returns the daemon's enable response, not the MCP bridge's skill
body. See the
[0.4.56 migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0456_MIGRATION.md).
Earlier upgrades also need the
[0.4.55 migration](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0455_MIGRATION.md).
The SDK adds no automatic update or retry.

## Relationship to CCCC core

- CCCC core repository: https://github.com/ChesterRa/cccc
- `cccc` core provides one native Rust daemon/web/CLI product and owns runtime state.
- `cccc-sdk` provides Node.js client APIs that call the daemon over IPC.

## Installation

```bash
npm install cccc-sdk
```

Compatibility is determined by Daemon IPC v1 contracts and operation probing,
not by strict package-version matching. The current message contract is an
intentional atomic cut: upgrade SDK and daemon together.

`ReplyQuestionV1`, `ReplyAnswerV1`, `ReplyAnswerV2` and `ReplyAnswer` describe
stored message fields. Structured answers use `client.call('reply_request_answer', args)`;
see the [examples and validation rules](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0451_MIGRATION.md).

## Quick start

```typescript
import { CCCCClient } from 'cccc-sdk';

async function main() {
  const client = await CCCCClient.create();

  await client.assertCompatible({
    requireIpcV: 1,
    requireOps: ['groups', 'send', 'reply', 'tracked_send', 'context_sync'],
  });

  // Use an existing Group and an Agent ID from that Group.
  const groupId = 'g_your_group_id';

  await client.send({
    groupId,
    text: 'Please check this and reply.',
    mode: 'request_reply',
    to: ['peer-1'],
  });
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
```

## Message semantics

- `mode`: `'mail' | 'send' | 'request_reply'` (required for new messages)
- `insight`: optional visible, provisional sender perspective for independent recipient judgment
- `suggestedUserMessage`: optional proposed next human message; stored visibly and never auto-sent

Supported in:
- `send(options)`
- `sendCrossGroup(options)`

`mail` stores without an immediate runtime prompt, `send` performs a
best-effort immediate Push, and `request_reply` adds a concrete reply request.
`reply(options)` defaults to Send and accepts `mode: 'mail'` for an agent-only,
non-urgent reply; both modes fulfill the original reply request. The visible
message emitted by `trackedSend(options)` remains Send. Generic ACK operations no longer exist; consume Inbox contents
with `inboxRead(options)`. Inbox contains only Mail; inspect past direct or Mail
traffic without changing the Mail cursor through `messageHistory(options)`.
The optional `sender` filter requires CCCC 0.4.50 or later; older daemons
silently ignore it. `groupActivity` reports review leads, not member value;
scheduled notices do not prove delivery or a model turn.

`suggestedUserMessage` is supported by `send(options)` and `reply(options)`.

`contextGet(groupId, detail)` accepts `overview`, `summary`, or `full`.
`taskList(options)` supports exact batches, filters, atomic status pages, and
pagination. `groupSpaceSync(options)` is a read-only legacy-status call; use
explicit ingest/source operations for mutations.

## Workflow helpers

Current CCCC workflow contracts are exposed as focused wrappers over daemon IPC:

```typescript
await client.trackedSend({
  groupId,
  title: 'Update SDK',
  text: 'Please handle the compatibility update.',
  insight: 'The compatibility plan may preserve an obsolete boundary.',
  outcome: 'Tests and live compat pass',
  assignee: 'peer-impl',
});

await client.coordinationBriefUpdate({
  groupId,
  objective: 'Ship SDK updates',
  currentFocus: 'context v3 compatibility',
});

await client.taskMove({ groupId, taskId: 't_xxx', status: 'done' });
await client.agentStateUpdate({ groupId, actorId: 'peer-impl', focus: 'testing' });
await client.capabilitySearch({ groupId, query: 'docs' });
```

`taskUpdate({ groupId, taskId, status: 'done' })` moves the task.
SDK 0.4.74 could report success while leaving the status unchanged.
Omit `status` when editing notes alone. Copying a status from an old
snapshot can reopen or archive the task.

For edits and a status change together, `taskUpdate` sends `task.update`
then `task.move` in one `contextSync` request. If the move is rejected,
the edits are not applied either. After an I/O error, reload the task
before deciding what to retry. With only a status, it sends just `task.move`.

## Automation semantics

`groupAutomationManage` is action-list based (canonical daemon shape):

```typescript
await client.groupAutomationManage({
  groupId,
  actions: [
    {
      type: 'create_rule',
      rule: {
        id: 'standup',
        enabled: true,
        scope: 'group',
        to: ['@foreman'],
        trigger: { kind: 'interval', every_seconds: 900 },
        action: { kind: 'notify', snippet_ref: 'standup' },
      },
    },
  ],
});
```

Run a saved notification rule once without changing its schedule or run limit:

```typescript
await client.groupAutomationRunNow({ groupId, ruleId: 'standup', expectedVersion: 7 });
```

This creates real notifications and may wake members and use model credits.
The returned Actor IDs identify notices written to the ledger, not confirmed
deliveries. If the response is lost, the outcome may be unknown; do not
silently retry.

## Actor Profiles (global reusable runtime presets)

```typescript
const client = await CCCCClient.create();

const upsert = await client.actorProfileUpsert({
  profile: {
    name: 'Codex',
    runtime: 'codex',
    command: ['codex'],
    submit: 'enter',
    capabilityDefaults: {
      autoloadCapabilities: ['pack:space'],
      defaultScope: 'actor',
    },
  },
});

const profile = upsert.profile as { id?: string } | undefined;
const profileId = String(profile?.id ?? '');

await client.actorAdd({
  groupId,
  actorId: 'reviewer',
  profileId,
});

await client.actorProfileSecretUpdate({
  profileId,
  set: { OPENAI_API_KEY: '...' },
});
```

## Current high-value surfaces

```typescript
const client = await CCCCClient.create();

const caps = await client.capabilityState({
  groupId,
  actorId: 'foreman',
});

const policy = await client.capabilityAllowlistGet();
const preview = await client.capabilityAllowlistValidate({
  mode: 'patch',
  patch: { defaults: { source_level: { skillsmp_remote: 'indexed' } } },
});

const space = await client.groupSpaceStatus({
  groupId,
});

await client.coordinationBriefUpdate({
  groupId,
  by: 'user',
  currentFocus: 'Review the release candidate',
});
```

If you need a daemon op that does not have a dedicated helper yet, you can always fall back to `call()` / `callRaw()`.

## Current native-daemon compatibility surface

```typescript
// Capture the bounded ANSI screen and exact raw cursor boundary.
const snapshot = await client.terminalSnapshot({
  groupId,
  actorId: 'web-model',
  limitBytes: 512_000,
});

// Inspect an already handed-off ChatGPT browser turn without moving the actor cursor.
const recovered = await client.webModelRuntimeRecoverTurn({
  groupId,
  actorId: 'web-model',
  eventIds: ['e_xxx'],
});
```

`termResize()` sends the standard `term_resize` operation. For older compatible
daemon builds that expose `terminal_resize`, the SDK falls back only
after receiving a structured `unknown_op`; transport failures are never
replayed, and the legacy result is normalized to the standard shape.
Auto-discovered clients re-read `ccccd.addr.json` when connection
establishment fails before any request bytes are sent. Explicit endpoints are
never replaced.

`capabilitySourceDelete()` is deliberately source-scoped: the
current daemon does not implement instance-scoped deletion and callers should
not assume otherwise.

## CCCC 0.4.33 compatibility delta

```typescript
// Deliberately rotate provider session metadata for Claude, Codex and Grok.
await client.actorNewSession(groupId, 'reviewer');

// Page through retained PTY output by cursor.
const page = await client.terminalHistory({
  groupId,
  actorId: 'reviewer',
  limitBytes: 64_000,
});

// Large group copies use a daemon-local package path instead of base64 IPC.
const exported = await client.groupCopyExportFile({ groupId });
const packagePath = String(exported.package_path);
const preview = await client.groupCopyPreviewImport({ packagePath });
const copied = await client.groupCopyImport({ packagePath });

// Manage the startup body delivered to the next fresh provider session.
await client.groupPreambleSet({
  groupId,
  content: 'This initialization is not a task. Wait for the targeted mission.\n',
});
const preamble = await client.groupPreambleGet({ groupId });
await client.groupPreambleReset({ groupId, confirm: 'preamble' });

// Upload active-scope files and append one message with daemon-owned attachments.
await client.sendFiles({
  groupId,
  paths: ['reference.png', 'candidate.png'],
  text: 'Inspect these files',
  to: ['reviewer'],
});

// Current terminal operations.
const recent = await client.terminalSince({ groupId, actorId: 'reviewer', after: 0 });
await client.termResize({ groupId, actorId: 'reviewer', cols: 120, rows: 40 });
```

A changed preamble applies on its next delivery; it is not reinjected into a
session that already received one. `groupReset` creates a new group id and
does not carry the override forward. If the preamble establishes a standby
boundary, wait until the actor returns to `waiting` or `idle` before sending
the authoritative mission. `sendFiles` accepts only regular files beneath
the group's active scope and validates every path before appending the message.

`events_stream` compatibility is verified by probing the operation itself;
the SDK does not rely only on the daemon's advertised capability flag.

`groupReset` is destructive: it creates a clean replacement and removes the
old group after copying selected configuration. `confirmGroupId` must equal
`groupId`:

```typescript
await client.groupReset({ groupId, confirmGroupId: groupId });
```

## CCCC 0.4.18 surface — Hermes runtime and Voice Secretary lease

```typescript
// Hermes runtime setup diagnostics and MCP preparation
const status = await client.runtimeHermesStatus();
await client.runtimeHermesPrepare({ cwd: '.' }); // removes a legacy cccc entry
await client.runtimeHermesMcpTest();

// Cross-tab Voice Secretary recording guard
const lease = await client.assistantVoiceRecordingLease({
  groupId,
  action: 'acquire',
  ownerId: 'browser-tab-1',
  ttlSeconds: 30,
});
```

## CCCC 0.4.17 surface — new op families

```typescript
const client = await CCCCClient.create();

// A task can be created even if sending its message fails.
// On partial_failure, retry with the same idempotency key to reuse the task.
const tracked = await client.trackedSend({
  groupId,
  title: 'Fix login race',
  text: 'Please pick this up — see issue link',
  insight: 'The proposed fix may target the symptom rather than the ownership boundary.',
  to: ['alice'],
  idempotencyKey: 'fix-login-race-1',
  refs: [{ kind: 'url', url: 'https://example.com/issue/42' }],
});

// Per-task drill-down
const task = await client.taskList({ groupId, taskId: String(tracked.task_id) });

// Structured refs on chat
await client.send({
  groupId,
  text: 'Looking at the demo deck',
  insight: 'The deck may make the current option set look more settled than it is.',
  refs: [{ kind: 'presentation_ref', slot_id: 'slot-1' }],
});

// Presentation workspace (slot-based viewer)
await client.presentationPublish({
  groupId,
  slot: 'slot-1',
  title: 'Plan',
  cardType: 'markdown',
  content: '# Sprint plan\n- ...',
});

// Read instance-wide Voice Secretary settings
const voiceSettings = await client.call('voice_secretary_settings_get', {});

// Copy a group for migration / backup
const pkg = await client.groupCopyExport({ groupId });
const newGroup = await client.groupCopyImport({ packageB64: String(pkg.package_b64) });

// Headless runtime control
await client.headlessSetStatus({ groupId, actorId: 'reviewer', status: 'working' });

// Capability Center extensions
await client.capabilityInstallTarget({
  groupId,
  target: 'github:owner/repo',
  actorId: 'reviewer',
  scope: 'session',
  ttlSeconds: 600,
});

// Operator-side: terminal tail, ledger snapshot, branding/observability
await client.terminalTail({ groupId, actorId: 'reviewer', maxChars: 4000 });
await client.ledgerSnapshot({ groupId, reason: 'manual' });
await client.brandingUpdate({ patch: { product_name: 'My CCCC' } });
```

Use `call()` for intentionally low-level or newly added non-streaming ops that
do not yet have a dedicated helper. Duplex browser/VNC/PTY attach operations
remain outside this request/response client and require a separate streaming
transport contract. See `spec/ADAPTATION_PLAN.md` for the exact boundary.

## Events stream

```typescript
for await (const item of client.eventsStream({ groupId })) {
  if (item.t === 'event') {
    console.log(item.event.kind, item.event.id);
  }
}
```

## Build and checks

```bash
npm ci
npm run typecheck
npm run build
```

## Requirements

- Node.js 18+
- Running CCCC daemon

## License

Apache-2.0

## CCCC compatibility

All three SDK package versions target CCCC 0.4.98. `spec/core.json` pins the
reviewed core revision. See the
[0.4.47 migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0447_MIGRATION.md)
for exact message reads, Inbox summaries, removed Voice operations and daemon
version limitations. Matching version numbers do not replace capability checks.
For removed Group memory helpers, see the
[memory migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_LOCAL_MEMORY_API.md).
If you upgrade directly from 0.4.47, `capabilitySearch` also drops the filters
the daemon ignored and requires `groupId`; see
[Upgrading directly from 0.4.47](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0451_MIGRATION.md#upgrading-directly-from-0447).

Qualified Connect sends require a stable caller-owned retry key:

```ts
await client.connectSend({ groupId: 'local', instanceId: 'remote-instance', targetGroupId: 'remote-group',
  clientId: 'retained-caller-key', text: 'Please review', mode: 'mail' });
```

Use `connect_catalog` / `connectCatalog` to read authorized cached peers and
`connect_send_files` / `connectSendFiles` to send files from the daemon's project
scope. Accepted means queued locally, not confirmed delivery. Keep the same key
and body after an uncertain result; the SDK never automatically replays a send.
Connect replies use the local received event ID with the ordinary reply helper.

`context_sync(if_version=...)` / `contextSync({ ifVersion })` rejects stale
updates with `version_conflict`. Reload before deciding whether to reapply.
Terminal history accepts `render_before` / `renderBefore` alongside `before`.

Compatibility requirements that lack an advertised capability and an audited
safe probe now fail instead of being executed or silently skipped. Retired
Presentation browser and Voice model-install helpers fail locally with migration
guidance; their interactive replacement belongs to CCCC Web, not daemon IPC.

## Voice library and Web Models

Use `assistantVoiceDocumentLibrary`, `assistantVoiceDocumentLibraryUpdate` and
`assistantVoiceDocumentDelete` for the stored Voice document library.
`VoiceDocumentLibraryUpdateOptions` and `VoiceDocumentLibraryResult` are exported.
Updates organize folders/documents and restore archives; delete permanently
removes the Markdown file. Empty `rootOrder: []` clears ordering and
`folderId: ''` moves a document to root. The daemon enforces all permissions.

`actorAdd({ runtime: 'grok_web_model', ... })` configures a Grok Bot Actor; `grok`
is the separate CLI runtime. CCCC Web sets up its Bot URL, native Webhook
Routine credentials and remote MCP connector. Grok delivery uses no CCCC-managed
browser login. ChatGPT `web_model` uses its separate browser path.
