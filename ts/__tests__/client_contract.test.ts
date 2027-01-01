import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CCCCClient } from '../src/client.js';
import { DaemonAPIError, IncompatibleDaemonError } from '../src/errors.js';

async function captureCall(
  invoke: (client: CCCCClient) => Promise<unknown>
): Promise<{ op: string; args: Record<string, unknown> }> {
  const client = await CCCCClient.create({
    endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
  });
  let captured: { op: string; args: Record<string, unknown> } | undefined;
  client.callRaw = async (op: string, args?: Record<string, unknown>) => {
    captured = { op, args: args ?? {} };
    return { ok: true, result: {} };
  };

  await invoke(client);

  assert.ok(captured, 'expected a daemon call to be captured');
  return captured;
}

describe('CCCCClient newer CCCC operation wrappers', () => {
  it('actorAvatarUpdate sends only the selected mode arguments', async () => {
    const actor = { groupId: 'g1', actorId: 'peer' };
    const args = { group_id: 'g1', actor_id: 'peer', by: 'user' };
    const badge = await captureCall(client => client.actorAvatarUpdate({
      ...actor, mode: 'badge', initials: 'Fe', color: 'rust',
    }));
    assert.deepEqual(badge, {
      op: 'actor_avatar_update',
      args: { ...args, mode: 'badge', initials: 'Fe', color: 'rust' },
    });

    const derived = await captureCall(client => client.actorAvatarUpdate({ ...actor, mode: 'badge' }));
    assert.deepEqual(derived.args, { ...args, mode: 'badge' });

    const image = await captureCall(client => client.actorAvatarUpdate({
      ...actor, mode: 'image', path: './avatar.png', by: 'peer',
    }));
    assert.deepEqual(image.args, { ...args, mode: 'image', path: './avatar.png', by: 'peer' });

    const reset = await captureCall(client => client.actorAvatarUpdate({ ...actor, mode: 'default' }));
    assert.deepEqual(reset.args, { ...args, mode: 'default' });
  });

  it('actorAvatarUpdate returns the stored Actor and update event', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    const result = {
      actor: { id: 'peer', avatar_badge: { text: 'Fe', color: 'rust' } },
      event: { id: 'ev_avatar', kind: 'actor.update' },
    };
    client.callRaw = async () => ({ ok: true, result });
    assert.deepEqual(
      await client.actorAvatarUpdate({ groupId: 'g1', actorId: 'peer', mode: 'badge' }),
      result,
    );
  });

  it('trackedSend maps to tracked_send with task metadata', async () => {
    const call = await captureCall((client) => client.trackedSend({
      groupId: 'g1',
      title: 'Update SDK',
      text: 'please handle',
      outcome: 'all tests pass',
      assignee: 'peer-impl',
      checklist: [{ text: 'write tests', status: 'pending' }],
      by: 'user',
      to: ['peer-impl'],
      taskPriority: 'high',
      waitingOn: 'actor',
      insight: 'This task closes the release gap.',
      requirePeerInsight: true,
    }));

    assert.equal(call.op, 'tracked_send');
    assert.deepEqual(call.args, {
      group_id: 'g1',
      title: 'Update SDK',
      text: 'please handle',
      outcome: 'all tests pass',
      assignee: 'peer-impl',
      checklist: [{ text: 'write tests', status: 'pending' }],
      by: 'user',
      to: ['peer-impl'],
      task_priority: 'high',
      waiting_on: 'actor',
      insight: 'This task closes the release gap.',
      require_peer_insight: true,
    });
  });

  it('trackedSend does not create a reply obligation', async () => {
    const call = await captureCall((client) => client.trackedSend({
      groupId: 'g1',
      title: 'Review SDK',
      text: 'please review',
    }));

    assert.equal(call.op, 'tracked_send');
    assert.equal(call.args.reply_required, undefined);
    assert.equal(call.args.message_priority, undefined);
  });

  it('sendFiles passes an input question without assigning option IDs', async () => {
    const question = {
      v: 1 as const, prompt: 'Use the attached draft?',
      options: [{ label: 'Use it' }, { label: 'Revise it' }],
    };
    const call = await captureCall(client => client.sendFiles({
      groupId: 'g1', by: 'lead', to: ['user'], paths: ['plan.md'],
      mode: 'request_reply', question, clientId: 'draft-1',
    }));
    assert.deepEqual(call, {
      op: 'send_files',
      args: {
        group_id: 'g1', by: 'lead', to: ['user'], paths: ['plan.md'],
        text: '', message_mode: 'request_reply', question, client_id: 'draft-1',
      },
    });
  });

  it('coordinationBriefUpdate sends revision zero inside the brief operation', async () => {
    const call = await captureCall(client => client.coordinationBriefUpdate({
      groupId: 'g1', by: 'user', constraints: ['Review first'], constraintsRev: 0,
    }));
    assert.equal(call.op, 'context_sync');
    assert.deepEqual(call.args.ops, [{
      op: 'coordination.brief.update', constraints: ['Review first'], constraints_rev: 0,
    }]);
  });

  it('coordinationBriefUpdate emits context_sync coordination.brief.update', async () => {
    const call = await captureCall((client) => client.coordinationBriefUpdate({
      groupId: 'g1',
      by: 'foreman',
      objective: 'ship',
      currentFocus: 'compat',
      constraints: ['no regressions'],
      projectBrief: 'sdk',
      projectBriefStale: false,
      dryRun: true,
    }));

    assert.equal(call.op, 'context_sync');
    assert.deepEqual(call.args, {
      group_id: 'g1',
      by: 'foreman',
      dry_run: true,
      ops: [{
        op: 'coordination.brief.update',
        objective: 'ship',
        current_focus: 'compat',
        constraints: ['no regressions'],
        project_brief: 'sdk',
        project_brief_stale: false,
      }],
    });
  });

  it('taskMove emits context_sync task.move', async () => {
    const call = await captureCall((client) => client.taskMove({
      groupId: 'g1',
      taskId: 't1',
      status: 'done',
      by: 'foreman',
    }));

    assert.equal(call.op, 'context_sync');
    assert.deepEqual(call.args, {
      group_id: 'g1',
      by: 'foreman',
      dry_run: false,
      ops: [{ op: 'task.move', task_id: 't1', status: 'done' }],
    });
  });

  it('taskDelete emits context_sync task.delete', async () => {
    const call = await captureCall((client) => client.taskDelete({
      groupId: 'g1',
      taskId: 't-planned',
      by: 'foreman',
      dryRun: true,
    }));

    assert.equal(call.op, 'context_sync');
    assert.deepEqual(call.args, {
      group_id: 'g1',
      by: 'foreman',
      dry_run: true,
      ops: [{ op: 'task.delete', task_id: 't-planned' }],
    });
  });

  it('agentStateUpdate emits context_sync agent_state.update', async () => {
    const call = await captureCall((client) => client.agentStateUpdate({
      groupId: 'g1',
      actorId: 'peer-impl',
      focus: 'coding',
      blockers: [],
      by: 'peer-impl',
    }));

    assert.equal(call.op, 'context_sync');
    assert.deepEqual(call.args, {
      group_id: 'g1',
      by: 'peer-impl',
      dry_run: false,
      ops: [{
        op: 'agent_state.update',
        actor_id: 'peer-impl',
        focus: 'coding',
        blockers: [],
      }],
    });
  });

  it('capabilitySearch maps camelCase options to daemon snake_case', async () => {
    const call = await captureCall((client) => client.capabilitySearch({
      query: 'docs',
      groupId: 'g1',
      actorId: 'foreman',
    }));

    assert.equal(call.op, 'capability_search');
    assert.deepEqual(call.args, {
      query: 'docs',
      group_id: 'g1',
      actor_id: 'foreman',
      by: 'user',
    });
  });

  it('capabilitySearch preserves explicit false and combines recommendations with a query', async () => {
    for (const recommended of [false, true]) {
      const call = await captureCall((client) => client.capabilitySearch({
        groupId: 'g1', query: 'paper', recommended,
      }));
      assert.equal(call.op, 'capability_search');
      assert.deepEqual(call.args, {
        group_id: 'g1', by: 'user', query: 'paper', recommended,
      });
    }
  });

  it('capability discovery keeps the selected Group, language and zero offset', async () => {
    const overview = await captureCall((client) => client.capabilityOverview({
      groupId: 'g1', locale: 'ja', offset: 0, limit: 50,
      kind: 'mcp', policy: 'mounted', sourceId: 'cccc_recommended', includeIndexed: false,
    }));
    assert.equal(overview.op, 'capability_overview');
    assert.deepEqual(overview.args, {
      group_id: 'g1', locale: 'ja', offset: 0, limit: 50,
      kind: 'mcp', policy: 'mounted', source_id: 'cccc_recommended', include_indexed: false,
    });
    const state = await captureCall((client) => client.capabilityState({
      groupId: 'g1', actorId: 'peer', by: 'peer', locale: 'zh-CN',
    }));
    assert.equal(state.op, 'capability_state');
    assert.deepEqual(state.args, { group_id: 'g1', actor_id: 'peer', by: 'peer', locale: 'zh-CN' });
  });

  it('capabilityUpdate sends the exact confirmation fingerprint without wrapper-level enabling or retrying', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    const calls: Array<{ op: string; args: Record<string, unknown> }> = [];
    client.callRaw = async (op: string, args?: Record<string, unknown>) => {
      calls.push({ op, args: args ?? {} });
      return { ok: true, result: { updated: false } };
    };
    await client.capabilityUpdate({ capabilityId: 'mcp:fixture', expectedRecipeFingerprint: 'previewed-recipe', by: 'peer' });
    assert.deepEqual(calls, [{ op: 'capability_update', args: {
      capability_id: 'mcp:fixture', expected_recipe_fingerprint: 'previewed-recipe', by: 'peer',
    } }]);
    calls.length = 0;
    const rejection = new DaemonAPIError('capability_recipe_conflict', 'Review the current recipe', {});
    client.callRaw = async (op: string, args?: Record<string, unknown>) => {
      calls.push({ op, args: args ?? {} });
      throw rejection;
    };
    await assert.rejects(
      client.capabilityUpdate({ capabilityId: 'mcp:fixture', expectedRecipeFingerprint: 'stale-preview' }),
      (error: unknown) => error === rejection,
    );
    assert.equal(calls.length, 1, 'a rejected confirmation must return to the caller');
  });

  it('capability preparation and explicit tool scope preserve the daemon request fields', async () => {
    for (const prepare of [undefined, false, true]) {
      const request = await captureCall((client) => client.capabilityEnable({
        groupId: 'g1', capabilityId: 'mcp:fixture', prepare,
      }));
      assert.deepEqual(request, {
        op: 'capability_enable',
        args: {
          group_id: 'g1', capability_id: 'mcp:fixture', scope: 'session',
          enabled: true, cleanup: false, by: 'user',
          ...(prepare === undefined ? {} : { prepare }),
        },
      });
    }
    for (const capabilityId of [undefined, 'mcp:fixture']) {
      const request = await captureCall((client) => client.capabilityToolCall({
        groupId: 'g1', toolName: 'docs_search', capabilityId, arguments: { q: 'docs' },
      }));
      assert.deepEqual(request, {
        op: 'capability_tool_call',
        args: {
          group_id: 'g1', tool_name: 'docs_search', by: 'user', arguments: { q: 'docs' },
          ...(capabilityId === undefined ? {} : { capability_id: capabilityId }),
        },
      });
    }
  });

  it('capabilityUse defers preparation to the scoped tool call', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    const calls: Array<{ op: string; args: Record<string, unknown> }> = [];
    client.callRaw = async (op: string, args?: Record<string, unknown>) => {
      calls.push({ op, args: args ?? {} });
      return { ok: true, result: {} };
    };

    await client.capabilityUse({
      groupId: 'g1',
      actorId: 'foreman',
      capabilityId: 'cap.docs',
      toolName: 'docs_search',
      toolArguments: { q: 'memory' },
      scope: 'session',
      by: 'foreman',
    });

    assert.deepEqual(calls, [
      {
        op: 'capability_enable',
        args: {
          capability_id: 'cap.docs',
          group_id: 'g1',
          actor_id: 'foreman',
          by: 'foreman',
          scope: 'session',
          enabled: true,
          cleanup: false,
          prepare: false,
        },
      },
      {
        op: 'capability_tool_call',
        args: {
          group_id: 'g1',
          actor_id: 'foreman',
          by: 'foreman',
          tool_name: 'docs_search',
          capability_id: 'cap.docs',
          arguments: { q: 'memory' },
        },
      },
    ]);

    calls.length = 0;
    await client.capabilityUse({
      groupId: 'g1', actorId: 'selected-peer', capabilityId: 'cap.docs', toolName: 'docs_search',
    });
    assert.deepEqual(calls.map(({ op, args }) => ({
      op, by: args['by'], actor_id: args['actor_id'],
    })), [
      { op: 'capability_enable', by: 'user', actor_id: 'selected-peer' },
      { op: 'capability_tool_call', by: 'user', actor_id: 'selected-peer' },
    ]);
  });

  it('capabilityUse without toolName returns the enable result', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    const calls: Array<{ op: string; args: Record<string, unknown> }> = [];
    client.callRaw = async (op: string, args?: Record<string, unknown>) => {
      calls.push({ op, args: args ?? {} });
      return { ok: true, result: { state: 'runnable' } };
    };

    const result = await client.capabilityUse({
      groupId: 'g1',
      capabilityId: 'cap.docs',
    });

    assert.deepEqual(result, { state: 'runnable' });
    assert.deepEqual(calls, [{
      op: 'capability_enable',
      args: {
        group_id: 'g1',
        capability_id: 'cap.docs',
        scope: 'session',
        enabled: true,
        cleanup: false,
        by: 'user',
        prepare: true,
      },
    }]);
  });

  it('sendAndWaitForReply starts the event stream before sending', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    const order: string[] = [];
    client.callRaw = async (op) => {
      assert.equal(op, 'events_stream');
      order.push('probe');
      return { ok: true, result: {} };
    };
    client.eventsStream = async function* () {
      order.push('stream-start');
      yield {
        t: 'event',
        event: {
          id: 'reply-1',
          ts: '2026-05-17T00:00:00Z',
          kind: 'chat.message',
          group_id: 'g1',
          data: { text: 'ok', reply_to: 'sent-1' },
        },
      };
    };
    client.send = async () => {
      order.push('send');
      return {
        event: {
          id: 'sent-1',
          ts: '2026-05-17T00:00:00Z',
          kind: 'chat.message',
          group_id: 'g1',
          data: { text: 'question' },
        },
        ack_event: null,
      };
    };

    const reply = await client.sendAndWaitForReply({
      groupId: 'g1',
      listenAs: 'user',
      text: 'question',
    });

    assert.equal(reply.id, 'reply-1');
    assert.deepEqual(order, ['probe', 'stream-start', 'send']);
  });

  it('sendAndWaitForReply does not send when events_stream is unavailable', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    let sent = false;
    client.callRaw = async () => {
      throw new DaemonAPIError('unknown_op', 'unknown operation: events_stream');
    };
    client.send = async () => {
      sent = true;
      return {};
    };

    await assert.rejects(
      client.sendAndWaitForReply({ groupId: 'g1', listenAs: 'user', text: 'question' }),
      DaemonAPIError
    );
    assert.equal(sent, false);
  });

  it('reports an early stream failure after a pending send without an unhandled rejection or resend', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    const failure = new Error('stream disconnected');
    let sent = 0;
    client.callRaw = async () => ({ ok: true, result: {} });
    client.eventsStream = async function* () { throw failure; };
    client.send = async () => {
      sent++;
      await new Promise(resolve => setTimeout(resolve, 20));
      return { event: { id: 'sent-1' } };
    };
    await assert.rejects(
      client.sendAndWaitForReply({ groupId: 'g1', listenAs: 'user', text: 'question' }),
      error => error === failure,
    );
    assert.equal(sent, 1);
  });

  it('does not read past a matching reply', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    let readPastReply = false;
    client.callRaw = async () => ({ ok: true, result: {} });
    client.send = async () => ({ event: { id: 'sent-1' } });
    client.eventsStream = async function* () {
      yield { t: 'event', event: {
        id: 'reply-1', ts: '2026-09-19T00:00:00Z', kind: 'chat.message',
        group_id: 'g1', data: { reply_to: 'sent-1', text: 'reply' },
      } };
      readPastReply = true;
      throw new Error('stream ended after reply');
    };
    const reply = await client.sendAndWaitForReply({ groupId: 'g1', listenAs: 'user', text: 'question' });
    assert.equal(reply.id, 'reply-1');
    assert.equal(readPastReply, false);
  });

  it('sendAndWaitForReply enforces its timeout while the stream is quiet', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    client.callRaw = async () => ({ v: 1, ok: true, result: {} });
    client.eventsStream = async function* (options) {
      await new Promise<void>((resolve) => {
        options.signal?.addEventListener('abort', () => resolve(), { once: true });
      });
    };
    client.send = async () => ({
      event: {
        id: 'sent-1',
        ts: '2026-08-08T00:00:00Z',
        kind: 'chat.message',
        group_id: 'g1',
        data: { text: 'question' },
      },
      ack_event: null,
    });

    await assert.rejects(
      client.sendAndWaitForReply({
        groupId: 'g1',
        listenAs: 'user',
        text: 'question',
        waitTimeoutMs: 20,
      }),
      /timed out after 20ms/,
    );
  });

  it('assertCompatible probes events_stream instead of trusting the capability flag', async () => {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: 9, path: '' },
    });
    client.ping = async () => ({ ipc_v: 1, capabilities: { events_stream: true } });
    client.callRaw = async (op) => {
      assert.equal(op, 'events_stream');
      throw new DaemonAPIError('unknown_op', 'unknown operation: events_stream');
    };

    await assert.rejects(
      client.assertCompatible({ requireOps: ['events_stream'] }),
      IncompatibleDaemonError
    );
  });
});
