import type { ActorInfo } from '../src/index.js';

const oldActor: ActorInfo = { id: 'peer' };
const noReplacement: ActorInfo = {
  id: 'peer',
  runtime_session_replaced_at: null,
  runtime_session_replaced_reasons: null,
};
const replacement: ActorInfo = {
  id: 'peer',
  runtime_session_replaced_at: '2026-11-10T10:00:00Z',
  runtime_session_replaced_reasons: ['launch_path', 'future_reason'],
};
const noKnownReason: ActorInfo = {
  id: 'peer',
  runtime_session_replaced_at: '2026-11-10T10:00:00Z',
  runtime_session_replaced_reasons: [],
};

declare const actor: ActorInfo;
const recordedAt: string | null | undefined = actor.runtime_session_replaced_at;
const reasons: string[] | null | undefined = actor.runtime_session_replaced_reasons;

// @ts-expect-error The daemon returns an array of reasons, not one reason string.
const wrongReasons: ActorInfo = { id: 'peer', runtime_session_replaced_reasons: 'launch_path' };
// @ts-expect-error The record time is a string, not an epoch number.
const wrongTime: ActorInfo = { id: 'peer', runtime_session_replaced_at: 1 };
void [oldActor, noReplacement, replacement, noKnownReason, recordedAt, reasons, wrongReasons, wrongTime];

const stopped: ActorInfo = {
  id: 'peer',
  runtime_session_status: 'usable',
  runtime_session_resume_eligible: true,
  runtime_session_last_resume_error: null,
  runtime_session_refused_reason: 'resume_settings',
  runtime_manual_start_required: true,
  effective_working_updated_at: null,
  effective_active_task_id: null,
};
const status: string | null | undefined = actor.runtime_session_status;
const eligible: boolean | null | undefined = actor.runtime_session_resume_eligible;
const lastError: string | null | undefined = actor.runtime_session_last_resume_error;
const refusal: string | null | undefined = actor.runtime_session_refused_reason;
const manual: true | undefined = actor.runtime_manual_start_required;
const observedAt: string | null | undefined = actor.effective_working_updated_at;
const turn: string | null | undefined = actor.effective_active_task_id;
// @ts-expect-error The field is omitted when a manual start is not required.
const wrongManual: ActorInfo = { id: 'peer', runtime_manual_start_required: false };
void [stopped, status, eligible, lastError, refusal, manual, observedAt, turn, wrongManual];
