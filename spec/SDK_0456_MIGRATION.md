# CCCC 0.4.56 capability contract

Daemon IPC remains version 1. Use operation/capability checks when connecting to
older daemons; the SDK does not negotiate these fields or retry failed calls.
The reviewed core revision is recorded in [core.json](core.json) when this
alignment is released.

## Search summaries and skill text

`capability_search` now returns summaries. Do not read `capsule_text` from search
rows. A summary includes the member's `for_you` projection and recommendation
metadata; it does not include full skill text or tool schemas. Only release
recommendations carry CCCC's `avoid_when` notes in search.

Python `capability_search(..., recommended=True)` and TypeScript
`capabilitySearch({ groupId, recommended: true })` browse at most ten release
recommendations for the caller. Blocked or unsupported entries are excluded;
entries that need setup remain with their requirements. Already enabled skills
also remain in the browse results. An optional query narrows the
recommendations. Omitting `recommended` or passing `false` preserves catalog
search, including empty-query enumeration. Browsing does not enable or install
entries.

`capability_overview` keeps presentation details, but only the self-proposed skill
editor receives `capsule_text` there. To read a registered skill by ID through
Daemon IPC, use the existing ID form of `capability_tool_call`:

```python
result = client.call("capability_tool_call", {
    "group_id": group_id,
    "capability_id": "skill:recommended:source-driven-development",
    "by": "user",
})
text = result["capability"]["capsule_text"]
```

This ID-only read does not enable the skill. Enabling and reading are separate
IPC operations. Python `capability_use` and TypeScript `capabilityUse` are
convenience sequences over IPC: without a tool name they return the enable
response. They are not the MCP `cccc_capability_use` bridge, which also returns a
skill's body. Rust can use generic `call` for all these operations.

Skill text is preserved in full, including surrounding whitespace, up to 2 MiB.
Readiness or a successful text check does not mean that tools named by the skill
are installed or that the skill improved a task.

## Member projection and localization

Python `capability_overview` / TypeScript `capabilityOverview` accept Group,
locale, pagination and filter options. `capability_state` / `capabilityState`
also accept a locale. Read `domains` in the returned order.

A member projection separates `availability` (`compatible`, `needs_setup`,
`unsupported`, `unknown`), `enabled` and `blocked`. `enabled_scopes` lists all
active scopes in session, actor, group order. `group_enabled` describes the
Group binding; it does not prove a member can use the capability. A compatible
Bearer member with `activation_pending: true` still needs explicit discovery
with its current identity. Preserve `reason_codes`, `credential_env` and
`credential_source` when presenting setup instructions; none contain a secret.

Verification records distinguish the level checked and its passed/failed
outcome. A successful lower-level observation is not proof of task quality.

## Member Bearer preparation and calls

A supported remote Bearer recipe references one environment key. Its value comes
from the managed member's existing private settings, or its linked Profile.
Do not put tokens in capability records or call arguments. Native sessions,
Web-model members and the user identity have no member-credential route.

Python `capability_enable` and TypeScript `capabilityEnable` accept `prepare`.
Preparation can discover the member-specific tool list. A user enabling a Group
only records the intent; it does not pick a member's token or discover tools.
State/overview reads do not perform network discovery.

When their tool-name option is present, `capability_use` / `capabilityUse` enable
with `prepare=false`, then call with the explicit capability ID and the same
`by`. Both default `by` to `user`; a trusted managed-member integration must
supply the actual member identity consistently. Tool calls accept an optional
capability ID so a real server tool name is scoped to that capability. Otherwise
use an advertised synthetic name. After a daemon cache loss, a direct synthetic
name recovers only when its unchanged suffix and hash identify one enabled,
unblocked Bearer capability. Names whose punctuation was lost require explicit
preparation or an explicit capability ID; lookup does not probe other endpoints.

The external tool's `arguments` are forwarded unchanged; Group/member routing
belongs in the outer envelope. Structured external tool-call results for release
recommendations carry CCCC's English `avoid_when`, `gotchas` and
`requirements_summary` alongside the unchanged upstream `result`. The MCP
bridge also delivers these notes with skill text and preparation. Notes are
content guidance, not permission checks or rewritten upstream text.

## Explicit global recipe updates

Python `capability_update` and TypeScript `capabilityUpdate` require the
`expected_recipe_fingerprint` / `expectedRecipeFingerprint` read during the
user's preview. Invoke them only after the user confirms the global scope. An
update may affect bindings in several Groups; `enabled_group_count` counts
Groups with any active binding, not just Group-wide bindings.

A recipe conflict requires another preview. `state=ready` reports an installed
candidate, `state=configured` reports a Bearer recipe switch whose members must
verify on their next explicit use, and `state=unchanged` reports no replacement.
Do not treat `configured` as a successful authenticated call. Failed preparation
leaves the previous installation active. The SDK adds no automatic update,
credential fallback or tool-call replay.
