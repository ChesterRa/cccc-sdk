/**
 * CCCC SDK type definitions
 */

// ============================================================
// IPC protocol types
// ============================================================

/** IPC request envelope */
export interface DaemonRequest {
  v: 1;
  op: string;
  args?: Record<string, unknown>;
}

/** IPC response envelope */
export interface DaemonResponse {
  v: number;
  ok: boolean;
  result?: Record<string, unknown>;
  error?: DaemonErrorPayload;
}

/** Error payload */
export interface DaemonErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// ============================================================
// Endpoint configuration
// ============================================================

/** Daemon endpoint */
export interface DaemonEndpoint {
  readonly transport: 'unix' | 'tcp' | '';
  readonly path: string;
  readonly host: string;
  readonly port: number;
}

/** Address descriptor (ccccd.addr.json) */
export interface AddressDescriptor {
  v: 1;
  transport: 'unix' | 'tcp';
  path?: string;
  host?: string;
  port?: number;
  pid?: number;
  version?: string;
  ts?: string;
}

// ============================================================
// Event stream types
// ============================================================

/** Event stream item: event */
export interface EventStreamEvent {
  t: 'event';
  event: CCCSEvent;
}

/** Event stream item: heartbeat */
export interface EventStreamHeartbeat {
  t: 'heartbeat';
  ts: string;
}

/** Event stream item: unknown type (forward-compatible) */
export interface EventStreamUnknown {
  t: string;
  [key: string]: unknown;
}

/** Event stream item (discriminated on `t`) */
export type EventStreamItem =
  | EventStreamEvent
  | EventStreamHeartbeat
  | EventStreamUnknown;

/** CCCS event */
export interface CCCSEvent {
  id: string;
  ts: string;
  kind: string;
  group_id: string;
  scope_key?: string;
  by?: string;
  data: Record<string, unknown>;
  /** Projection on ledger reads that request obligation status. */
  _user_request?: UserReplyRequestStatus;
}

/** In-place answer metadata from `ledger_statuses.user_request`. */
export interface UserReplyRequestStatus {
  question: 'valid' | 'none' | 'unavailable';
  requester: 'available' | 'unavailable' | 'unknown' | 'unsupported';
  reply_event_id?: string;
  reply_by?: 'user' | 'svc:chet';
  reply_route?: 'composer';
  /** Present when a system cancellation after Actor removal closed the obligation. */
  cancel_reason?: 'requester_removed';
}

// ============================================================
// Strongly-typed event data (B3)
// ============================================================

/** Valid stored question shape (CCCS §6.4); limits are enforced by the daemon. */
export interface ReplyQuestionV1 {
  v: 1;
  context?: string;
  prompt: string;
  options?: {
    id: 'A' | 'B' | 'C' | 'D';
    label: string;
    consequence?: string;
  }[];
  recommended?: { option_id: string; reason: string };
}

/** Original mutually exclusive choice or free-text answer. */
export type ReplyAnswerV1 =
  | { v: 1; option_id: string; text?: never; note?: never }
  | { v: 1; text: string; option_id?: never; note?: never };

/** Selected option plus a nonempty note, preserved exactly as written. */
export interface ReplyAnswerV2 {
  v: 2;
  option_id: string;
  note: string;
  text?: never;
}

export type ReplyAnswer = ReplyAnswerV1 | ReplyAnswerV2;

/** Data payload for `chat.message` events */
export interface ChatMessageEventData {
  text: string;
  /** Host attribution for a verified voice transcript. Not a send option. */
  readonly origin?: 'voice_relay';
  insight?: string | null;
  format?: string;
  /** Absent only on immutable messages written before the current contract. */
  message_mode?: MessageMode;
  to?: string[];
  reply_to?: string | null;
  quote_text?: string | null;
  source_platform?: string | null;
  source_user_name?: string | null;
  source_user_id?: string | null;
  mention_user_ids?: string[] | null;
  sender_title?: string | null;
  sender_runtime?: string | null;
  sender_avatar_path?: string | null;
  sender_avatar_badge?: ActorAvatarBadge | null;
  src_instance_id?: string | null;
  src_instance_name?: string | null;
  src_group_title?: string | null;
  src_group_id?: string | null;
  src_event_id?: string | null;
  src_by?: string | null;
  remote_reply_to?: string[] | null;
  dst_instance_id?: string | null;
  dst_instance_name?: string | null;
  dst_group_title?: string | null;
  dst_actor_titles?: Record<string, string>;
  dst_group_id?: string | null;
  dst_to?: string[] | null;
  dst_message_mode?: MessageMode | null;
  refs?: unknown[];
  attachments?: unknown[];
  /** Validate the stored shape and generated text per CCCS §6.4 before showing a choice UI. */
  question?: ReplyQuestionV1;
  /** Written only by the daemon's reply_request_answer operation. */
  answer?: ReplyAnswer;
  thread?: string;
  stream_id?: string | null;
  pending_event_id?: string | null;
  client_id?: string | null;
  suggested_user_message?: string | null;
}

/** Data payload for `mail.read` events */
export interface MailReadEventData {
  actor_id: string;
  event_id: string;
}

/** Data payload for `chat.cross_group_receipt` events. */
export interface ChatCrossGroupReceiptEventData {
  source_event_id: string;
  dst_group_id: string;
  dst_event_id?: string;
  remote_event_id?: string;
  registration_id?: string;
  idempotency_key?: string;
  status?: string;
}

/** Data payload for `chat.reply_request.cancelled` events. */
export interface ChatReplyRequestCancelledEventData {
  source_event_id: string;
  reason?: 'requester_removed';
  /** The removed requester, present with `requester_removed`. */
  actor_id?: string;
}

/** Data payload for `notify.reminder` events */
export interface NotifyReminderEventData {
  rule_id: string;
  title?: string;
  message?: string;
  snippet?: string;
  priority?: string;
}

/** A chat.message event with strongly-typed data */
export interface ChatMessageEvent extends CCCSEvent {
  kind: 'chat.message';
  data: ChatMessageEventData & Record<string, unknown>;
}

/** A mail.read event with strongly-typed data */
export interface MailReadEvent extends CCCSEvent {
  kind: 'mail.read';
  data: MailReadEventData & Record<string, unknown>;
}

/** A cross-group delivery receipt with strongly-typed data. */
export interface ChatCrossGroupReceiptEvent extends CCCSEvent {
  kind: 'chat.cross_group_receipt';
  data: ChatCrossGroupReceiptEventData & Record<string, unknown>;
}

/** A reply-request cancellation with strongly-typed data. */
export interface ChatReplyRequestCancelledEvent extends CCCSEvent {
  kind: 'chat.reply_request.cancelled';
  data: ChatReplyRequestCancelledEventData & Record<string, unknown>;
}

