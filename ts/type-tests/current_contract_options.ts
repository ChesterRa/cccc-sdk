import type {
  ActorInfo, ActorProfileUsage, ActorRuntimeMode, CCCCClient, ChatMessageEventData,
  CapabilityUpdateOptions, PingResult, WebModelRuntimeRecoverTurnResult,
} from '../src/index.js';

declare const client: CCCCClient;
declare const started: Awaited<ReturnType<CCCCClient['groupStart']>>;
const failedReason: string | undefined = started.failed_actors?.[0]?.reason;
const startup: import('../src/index.js').GroupStartResult = started;

declare const snapshot: Awaited<ReturnType<CCCCClient['contextGet']>>;
const { constraints_rev, constraint_meta } = snapshot.coordination;
const previousDate: string | undefined = constraint_meta?.[0]?.replaces?.date;
void client.coordinationBriefUpdate({
  groupId: 'g1', by: 'user', constraints: snapshot.coordination.brief.constraints,
  constraintsRev: constraints_rev,
});
// @ts-expect-error Ordinary context reads do not expose message links.
void snapshot.coordination.constraint_sources;
void client.sendFiles({
  groupId: 'g1', by: 'lead', to: ['user'], paths: ['plan.md'], mode: 'request_reply',
  question: {
    v: 1, prompt: 'Use this draft?', options: [{ label: 'Use it' }, { label: 'Revise it' }],
    recommended: { option_id: 'A', reason: 'Reviewed' },
  },
});

const background: ActorRuntimeMode = 'acp';
void client.actorAdd({ groupId: 'g_1', runtime: 'grok', runtimeMode: background });
void client.actorProfileUpsert({ profile: { name: 'Grok', runtime: 'grok', runtimeMode: 'default' } });
// @ts-expect-error A runner name is not a runtime mode.
void client.actorAdd({ groupId: 'g_1', runtime: 'grok', runtimeMode: 'pty' });
const retainedGrok: ActorInfo = {
  id: 'review', runtime: 'grok', runtime_mode: 'default', runner: 'pty',
  effective_runtime: 'grok', effective_runtime_mode: 'acp', runner_effective: 'headless',
  runtime_state_source: 'managed_session',
};
const linkedChet: ActorProfileUsage = { consumer: 'chet', group_id: '', actor_id: '' };
const transcript: ChatMessageEventData = { text: 'Please review', origin: 'voice_relay' };
// @ts-expect-error Only the voice host supplies this attribution.
void client.send({ groupId: 'g_1', mode: 'send', text: transcript.text, origin: 'voice_relay' });
declare const ping: PingResult;
const keptTerminal: string | undefined = ping.retained_group_terminals?.[0]?.generation;

const retainedCursor: ActorInfo = { id: 'old-member', runtime: 'cursor', runtime_retired: true, running: true };
const waitingQoder: ActorInfo = {
  id: 'qoder-member', runtime: 'qoder', runtime_confirmation_paused: true,
  runtime_confirmation_pause_reason: 'qoder_login_required',
  runtime_startup_input: { generation: 'terminal-generation', manual_release: true },
};
const historicalActor: ActorInfo = { id: 'older-daemon', runtime: 'custom-provider' };
const reportingActor: ActorInfo = {
  id: 'reporting-member',
  terminal_program_status: {
    session_started_at: '2026-12-01T01:02:03Z',
    revision: 1,
    state: 'blocked',
    waiting_for: 'auth',
  },
};
const clearedReport: ActorInfo = {
  id: 'reporting-member',
  terminal_program_status: {
    session_started_at: '2026-12-01T01:02:03Z',
    revision: 2,
    state: null,
    waiting_for: null,
  },
};
const waitingWebModel: ActorInfo = { id: 'web-member', runtime: 'web_model', web_model_delivery_attention: 'blocked' };
const clearWebModel: ActorInfo = { id: 'web-member', runtime: 'web_model', web_model_delivery_attention: null };
// @ts-expect-error Delivery attention is one of the documented states.
const unknownAttention: ActorInfo = { id: 'web-member', web_model_delivery_attention: 'stalled' };
void [retainedCursor, waitingQoder, historicalActor, reportingActor, clearedReport, waitingWebModel, clearWebModel, unknownAttention];

