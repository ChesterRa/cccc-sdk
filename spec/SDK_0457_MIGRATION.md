# CCCC 0.4.57 contract alignment

The reviewed core revision is pinned in [core.json](core.json). IPC remains
version 1; this release changes no client transport or production wrapper code.
The Python, npm and Rust packages use the same target release number, rather
than requiring strict daemon version-string matching.

## Actual call results and skipped writeback

A named `capability_tool_call` can return its actual external `result` together
with `state_update_skipped: true` and `state_update_skipped_reason`. The external
call happened, but CCCC did not write its old proof over a capability, recipe,
credential, installation or member configuration that changed while it ran.
Disabling or revoking the capability, or a state read or write failure, can also
skip writeback. Do not automatically replay that call.

Python `capability_tool_call` / `capability_use` and TypeScript
`capabilityToolCall` / `capabilityUse` return the full daemon result, including
these fields. Rust generic `call` does the same. Inspect the outer result before
extracting the nested external `result`; do not infer a current binding from an
earlier enable response.

If the original caller or port binding is no longer valid, the daemon returns
`permission_denied` instead of disclosing the old result. Errors after an
external action may carry `external_action_may_have_occurred: true` and
`automatic_retry: false`. The SDK preserves the error code and `details`, and
does not retry daemon errors. A pre-call `capability_conflict` instead requires
reviewing current state before any new attempt. See the mirrored IPC standard
for each operation's boundary.

The existing ID-only form of `capability_tool_call` is still a read: omit the tool
name and pass `capability_id` through generic `call` to read a skill's full
`capability.capsule_text`, without enabling it. See the
[0.4.56 example](SDK_0456_MIGRATION.md#search-summaries-and-skill-text).
Without a tool name, the Python/TypeScript use helpers still return the enable
response; they are not the MCP bridge's skill-text operation.

## One ordered quick-reply list through generic calls

`quick_reply_templates_get` reads the person's `replies` array;
`quick_reply_templates_set` replaces that complete array over `if_revision`.
Default replies and personal replies share the saved order and one limit of 24.
Keep the revision you read. A stale save returns
`quick_reply_templates_conflict`; reload and let the person review the changes
before saving again.

```python
current = client.call("quick_reply_templates_get", {"by": "user"})
replies = [dict(reply) for reply in current["replies"]]
replies.append({"name": "Next steps", "text": "Please list the next steps.\n"})
saved = client.call("quick_reply_templates_set", {
    "by": "user",
    "if_revision": current["revision"],
    "replies": replies,
})
```

This appends one personal reply and preserves the existing entries and order.
A list that would exceed 24 entries is refused. New personal replies omit `id`,
which the daemon generates.
Existing personal replies carry their `id`, `name` and `text`. Names are trimmed;
text is stored as written, including whitespace. The daemon validates names of
1–40 Unicode code points on one line and text of at most 10,000 code points that is not all
whitespace. A list can interleave personal and default entries.

A default entry has `builtin` set to `proceed`, `why`, `rethink` or `choices`,
and optional `name` and `text` overrides. Each kind appears at most once. An
omitted field follows that field's default in the Web interface language; a
present field is the person's override, never translated. The daemon does not supply translated default
content. Before the first save, the list has the four defaults without overrides;
an explicitly saved empty list stays empty.

To change one default and remove another without changing the remaining order:

```python
current = client.call("quick_reply_templates_get", {"by": "user"})
replies = [dict(reply) for reply in current["replies"]
           if reply.get("builtin") != "why"]
for reply in replies:
    if reply.get("builtin") == "proceed":
        reply["text"] = "Please continue.\n"
saved = client.call("quick_reply_templates_set", {
    "by": "user",
    "if_revision": current["revision"],
    "replies": replies,
})
```

Remove `name` and `text` from one existing default entry to restore it without
moving it. To add a removed default back, append `{ "builtin": "why" }`, for
example, to a freshly read list where that kind is absent, then save it over
that revision. This adds its original content at the end, clears its previous
overrides and leaves the other entries unchanged. A default omitted from a save
is removed from the visible list; its earlier overrides stay stored but are not
returned. Removing a personal reply deletes it.

The entire `replies` field is required. Omitting it, sending `null`, repeating
identities, supplying unknown kinds or fields, mixing `id` with `builtin`, or
sending invalid field types refuses the entire save. `[]` intentionally removes
every reply. Separate `templates` and `builtins` fields are not used by the
release contract. An unchanged list does not advance the revision. A conflict
requires human review, never automatic replay.

Agents cannot read or write these lists. Without `caller_id`, a trusted local
IPC client uses the local user's list; CCCC Web supplies its authenticated
Principal user ID. A remote service must derive that identity on its trusted
side, rather than accepting an arbitrary caller ID from a browser. TypeScript
`client.call` and Rust `client.call` use the same operation names and JSON fields.
No specialized wrapper or client-side default injection is added.

## Other mirrored changes

- `cccc_bootstrap` MCP recovery can include `coordination_brief.updated_at`, sourced from
  the brief's last edit. It is optional and does not prove the contents were
  reviewed. `project_brief_stale` is a manual flag; false is not a freshness proof.
- MCP reads of a parent task summarize its children and include a note to read
  each child by ID. Daemon task reads, used by the SDK, still return their full
  existing shape; do not impose the MCP projection on SDK results.
- `capability_overview.enabled_count` covers query matches before kind, policy,
  source and pagination filters, like `kind_counts`. It is not the visible page's
  row count or proof that an external tool call succeeded.
- A due automation `next_fire_at` may be at or before `server_now`. This is valid
  pending work, not malformed scheduling data; reads do not trigger it.
- An MCP recipe's string command names one executable and is never shell-split.
  Arguments need an argv array. Command candidates and fallbacks follow the
  order and validation documented in the mirrored IPC standard.

On older daemons, handle `unknown_op` for the new template operations. The SDK
does not invent these optional fields, negotiate the new operations or retry
them on failure.