/** Type guard: is this event a chat.message? */
export function isChatMessageEvent(event: CCCSEvent): event is ChatMessageEvent {
  return event.kind === 'chat.message';
}

/** Type guard: is this event a mail.read? */
export function isMailReadEvent(event: CCCSEvent): event is MailReadEvent {
  return event.kind === 'mail.read';
}

/** Type guard: is this event a chat.cross_group_receipt? */
export function isChatCrossGroupReceiptEvent(event: CCCSEvent): event is ChatCrossGroupReceiptEvent {
  return event.kind === 'chat.cross_group_receipt';
}

/** Type guard: is this stream item an event? */
export function isStreamEvent(item: EventStreamItem): item is EventStreamEvent {
  return item.t === 'event' && 'event' in item;
}

/** Type guard: is this stream item a heartbeat? */
export function isStreamHeartbeat(item: EventStreamItem): item is EventStreamHeartbeat {
  return item.t === 'heartbeat';
}

// ============================================================
// Client options
// ============================================================

/** Client initialization options */
export interface CCCCClientOptions {
  ccccHome?: string;
  endpoint?: DaemonEndpoint;
  timeoutMs?: number;
}

/** Compatibility check options */
export interface CompatibilityOptions {
  requireIpcV?: number;
  requireCapabilities?: Record<string, boolean>;
  requireOps?: string[];
}

// ============================================================
// Operation argument types
// ============================================================

/**
 * Structured chat-message reference (task_ref, presentation_ref, file/url/commit/text).
 * Daemon accepts arbitrary `kind` values; the typed forms are the most common.
 */
export type MessageRef =
  | ConnectGroupRef
  | { kind: 'file'; path: string; title?: string; sha?: string; bytes?: number; [extra: string]: unknown }
  | { kind: 'url'; url: string; title?: string; [extra: string]: unknown }
  | { kind: 'commit'; sha: string; title?: string; [extra: string]: unknown }
  | { kind: 'text'; title?: string; [extra: string]: unknown }
  | { kind: 'task_ref'; task_id: string; title?: string; status?: string; waiting_on?: string; handoff_to?: string; [extra: string]: unknown }
  | { kind: 'presentation_ref'; slot_id?: string; title?: string; source_label?: string; source_ref?: string; [extra: string]: unknown }
  | { kind: string; [extra: string]: unknown };

/** Chat-message attachment metadata (payload stored under blobs/) */
export interface MessageAttachment {
  kind?: 'text' | 'image' | 'file';
  path?: string;
  title?: string;
  mime_type?: string;
  bytes?: number;
  sha256?: string;
  [extra: string]: unknown;
}

/** Send message options */
export type MessageMode = 'send' | 'request_reply' | 'mail';
export type ReplyMessageMode = 'send' | 'mail';

export interface SendOptions {
  groupId: string;
  text: string;
  mode: MessageMode;
  insight?: string;
  suggestedUserMessage?: string;
  by?: string;
  to?: string[];
  path?: string;
  refs?: MessageRef[];
  attachments?: MessageAttachment[];
  clientId?: string;
  requirePeerInsight?: boolean;
}

/** Upload active-scope files and send them in one chat message. */
export interface SendFilesOptions {
  groupId: string;
  paths: string[];
  mode: MessageMode;
  text?: string;
  insight?: string;
  by?: string;
  to?: string[];
  clientId?: string;
  /** Local member to user, in request_reply mode. The daemon assigns option IDs. */
  question?: {
    v: 1;
    prompt: string;
    options?: { label: string; consequence?: string }[];
    recommended?: { option_id: 'A' | 'B' | 'C' | 'D'; reason: string };
  };
}

/** Send-cross-group options */
export interface SendCrossGroupOptions {
  groupId: string;
  dstGroupId: string;
  text: string;
  mode: MessageMode;
  insight?: string;
  by?: string;
  to?: string[];
  requirePeerInsight?: boolean;
}

/** Reply message options */
export interface ReplyOptions {
  groupId: string;
  replyTo: string;
  text: string;
  /** Defaults to Send. Mail is valid only when every reply recipient is an agent. */
  mode?: ReplyMessageMode;
  insight?: string;
  suggestedUserMessage?: string;
  by?: string;
  to?: string[];
  refs?: MessageRef[];
  attachments?: MessageAttachment[];
  clientId?: string;
  requirePeerInsight?: boolean;
}

/**
 * Tracked-delegation: atomically create a task and send the linked chat message.
 * Daemon ensures task.create + send happen as one unit with idempotency replay.
 */
export interface TrackedSendOptions {
  groupId: string;
  text: string;
  insight?: string;
  /** Falls back to a compact derivation from text if omitted. */
  title?: string;
  by?: string;
  to?: string[];
  path?: string;
  /** Task-domain priority. The linked visible message always uses Send. */
  taskPriority?: string;
  /** Used to dedupe retries. Daemon caches the result of the first successful call. */
  idempotencyKey?: string;
  outcome?: string;
  /** Initial task status. Default 'planned'. */
  status?: string;
  /** What the task is waiting on. Default 'actor' when assignee is set, else 'none'. */
  waitingOn?: string;
  /** 'free' | 'standard' | 'optimization'. Default 'standard'. */
  taskType?: string;
  checklist?: Array<Record<string, unknown>>;
  notes?: string;
  blockedBy?: string[];
  handoffTo?: string;
  assignee?: string;
  refs?: MessageRef[];
  requirePeerInsight?: boolean;
}

/** Task list (returns either all tasks or one task plus its children). */
export interface TaskListOptions {
  groupId: string;
  taskId?: string;
  taskIds?: string[];
  status?: 'planned' | 'active' | 'done' | 'archived';
  statuses?: Array<'planned' | 'active' | 'done' | 'archived'>;
  query?: string;
  /** Use `__unassigned__` for tasks without an assignee. */
  assignee?: string;
  attention?: 'blocked' | 'waiting_user' | 'handoff' | 'unassigned';
  offset?: number;
  /** Page size from 1 through 100. */
  limit?: number;
  includeIndex?: boolean;
}

/** Built-in actor kind flag. */
export type ActorInternalKind = 'voice_secretary';

/** Older daemons use app_server for a managed session. */
export type ActorRuntimeStateSource = 'terminal' | 'managed_session' | 'external_session' | 'app_server';

export type ActorRuntimeMode = 'default' | 'acp';

/** Known agent runtimes. Allow string for forward compatibility. */
export type AgentRuntime =
  | 'amp'
  | 'antigravity'
  | 'auggie'
  | 'claude'
  | 'cline'
  | 'codex'
  | 'deepseek'
  | 'copilot'
  | 'devin'
  | 'kiro'
  | 'kilo'
  | 'droid'
  | 'grok'
  | 'hermes'
  | 'kimi'
  | 'omp'
  | 'opencode'
  | 'pi'
  | 'qoder'
  | 'vibe'
  | 'web_model'
  | 'chatgpt_dots'
  | 'grok_web_model'
  | 'custom'
  | (string & {});

