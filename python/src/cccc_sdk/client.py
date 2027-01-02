from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Iterable, List, Literal, Optional, Set

from .client_0430_ops import CCCC0430OpsMixin
from .client_0434_ops import CCCC0434OpsMixin
from .client_chat_ops import ChatOpsMixin
from .client_connect_ops import ConnectOpsMixin
from .client_group_space_ops import GroupSpaceOpsMixin
from .client_group_space_provider_ops import GroupSpaceProviderOpsMixin
from .errors import (
    DaemonAPIError,
    DaemonConnectionError,
    IncompatibleDaemonError,
    OutcomeUnknownError,
)
from .transport import (
    MAX_DAEMON_LINE_BYTES,
    DaemonEndpoint,
    call_daemon,
    discover_endpoint,
    open_events_stream,
)


def _compact(args: Dict[str, Any]) -> Dict[str, Any]:
    return {k: v for k, v in args.items() if v is not None}


class CCCCClient(
    CCCC0434OpsMixin,
    CCCC0430OpsMixin,
    ChatOpsMixin,
    ConnectOpsMixin,
    GroupSpaceOpsMixin,
    GroupSpaceProviderOpsMixin,
):
    """A minimal client for the CCCC daemon IPC v1."""

    def __init__(
        self,
        *,
        cccc_home: Optional[str] = None,
        endpoint: Optional[DaemonEndpoint] = None,
        timeout_s: float = 30.0,
    ) -> None:
        self._timeout_s = float(timeout_s)
        self._home = Path(cccc_home).expanduser() if cccc_home else None
        self._endpoint_explicit = endpoint is not None
        self._endpoint = endpoint or discover_endpoint(self._home)

    @property
    def endpoint(self) -> DaemonEndpoint:
        return self._endpoint

    def call_raw(self, op: str, args: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        req = {"v": 1, "op": str(op), "args": dict(args or {})}
        try:
            resp = call_daemon(endpoint=self._endpoint, request=req, timeout_s=self._timeout_s)
        except DaemonConnectionError:
            if self._endpoint_explicit:
                raise
            # Discovery is retried only when the connection failed before the
            # request was written. Never replay a request after exchange began.
            self._endpoint = discover_endpoint(self._home)
            resp = call_daemon(endpoint=self._endpoint, request=req, timeout_s=self._timeout_s)
        if not isinstance(resp, dict):
            raise IncompatibleDaemonError("daemon response must be a JSON object")
        response_v = resp.get("v")
        if response_v is not None and response_v != 1:
            raise IncompatibleDaemonError(f"daemon response uses unsupported IPC version: {response_v}")
        if bool(resp.get("ok")):
            return resp
        err = resp.get("error") if isinstance(resp.get("error"), dict) else {}
        raise DaemonAPIError(
            code=str(err.get("code") or "error"),
            message=str(err.get("message") or "daemon error"),
            details=dict(err.get("details") or {}) if isinstance(err.get("details"), dict) else {},
            raw=resp if isinstance(resp, dict) else None,
        )

    def call(self, op: str, args: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Call an IPC op and return only the `result` payload."""
        resp = self.call_raw(op, args)
        out = resp.get("result")
        return dict(out) if isinstance(out, dict) else {}

    def assert_compatible(
        self,
        *,
        require_ipc_v: int = 1,
        require_capabilities: Optional[Dict[str, bool]] = None,
        require_ops: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Fail fast with a clear error if the connected daemon is incompatible.

        This intentionally prefers **capability / op probing** over strict version
        matching, so it remains usable across RC iterations.
        """
        ping_env = self.call_raw("ping", {})
        ping = ping_env.get("result") if isinstance(ping_env, dict) else None
        ping = dict(ping) if isinstance(ping, dict) else {}

        try:
            ipc_v = int(ping.get("ipc_v") or 0)
        except Exception:
            ipc_v = 0
        if ipc_v < int(require_ipc_v):
            raise IncompatibleDaemonError(
                f"daemon ipc_v={ipc_v} is incompatible (require ipc_v>={int(require_ipc_v)})"
            )

        caps = ping.get("capabilities")
        caps = dict(caps) if isinstance(caps, dict) else {}
        for k, want in (require_capabilities or {}).items():
            if bool(want) and not bool(caps.get(k)):
                raise IncompatibleDaemonError(f"daemon capability missing: {k}=true is required")

        # Only audited operations whose empty arguments cannot perform work.
        # Newly added operations are unprobeable until explicitly reviewed.
        safe_empty_probes = {
            "groups",
            "group_show",
            "group_activity",
            "group_preamble_get",
            "group_preamble_set",
            "group_preamble_reset",
            "send",
            "tracked_send",
            "send_files",
            "reply",
            "inbox_peek",
            "inbox_read",
            "inbox_summary",
            "context_get",
            "backlog_get",
            "backlog_use",
            "backlog_create",
            "backlog_exclude",
            "backlog_add",
            "backlog_edit",
            "backlog_move",
            "backlog_close",
            "backlog_promote",
            "context_sync",
            "message_deliver",
            "message_history",
            "reply_request_cancel",
            "send_cross_group",
            "actor_new_session",
            "group_reset",
            "group_copy_export_file",
            "terminal_history",
            "terminal_since",
            "terminal_snapshot",
            "term_resize",
            "web_model_runtime_recover_turn",
            "assistant_voice_document_library",
            "assistant_voice_document_library_update",
            "assistant_voice_document_delete",
            "events_stream",
            "connect_catalog",
            "connect_send",
            "connect_send_files",
        }
        for op in (require_ops or []):
            op_name = str(op or "").strip()
            if op_name == "ping":
                continue
            if caps.get(op_name) is False:
                raise IncompatibleDaemonError(f"daemon does not support op: {op_name}")
            if op_name not in safe_empty_probes:
                if caps.get(op_name) is True:
                    continue
                raise IncompatibleDaemonError(
                    f"cannot safely verify op: {op_name}; no advertised capability or safe probe"
                )
            try:
                # Use an empty args probe: a supported op should return a structured error
                # (missing_group_id, invalid_request, etc.), but not "unknown_op".
                self.call_raw(op_name, {})
            except DaemonAPIError as e:
                if str(e.code or "") == "unknown_op":
                    if op_name == "term_resize":
                        try:
                            self.call_raw("terminal_resize", {})
                        except DaemonAPIError as alias_error:
                            if str(alias_error.code or "") != "unknown_op":
                                continue
                        else:
                            continue
                    raise IncompatibleDaemonError(f"daemon does not support op: {op_name}") from e
                # Any other error code implies the op is recognized.
        return ping

    # ---------------------------------------------------------------------
    # Convenience helpers (minimal set for v0)
    # ---------------------------------------------------------------------

    def ping(self) -> Dict[str, Any]:
        return self.call("ping")

    def groups(self) -> Dict[str, Any]:
        return self.call("groups")

    def group_show(self, group_id: str) -> Dict[str, Any]:
        return self.call("group_show", {"group_id": str(group_id)})

    def attach(self, *, path: str, group_id: str = "", by: str = "user") -> Dict[str, Any]:
        args: Dict[str, Any] = {"path": str(path), "by": str(by)}
        if group_id:
            args["group_id"] = str(group_id)
        return self.call("attach", args)

    def group_create(self, *, title: str = "", topic: str = "", by: str = "user") -> Dict[str, Any]:
        return self.call("group_create", {"title": str(title), "topic": str(topic), "by": str(by)})

    def group_update(self, *, group_id: str, patch: Dict[str, Any], by: str = "user") -> Dict[str, Any]:
        return self.call("group_update", {"group_id": str(group_id), "by": str(by), "patch": dict(patch)})

    def group_delete(self, *, group_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("group_delete", {"group_id": str(group_id), "by": str(by)})

    def group_reset(
        self,
        *,
        group_id: str,
        confirm: str,
        by: str = "user",
    ) -> Dict[str, Any]:
        """Replace a group with a clean group while preserving selected configuration."""
        gid = str(group_id)
        if str(confirm) != gid:
            raise ValueError("group_reset requires confirm to equal group_id")
        return self.call("group_reset", {"group_id": gid, "confirm": gid, "by": str(by)})

    def group_use(self, *, group_id: str, path: str, by: str = "user") -> Dict[str, Any]:
        return self.call("group_use", {"group_id": str(group_id), "path": str(path), "by": str(by)})

    def group_set_state(self, *, group_id: str, state: str, by: str = "user") -> Dict[str, Any]:
        return self.call("group_set_state", {"group_id": str(group_id), "state": str(state), "by": str(by)})

    def group_settings_update(self, *, group_id: str, patch: Dict[str, Any], by: str = "user") -> Dict[str, Any]:
        return self.call("group_settings_update", {"group_id": str(group_id), "by": str(by), "patch": dict(patch)})

    def group_automation_state(self, *, group_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("group_automation_state", {"group_id": str(group_id), "by": str(by)})

    def group_automation_run_now(
        self,
        *,
        group_id: str,
        rule_id: str,
        by: str = "user",
        expected_version: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Write real notifications now without changing the scheduled rule.

        A lost response may mean the notifications were written; do not silently retry.
        """
        args: Dict[str, Any] = {"group_id": str(group_id), "rule_id": str(rule_id), "by": str(by)}
        if expected_version is not None:
            args["expected_version"] = int(expected_version)
        return self.call("group_automation_run_now", args)

    def group_automation_update(
        self,
        *,
        group_id: str,
        ruleset: Dict[str, Any],
        by: str = "user",
        expected_version: Optional[int] = None,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id), "ruleset": dict(ruleset), "by": str(by)}
        if expected_version is not None:
            args["expected_version"] = int(expected_version)
        return self.call("group_automation_update", args)

    def group_automation_manage(
        self,
        *,
        group_id: str,
        by: str = "user",
        actions: List[Dict[str, Any]],
        expected_version: Optional[int] = None,
    ) -> Dict[str, Any]:
        items = [dict(x) for x in actions]
        if not items:
            raise ValueError("group_automation_manage requires a non-empty actions list")
        args: Dict[str, Any] = {"group_id": str(group_id), "by": str(by), "actions": items}
        if expected_version is not None:
            args["expected_version"] = int(expected_version)
        return self.call("group_automation_manage", args)

    def group_automation_reset_baseline(
        self,
        *,
        group_id: str,
        by: str = "user",
        expected_version: Optional[int] = None,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id), "by": str(by)}
        if expected_version is not None:
            args["expected_version"] = int(expected_version)
        return self.call("group_automation_reset_baseline", args)

    def group_start(self, *, group_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("group_start", {"group_id": str(group_id), "by": str(by)})

    def group_stop(self, *, group_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("group_stop", {"group_id": str(group_id), "by": str(by)})

    def actor_list(
        self,
        group_id: str,
        *,
        include_terminal_runtime: Optional[bool] = None,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id)}
        if include_terminal_runtime is not None:
            args["include_terminal_runtime"] = bool(include_terminal_runtime)
        return self.call("actor_list", args)

    def actor_add(
        self,
        *,
        group_id: str,
        actor_id: str = "",
        title: str = "",
        model_label: str = "",
        runtime: str = "",
        runtime_mode: Optional[Literal["default", "acp"]] = None,
        command: Optional[List[str]] = None,
        env: Optional[Dict[str, str]] = None,
        env_private: Optional[Dict[str, str]] = None,
        capability_autoload: Optional[List[str]] = None,
        capability_hidden: Optional[List[str]] = None,
        profile_id: str = "",
        profile_scope: str = "",
        profile_owner: str = "",
        default_scope_key: str = "",
        submit: str = "",
        by: str = "user",
    ) -> Dict[str, Any]:
        """Add an Actor. Omit runtime_mode to use the daemon's default.

        Daemons before 0.4.46 silently ignore model_label.
        """
        args: Dict[str, Any] = {"group_id": str(group_id), "by": str(by)}
        if actor_id:
            args["actor_id"] = str(actor_id)
        if title:
            args["title"] = str(title)
        if model_label:
            args["model_label"] = str(model_label)
        if runtime:
            args["runtime"] = str(runtime)
        if runtime_mode is not None:
            args["runtime_mode"] = runtime_mode
        if command is not None:
            args["command"] = [str(x) for x in command]
        if env is not None:
            args["env"] = {str(k): str(v) for k, v in env.items()}
        if env_private is not None:
            args["env_private"] = {str(k): str(v) for k, v in env_private.items()}
        if capability_autoload is not None:
            args["capability_autoload"] = [str(x) for x in capability_autoload]
        if capability_hidden is not None:
            args["capability_hidden"] = [str(x) for x in capability_hidden]
        if profile_id:
            args["profile_id"] = str(profile_id)
        if profile_scope:
            args["profile_scope"] = str(profile_scope)
        if profile_owner:
            args["profile_owner"] = str(profile_owner)
        if default_scope_key:
            args["default_scope_key"] = str(default_scope_key)
        if submit:
            args["submit"] = str(submit)
        return self.call("actor_add", args)

    def actor_update(
        self,
        *,
        group_id: str,
        actor_id: str,
        patch: Optional[Dict[str, Any]] = None,
        by: str = "user",
        profile_id: str = "",
        profile_action: str = "",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "actor_id": str(actor_id),
            "by": str(by),
            "patch": dict(patch or {}),
        }
        if profile_id:
            args["profile_id"] = str(profile_id)
        if profile_action:
            args["profile_action"] = str(profile_action)
        return self.call("actor_update", args)

    def actor_avatar_update(
        self,
        *,
        group_id: str,
        actor_id: str,
        mode: Literal["badge", "image", "default"],
        initials: Optional[str] = None,
        color: Optional[str] = None,
        path: Optional[str] = None,
        by: str = "user",
    ) -> Dict[str, Any]:
        """Set or reset an Actor's avatar.

        User image paths must be absolute on the daemon's computer. For a
        member, relative image paths start at that member's workspace, and
        the file must stay within that workspace.
        """
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "actor_id": str(actor_id),
            "mode": mode,
            "by": str(by),
        }
        if mode == "badge":
            args.update(_compact({"initials": initials, "color": color}))
        elif mode == "image" and path is not None:
            args["path"] = str(path)
        return self.call("actor_avatar_update", args)

    def actor_remove(self, *, group_id: str, actor_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("actor_remove", {"group_id": str(group_id), "actor_id": str(actor_id), "by": str(by)})

    def actor_start(self, *, group_id: str, actor_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("actor_start", {"group_id": str(group_id), "actor_id": str(actor_id), "by": str(by)})

    def actor_stop(self, *, group_id: str, actor_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("actor_stop", {"group_id": str(group_id), "actor_id": str(actor_id), "by": str(by)})

    def actor_restart(self, *, group_id: str, actor_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("actor_restart", {"group_id": str(group_id), "actor_id": str(actor_id), "by": str(by)})

    def runtime_hermes_status(self) -> Dict[str, Any]:
        return self.call("runtime_hermes_status", {})

    def runtime_hermes_prepare(self, *, cwd: str = "") -> Dict[str, Any]:
        """Remove the stale ``cccc`` MCP entry earlier CCCC versions saved.

        Each CCCC-owned Hermes session receives its own injected MCP server.
        """
        args: Dict[str, Any] = {}
        if cwd:
            args["cwd"] = str(cwd)
        return self.call("runtime_hermes_prepare", args)

    def runtime_hermes_mcp_test(self) -> Dict[str, Any]:
        """Return guidance for checking the session's injected MCP server."""
        return self.call("runtime_hermes_mcp_test", {})

    def actor_env_private_keys(self, *, group_id: str, actor_id: str, by: str = "user") -> Dict[str, Any]:
        """List configured private env keys for an actor (keys only; never returns values)."""
        return self.call(
            "actor_env_private_keys",
            {"group_id": str(group_id), "actor_id": str(actor_id), "by": str(by)},
        )

    def actor_env_private_update(
        self,
        *,
        group_id: str,
        actor_id: str,
        set: Optional[Dict[str, str]] = None,  # noqa: A002 - match IPC field name
        unset: Optional[List[str]] = None,
        clear: bool = False,
        by: str = "user",
    ) -> Dict[str, Any]:
        """Update an actor's private env map (runtime-only). Values are never returned."""
        args: Dict[str, Any] = {"group_id": str(group_id), "actor_id": str(actor_id), "by": str(by), "clear": bool(clear)}
        if set is not None:
            args["set"] = {str(k): str(v) for k, v in set.items()}
        if unset is not None:
            args["unset"] = [str(x) for x in unset]
        return self.call("actor_env_private_update", args)

    def actor_profile_list(self, *, by: str = "user") -> Dict[str, Any]:
        return self.call("actor_profile_list", {"by": str(by)})

    def actor_profile_get(self, *, profile_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("actor_profile_get", {"profile_id": str(profile_id), "by": str(by)})

    def actor_profile_upsert(
        self,
        *,
        profile: Dict[str, Any],
        by: str = "user",
        expected_revision: Optional[int] = None,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"profile": dict(profile), "by": str(by)}
        if expected_revision is not None:
            args["expected_revision"] = int(expected_revision)
        return self.call("actor_profile_upsert", args)

    def actor_profile_delete(
        self, *, profile_id: str, by: str = "user", force_detach: bool = False
    ) -> Dict[str, Any]:
        return self.call(
            "actor_profile_delete",
            {"profile_id": str(profile_id), "by": str(by), "force_detach": bool(force_detach)},
        )

    def actor_profile_secret_keys(self, *, profile_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("actor_profile_secret_keys", {"profile_id": str(profile_id), "by": str(by)})

    def actor_profile_secret_update(
        self,
        *,
        profile_id: str,
        set: Optional[Dict[str, str]] = None,  # noqa: A002 - match IPC field name
        unset: Optional[List[str]] = None,
        clear: bool = False,
        by: str = "user",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"profile_id": str(profile_id), "by": str(by), "clear": bool(clear)}
        if set is not None:
            args["set"] = {str(k): str(v) for k, v in set.items()}
        if unset is not None:
            args["unset"] = [str(x) for x in unset]
        return self.call("actor_profile_secret_update", args)

    def actor_profile_secret_copy_from_actor(
        self,
        *,
        profile_id: str,
        group_id: str,
        actor_id: str,
        by: str = "user",
    ) -> Dict[str, Any]:
        return self.call(
            "actor_profile_secret_copy_from_actor",
            {
                "profile_id": str(profile_id),
                "group_id": str(group_id),
                "actor_id": str(actor_id),
                "by": str(by),
            },
        )

    def actor_profile_secret_copy_from_profile(
        self,
        *,
        profile_id: str,
        source_profile_id: str,
        by: str = "user",
    ) -> Dict[str, Any]:
        return self.call(
            "actor_profile_secret_copy_from_profile",
            {
                "profile_id": str(profile_id),
                "source_profile_id": str(source_profile_id),
                "by": str(by),
            },
        )

    def capability_overview(
        self,
        *,
        group_id: str = "",
        locale: str = "",
        query: str = "",
        limit: Optional[int] = None,
        offset: Optional[int] = None,
        kind: str = "",
        policy: str = "",
        source_id: str = "",
        include_indexed: Optional[bool] = None,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {}
        if group_id:
            args["group_id"] = str(group_id)
        if locale:
            args["locale"] = str(locale)
        if query:
            args["query"] = str(query)
        if limit is not None:
            args["limit"] = int(limit)
        if offset is not None:
            args["offset"] = int(offset)
        if kind:
            args["kind"] = str(kind)
        if policy:
            args["policy"] = str(policy)
        if source_id:
            args["source_id"] = str(source_id)
        if include_indexed is not None:
            args["include_indexed"] = bool(include_indexed)
        return self.call("capability_overview", args)

    def capability_update(
        self,
        *,
        capability_id: str,
        expected_recipe_fingerprint: str,
        by: str = "user",
    ) -> Dict[str, Any]:
        """Replace a global MCP installation after explicit user confirmation."""
        return self.call("capability_update", {
            "capability_id": str(capability_id),
            "expected_recipe_fingerprint": str(expected_recipe_fingerprint),
            "by": str(by),
        })

    def capability_search(
        self,
        *,
        group_id: str,
        actor_id: str = "",
        by: str = "user",
        query: str = "",
        recommended: Optional[bool] = None,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id), "by": str(by)}
        if actor_id:
            args["actor_id"] = str(actor_id)
        if query:
            args["query"] = str(query)
        if recommended is not None:
            args["recommended"] = bool(recommended)
        return self.call("capability_search", args)

    def capability_enable(
        self,
        *,
        group_id: str,
        capability_id: str,
        scope: str = "session",
        enabled: bool = True,
        cleanup: bool = False,
        prepare: Optional[bool] = None,
        reason: str = "",
        ttl_seconds: Optional[int] = None,
        by: str = "user",
        actor_id: str = "",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "capability_id": str(capability_id),
            "scope": str(scope),
            "enabled": bool(enabled),
            "cleanup": bool(cleanup),
            "by": str(by),
        }
        if reason:
            args["reason"] = str(reason)
        if ttl_seconds is not None:
            args["ttl_seconds"] = int(ttl_seconds)
        if actor_id:
            args["actor_id"] = str(actor_id)
        if prepare is not None:
            args["prepare"] = bool(prepare)
        return self.call("capability_enable", args)

    def capability_block(
        self,
        *,
        group_id: str,
        capability_id: str,
        scope: str = "group",
        blocked: bool = True,
        ttl_seconds: Optional[int] = None,
        reason: str = "",
        by: str = "user",
        actor_id: str = "",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "capability_id": str(capability_id),
            "scope": str(scope),
            "blocked": bool(blocked),
            "by": str(by),
        }
        if ttl_seconds is not None:
            args["ttl_seconds"] = int(ttl_seconds)
        if reason:
            args["reason"] = str(reason)
        if actor_id:
            args["actor_id"] = str(actor_id)
        return self.call("capability_block", args)

    def capability_state(
        self, *, group_id: str, actor_id: str = "", by: str = "user", locale: str = ""
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id), "by": str(by)}
        if actor_id:
            args["actor_id"] = str(actor_id)
        if locale:
            args["locale"] = str(locale)
        return self.call("capability_state", args)

    def capability_allowlist_get(self, *, by: str = "user") -> Dict[str, Any]:
        return self.call("capability_allowlist_get", {"by": str(by)})

    def capability_allowlist_validate(
        self,
        *,
        mode: str = "patch",
        patch: Optional[Dict[str, Any]] = None,
        overlay: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"mode": str(mode)}
        if patch is not None:
            args["patch"] = dict(patch)
        if overlay is not None:
            args["overlay"] = dict(overlay)
        return self.call("capability_allowlist_validate", args)

    def capability_allowlist_update(
        self,
        *,
        mode: str = "patch",
        patch: Optional[Dict[str, Any]] = None,
        overlay: Optional[Dict[str, Any]] = None,
        expected_revision: str = "",
        by: str = "user",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"mode": str(mode), "by": str(by)}
        if patch is not None:
            args["patch"] = dict(patch)
        if overlay is not None:
            args["overlay"] = dict(overlay)
        if expected_revision:
            args["expected_revision"] = str(expected_revision)
        return self.call("capability_allowlist_update", args)

    def capability_allowlist_reset(self, *, by: str = "user") -> Dict[str, Any]:
        return self.call("capability_allowlist_reset", {"by": str(by)})

    def capability_import(
        self,
        *,
        group_id: str,
        record: Dict[str, Any],
        by: str = "user",
        actor_id: str = "",
        dry_run: bool = False,
        probe: Optional[bool] = None,
        enable_after_import: Optional[bool] = None,
        scope: str = "",
        ttl_seconds: Optional[int] = None,
        reason: str = "",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id), "record": dict(record), "by": str(by), "dry_run": bool(dry_run)}
        if actor_id:
            args["actor_id"] = str(actor_id)
        if probe is not None:
            args["probe"] = bool(probe)
        if enable_after_import is not None:
            args["enable_after_import"] = bool(enable_after_import)
        if scope:
            args["scope"] = str(scope)
        if ttl_seconds is not None:
            args["ttl_seconds"] = int(ttl_seconds)
        if reason:
            args["reason"] = str(reason)
        return self.call("capability_import", args)

    def capability_uninstall(
        self,
        *,
        group_id: str,
        capability_id: str,
        by: str = "user",
        actor_id: str = "",
        reason: str = "",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "capability_id": str(capability_id),
            "by": str(by),
        }
        if actor_id:
            args["actor_id"] = str(actor_id)
        if reason:
            args["reason"] = str(reason)
        return self.call("capability_uninstall", args)

    def capability_tool_call(
        self,
        *,
        group_id: str,
        tool_name: str,
        capability_id: str = "",
        arguments: Optional[Dict[str, Any]] = None,
        actor_id: str = "",
        by: str = "user",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "tool_name": str(tool_name),
            "by": str(by),
        }
        if arguments is not None:
            args["arguments"] = dict(arguments)
        if actor_id:
            args["actor_id"] = str(actor_id)
        if capability_id:
            args["capability_id"] = str(capability_id)
        return self.call("capability_tool_call", args)

    def capability_use(
        self,
        *,
        group_id: str,
        capability_id: str,
        actor_id: str = "",
        by: str = "user",
        scope: str = "session",
        reason: str = "",
        ttl_seconds: Optional[int] = None,
        tool_name: str = "",
        tool_arguments: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        enable_result = self.capability_enable(
            group_id=group_id,
            capability_id=capability_id,
            actor_id=actor_id,
            by=by,
            scope=scope,
            reason=reason,
            ttl_seconds=ttl_seconds,
            prepare=not bool(tool_name),
        )
        if not tool_name:
            return enable_result
        return self.capability_tool_call(
            group_id=group_id,
            capability_id=capability_id,
            actor_id=actor_id,
            by=by,
            tool_name=tool_name,
            arguments=tool_arguments or {},
        )

    def context_get(self, *, group_id: str, detail: str = "full") -> Dict[str, Any]:
        normalized_detail = str(detail).strip()
        if normalized_detail not in {"overview", "summary", "full"}:
            raise ValueError("detail must be overview, summary, or full")
        return self.call(
            "context_get",
            {"group_id": str(group_id), "detail": normalized_detail},
        )

    def context_sync(
        self, *, group_id: str, ops: List[Dict[str, Any]], by: str = "system", dry_run: bool = False,
        if_version: Optional[str] = None
    ) -> Dict[str, Any]:
        return self.call(
            "context_sync",
            _compact({"group_id": str(group_id), "by": str(by), "ops": list(ops), "dry_run": bool(dry_run), "if_version": if_version}),
        )

    def _context_op(
        self, *, group_id: str, op: Dict[str, Any], by: str = "system", dry_run: bool = False
    ) -> Dict[str, Any]:
        return self.context_sync(group_id=group_id, by=by, dry_run=dry_run, ops=[op])

    def coordination_brief_update(
        self,
        *,
        group_id: str,
        by: str = "system",
        dry_run: bool = False,
        objective: Optional[str] = None,
        current_focus: Optional[str] = None,
        constraints: Optional[List[str]] = None,
        constraints_rev: Optional[int] = None,
        project_brief: Optional[str] = None,
        project_brief_stale: Optional[bool] = None,
    ) -> Dict[str, Any]:
        op = _compact(
            {
                "op": "coordination.brief.update",
                "objective": objective,
                "current_focus": current_focus,
                "constraints": [str(x) for x in constraints] if constraints is not None else None,
                "constraints_rev": constraints_rev,
                "project_brief": project_brief,
                "project_brief_stale": project_brief_stale,
            }
        )
        return self._context_op(group_id=group_id, by=by, dry_run=dry_run, op=op)

    def task_create(
        self,
        *,
        group_id: str,
        title: str,
        by: str = "system",
        dry_run: bool = False,
        outcome: Optional[str] = None,
        status: Optional[str] = None,
        parent_id: Optional[str] = None,
        assignee: Optional[str] = None,
        priority: Optional[str] = None,
        blocked_by: Optional[List[str]] = None,
        waiting_on: Optional[str] = None,
        user_instructions: Optional[List[str]] = None,
        handoff_to: Optional[str] = None,
        task_type: Optional[str] = None,
        notes: Optional[str] = None,
        checklist: Optional[List[Dict[str, Any]]] = None,
        source: Any = ...,
    ) -> Dict[str, Any]:
        op = _compact(
            {
                "op": "task.create",
                "title": str(title),
                "outcome": outcome,
                "status": status,
                "parent_id": parent_id,
                "assignee": assignee,
                "priority": priority,
                "blocked_by": [str(x) for x in blocked_by] if blocked_by is not None else None,
                "waiting_on": waiting_on,
                "user_instructions": user_instructions,
                "handoff_to": handoff_to,
                "task_type": task_type,
                "notes": notes,
                "checklist": [dict(x) for x in checklist] if checklist is not None else None,
            }
        )
        if source is not Ellipsis:
            op["source"] = source
        return self._context_op(group_id=group_id, by=by, dry_run=dry_run, op=op)

    def task_update(
        self,
        *,
        group_id: str,
        task_id: str,
        by: str = "system",
        dry_run: bool = False,
        title: Optional[str] = None,
        outcome: Optional[str] = None,
        status: Optional[str] = None,
        assignee: Optional[str] = None,
        priority: Optional[str] = None,
        blocked_by: Optional[List[str]] = None,
        waiting_on: Optional[str] = None,
        user_instructions: Optional[List[str]] = None,
        handoff_to: Optional[str] = None,
        notes: Optional[str] = None,
        checklist: Optional[List[Dict[str, Any]]] = None,
        source: Any = ...,
    ) -> Dict[str, Any]:
        """Apply edits and an optional status move in one batch. Omit status to keep it unchanged."""
        edits = _compact(
            {
                "title": title,
                "outcome": outcome,
                "assignee": assignee,
                "priority": priority,
                "blocked_by": [str(x) for x in blocked_by] if blocked_by is not None else None,
                "waiting_on": waiting_on,
                "user_instructions": user_instructions,
                "handoff_to": handoff_to,
                "notes": notes,
                "checklist": [dict(x) for x in checklist] if checklist is not None else None,
            }
        )
        if source is not Ellipsis:
            edits["source"] = source
        ops: List[Dict[str, Any]] = []
        if edits or status is None:
            ops.append({"op": "task.update", "task_id": str(task_id), **edits})
        if status is not None:
            ops.append({"op": "task.move", "task_id": str(task_id), "status": status})
        return self.context_sync(group_id=group_id, by=by, dry_run=dry_run, ops=ops)

    def task_move(
        self, *, group_id: str, task_id: str, status: str, by: str = "system", dry_run: bool = False
    ) -> Dict[str, Any]:
        return self._context_op(
            group_id=group_id,
            by=by,
            dry_run=dry_run,
            op={"op": "task.move", "task_id": str(task_id), "status": str(status)},
        )

    def task_restore(self, *, group_id: str, task_id: str, by: str = "system", dry_run: bool = False) -> Dict[str, Any]:
        return self._context_op(
            group_id=group_id,
            by=by,
            dry_run=dry_run,
            op={"op": "task.restore", "task_id": str(task_id)},
        )

    def task_delete(self, *, group_id: str, task_id: str, by: str = "system", dry_run: bool = False) -> Dict[str, Any]:
        return self._context_op(
            group_id=group_id,
            by=by,
            dry_run=dry_run,
            op={"op": "task.delete", "task_id": str(task_id)},
        )

    def agent_state_update(
        self,
        *,
        group_id: str,
        actor_id: str,
        by: str = "system",
        dry_run: bool = False,
        active_task_id: Optional[str] = None,
        focus: Optional[str] = None,
        next_action: Optional[str] = None,
        what_changed: Optional[str] = None,
        blockers: Optional[List[str]] = None,
        open_loops: Optional[List[str]] = None,
        commitments: Optional[List[str]] = None,
        environment_summary: Optional[str] = None,
        user_model: Optional[str] = None,
        persona_notes: Optional[str] = None,
    ) -> Dict[str, Any]:
        op = _compact(
            {
                "op": "agent_state.update",
                "actor_id": str(actor_id),
                "active_task_id": active_task_id,
                "focus": focus,
                "next_action": next_action,
                "what_changed": what_changed,
                "blockers": [str(x) for x in blockers] if blockers is not None else None,
                "open_loops": [str(x) for x in open_loops] if open_loops is not None else None,
                "commitments": [str(x) for x in commitments] if commitments is not None else None,
                "environment_summary": environment_summary,
                "user_model": user_model,
                "persona_notes": persona_notes,
            }
        )
        return self._context_op(group_id=group_id, by=by, dry_run=dry_run, op=op)

    def agent_state_clear(
        self, *, group_id: str, actor_id: str, by: str = "system", dry_run: bool = False
    ) -> Dict[str, Any]:
        return self._context_op(
            group_id=group_id,
            by=by,
            dry_run=dry_run,
            op={"op": "agent_state.clear", "actor_id": str(actor_id)},
        )

    def meta_merge(
        self, *, group_id: str, data: Dict[str, Any], by: str = "system", dry_run: bool = False
    ) -> Dict[str, Any]:
        return self._context_op(group_id=group_id, by=by, dry_run=dry_run, op={"op": "meta.merge", "data": dict(data)})

    # ---------------------------------------------------------------------
    # Tracked delegation (daemon-owned task+message atomicity)
    # ---------------------------------------------------------------------

    def tracked_send(
        self,
        *,
        group_id: str,
        text: str,
        insight: str = "",
        title: str = "",
        by: str = "user",
        to: Optional[List[str]] = None,
        path: str = "",
        task_priority: str = "",
        idempotency_key: str = "",
        outcome: str = "",
        status: str = "",
        waiting_on: str = "",
        task_type: str = "",
        checklist: Optional[List[Dict[str, Any]]] = None,
        notes: str = "",
        blocked_by: Optional[List[str]] = None,
        handoff_to: str = "",
        assignee: str = "",
        refs: Optional[List[Dict[str, Any]]] = None,
        require_peer_insight: Optional[bool] = None,
    ) -> Dict[str, Any]:
        """Atomically create a tracked task and send the linked chat message."""
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "by": str(by),
            "text": str(text),
        }
        if title:
            args["title"] = str(title)
        if insight:
            args["insight"] = str(insight)
        if to is not None:
            args["to"] = [str(x) for x in to]
        if path:
            args["path"] = str(path)
        if task_priority:
            args["task_priority"] = str(task_priority)
        if idempotency_key:
            args["idempotency_key"] = str(idempotency_key)
        if outcome:
            args["outcome"] = str(outcome)
        if status:
            args["status"] = str(status)
        if waiting_on:
            args["waiting_on"] = str(waiting_on)
        if task_type:
            args["task_type"] = str(task_type)
        if checklist is not None:
            args["checklist"] = [dict(c) for c in checklist]
        if notes:
            args["notes"] = str(notes)
        if blocked_by is not None:
            args["blocked_by"] = [str(x) for x in blocked_by]
        if handoff_to:
            args["handoff_to"] = str(handoff_to)
        if assignee:
            args["assignee"] = str(assignee)
        if refs is not None:
            args["refs"] = [dict(r) for r in refs]
        if insight:
            args["insight"] = str(insight)
        if require_peer_insight is not None:
            args["require_peer_insight"] = bool(require_peer_insight)
        return self.call("tracked_send", args)

    def task_list(
        self,
        *,
        group_id: str,
        task_id: str = "",
        task_ids: Optional[List[str]] = None,
        status: str = "",
        statuses: Optional[List[str]] = None,
        query: str = "",
        assignee: str = "",
        attention: str = "",
        offset: Optional[int] = None,
        limit: Optional[int] = None,
        include_index: Optional[bool] = None,
    ) -> Dict[str, Any]:
        """Fetch an exact task, a batch, or a filtered/paged task listing."""
        if task_id and task_ids:
            raise ValueError("task_id and task_ids are mutually exclusive")
        if status and statuses:
            raise ValueError("status and statuses are mutually exclusive")
        if offset is not None and limit is None:
            raise ValueError("offset requires limit")
        if limit is not None and not 1 <= int(limit) <= 100:
            raise ValueError("limit must be between 1 and 100")
        normalized_task_ids = [str(value).strip() for value in task_ids or []]
        if any(not value for value in normalized_task_ids) or len(normalized_task_ids) > 100:
            raise ValueError("task_ids must contain at most 100 non-empty ids")
        normalized_statuses = [str(value).strip() for value in statuses or []]
        if any(value not in {"planned", "active", "done", "archived"} for value in normalized_statuses):
            raise ValueError("statuses contains an unsupported status")
        if status and str(status) not in {"planned", "active", "done", "archived"}:
            raise ValueError("status must be planned, active, done, or archived")
        if attention and str(attention) not in {"blocked", "waiting_user", "handoff", "unassigned"}:
            raise ValueError("attention must be blocked, waiting_user, handoff, or unassigned")
        args: Dict[str, Any] = {"group_id": str(group_id)}
        if task_id:
            args["task_id"] = str(task_id)
        if normalized_task_ids:
            args["task_ids"] = ",".join(normalized_task_ids)
        if status:
            args["status"] = str(status)
        if normalized_statuses:
            args["statuses"] = ",".join(normalized_statuses)
        if query:
            args["query"] = str(query)
        if assignee:
            args["assignee"] = str(assignee)
        if attention:
            args["attention"] = str(attention)
        if offset is not None:
            args["offset"] = int(offset)
        if limit is not None:
            args["limit"] = int(limit)
        if include_index is not None:
            args["include_index"] = bool(include_index)
        return self.call("task_list", args)

    # ---------------------------------------------------------------------
    # Headless runtime control
    # ---------------------------------------------------------------------

    def headless_status(self, *, group_id: str, actor_id: str) -> Dict[str, Any]:
        return self.call(
            "headless_status",
            {"group_id": str(group_id), "actor_id": str(actor_id)},
        )

    def headless_set_status(
        self,
        *,
        group_id: str,
        actor_id: str,
        status: str,
        task_id: str = "",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "actor_id": str(actor_id),
            "status": str(status),
        }
        if task_id:
            args["task_id"] = str(task_id)
        return self.call("headless_set_status", args)

    # ---------------------------------------------------------------------
    # Group copy (export/import for duplication/migration)
    # ---------------------------------------------------------------------

    def group_copy_export(self, *, group_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call("group_copy_export", {"group_id": str(group_id), "by": str(by)})

    def group_copy_preview_import(
        self,
        *,
        package_b64: str = "",
        package_path: str = "",
    ) -> Dict[str, Any]:
        if bool(package_b64) == bool(package_path):
            raise ValueError("exactly one of package_b64 or package_path is required")
        args = {"package_b64": str(package_b64)} if package_b64 else {"package_path": str(package_path)}
        return self.call("group_copy_preview_import", args)

    def group_copy_import(
        self,
        *,
        package_b64: str = "",
        package_path: str = "",
        workspace_root: str = "",
        title: str = "",
    ) -> Dict[str, Any]:
        if bool(package_b64) == bool(package_path):
            raise ValueError("exactly one of package_b64 or package_path is required")
        args: Dict[str, Any] = (
            {"package_b64": str(package_b64)} if package_b64 else {"package_path": str(package_path)}
        )
        if workspace_root:
            args["workspace_root"] = str(workspace_root)
        if title:
            args["title"] = str(title)
        return self.call("group_copy_import", args)

    # ---------------------------------------------------------------------
    # Capability Center extensions (visibility / install_target / source_delete)
    # ---------------------------------------------------------------------

    def capability_visibility(
        self,
        *,
        group_id: str,
        capability_id: str,
        hidden: bool = True,
        actor_id: str = "",
        reason: str = "",
        by: str = "user",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "capability_id": str(capability_id),
            "hidden": bool(hidden),
            "by": str(by),
        }
        if actor_id:
            args["actor_id"] = str(actor_id)
        if reason:
            args["reason"] = str(reason)
        return self.call("capability_visibility", args)

    def capability_install_target(
        self,
        *,
        group_id: str,
        target: str,
        actor_id: str = "",
        scope: str = "actor",
        ttl_seconds: Optional[int] = None,
        reason: str = "",
        by: str = "user",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "target": str(target),
            "scope": str(scope),
            "by": str(by),
        }
        if actor_id:
            args["actor_id"] = str(actor_id)
        if ttl_seconds is not None:
            args["ttl_seconds"] = int(ttl_seconds)
        if reason:
            args["reason"] = str(reason)
        return self.call("capability_install_target", args)

    def capability_source_delete(
        self,
        *,
        group_id: str,
        source_id: str,
        reason: str = "",
        actor_id: str = "",
        by: str = "user",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "source_id": str(source_id),
            "by": str(by),
        }
        if reason:
            args["reason"] = str(reason)
        if actor_id:
            args["actor_id"] = str(actor_id)
        return self.call("capability_source_delete", args)

    # ---------------------------------------------------------------------
    # Presentation workspace
    # ---------------------------------------------------------------------

    def presentation_get(self, *, group_id: str) -> Dict[str, Any]:
        return self.call("presentation_get", {"group_id": str(group_id)})

    def presentation_publish(
        self,
        *,
        group_id: str,
        by: str = "user",
        slot: str = "",
        title: str = "",
        summary: str = "",
        source_label: str = "",
        source_ref: str = "",
        card_type: str = "",
        content: str = "",
        path: str = "",
        url: str = "",
        blob_rel_path: str = "",
        table: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id), "by": str(by)}
        if slot:
            args["slot"] = str(slot)
        if title:
            args["title"] = str(title)
        if summary:
            args["summary"] = str(summary)
        if source_label:
            args["source_label"] = str(source_label)
        if source_ref:
            args["source_ref"] = str(source_ref)
        if card_type:
            args["card_type"] = str(card_type)
        if content:
            args["content"] = str(content)
        if path:
            args["path"] = str(path)
        if url:
            args["url"] = str(url)
        if blob_rel_path:
            args["blob_rel_path"] = str(blob_rel_path)
        if table is not None:
            args["table"] = dict(table)
        return self.call("presentation_publish", args)

    def presentation_clear(self, *, group_id: str, slot: str = "", by: str = "user") -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id), "by": str(by)}
        if slot:
            args["slot"] = str(slot)
        return self.call("presentation_clear", args)

    def presentation_browser_open(
        self,
        *,
        group_id: str,
        slot: str,
        url: str,
        width: int = 1280,
        height: int = 800,
        by: str = "user",
    ) -> Dict[str, Any]:
        raise IncompatibleDaemonError('presentation_browser_open is no longer served by daemon IPC; use the CCCC Web Presentation browser surface')

    def presentation_browser_info(self, *, group_id: str, slot: str = "") -> Dict[str, Any]:
        raise IncompatibleDaemonError('presentation_browser_info is no longer served by daemon IPC; use the CCCC Web Presentation browser surface')

    def presentation_browser_close(
        self, *, group_id: str, slot: str = "", by: str = "user"
    ) -> Dict[str, Any]:
        raise IncompatibleDaemonError('presentation_browser_close is no longer served by daemon IPC; use the CCCC Web Presentation browser surface')

    # ---------------------------------------------------------------------
    # Built-in assistant (PET / Voice Secretary) lifecycle
    # ---------------------------------------------------------------------

    def assistant_state(
        self,
        *,
        group_id: str,
        assistant_id: str = "",
        prompt_request_id: str = "",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id)}
        if assistant_id:
            args["assistant_id"] = str(assistant_id)
        if prompt_request_id:
            args["prompt_request_id"] = str(prompt_request_id)
        return self.call("assistant_state", args)

    def assistant_voice_recording_lease(
        self,
        *,
        group_id: str,
        action: str,
        by: str = "user",
        owner_id: str = "",
        lease_id: str = "",
        ttl_seconds: Optional[int] = None,
        capture_mode: str = "",
        recognition_backend: str = "",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"group_id": str(group_id), "action": str(action), "by": str(by)}
        if owner_id:
            args["owner_id"] = str(owner_id)
        if lease_id:
            args["lease_id"] = str(lease_id)
        if ttl_seconds is not None:
            args["ttl_seconds"] = int(ttl_seconds)
        if capture_mode:
            args["capture_mode"] = str(capture_mode)
        if recognition_backend:
            args["recognition_backend"] = str(recognition_backend)
        return self.call("assistant_voice_recording_lease", args)

    def assistant_settings_update(
        self,
        *,
        group_id: str,
        assistant_id: str,
        patch: Dict[str, Any],
        by: str = "user",
    ) -> Dict[str, Any]:
        raise IncompatibleDaemonError(
            "assistant_settings_update was removed from daemon IPC; "
            "Voice Secretary settings are instance-wide: use "
            "call('voice_secretary_settings_get', {}) or call('voice_secretary_settings_update', ...)"
        )

    def assistant_status_update(
        self,
        *,
        group_id: str,
        assistant_id: str,
        lifecycle: str,
        health: Optional[Dict[str, Any]] = None,
        by: str = "",
    ) -> Dict[str, Any]:
        raise IncompatibleDaemonError(
            "assistant_status_update was removed from daemon IPC; "
            "assistant lifecycle and health are managed by CCCC"
        )

    # ---------------------------------------------------------------------
    # Daemon core (shutdown / observability / branding)
    # ---------------------------------------------------------------------

    @staticmethod
    def _shutdown_args(expected_pid: Optional[int], request_id: str) -> Dict[str, Any]:
        args: Dict[str, Any] = {}
        if expected_pid is not None:
            if (
                isinstance(expected_pid, bool)
                or not isinstance(expected_pid, int)
                or expected_pid <= 0
            ):
                raise ValueError("expected_pid must be a positive integer")
            args["expected_pid"] = expected_pid
        if request_id:
            args["request_id"] = str(request_id)
        return args

    def shutdown(self, *, expected_pid: Optional[int] = None, request_id: str = "") -> Dict[str, Any]:
        """Stop the daemon and its managed members.

        The result acknowledges the request (``{shutting_down, request_id,
        mode: "stop"}``); older daemons may omit ``mode`` and ``request_id``.
        """
        return self.call("shutdown", self._shutdown_args(expected_pid, request_id))

    def shutdown_preserving_agents(
        self,
        *,
        expected_pid: Optional[int] = None,
        request_id: str = "",
        update: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Maintenance exit that leaves independent managed members running.

        ``unknown_op`` or ``unsupported_platform`` means preservation is not
        supported; this helper never falls back to :meth:`shutdown`. Keep the
        ``request_id`` on an uncertain exchange and match the final receipt.
        """
        args = self._shutdown_args(expected_pid, request_id)
        if update is not None:
            args["update"] = dict(update)
        return self.call("shutdown_preserving_agents", args)

    def observability_get(self) -> Dict[str, Any]:
        return self.call("observability_get", {})

    def observability_update(self, *, patch: Dict[str, Any], by: str = "user") -> Dict[str, Any]:
        return self.call(
            "observability_update",
            {"patch": dict(patch), "by": str(by)},
        )

    def branding_get(self) -> Dict[str, Any]:
        return self.call("branding_get", {})

    def branding_update(self, *, patch: Dict[str, Any], by: str = "user") -> Dict[str, Any]:
        return self.call(
            "branding_update",
            {"patch": dict(patch), "by": str(by)},
        )

    # ---------------------------------------------------------------------
    # Diagnostics (admin/operator)
    # ---------------------------------------------------------------------

    def debug_snapshot(self, *, group_id: str, by: str = "user") -> Dict[str, Any]:
        return self.call(
            "debug_snapshot",
            {"group_id": str(group_id), "by": str(by)},
        )

    def debug_tail_logs(
        self,
        *,
        component: str,
        group_id: str = "",
        lines: int = 200,
        by: str = "user",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"component": str(component), "by": str(by), "lines": int(lines)}
        if group_id:
            args["group_id"] = str(group_id)
        return self.call("debug_tail_logs", args)

    def debug_clear_logs(
        self,
        *,
        component: str,
        group_id: str = "",
        by: str = "user",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"component": str(component), "by": str(by)}
        if group_id:
            args["group_id"] = str(group_id)
        return self.call("debug_clear_logs", args)

    def terminal_tail(
        self,
        *,
        group_id: str,
        actor_id: str,
        max_chars: int = 8000,
        strip_ansi: bool = True,
        compact: bool = True,
        by: str = "user",
    ) -> Dict[str, Any]:
        return self.call(
            "terminal_tail",
            {
                "group_id": str(group_id),
                "actor_id": str(actor_id),
                "max_chars": int(max_chars),
                "strip_ansi": bool(strip_ansi),
                "compact": bool(compact),
                "by": str(by),
            },
        )

    def terminal_clear(
        self, *, group_id: str, actor_id: str, by: str = "user"
    ) -> Dict[str, Any]:
        return self.call(
            "terminal_clear",
            {"group_id": str(group_id), "actor_id": str(actor_id), "by": str(by)},
        )

    # ---------------------------------------------------------------------
    # Maintenance (ledger)
    # ---------------------------------------------------------------------

    def ledger_snapshot(
        self, *, group_id: str, by: str = "user", reason: str = "manual"
    ) -> Dict[str, Any]:
        return self.call(
            "ledger_snapshot",
            {"group_id": str(group_id), "by": str(by), "reason": str(reason)},
        )

    def ledger_compact(
        self,
        *,
        group_id: str,
        by: str = "user",
        reason: str = "auto",
        force: bool = False,
    ) -> Dict[str, Any]:
        return self.call(
            "ledger_compact",
            {
                "group_id": str(group_id),
                "by": str(by),
                "reason": str(reason),
                "force": bool(force),
            },
        )

    # ---------------------------------------------------------------------
    # Stream / system notify (low-level)
    # ---------------------------------------------------------------------

    def stream_emit(
        self,
        *,
        group_id: str,
        op: str,
        by: str,
        stream_id: str = "",
        text: str = "",
        format: str = "plain",  # noqa: A002 - match IPC field name
        seq: int = 0,
        to: Optional[List[str]] = None,
        reply_to: str = "",
        client_id: str = "",
    ) -> Dict[str, Any]:
        """Emit a chat.stream event (op = 'start' | 'update' | 'end')."""
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "by": str(by),
            "op": str(op),
            "format": str(format),
            "seq": int(seq),
        }
        if stream_id:
            args["stream_id"] = str(stream_id)
        if text:
            args["text"] = str(text)
        if to is not None:
            args["to"] = [str(x) for x in to]
        if reply_to:
            args["reply_to"] = str(reply_to)
        if client_id:
            args["client_id"] = str(client_id)
        return self.call("stream_emit", args)

    def system_notify(
        self,
        *,
        group_id: str,
        message: str = "",
        title: str = "",
        kind: str = "info",
        priority: str = "normal",
        target_actor_id: str = "",
        im_visibility: str = "",
        context: Optional[Dict[str, Any]] = None,
        by: str = "system",
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {
            "group_id": str(group_id),
            "by": str(by),
            "kind": str(kind),
            "priority": str(priority),
        }
        if message:
            args["message"] = str(message)
        if title:
            args["title"] = str(title)
        if target_actor_id:
            args["target_actor_id"] = str(target_actor_id)
        if im_visibility:
            args["im_visibility"] = str(im_visibility)
        if context is not None:
            args["context"] = dict(context)
        return self.call("system_notify", args)

    # ---------------------------------------------------------------------
    # Registry / group admin
    # ---------------------------------------------------------------------

    def registry_reconcile(self, *, remove_missing: bool = False) -> Dict[str, Any]:
        return self.call("registry_reconcile", {"remove_missing": bool(remove_missing)})

    def group_detach_scope(
        self, *, group_id: str, scope_key: str, by: str = "user"
    ) -> Dict[str, Any]:
        return self.call(
            "group_detach_scope",
            {"group_id": str(group_id), "scope_key": str(scope_key), "by": str(by)},
        )

    # ---------------------------------------------------------------------
    # events_stream (push stream)
    # ---------------------------------------------------------------------

    def events_stream(
        self,
        *,
        group_id: str,
        by: str = "user",
        kinds: Optional[Set[str]] = None,
        since_event_id: str = "",
        since_ts: str = "",
        timeout_s: Optional[float] = None,
    ) -> Iterable[Dict[str, Any]]:
        """Subscribe to a best-effort event stream.

        Yields stream items (dict), e.g.:
          { "t": "event", "event": {...} }
          { "t": "heartbeat", "ts": "..." }
        """
        req: Dict[str, Any] = {
            "v": 1,
            "op": "events_stream",
            "args": {
                "group_id": str(group_id),
                "by": str(by),
            },
        }
        if kinds is not None:
            req["args"]["kinds"] = sorted({str(k) for k in kinds if str(k).strip()})
        if since_event_id:
            req["args"]["since_event_id"] = str(since_event_id)
        if since_ts:
            req["args"]["since_ts"] = str(since_ts)

        stream_timeout = float(timeout_s or self._timeout_s)
        try:
            sock, f = open_events_stream(endpoint=self._endpoint, request=req, timeout_s=stream_timeout)
        except DaemonConnectionError:
            if self._endpoint_explicit:
                raise
            self._endpoint = discover_endpoint(self._home)
            sock, f = open_events_stream(endpoint=self._endpoint, request=req, timeout_s=stream_timeout)
        try:
            first = f.readline(MAX_DAEMON_LINE_BYTES + 1)
            if not first:
                return
            if len(first) > MAX_DAEMON_LINE_BYTES:
                raise OutcomeUnknownError(
                    op="events_stream",
                    message=f"handshake exceeds {MAX_DAEMON_LINE_BYTES} bytes",
                )
            import json

            try:
                resp = json.loads(first.decode("utf-8", errors="replace"))
            except Exception as error:
                raise OutcomeUnknownError(
                    op="events_stream", message=f"invalid stream handshake JSON: {error}"
                ) from error
            if not isinstance(resp, dict):
                raise IncompatibleDaemonError("daemon stream handshake must be a JSON object")
            response_v = resp.get("v")
            if response_v != 1:
                raise IncompatibleDaemonError(
                    f"daemon stream handshake uses unsupported IPC version: {response_v}"
                )
            if not bool(resp.get("ok")):
                err = resp.get("error") if isinstance(resp.get("error"), dict) else {}
                raise DaemonAPIError(
                    code=str(err.get("code") or "error"),
                    message=str(err.get("message") or "daemon error"),
                    details=dict(err.get("details") or {}) if isinstance(err.get("details"), dict) else {},
                    raw=resp if isinstance(resp, dict) else None,
                )

            # After the handshake, treat the stream as long-lived: do not inherit the
            # request timeout as a read timeout (heartbeats may be sparse).
            try:
                sock.settimeout(None)
            except Exception:
                pass

            while True:
                line = f.readline(MAX_DAEMON_LINE_BYTES + 1)
                if not line:
                    break
                if len(line) > MAX_DAEMON_LINE_BYTES:
                    raise IncompatibleDaemonError(
                        f"daemon stream line exceeds {MAX_DAEMON_LINE_BYTES} bytes"
                    )
                line = line.strip()
                if not line:
                    continue
                try:
                    item = json.loads(line.decode("utf-8", errors="replace"))
                except Exception:
                    continue
                if isinstance(item, dict):
                    yield item
        finally:
            try:
                sock.close()
            except Exception:
                pass
