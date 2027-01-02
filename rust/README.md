# CCCC Rust SDK

Official blocking Rust client for the native CCCC Daemon IPC v1. SDK language
does not constrain application architecture; Python and TypeScript clients use
the same daemon contract.

This version targets CCCC 0.4.98.

For a step the user needs to take, send the instructions to `["user"]` with
`message_mode` set to `send`. In a `task.create` or `task.update` operation
in `context_sync`, set `waiting_on` to `user` and `user_instructions` to
the message IDs for that open task.
Use message IDs from the same Group, in the order the user should read them.
Omit the list on an edit to keep it, or pass `[]` to clear it.

An unbound user client can call `user_reply_requests_summary` with
`{"by":"user","group_ids":["g_xxx"],"include_user_tasks":true}`.
When a Group's `user_tasks.state` is `fresh`, its `items` list contains
the ready steps. Check each step's current `reply_target` before replying.
If it is null or absent, do not guess a recipient.

When replacing the Group's constraints via `context_sync`, put the
`coordination.constraints_rev` from `context_get` in the
`coordination.brief.update` operation as `constraints_rev`. Omitting it
can overwrite intervening edits. The same snapshot pairs each entry of
`coordination.constraint_meta` with the rule at that index in
`coordination.brief.constraints`. A local member can use `call` with
`send_files`, `message_mode: "request_reply"`, `to: ["user"]` and a
`question` to ask about an attachment.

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
`headless_control`. Include `"by": "user"`, `group_id`, `actor_id`, the matching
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
For background delivery, use the generic `actor_add` call with
`"runtime": "grok"` and `"runtime_mode": "acp"`. For linked members,
include the mode on every Profile update to keep ACP mode.

A reply to a departed member's ID can fail with `invalid_recipient`.
Choose a current recipient by ID before trying again. A message with
`data.origin` set to `voice_relay` carries a transcript from a voice call.
Only the voice host can supply this field.

Use generic `call` with `host_status`
to read the daemon host snapshot. DeepSeek and Web Model members report
working states from CCCC's turn records, and Copilot, Kimi Code, Kiro, Droid
and Grok Build members can report sign-in pauses.

In 0.4.68, the daemon can report `antigravity_login_required` when an
Antigravity ACP member needs to sign in.

In 0.4.67, use generic `call` for answers with existing Group attachments,
paired device session switches, and reading device recovery status.

`context_sync` can
return `task_revisions` for a committed write. To guard a subsequent
update, pass the revision as `if_task_rev` in its `task.update` operation
in `context_sync`.

The result of `send` through generic `call` can include
`native_session_ended` in `send_recipient_advisories`.

Use generic `call` for `group_set_foreman`, for `ledger_search` with
`kind: "messages"` or `has_attachments: true`, and for `im_config` and `im_set`.
The client also provides `actor_avatar_update` and passes through reply cleanup
details.

New 0.4.58-0.4.61
operations, including `shutdown_preserving_agents` (never fall back to
`shutdown` on `unknown_op` or `unsupported_platform`), use generic `call`. See
the [0.4.61 migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0461_MIGRATION.md).

For runtime state and session replacement, see the
[0.4.59 daemon changes](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0459_MIGRATION.md).
For Chet answers, exact-read status and delivery evidence, see the
[0.4.60 daemon changes](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0460_MIGRATION.md).

External-call results keep `state_update_skipped` and its reason, and daemon
errors keep their uncertainty details. These do not request automatic replay.
The new personal reply-template operations, including changes to built-in
replies, use generic `call`, with revision-checked writes. See the
[0.4.57 migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0457_MIGRATION.md).

Structured answers use `client.call("reply_request_answer", args)` with JSON
values, including V2 option-plus-note answers. See the
[three-language examples](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0451_MIGRATION.md).

Capability search returns summaries. Use generic `call` for ID-only skill text
reads, managed-member Bearer preparation and explicit global recipe updates.
The daemon owns credentials, execution and update policy; the SDK adds no
automatic update or retry. See the
[0.4.56 migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0456_MIGRATION.md)
and the [earlier migration](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0455_MIGRATION.md).

## Install

```toml
[dependencies]
cccc-sdk = "0.4.98"
```

## Quick start

```rust
use cccc_sdk::{CCCCClient, CompatibilityRequirements, MessageMode, ReplyMessageMode};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = CCCCClient::discover()?;
    let requirements = CompatibilityRequirements {
        minimum_ipc_version: 1,
        operations: vec!["groups", "send", "reply", "context_get"],
        ..Default::default()
    };
    let daemon = client.assert_compatible(&requirements)?;
    println!("connected to CCCC {}", daemon.version);

    let groups = client.groups()?;
    println!("{groups:#?}");
    client.send("g_xxx", "FYI", MessageMode::Send, "user")?;
    client.reply_with_mode(
        "g_xxx",
        "e_request",
        "quiet follow-up",
        ReplyMessageMode::Mail,
        "peer-1",
    )?;
    Ok(())
}
```