/** Stored Voice library; reading does not discover files or reconcile content. */
export interface VoiceDocumentLibraryResult {
  folders: Array<{ folder_id: string; name: string }>;
  root_order: string[];
  documents: Array<Record<string, unknown>>;
}

export interface VoiceDocumentLibraryUpdateOptions {
  groupId: string;
  by?: string;
  action: 'create_folder' | 'rename_folder' | 'remove_folder' | 'reorder_root' | 'rename' | 'move' | 'restore';
  /** Required for create_folder, rename_folder and rename. */
  name?: string;
  /** Folder target; an empty string moves a document to root. */
  folderId?: string;
  /** Registered document path for rename, move and restore. */
  documentPath?: string;
  /** Mixed folder:<id> / document:<path> keys. [] clears ordering. */
  rootOrder?: string[];
}

/** Add actor options */
export interface ActorAddOptions {
  groupId: string;
  actorId?: string;
  title?: string;
  /** Operator-maintained label. Daemons before 0.4.46 silently ignore it. */
  modelLabel?: string;
  runtime?: AgentRuntime;
  /** Omit to use the daemon's default for the selected runtime. */
  runtimeMode?: ActorRuntimeMode;
  command?: string[];
  env?: Record<string, string>;
  envPrivate?: Record<string, string>;
  capabilityAutoload?: string[];
  capabilityHidden?: string[];
  profileId?: string;
  profileScope?: 'global' | 'user';
  profileOwner?: string;
  defaultScopeKey?: string;
  submit?: 'enter' | 'newline' | 'none' | (string & {});
  by?: string;
}

/** Update actor options */
export interface ActorUpdateOptions {
  groupId: string;
  actorId: string;
  patch?: Record<string, unknown>;
  profileId?: string;
  profileAction?: 'convert_to_custom';
  by?: string;
}

/** Colors accepted by the daemon for an initials avatar. */
export type ActorAvatarBadgeColor =
  | 'slate'
  | 'rust'
  | 'amber'
  | 'olive'
  | 'teal'
  | 'cobalt'
  | 'plum'
  | 'rose';

/** The initials and palette color stored on an Actor or recorded in a message. */
export interface ActorAvatarBadge {
  text: string;
  color: ActorAvatarBadgeColor;
}

/** Avatar updates use paths on the daemon's filesystem. */
export type ActorAvatarUpdateOptions = {
  groupId: string;
  actorId: string;
  by?: string;
} & (
  | { mode: 'badge'; initials?: string; color?: ActorAvatarBadgeColor }
  | { mode: 'image'; path: string }
  | { mode: 'default' }
);

/** Destructive clean replacement of a group; confirmation must equal groupId. */
export interface GroupResetOptions {
  groupId: string;
  confirmGroupId: string;
  by?: string;
}

/** Create or replace a non-empty group startup preamble override. */
export interface GroupPreambleSetOptions {
  groupId: string;
  content: string;
  by?: string;
}

/** Delete the group startup preamble override and restore the built-in body. */
export interface GroupPreambleResetOptions {
  groupId: string;
  confirm: 'preamble';
  by?: string;
}

/** Headless-actor runtime status. */
export type HeadlessStatus = 'idle' | 'working' | 'waiting' | 'stopped';

/** Headless status read options */
export interface HeadlessStatusOptions {
  groupId: string;
  actorId: string;
}

/** Headless set-status options */
export interface HeadlessSetStatusOptions {
  groupId: string;
  actorId: string;
  status: HeadlessStatus;
  taskId?: string;
}

/** Group copy: export the current group as a portable package. */
export interface GroupCopyExportOptions {
  groupId: string;
  by?: string;
}

export interface RemoteAccessOptions {
  by?: string;
}

export interface RemoteAccessConfigureOptions extends RemoteAccessOptions {
  provider?: 'off' | 'manual' | 'tailscale';
  mode?: string;
  requireAccessToken?: boolean;
  webHost?: string;
  webPort?: number;
  webPublicUrl?: string;
}

/** Group copy: preview what would be imported from a package. */
export type GroupCopyPackageInput =
  | { packageB64: string; packagePath?: never }
  | { packageB64?: never; packagePath: string };

export type GroupCopyPreviewImportOptions = GroupCopyPackageInput;

/** Group copy: apply a previously exported package as a new group. */
export type GroupCopyImportOptions = GroupCopyPackageInput & {
  workspaceRoot?: string;
  title?: string;
};

/** Capability visibility (per-actor hide/show). */
export interface CapabilityVisibilityOptions {
  groupId: string;
  capabilityId: string;
  hidden?: boolean;
  actorId?: string;
  reason?: string;
  by?: string;
}

/** Capability install target — accepts capability_id or a remote source URI. */
export interface CapabilityInstallTargetOptions {
  groupId: string;
  target: string;
  actorId?: string;
  scope?: 'actor' | 'group' | 'session';
  ttlSeconds?: number;
  reason?: string;
  by?: string;
}

/** Capability source delete. */
export interface CapabilitySourceDeleteOptions {
  groupId: string;
  sourceId: 'manual_import' | 'agent_self_proposed' | 'github_import' | 'url_import' | 'local_import';
  reason?: string;
  actorId?: string;
  by?: string;
}

/** Presentation table content. */
export interface PresentationTableData {
  columns: string[];
  rows: string[][];
}

/** Presentation card types supported by the daemon. */
export type PresentationCardType =
  | 'markdown'
  | 'table'
  | 'image'
  | 'pdf'
  | 'file'
  | 'web_preview';

/** Presentation get. */
export interface PresentationGetOptions {
  groupId: string;
}

/** Presentation publish options. Pick one content source. */
export interface PresentationPublishOptions {
  groupId: string;
  by?: string;
  slot?: string;
  title?: string;
  summary?: string;
  sourceLabel?: string;
  sourceRef?: string;
  cardType?: PresentationCardType;
  content?: string;
  path?: string;
  url?: string;
  blobRelPath?: string;
  table?: PresentationTableData;
}

/** Presentation clear options. */
export interface PresentationClearOptions {
  groupId: string;
  slot?: string;
  by?: string;
}

/** Open a browser-backed presentation surface. */
export interface PresentationBrowserOpenOptions {
  groupId: string;
  slot: string;
  url: string;
  width?: number;
  height?: number;
  by?: string;
}

export interface PresentationBrowserInfoOptions {
  groupId: string;
  slot?: string;
}

export interface PresentationBrowserCloseOptions {
  groupId: string;
  slot?: string;
  by?: string;
}

