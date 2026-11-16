from __future__ import annotations

import unittest
from unittest.mock import patch

from cccc_sdk import CCCCClient
from cccc_sdk.errors import DaemonAPIError
from cccc_sdk.transport import DaemonEndpoint


class StagedCapabilityContract(unittest.TestCase):
    def client(self):
        return CCCCClient(endpoint=DaemonEndpoint(transport="tcp", host="127.0.0.1", port=1))

    def test_use_returns_actual_call_with_skipped_writeback_not_old_enable_proof(self):
        actual = {
            "capability_id": "mcp:fixture", "tool_name": "echo", "real_tool_name": "echo",
            "result": {"content": [{"type": "text", "text": "external action completed"}]},
            "state_update_skipped": True, "state_update_skipped_reason": "installation_changed",
            "future_metadata": {"keep": True},
        }
        with patch("cccc_sdk.client.call_daemon", side_effect=[
            {"v": 1, "ok": True, "result": {"enabled": True, "state": "runnable"}},
            {"v": 1, "ok": True, "result": actual},
        ]) as call:
            result = self.client().capability_use(
                group_id="g_fixture", actor_id="member", by="member",
                capability_id="mcp:fixture", tool_name="echo", tool_arguments={"value": 7},
            )
            self.assertEqual(result, actual)
            self.assertNotIn("enabled", result)
            self.assertEqual([c.kwargs["request"]["op"] for c in call.call_args_list],
                             ["capability_enable", "capability_tool_call"])

    def test_conflict_and_uncertainty_details_survive_without_replay(self):
        for code, details in [
            ("capability_conflict", {"reason": "recipe_changed"}),
            ("permission_denied", {"external_action_may_have_occurred": True, "automatic_retry": False}),
        ]:
            with self.subTest(code=code):
                response = {"v": 1, "ok": False, "error": {
                    "code": code, "message": "state changed", "details": details,
                }}
                with patch("cccc_sdk.client.call_daemon", return_value=response) as call:
                    with self.assertRaises(DaemonAPIError) as raised:
                        self.client().capability_tool_call(
                            group_id="g_fixture", tool_name="echo", capability_id="mcp:fixture",
                        )
                    self.assertEqual(raised.exception.code, code)
                    self.assertEqual(raised.exception.details, details)
                    self.assertEqual(raised.exception.raw, response)
                    self.assertEqual(call.call_count, 1)
