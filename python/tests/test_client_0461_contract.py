from __future__ import annotations

import unittest
from unittest.mock import patch

from cccc_sdk import CCCCClient
from cccc_sdk.errors import DaemonAPIError, IncompatibleDaemonError
from cccc_sdk.transport import DaemonEndpoint

UUID = "6f1c1f9e-2d0b-4f7e-9a51-0d5c3a8e7b10"


def ok(result):
    return {"v": 1, "ok": True, "result": result}


class Contract0461(unittest.TestCase):
    def client(self):
        return CCCCClient(endpoint=DaemonEndpoint(transport="tcp", host="127.0.0.1", port=1))

    def test_shutdown_passes_fences_and_keeps_receipt(self):
        receipt = {"shutting_down": True, "request_id": UUID, "mode": "stop"}
        with patch("cccc_sdk.client.call_daemon", return_value=ok(receipt)) as call:
            self.assertEqual(self.client().shutdown(expected_pid=4242, request_id=UUID), receipt)
            request = call.call_args.kwargs["request"]
            self.assertEqual(request["op"], "shutdown")
            self.assertEqual(request["args"], {"expected_pid": 4242, "request_id": UUID})
        with patch("cccc_sdk.client.call_daemon", return_value=ok({"message": "bye"})) as call:
            # Older daemons omit mode/request_id; the SDK must not invent them.
            self.assertEqual(self.client().shutdown(), {"message": "bye"})
            self.assertEqual(call.call_args.kwargs["request"]["args"], {})

    def test_shutdown_rejects_invalid_pid_fences_before_ipc(self):
        client = self.client()
        for method in (client.shutdown, client.shutdown_preserving_agents):
            for pid in (0, -1, 23.5, True, "23"):
                with self.subTest(method=method.__name__, pid=pid):
                    with patch("cccc_sdk.client.call_daemon") as call:
                        with self.assertRaisesRegex(ValueError, "expected_pid must be a positive integer"):
                            method(expected_pid=pid)
                        call.assert_not_called()

    def test_preserving_agents_never_falls_back_to_shutdown(self):
        for code in ("unknown_op", "unsupported_platform", "shutdown_in_progress"):
            with self.subTest(code=code):
                response = {"v": 1, "ok": False, "error": {"code": code, "message": "no"}}
                with patch("cccc_sdk.client.call_daemon", return_value=response) as call:
                    with self.assertRaises(DaemonAPIError) as raised:
                        self.client().shutdown_preserving_agents(request_id=UUID)
                    self.assertEqual(raised.exception.code, code)
                    self.assertEqual(call.call_count, 1)
                    self.assertEqual(call.call_args.kwargs["request"]["op"], "shutdown_preserving_agents")

    def test_preserving_agents_refusal_details_and_update_passthrough(self):
        update = {"transaction": "tx1", "candidate": {"build": {"version": "0.4.61", "source_id": "s"}}}
        details = {
            "request_id": UUID,
            "shutdown_requested": False,
            "decision": {"allowed": False, "refusals": [{"code": "holder_busy", "message": "busy"}]},
        }
        response = {
            "v": 1,
            "ok": False,
            "error": {"code": "keep_preflight_refused", "message": "refused", "details": details},
        }
        with patch("cccc_sdk.client.call_daemon", return_value=response) as call:
            with self.assertRaises(DaemonAPIError) as raised:
                self.client().shutdown_preserving_agents(expected_pid=7, request_id=UUID, update=update)
            self.assertEqual(raised.exception.details, details)
            self.assertEqual(
                call.call_args.kwargs["request"]["args"],
                {"expected_pid": 7, "request_id": UUID, "update": update},
            )

    def test_hermes_helpers_send_only_current_args(self):
        with patch("cccc_sdk.client.call_daemon", return_value=ok({"ok": True})) as call:
            self.client().runtime_hermes_prepare(cwd="/repo")
            self.client().runtime_hermes_prepare()
            self.client().runtime_hermes_mcp_test()
            self.assertEqual(
                [c.kwargs["request"]["args"] for c in call.call_args_list],
                [{"cwd": "/repo"}, {}, {}],
            )
        with self.assertRaises(TypeError):
            self.client().runtime_hermes_prepare(force_mcp=True)  # type: ignore[call-arg]

    def test_new_ops_are_never_probed_with_empty_args(self):
        new_ops = [
            "shutdown_preserving_agents",
            "unattended_update",
            "chet_group_wait_expired",
            "actor_terminal_ready",
            "browser_resource_close",
            "session_node_stop",
            "connect_direct_delete_invite",
        ]
        ping = ok({"ipc_v": 1, "capabilities": {}})
        for op in new_ops:
            with self.subTest(op=op):
                with patch("cccc_sdk.client.call_daemon", return_value=ping) as call:
                    with self.assertRaises(IncompatibleDaemonError):
                        self.client().assert_compatible(require_ops=[op])
                    self.assertEqual([c.kwargs["request"]["op"] for c in call.call_args_list], ["ping"])

    def test_actor_list_preserves_external_session_kind(self):
        result = {"actors": [
            {"id": "remote-pi", "runtime": "pi", "external_session_kind": "device"},
            {"id": "managed", "runtime": "claude"},
        ]}
        with patch("cccc_sdk.client.call_daemon", return_value=ok(result)) as call:
            self.assertEqual(self.client().actor_list("g_fixture"), result)
        self.assertEqual(call.call_args.kwargs["request"]["args"], {"group_id": "g_fixture"})

    def test_exact_read_preserves_sender_notice_obligations(self):
        result = {"messages": [{
            "id": "ev_notice", "kind": "system.notify", "by": "system",
            "data": {"kind": "reply_sender_notice", "target_actor_id": "lead", "context": {
                "source_event_ids": ["ev_request"],
                "obligations": [{
                    "recipient_actor_id": "peer",
                    "recipient_actor_created_at": "2026-11-24T00:00:00Z",
                    "source_event_id": "ev_request",
                    "accepted_at": "2026-11-24T00:01:00Z",
                }],
            }},
        }], "has_more": False, "delivery_text": None}
        args = {"group_id": "g_fixture", "actor_id": "lead", "event_id": "ev_notice", "by": "lead"}
        with patch("cccc_sdk.client.call_daemon", return_value=ok(result)) as call:
            self.assertEqual(self.client().message_history_exact(**args), result)
        self.assertEqual(call.call_args.kwargs["request"], {"v": 1, "op": "message_history", "args": args})

    def test_removed_request_counts_are_preserved_when_present(self):
        prior = {"actor_id": "peer", "event": {"id": "ev_remove", "kind": "actor.remove"}}
        current = {**prior, "reply_cleanup": {"closed": 2, "failed": 1}}
        for result in (current, prior):
            with self.subTest(result=result), patch("cccc_sdk.client.call_daemon", return_value=ok(result)) as call:
                self.assertEqual(self.client().actor_remove(group_id="g_fixture", actor_id="peer"), result)
                self.assertEqual(call.call_args.kwargs["request"], {
                    "v": 1, "op": "actor_remove",
                    "args": {"group_id": "g_fixture", "actor_id": "peer", "by": "user"},
                })

    def test_generic_reads_preserve_removal_cancellation_metadata(self):
        status = {"statuses": {"ev_request": {"user_request": {
            "question": "valid", "requester": "unavailable", "cancel_reason": "requester_removed",
        }}}}
        cancellation = {"events": [{"by": "system", "kind": "chat.reply_request.cancelled", "data": {
            "source_event_id": "ev_request", "reason": "requester_removed", "actor_id": "peer",
        }}]}
        for op, args, result in (
            ("ledger_statuses", {"group_id": "g_fixture", "event_ids": ["ev_request"]}, status),
            ("ledger_tail", {"group_id": "g_fixture"}, cancellation),
        ):
            with self.subTest(op=op), patch("cccc_sdk.client.call_daemon", return_value=ok(result)) as call:
                self.assertEqual(self.client().call(op, args), result)
                self.assertEqual(call.call_args.kwargs["request"], {"v": 1, "op": op, "args": args})


if __name__ == "__main__":
    unittest.main()