/** Built-in assistant lifecycle. */
export type AssistantLifecycle =
  | 'disabled'
  | 'idle'
  | 'running'
  | 'working'
  | 'waiting'
  | 'failed';

/** Built-in assistant id supported by CCCC v0.4.32. */
export type AssistantId = 'voice_secretary';

/** Read assistant state. */
export interface AssistantStateOptions {
  groupId: string;
  assistantId?: AssistantId;
  promptRequestId?: string;
}

export type AssistantVoiceRecordingLeaseAction = 'acquire' | 'heartbeat' | 'release' | 'status';

/** Acquire, refresh, release, or inspect the daemon-owned Voice Secretary recording lease. */
export interface AssistantVoiceRecordingLeaseOptions {
  groupId: string;
  action: AssistantVoiceRecordingLeaseAction;
  by?: string;
  ownerId?: string;
  leaseId?: string;
  ttlSeconds?: number;
  captureMode?: string;
  recognitionBackend?: string;
}

/** Update assistant settings (patch). */
export interface AssistantSettingsUpdateOptions {
  groupId: string;
  assistantId: AssistantId;
  patch: Record<string, unknown>;
  by?: string;
}

/** Update assistant runtime status. */
export interface AssistantStatusUpdateOptions {
  groupId: string;
  assistantId: AssistantId;
  lifecycle: AssistantLifecycle;
  health?: Record<string, unknown>;
  by?: string;
}

/** Global observability settings update. */
export interface ObservabilityUpdateOptions {
  patch: Record<string, unknown>;
  by?: string;
}

/** Branding settings update. */
export interface BrandingUpdateOptions {
  patch: Record<string, unknown>;
  by?: string;
}

/** Daemon-wide diagnostics snapshot. */
export interface DebugSnapshotOptions {
  groupId: string;
  by?: string;
}

/** Tail logs from a daemon component. */
export interface DebugTailLogsOptions {
  component: string;
  groupId?: string;
  lines?: number;
  by?: string;
}

/** Clear logs for a daemon component. */
export interface DebugClearLogsOptions {
  component: string;
  groupId?: string;
  by?: string;
}

/** Read PTY transcript tail. */
export interface TerminalTailOptions {
  groupId: string;
  actorId: string;
  maxChars?: number;
  stripAnsi?: boolean;
  compact?: boolean;
  by?: string;
}

/** Read a cursor-paginated PTY transcript page. */
export interface TerminalHistoryOptions {
  renderBefore?: number;
  groupId: string;
  actorId: string;
  before?: number;
  limitBytes?: number;
  stripAnsi?: boolean;
  compact?: boolean;
  by?: string;
}

/** Read raw terminal output produced after a cursor. */
export interface TerminalSinceOptions {
  groupId: string;
  actorId: string;
  after: number;
  limitBytes?: number;
  by?: string;
}

/** Capture the bounded ANSI screen and its raw cursor boundary. */
export interface TerminalSnapshotOptions {
  groupId: string;
  actorId: string;
  limitBytes?: number;
  by?: string;
}

export interface WebModelRuntimeRecoverTurnOptions {
  groupId: string;
  actorId: string;
  eventIds: string[];
}

/** Clear PTY backlog. */
export interface TerminalClearOptions {
  groupId: string;
  actorId: string;
  by?: string;
}

/** Ledger snapshot (durable point-in-time). */
export interface LedgerSnapshotOptions {
  groupId: string;
  by?: string;
  reason?: string;
}

/** Ledger compaction. */
export interface LedgerCompactOptions {
  groupId: string;
  by?: string;
  reason?: string;
  force?: boolean;
}

/** Emit a chat.stream event (start/update/end). */
export interface StreamEmitOptions {
  groupId: string;
  op: 'start' | 'update' | 'end';
  by: string;
  streamId?: string;
  text?: string;
  format?: 'plain' | 'markdown';
  seq?: number;
  to?: string[];
  replyTo?: string;
  clientId?: string;
}

/** Write a system.notify event directly. */
export interface SystemNotifyOptions {
  groupId: string;
  message?: string;
  title?: string;
  kind?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  targetActorId?: string;
  imVisibility?: 'internal' | 'public';
  context?: Record<string, unknown>;
  by?: string;
}

/** Reconcile the group registry against on-disk state. */
export interface RegistryReconcileOptions {
  removeMissing?: boolean;
}

/** Detach a scope from a group. */
export interface GroupDetachScopeOptions {
  groupId: string;
  scopeKey: string;
  by?: string;
}

/** Remove the stale `cccc` MCP entry from the Hermes profile the user's `hermes` selects. */
export interface RuntimeHermesPrepareOptions {
  cwd?: string;
}

/** @deprecated Since 0.4.61 `runtime_hermes_mcp_test` takes no arguments. */
export type RuntimeHermesMcpTestOptions = Record<string, never>;

/** Optional fences for `shutdown`. */
export interface ShutdownOptions {
  /** Must match the receiving daemon PID, or it returns `daemon_owner_mismatch`. */
  expectedPid?: number;
  /** UUID echoed in the receipt; the daemon generates one when omitted. */
  requestId?: string;
}

/** Options for `shutdown_preserving_agents`. */
export interface ShutdownPreservingAgentsOptions extends ShutdownOptions {
  /** Attended-update transaction and candidate build, passed through unchanged. */
  update?: Record<string, unknown>;
}

/**
 * Async-result envelope merged into many long-running ops' results.
 *
 * Consumers typically check `completed`; if `false`, the operation was accepted
 * and clients should subscribe to `events_stream` for `completion_signal` rather
 * than poll. See `spec/CCCC_DAEMON_IPC_V1.md` for details.
 */
export interface AsyncResultEnvelope {
  accepted: boolean;
  completed: boolean;
  queued?: boolean;
  background?: boolean;
  completion_signal?: string;
  recommended_next_action?: string;
  polling_discouraged?: boolean;
  wait_guidance?: string;
}

/** Actor private env vars (secrets, runtime-only) */
export interface ActorEnvPrivateUpdateOptions {
  groupId: string;
  actorId: string;
  by?: string;
  set?: Record<string, string>;
  unset?: string[];
  clear?: boolean;
}

/** Actor profile payload (upsert/get/list item core fields) */
export interface ActorProfileCapabilityDefaults {
  autoloadCapabilities?: string[];
  defaultScope?: 'actor' | 'session';
  sessionTtlSeconds?: number;
}

/** Actor profile payload (upsert/get/list item core fields) */
export interface ActorProfile {
  id?: string;
  name: string;
  runtime: string;
  runtime_mode?: ActorRuntimeMode;
  runner: 'pty' | 'headless';
  command?: string[] | string;
  submit?: 'enter' | 'newline' | 'none';
  env?: Record<string, string>;
  capabilityDefaults?: ActorProfileCapabilityDefaults | null;
  created_at?: string;
  updated_at?: string;
  revision?: number;
  usage_count?: number;
}

