from __future__ import annotations

import unittest
from unittest.mock import patch

from cccc_sdk import CCCCClient
from cccc_sdk.transport import DaemonEndpoint


def ok(result):
    return {"v": 1, "ok": True, "result": result}


STATUS = {
    "statuses": {
        "ev_request": {
            "obligation_status": {"user": {"read": False, "replied": True}},
            "user_request": {
                "question": "valid",
                "requester": "available",
                "reply_event_id": "ev_answer",
                "reply_by": "svc:chet",
            },
        },
        "ev_send": {
            "obligation_status": {
                "peer": {
                    "delivery_state": "accepted",
                    "delivery_evidence": "terminal_written",
                },
                "reviewer": {"delivery_state": "", "waiting_reason": "group_paused"},
            },
        },
    }
}


class Contract0460(unittest.TestCase):
    def client(self):
        return CCCCClient(endpoint=DaemonEndpoint(transport="tcp", host="127.0.0.1", port=1))

    def test_unattended_get_passes_through_generic_call(self):
        result = {"unattended": {"enabled": True, "since": "2026-11-23T00:00:00Z"}}
        with patch("cccc_sdk.client.call_daemon", return_value=ok(result)) as call:
            self.assertEqual(self.client().call("unattended_get"), result)
        request = call.call_args.kwargs["request"]
        self.assertEqual(request["op"], "unattended_get")
        self.assertEqual(request["args"], {})

    def test_status_keeps_chet_closure_evidence_and_waiting_reason(self):
        with patch("cccc_sdk.client.call_daemon", return_value=ok(STATUS)) as call:
            got = self.client().call(
                "ledger_statuses", {"group_id": "g_fixture", "event_ids": ["ev_request", "ev_send"]}
            )
        self.assertEqual(got, STATUS)
        self.assertEqual(call.call_args.kwargs["request"]["op"], "ledger_statuses")


if __name__ == "__main__":
    unittest.main()