The client discovers `${CCCC_HOME}/daemon/ccccd.addr.json`, supports Unix
sockets and TCP, and falls back to `${CCCC_HOME}/daemon/ccccd.sock` on Unix.

Update an avatar with the same client. The daemon validates the initials,
color and permissions. A user's image path must be absolute on the daemon's
computer. The daemon resolves a member's relative path against that member's
workspace and confines the image to that workspace.

```rust
use cccc_sdk::ActorAvatarUpdateOptions;
use serde_json::json;

let updated = client.actor_avatar_update(
    "g_xxx",
    "peer-1",
    &ActorAvatarUpdateOptions::Badge {
        initials: Some("AB"),
        color: Some("teal"),
    },
    None,
)?;
println!("{:?}", updated["actor"]["avatar_badge"]);

let args = serde_json::from_value(json!({"group_id": "g_xxx", "task_id": "T001"}))?;
let matches = client.call("ledger_search", args)?;
```

Common helpers include `ping`, `groups`, `group_show`, `send`, `reply`,
`inbox_peek`, `inbox_read`, `message_history`, `message_deliver`, `reply_request_cancel`,
`context_get`, `context_get_with_detail`, `context_sync`, cursor-based terminal
reads, and read-only ChatGPT browser turn recovery. Use `call`
for every other non-streaming operation:

```rust
use cccc_sdk::CCCCClient;
use serde_json::{json, Map};

let client = CCCCClient::discover()?;
let args: Map<String, _> = [("group_id".into(), json!("g_xxx"))]
    .into_iter()
    .collect();
let preamble = client.call("group_preamble_get", args)?;
# Ok::<(), Box<dyn std::error::Error>>(())
```

`message_history_with_options` supports a sender filter with CCCC 0.4.50 or
later; older daemons silently ignore it. `group_activity` reports review leads,
not member value; scheduled notices do not prove delivery or a model turn.

`group_automation_run_now("g_xxx", "standup", "user", Some(7))` runs a saved
notification rule once without changing its schedule or run limit. It creates
real notifications and may wake members and use model credits. The returned
Actor IDs identify notices written to the ledger, not confirmed deliveries;
an interrupted response can leave the outcome unknown and must not be silently
retried.

Terminal helpers return typed cursor payloads. `term_resize` uses the standard
operation name and falls back to the compatibility
`terminal_resize` alias only after `unknown_op`; the legacy success payload is
normalized to the standard typed result:

```rust
use cccc_sdk::{CCCCClient, TerminalSnapshotOptions};

let client = CCCCClient::discover()?;
let snapshot = client.terminal_snapshot(
    "g_xxx",
    "web-model",
    &TerminalSnapshotOptions {
        limit_bytes: Some(512_000),
        by: Some("user".into()),
    },
)?;
println!("cursor={}", snapshot.end_cursor);
# Ok::<(), Box<dyn std::error::Error>>(())
```

Clients created by `discover` / `discover_in` re-read `ccccd.addr.json` after
a connection-establishment failure. Once request exchange begins, failures are
reported as `Error::OutcomeUnknown` and are never replayed automatically.
Clients created with `new(endpoint)` keep that explicit endpoint.

`assert_compatible` probes requested operation names and rejects an advertised
capability whose actual operation returns `unknown_op`.

Streaming upgrade operations such as `events_stream` and `term_attach` are not
exposed as iterators in this SDK. `assert_compatible` uses advertised capabilities
for unsafe duplex operations and rejects unverified requirements; a reusable stream API will be added only with stable ownership,
close, and backpressure semantics.

## Voice library and Web Models

Use `assistant_voice_document_library`, `assistant_voice_document_library_update`
and `assistant_voice_document_delete` for the stored Voice library. Updates take
`VoiceDocumentLibraryAction` and return `VoiceDocumentLibrary`; folder removal
retains documents, and renaming never moves files. An empty `ReorderRoot` list
clears ordering; an empty `Move.folder_id` means root. Deletion permanently
removes the Markdown file; archive/restore retains it.

Create/update Actors through generic IPC calls with `runtime="grok_web_model"`
for Grok Bot or `runtime="web_model"` for ChatGPT. CCCC Web configures the Grok
Bot URL, native Webhook Routine credentials and remote MCP connector; Grok does
not use CCCC-managed browser delivery. `grok` is the separate CLI runtime.
See the [migration guide](https://github.com/ChesterRa/cccc-sdk/blob/main/spec/SDK_0447_MIGRATION.md).