/** Actor profile usage record */
export interface ActorProfileUsage {
  consumer?: 'voice_secretary' | 'chet';
  group_id: string;
  group_title?: string;
  actor_id: string;
  actor_title?: string;
}

/** Actor profile upsert options */
export interface ActorProfileUpsertOptions {
  profile: Omit<ActorProfile, 'runner' | 'runtime_mode'> & {
    runtimeMode?: ActorRuntimeMode;
    /** The daemon derives the runner from the runtime and mode. */
    runner?: ActorProfile['runner'];
  };
  by?: string;
  expectedRevision?: number;
}

/** Actor profile secret update options */
export interface ActorProfileSecretUpdateOptions {
  profileId: string;
  by?: string;
  set?: Record<string, string>;
  unset?: string[];
  clear?: boolean;
}

/** Copy one actor's runtime env (public + private) into a profile's private env */
export interface ActorProfileSecretCopyFromActorOptions {
  profileId: string;
  groupId: string;
  actorId: string;
  by?: string;
}

/** Copy one profile's secret map into another profile */
export interface ActorProfileSecretCopyFromProfileOptions {
  profileId: string;
  sourceProfileId: string;
  by?: string;
}

/** Create group options */
export interface GroupCreateOptions {
  title?: string;
  topic?: string;
  by?: string;
}

/** Update group options */
export interface GroupUpdateOptions {
  groupId: string;
  patch: Record<string, unknown>;
  by?: string;
}

/** Capability overview options */
export interface CapabilityOverviewOptions {
  groupId?: string;
  locale?: string;
  query?: string;
  limit?: number;
  offset?: number;
  kind?: string;
  policy?: string;
  sourceId?: string;
  includeIndexed?: boolean;
}

/** Explicit, user-initiated replacement of one global MCP installation. */
export interface CapabilityUpdateOptions {
  capabilityId: string;
  expectedRecipeFingerprint: string;
  by?: string;
}

/** Capability search options */
export interface CapabilitySearchOptions {
  groupId: string;
  actorId?: string;
  by?: string;
  query?: string;
  /** Browse member-eligible release recommendations; query still narrows the results. */
  recommended?: boolean;
}

/** Capability enable/disable options */
export interface CapabilityEnableOptions {
  groupId?: string;
  capabilityId: string;
  scope?: 'group' | 'actor' | 'session';
  enabled?: boolean;
  cleanup?: boolean;
  prepare?: boolean;
  reason?: string;
  ttlSeconds?: number;
  by?: string;
  actorId?: string;
}

/** Capability block/unblock options */
export interface CapabilityBlockOptions {
  groupId: string;
  capabilityId: string;
  scope?: 'group' | 'global';
  blocked?: boolean;
  ttlSeconds?: number;
  reason?: string;
  by?: string;
  actorId?: string;
}

/** Capability state options */
export interface CapabilityStateOptions {
  groupId?: string;
  actorId?: string;
  by?: string;
  locale?: string;
}

/** Capability allowlist overlay merge mode */
export type CapabilityAllowlistMode = 'patch' | 'replace';

/** Capability allowlist read options */
export interface CapabilityAllowlistGetOptions {
  by?: string;
}

/** Capability allowlist dry-run validation options */
export interface CapabilityAllowlistValidateOptions {
  mode?: CapabilityAllowlistMode;
  patch?: Record<string, unknown>;
  overlay?: Record<string, unknown>;
}

/** Capability allowlist update options */
export interface CapabilityAllowlistUpdateOptions {
  by?: string;
  mode?: CapabilityAllowlistMode;
  expectedRevision?: string;
  patch?: Record<string, unknown>;
  overlay?: Record<string, unknown>;
}

/** Capability allowlist reset options */
export interface CapabilityAllowlistResetOptions {
  by?: string;
}

/** Capability import options */
export interface CapabilityImportOptions {
  groupId: string;
  record: Record<string, unknown>;
  by?: string;
  actorId?: string;
  dryRun?: boolean;
  probe?: boolean;
  enableAfterImport?: boolean;
  scope?: 'group' | 'actor' | 'session';
  ttlSeconds?: number;
  reason?: string;
}

/** Capability uninstall options */
export interface CapabilityUninstallOptions {
  groupId: string;
  capabilityId: string;
  reason?: string;
  by?: string;
  actorId?: string;
}

/** Capability dynamic-tool call options */
export interface CapabilityToolCallOptions {
  groupId: string;
  toolName: string;
  capabilityId?: string;
  arguments?: Record<string, unknown>;
  actorId?: string;
  by?: string;
}

/** Supported Group Space provider */
export type GroupSpaceProvider = 'notebooklm';

/** Group Space lane */
export type GroupSpaceLane = 'work' | 'memory';

/** Group Space status options */
export interface GroupSpaceStatusOptions {
  groupId: string;
  provider?: GroupSpaceProvider;
}

/** Group Space spaces options */
export interface GroupSpaceSpacesOptions {
  groupId: string;
  provider?: GroupSpaceProvider;
}

/** Group Space capability matrix options */
export interface GroupSpaceCapabilitiesOptions {
  groupId: string;
  provider?: GroupSpaceProvider;
}

/** Group Space bind options */
export interface GroupSpaceBindOptions {
  groupId: string;
  lane: GroupSpaceLane;
  action?: 'bind' | 'unbind';
  remoteSpaceId?: string;
  provider?: GroupSpaceProvider;
  by?: string;
}

/** Group Space ingest options */
export interface GroupSpaceIngestOptions {
  groupId: string;
  lane: GroupSpaceLane;
  payload?: Record<string, unknown>;
  kind?: 'context_sync' | 'resource_ingest';
  idempotencyKey?: string;
  provider?: GroupSpaceProvider;
  by?: string;
}

/** Group Space query options */
export interface GroupSpaceQueryOptions {
  groupId: string;
  lane: GroupSpaceLane;
  query: string;
  options?: Record<string, unknown>;
  provider?: GroupSpaceProvider;
}

/** Group Space source-management options */
export interface GroupSpaceSourcesOptions {
  groupId: string;
  lane: GroupSpaceLane;
  action?: 'list' | 'refresh' | 'rename' | 'delete';
  sourceId?: string;
  newTitle?: string;
  provider?: GroupSpaceProvider;
  by?: string;
}

