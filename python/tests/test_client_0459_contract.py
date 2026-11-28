from __future__ import annotations

import unittest
from unittest.mock import patch

from cccc_sdk import CCCCClient
from cccc_sdk.transport import DaemonEndpoint


def ok(result):
    return {"v": 1, "ok": True, "result": result}


class Contract0459(unittest.TestCase):
    def client(self):
        return CCCCClient(endpoint=DaemonEndpoint(transport="tcp", host="127.0.0.1", port=1))

    def test_hermes_mcp_test_sends_empty_args_and_keeps_not_applicable_result(self):
        result = {
            "ok": True,
            "applicable": False,
            "mcp": "injected_per_session",
            "message": "Hermes members receive CCCC tools per session.",
        }
        with patch("cccc_sdk.client.call_daemon", return_value=ok(result)) as call:
            self.assertEqual(self.client().runtime_hermes_mcp_test(), result)
        request = call.call_args.kwargs["request"]
        self.assertEqual(request["op"], "runtime_hermes_mcp_test")
        self.assertEqual(request["args"], {})

    def test_hermes_prepare_keeps_cleanup_result(self):
        result = {
            "ok": True,
            "mcp": "injected_per_session",
            "cleanup": {"persistent_entry": "removed", "config_path": "/fixture/config.yaml"},
            "status": {"launch_ready": True},
        }
        with patch("cccc_sdk.client.call_daemon", return_value=ok(result)) as call:
            self.assertEqual(self.client().runtime_hermes_prepare(cwd="/work"), result)
        request = call.call_args.kwargs["request"]
        self.assertEqual(request["op"], "runtime_hermes_prepare")
        self.assertEqual(request["args"], {"cwd": "/work"})

    def test_actor_start_keeps_runtime_session_replaced(self):
        replaced = {
            "at": "2026-11-22T00:00:00Z",
            "reasons": ["saved_session_missing"],
            "message": "Started a new conversation.",
        }
        result = {"actor": {"id": "peer"}, "runtime_session_replaced": replaced}
        with patch("cccc_sdk.client.call_daemon", return_value=ok(result)):
            started = self.client().actor_start(group_id="g_fixture", actor_id="peer")
        self.assertEqual(started["runtime_session_replaced"], replaced)

    def test_actor_list_leaves_unobservable_running_absent(self):
        result = {"actors": [{"id": "peer", "title": "", "runtime": "claude", "enabled": True, "role": "peer"}]}
        with patch("cccc_sdk.client.call_daemon", return_value=ok(result)):
            listed = self.client().actor_list("g_fixture")
        self.assertNotIn("running", listed["actors"][0])


if __name__ == "__main__":
    unittest.main()
