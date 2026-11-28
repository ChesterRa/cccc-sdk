import type {
  ActorRemoveResult,
  CCCCClient,
  CCCSEvent,
  ChatReplyRequestCancelledEvent,
  UserReplyRequestStatus,
} from '../src/index.js';

declare const client: CCCCClient;
declare const event: CCCSEvent;

const removal: Promise<ActorRemoveResult> = client.actorRemove('g_fixture', 'peer');
const legacyRemoval: ActorRemoveResult = { actor_id: 'peer', event };
const status: UserReplyRequestStatus = {
  question: 'valid', requester: 'unavailable', cancel_reason: 'requester_removed',
};
const decorated: CCCSEvent = { ...event, _user_request: status };
const cancellation: ChatReplyRequestCancelledEvent = {
  ...event,
  kind: 'chat.reply_request.cancelled',
  data: { source_event_id: 'ev_request', reason: 'requester_removed', actor_id: 'peer' },
};
const manualCancellation: ChatReplyRequestCancelledEvent = {
  ...cancellation,
  data: { source_event_id: 'ev_earlier_request' },
};

void [removal, legacyRemoval, decorated, cancellation, manualCancellation];