/** Group Space artifact options */
export interface GroupSpaceArtifactOptions {
  groupId: string;
  lane: GroupSpaceLane;
  action?: 'list' | 'generate' | 'download';
  kind?: 'audio' | 'video' | 'report' | 'study_guide' | 'quiz' | 'flashcards' | 'infographic' | 'slide_deck' | 'data_table' | 'mind_map';
  options?: Record<string, unknown>;
  wait?: boolean;
  saveToSpace?: boolean;
  outputPath?: string;
  outputFormat?: 'json' | 'markdown' | 'html' | 'pdf' | 'pptx' | 'csv';
  artifactId?: string;
  timeoutSeconds?: number;
  initialInterval?: number;
  maxInterval?: number;
  provider?: GroupSpaceProvider;
  by?: string;
}

/** Group Space job-management options */
export interface GroupSpaceJobsOptions {
  groupId: string;
  lane: GroupSpaceLane;
  action?: 'list' | 'retry' | 'cancel';
  jobId?: string;
  state?: 'pending' | 'running' | 'succeeded' | 'failed' | 'canceled';
  limit?: number;
  provider?: GroupSpaceProvider;
  by?: string;
}

/** Group Space sync options */
export interface GroupSpaceSyncOptions {
  groupId: string;
  lane: GroupSpaceLane;
  provider?: GroupSpaceProvider;
  by?: string;
}

/** Provider credential status options */
export interface GroupSpaceProviderCredentialStatusOptions {
  provider?: GroupSpaceProvider;
  by?: string;
}

/** Provider credential update options */
export interface GroupSpaceProviderCredentialUpdateOptions {
  provider?: GroupSpaceProvider;
  by?: string;
  authJson?: string;
  clear?: boolean;
}

/** Provider health check options */
export interface GroupSpaceProviderHealthCheckOptions {
  provider?: GroupSpaceProvider;
  by?: string;
  authJson?: string;
}

/** Provider auth flow options */
export interface GroupSpaceProviderAuthOptions {
  provider?: GroupSpaceProvider;
  action?: 'status' | 'start' | 'cancel' | 'disconnect';
  timeoutSeconds?: number;
  projected?: boolean;
  by?: string;
}

/** Automation notify priority */
export type AutomationNotifyPriority = 'low' | 'normal' | 'high' | 'urgent';

/** Automation trigger (interval) */
export interface AutomationTriggerInterval {
  kind: 'interval';
  every_seconds: number;
  /** Stop after this many notification firings; must be positive. */
  max_runs?: number;
}

/** Automation trigger (cron) */
export interface AutomationTriggerCron {
  kind: 'cron';
  cron: string;
  timezone?: string;
  /** Stop after this many notification firings; must be positive. */
  max_runs?: number;
}

/** Automation trigger (one-time) */
export interface AutomationTriggerAt {
  kind: 'at';
  at: string;
}

/** Automation trigger */
export type AutomationTrigger =
  | AutomationTriggerInterval
  | AutomationTriggerCron
  | AutomationTriggerAt;

/** Automation action (notify) */
export interface AutomationActionNotify {
  kind: 'notify';
  title?: string;
  snippet_ref?: string | null;
  message?: string;
  priority?: AutomationNotifyPriority;
}

/** Automation action (group state) */
export interface AutomationActionGroupState {
  kind: 'group_state';
  state: 'active' | 'idle' | 'paused' | 'stopped';
}

/** Automation action (actor control) */
export interface AutomationActionActorControl {
  kind: 'actor_control';
  operation: 'start' | 'stop' | 'restart';
  targets?: string[];
}

/** Automation action */
export type AutomationAction =
  | AutomationActionNotify
  | AutomationActionGroupState
  | AutomationActionActorControl;

/** Automation rule */
export interface AutomationRule {
  id: string;
  enabled?: boolean;
  scope?: 'group' | 'personal';
  owner_actor_id?: string | null;
  to?: string[];
  trigger?: AutomationTrigger;
  action?: AutomationAction;
}

/** Automation ruleset */
export interface AutomationRuleSet {
  rules: AutomationRule[];
  snippets: Record<string, string>;
}

/** Automation manage action: create rule */
export interface AutomationManageCreateRule {
  type: 'create_rule';
  rule: AutomationRule;
}

/** Automation manage action: update rule */
export interface AutomationManageUpdateRule {
  type: 'update_rule';
  rule: AutomationRule;
}

/** Automation manage action: toggle rule */
export interface AutomationManageSetRuleEnabled {
  type: 'set_rule_enabled';
  rule_id: string;
  enabled: boolean;
}

/** Automation manage action: delete rule */
export interface AutomationManageDeleteRule {
  type: 'delete_rule';
  rule_id: string;
}

/** Automation manage action: replace all */
export interface AutomationManageReplaceAllRules {
  type: 'replace_all_rules';
  ruleset: AutomationRuleSet;
}

/** Automation manage action */
export type AutomationManageAction =
  | AutomationManageCreateRule
  | AutomationManageUpdateRule
  | AutomationManageSetRuleEnabled
  | AutomationManageDeleteRule
  | AutomationManageReplaceAllRules;

/** Run a saved notification rule once without changing its schedule. */
export interface GroupAutomationRunNowOptions {
  groupId: string;
  ruleId: string;
  by?: string;
  expectedVersion?: number;
}

/** Group automation update options */
export interface GroupAutomationUpdateOptions {
  groupId: string;
  ruleset: AutomationRuleSet;
  by?: string;
  expectedVersion?: number;
}

/** Group automation incremental-manage options */
export interface GroupAutomationManageOptions {
  groupId: string;
  by?: string;
  expectedVersion?: number;
  actions: AutomationManageAction[];
}

/** Group automation reset options */
export interface GroupAutomationResetBaselineOptions {
  groupId: string;
  by?: string;
  expectedVersion?: number;
}

/** Read or peek at an actor Inbox. Reading advances the read cursor. */
export interface InboxOptions {
  groupId: string;
  actorId: string;
  by?: string;
  limit?: number;
}

/** Group-wide current awaiting Mail, with an inclusive RFC3339 age cutoff. */
export interface InboxSummaryOptions {
  groupId: string;
  cutoff: string;
  by?: string;
}

export interface InboxSummaryResult {
  group_id: string;
  observed_at: string;
  cutoff: string;
  actors: Array<{
    actor_id: string;
    awaiting_count: number;
    overdue_count: number;
    oldest_awaiting_at: string | null;
    oldest_age_seconds: number | null;
  }>;
}

/** Inspect actor-visible chat history without consuming Mail. */
export interface MessageHistoryOptions extends InboxOptions {
  mode?: 'all' | MessageMode;
  query?: string;
  /** Requires CCCC 0.4.50 or later; older daemons silently ignore this filter. */
  sender?: string;
  beforeEventId?: string;
}

/** A team-review lead, not a measure of a member's value. */
export interface GroupActivityCounts {
  messages_sent: number;
  messages_to_user: number;
  /** Scheduled ledger events, not confirmed delivery or model turns. */
  scheduled_notices: number;
  last_message_at: string;
}