const browserRecovery: WebModelRuntimeRecoverTurnResult['turn']['delivery'] = {
  mode: 'recovery_no_delivery_mutation',
};
void client.webModelRuntimeRecoverTurn({ groupId: 'g_1', actorId: 'web-member', eventIds: ['e_1'] });
void browserRecovery;
// @ts-expect-error The experimental browser delivery preference was retired.
void client.webModelDeliveryPreferencesGet({ groupId: 'g_1', actorId: 'web-member' });

const capabilityUpdate: CapabilityUpdateOptions = {
  capabilityId: 'mcp:fixture', expectedRecipeFingerprint: 'previewed-recipe',
};
void client.capabilityUpdate(capabilityUpdate);
// @ts-expect-error Global update requires the user-confirmed recipe fingerprint.
void client.capabilityUpdate({ capabilityId: 'mcp:fixture' });

void client.groupAutomationRunNow({ groupId: 'g_1', ruleId: 'standup', expectedVersion: 7 });
// @ts-expect-error Running a rule requires its ID.
void client.groupAutomationRunNow({ groupId: 'g_1' });

void client.assistantVoiceDocumentInstruction({
  groupId: 'g_1',
  documentPath: 'notes/meeting.md',
  requestId: 'voice-ask-1',
  inputAppendId: 'voice-input-1',
  instruction: 'Tighten the summary',
});

void client.assistantVoiceInputAppend({
  groupId: 'g_1',
  kind: 'voice_instruction',
  requestId: 'voice-ask-2',
  inputAppendId: 'voice-input-2',
  instruction: 'Check the latest summary',
  text: 'Include omissions',
  sourceText: 'Current meeting notes',
});

void client.imRevokeChat({
  groupId: 'g_1',
  chatId: 'chat-1',
  threadId: '1710000000.100',
});

void client.systemNotify({
  groupId: 'g_1',
  priority: 'urgent',
  imVisibility: 'public',
});

void client.groupSpaceProviderHealthCheck({ authJson: '{"cookies":[]}' });
void client.groupSpaceProviderAuth({ action: 'disconnect', projected: true });
void client.taskDelete({ groupId: 'g_1', taskId: 't-planned', dryRun: true });
void client.taskCreate({ groupId: 'g_1', title: 'Review', waitingOn: 'user', userInstructions: ['event-id'] });
void client.taskUpdate({ groupId: 'g_1', taskId: 'T001', userInstructions: [] });
void client.actorAdd({ groupId: 'g_1', modelLabel: 'Model A' });
void client.actorList('g_1', { includeTerminalRuntime: true });
void client.inboxSummary({ groupId: 'g_1', cutoff: '2026-11-02T00:00:00Z' }).then(result => {
  const count: number = result.actors[0].awaiting_count;
  void count;
});
void client.messageHistoryExact({ groupId: 'g_1', actorId: 'peer', eventId: 'e_1' }).then(result => {
  const eventId: string = result.messages[0].id;
  const text: string | null = result.delivery_text;
  void [eventId, text];
});
void client.messageHistory({ groupId: 'g_1', actorId: 'foreman', sender: 'user' });
void client.groupActivity({ groupId: 'g_1', by: 'foreman', days: 14 }).then(result => {
  const notices: number = result.members[0].scheduled_notices;
  void notices;
});
void client.groupAutomationUpdate({
  groupId: 'g_1',
  ruleset: {
    rules: [
      { id: 'interval', trigger: { kind: 'interval', every_seconds: 600, max_runs: 2 } },
      { id: 'cron', trigger: { kind: 'cron', cron: '0 9 * * *', max_runs: 3 } },
    ],
    snippets: {},
  },
});
// @ts-expect-error The daemon does not implement this capability search filter.
void client.capabilitySearch({ groupId: 'g_1', kind: 'skill' });
// @ts-expect-error The daemon requires a Group for capability search.
void client.capabilitySearch({ query: 'docs' });
