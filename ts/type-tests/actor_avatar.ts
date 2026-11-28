import type {
  ActorAvatarBadge,
  ActorAvatarBadgeColor,
  ActorAvatarUpdateOptions,
  ActorAvatarUpdateResult,
  ActorInfo,
  CCCCClient,
  ChatMessageEventData,
} from '../src/index.js';

declare const client: CCCCClient;

const color: ActorAvatarBadgeColor = 'rust';
const badge: ActorAvatarBadge = { text: 'Fe', color };
const member = { groupId: 'g1', actorId: 'peer' };
const options: ActorAvatarUpdateOptions[] = [
  { ...member, mode: 'badge', initials: badge.text, color: badge.color },
  { ...member, mode: 'image', path: './avatar.png', by: 'peer' },
  { ...member, mode: 'default' },
];
const updates: Promise<ActorAvatarUpdateResult>[] = options.map(value => client.actorAvatarUpdate(value));
const actor: ActorInfo = { id: 'peer', avatar_badge: badge };
const legacyActor: ActorInfo = { id: 'peer' };
const message: ChatMessageEventData = { text: 'Hello', sender_avatar_badge: badge };
const legacyMessage: ChatMessageEventData = { text: 'Earlier' };

// @ts-expect-error Image updates require a path on the daemon's filesystem.
client.actorAvatarUpdate({ ...member, mode: 'image' });
// @ts-expect-error Badge colors must belong to the daemon's palette.
client.actorAvatarUpdate({ ...member, mode: 'badge', color: '#ff0000' });

void [updates, actor, legacyActor, message, legacyMessage];