export interface GroupActivityOptions {
  groupId: string;
  days?: number;
  by?: string;
}

export interface GroupActivityResult {
  days: number;
  since: string;
  user: GroupActivityCounts;
  members: Array<GroupActivityCounts & { actor_id: string; tasks_open: number }>;
}

export interface MessageHistoryExactOptions {
  groupId: string;
  actorId: string;
  eventId: string;
  by?: string;
}

export interface MessageHistoryExactResult {
  messages: [CCCSEvent];
  has_more: false;
  delivery_text: string | null;
}

export interface ReplyRequestCancelOptions {
  groupId: string;
  sourceEventId: string;
  by?: string;
}

export interface MessageDeliverOptions {
  groupId: string;
  sourceEventId: string;
  actorIds: string[];
  by?: string;
  forceAmbiguous?: boolean;
}

/** Context sync options */
export interface ContextSyncOptions {
  ifVersion?: string;
  groupId: string;
  ops: Record<string, unknown>[];
  by?: string;
  dryRun?: boolean;
}

/** Common context_sync wrapper options. */
export interface ContextWrapperOptions {
  groupId: string;
  by?: string;
  dryRun?: boolean;
}

/** Update the shared coordination brief (Context Ops v3). */
export interface CoordinationBriefUpdateOptions extends ContextWrapperOptions {
  objective?: string;
  currentFocus?: string;
  constraints?: string[];
  /** Pass the revision from the same snapshot to guard against overwriting later edits. */
  constraintsRev?: number;
  projectBrief?: string;
  projectBriefStale?: boolean;
}

/** A reference into a workspace Markdown file; it does not grant file access. */
export interface BacklogSource {
  scope_key: string;
  path: string;
  entry_id: string;
}

/** Create/update/move/restore task options for Context Ops v3. */
export interface TaskCreateOptions extends ContextWrapperOptions {
  title: string;
  outcome?: string;
  status?: 'planned' | 'active' | 'done' | 'archived';
  parentId?: string | null;
  assignee?: string | null;
  priority?: string;
  blockedBy?: string[];
  waitingOn?: 'none' | 'user' | 'actor' | 'external';
  userInstructions?: string[];
  handoffTo?: string | null;
  taskType?: 'free' | 'standard' | 'optimization';
  notes?: string;
  source?: BacklogSource | null;
  checklist?: Array<{ id?: string; text: string; status?: 'pending' | 'in_progress' | 'done' }>;
}

export interface TaskUpdateOptions extends ContextWrapperOptions {
  taskId: string;
  title?: string;
  outcome?: string;
  status?: 'planned' | 'active' | 'done' | 'archived';
  assignee?: string | null;
  priority?: string;
  blockedBy?: string[];
  waitingOn?: 'none' | 'user' | 'actor' | 'external';
  userInstructions?: string[];
  handoffTo?: string | null;
  notes?: string;
  source?: BacklogSource | null;
  checklist?: Array<{ id?: string; text: string; status?: 'pending' | 'in_progress' | 'done' }>;
}

export interface TaskMoveOptions extends ContextWrapperOptions {
  taskId: string;
  status: 'planned' | 'active' | 'done' | 'archived';
}

export interface TaskRestoreOptions extends ContextWrapperOptions {
  taskId: string;
}

export interface TaskDeleteOptions extends ContextWrapperOptions {
  taskId: string;
}

/** Update or clear per-actor working memory. */
export interface AgentStateUpdateOptions extends ContextWrapperOptions {
  actorId: string;
  activeTaskId?: string;
  focus?: string;
  nextAction?: string;
  whatChanged?: string;
  blockers?: string[];
  openLoops?: string[];
  commitments?: string[];
  environmentSummary?: string;
  userModel?: string;
  personaNotes?: string;
}

export interface AgentStateClearOptions extends ContextWrapperOptions {
  actorId: string;
}

export interface MetaMergeOptions extends ContextWrapperOptions {
  data: Record<string, unknown>;
}

/** Event stream options */
export interface EventsStreamOptions {
  groupId: string;
  by?: string;
  kinds?: Set<string> | string[];
  sinceEventId?: string;
  sinceTs?: string;
  timeoutMs?: number;
  /** AbortSignal to tear down the stream. When aborted the async generator returns. */
  signal?: AbortSignal;
}

// ============================================================
// Result types (daemon response payloads)
// ============================================================

/** Result of send, sendFiles, or reply. */
export interface SendResult {
  event: CCCSEvent;
  /** Canonical mode stored on the event; replies always return `send`. */
  message_mode: MessageMode;
}

/** Options for sendAndWaitForReply */
export type SendAndWaitOptions = Omit<SendOptions, 'mode'> & {
  /** Actor ID that will listen for the reply (used to open events stream). */
  listenAs: string;
  /** Timeout in ms to wait for a reply (default 60_000). */
  waitTimeoutMs?: number;
  /** AbortSignal to cancel the wait. */
  signal?: AbortSignal;
};

// ============================================================
// B6: Strongly-typed result types for all methods
// ============================================================

/** Actor descriptor returned by daemon */
export interface ActorInfo {
  id: string;
  role?: string;
  title?: string;
  enabled?: boolean;
  avatar_asset_path?: string;
  avatar_badge?: ActorAvatarBadge;
  /** Omitted (or null) when the member's session owner cannot be verified. */
  running?: boolean | null;
  pid?: number | null;
  runner?: string;
  runtime?: string;
  /** Saved configuration. The default mode can be omitted. */
  runtime_mode?: ActorRuntimeMode;
  /** An owner kept across an upgrade can still be running the previous mode. */
  effective_runtime_mode?: ActorRuntimeMode;
  /**
   * Registered runtime of a running managed session; with `include_terminal_runtime: true`,
   * also reported from a running primary PTY's launch record when it matches the member.
   */
  effective_runtime?: string;
  runner_effective?: string;
  runtime_state_source?: ActorRuntimeStateSource;
  /** Set when the effective launch configuration or a retained session uses a retired runtime. */
  runtime_retired?: true;
  runtime_confirmation_paused?: boolean;
  /** Provider-specific reason for the pause, when the daemon can report it. */
  runtime_confirmation_pause_reason?: string | null;
  /** The terminal is waiting to accept its first automatic input in this generation. */
  runtime_startup_input?: { generation: string; manual_release?: true } | null;
  submit?: string;
  unread_count?: number;
  /** `unknown` with reason `runtime_owner_unavailable` when the owner cannot be verified. */
  effective_working_state?: string;
  effective_working_reason?: string;
  /** Observation time, when known. */
  effective_working_updated_at?: string | null;
  /** Can identify a runtime turn. Use taskList for coordination task IDs. */
  effective_active_task_id?: string | null;
  /** Display-only report from the Actor's current primary PTY. */
  terminal_program_status?: {
    session_started_at: string;
    /** Orders changes within the same PTY session. */
    revision: number;
    state: 'idle' | 'working' | 'done' | 'blocked' | 'error' | null;
    waiting_for: 'permission' | 'question' | 'auth' | null;
  };
  runtime_observation_error?: unknown;
  /** ChatGPT Web Model rows: what browser delivery waits for from the user; null when nothing. */
  web_model_delivery_attention?: 'ambiguous' | 'blocked' | 'failed' | null;
  /** Present only for externally owned Actors. */
  external_session_kind?: 'local' | 'device';
  runtime_session_status?: string | null;
  runtime_session_resume_eligible?: boolean | null;
  runtime_session_last_resume_error?: string | null;
  /** Last known settings refusal for the saved conversation, when still applicable. */
  runtime_session_refused_reason?: string | null;
  /** Only present when actor_list requests include_manual_start and observes a manual start gate. */
  runtime_manual_start_required?: true;
  /** When CCCC recorded that a saved conversation was not resumed; not provider creation time. */
  runtime_session_replaced_at?: string | null;
  /** Open reason list; unknown values must not prevent reading the Actor. */
  runtime_session_replaced_reasons?: string[] | null;
  updated_at?: string;
  created_at?: string;
}

