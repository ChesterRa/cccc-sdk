from __future__ import annotations

import unittest
from unittest.mock import patch

from cccc_sdk import CCCCClient
from cccc_sdk.errors import DaemonAPIError
from cccc_sdk.transport import DaemonEndpoint


class Contract0462(unittest.TestCase):
    def client(self):
        return CCCCClient(endpoint=DaemonEndpoint(transport="tcp", host="127.0.0.1", port=1))

    def test_avatar_update_passes_modes_and_preserves_the_stored_actor(self):
        badge = {"text": "Fe", "color": "rust"}
        fixtures = [
            ("badge", {"initials": "Fe", "color": "rust"}, {"avatar_badge": badge}),
            ("badge", {}, {"avatar_badge": badge}),
            ("image", {"path": "./avatar.png", "by": "peer"}, {"avatar_asset_path": "state/blobs/image"}),
            ("default", {}, {"avatar_asset_path": ""}),
        ]
        for mode, options, avatar in fixtures:
            with self.subTest(mode=mode, options=options):
                result = {"actor": {"id": "peer", **avatar}, "event": {"id": "ev_avatar", "kind": "actor.update"}}
                with patch("cccc_sdk.client.call_daemon", return_value={"v": 1, "ok": True, "result": result}) as call:
                    self.assertEqual(
                        self.client().actor_avatar_update(group_id="g1", actor_id="peer", mode=mode, **options),
                        result,
                    )
                    self.assertEqual(call.call_args.kwargs["request"], {
                        "v": 1,
                        "op": "actor_avatar_update",
                        "args": {"group_id": "g1", "actor_id": "peer", "mode": mode, "by": "user", **options},
                    })

    def test_avatar_update_on_an_older_daemon_returns_the_error_once(self):
        response = {"v": 1, "ok": False, "error": {"code": "unknown_op", "message": "unknown operation"}}
        with patch("cccc_sdk.client.call_daemon", return_value=response) as call:
            with self.assertRaises(DaemonAPIError) as raised:
                self.client().actor_avatar_update(group_id="g1", actor_id="peer", mode="default")
            self.assertEqual(raised.exception.code, "unknown_op")
            self.assertEqual(call.call_count, 1)
            self.assertEqual(call.call_args.kwargs["request"]["op"], "actor_avatar_update")

    def test_message_history_preserves_optional_avatar_snapshots(self):
        result = {"messages": [
            {"id": "ev_before", "kind": "chat.message", "data": {"text": "Earlier"}},
            {"id": "ev_after", "kind": "chat.message", "data": {
                "text": "Later",
                "sender_avatar_badge": {"text": "Fe", "color": "rust"},
            }},
        ]}
        with patch("cccc_sdk.client.call_daemon", return_value={"v": 1, "ok": True, "result": result}):
            self.assertEqual(self.client().message_history(group_id="g1", actor_id="peer"), result)