/** Stored Actor and ledger event returned by the daemon after an avatar update. */
export interface ActorAvatarUpdateResult extends Record<string, unknown> {
  actor: ActorInfo;
  event: CCCSEvent;
}

/** Result of `actor_remove`. Daemons before removal cleanup omit its counts. */
export interface ActorRemoveResult extends Record<string, unknown> {
  actor_id: string;
  event: CCCSEvent;
  reply_cleanup?: { closed: number; failed: number };
}

/** Scope descriptor */
export interface ScopeInfo {
  scope_key: string;
  url: string;
  label?: string;
  git_remote?: string;
}

/** Group descriptor returned by daemon */
export interface GroupInfo {
  group_id: string;
  title?: string;
  topic?: string;
  state?: string;
  running?: boolean;
  active_scope_key?: string;
  created_at?: string;
  updated_at?: string;
  scopes?: ScopeInfo[];
}

/** Result of ping */
export interface PingResult {
  version: string;
  implementation: string;
  pid: number;
  ts: string;
  ipc_v: number;
  capabilities: Record<string, unknown>;
  compatibility?: string;
  retained_group_terminals?: Array<{ group_id: string; generation: string; owner_id: string }>;
  [key: string]: unknown;
}

/** Result of groups list */
export interface GroupsResult {
  groups: GroupInfo[];
}

/** Result of group_show */
export interface GroupShowResult {
  group: GroupInfo;
  actors?: ActorInfo[];
}

/** Result of group_create */
export interface GroupCreateResult {
  group: GroupInfo;
}

export interface GroupStartResult extends Record<string, unknown> {
  group: Record<string, unknown>;
  running: true;
  runtimes: Array<Record<string, unknown>>;
  skipped_retired_actor_ids?: string[];
  /** Members that failed to launch even though the Group started. */
  failed_actors?: Array<{ actor_id: string; reason: string }>;
  runtime_sessions_replaced?: Array<{ actor_id: string; at: string; reasons: string[]; message: string }>;
}

/** Result of actor_list */
export interface ActorListResult {
  actors: ActorInfo[];
}

/** Result of actor_add */
export interface ActorAddResult {
  actor_id: string;
}

/** Result of inbox_peek */
export interface InboxPeekResult {
  messages: CCCSEvent[];
  cursor: {
    event_id: string;
    ts: string;
  };
}

/** Result of inbox_read */
export interface InboxReadResult extends InboxPeekResult {
  event: CCCSEvent | null;
  cursor: InboxPeekResult['cursor'] & { updated_at?: string };
}

/** Result of message_history. */
export interface MessageHistoryResult {
  messages: CCCSEvent[];
  has_more: boolean;
}

export interface TerminalSnapshotResult {
  data: string;
  start_cursor: number;
  end_cursor: number;
}

export interface WebModelRuntimeRecoverTurnResult {
  status: 'recovered';
  turn: {
    turn_id: string;
    group_id: string;
    actor_id: string;
    event_ids: string[];
    latest_event_id: string;
    latest_ts: string;
    messages: CCCSEvent[];
    coalesced_text: string;
    system_prompt: string;
    delivery: {
      mode: 'recovery_no_delivery_mutation';
    };
  };
}

export interface CapabilityUseOptions extends CapabilityEnableOptions {
  toolName?: string;
  toolArguments?: Record<string, unknown>;
}

export type ContextDetail = 'overview' | 'summary' | 'full';

/** Result of context_get; omitted projections depend on the requested detail. */
export interface ContextGetResult {
  version: string;
  tasks_version: string;
  coordination: {
    brief: {
      objective: string;
      current_focus: string;
      constraints: string[];
      project_brief: string;
      project_brief_stale: boolean;
      updated_by: string;
      updated_at: string;
    };
    constraints_rev?: number;
    /** Entries correspond to brief.constraints at the same index in this snapshot. */
    constraint_meta?: Array<{
      id: string;
      recorded_by?: string;
      recorded_at?: string;
      source_at?: string;
      replaces?: { id: string; date?: string };
    }>;
    tasks?: Array<Record<string, unknown>>;
  };
  agent_states: Array<Record<string, unknown>>;
  actors_runtime?: Array<Record<string, unknown>>;
  tasks_summary?: {
    total: number;
    done: number;
    active: number;
    planned: number;
    archived: number;
    root_count?: number;
  };
  attention?: Record<string, unknown>;
  board?: Record<string, Array<Record<string, unknown>>>;
  meta?: Record<string, unknown>;
}

/** Read cached authorized peers; never refreshes peers or starts Actors. */
export interface ConnectCatalogOptions {
  groupId: string;
  instanceId?: string;
  targetGroupId?: string;
  by?: string;
  after?: string;
  limit?: number;
}
/** Remote acceptance is durable queueing, not proof of delivery. */
export interface ConnectSendOptions {
  groupId: string;
  instanceId: string;
  targetGroupId: string;
  /** Required stable retry key, at most 128 UTF-8 bytes. */
  clientId: string;
  text: string;
  mode: MessageMode;
  by?: string;
  to?: string[];
  format?: string;
  insight?: string;
  attachments?: Record<string, unknown>[];
}
export interface ConnectSendFilesOptions extends Omit<ConnectSendOptions, 'text' | 'attachments' | 'format'> {
  text?: string;
  paths: string[];
}
/** A mention identifies a remote Group; it does not send to that Group. */
export interface ConnectGroupRef {
  kind: 'connect_group_ref';
  instance_name?: string;
  group_title?: string;
  token?: string;
  instance_id: string;
  group_id: string;
}
