import { it } from 'node:test';
import assert from 'node:assert/strict';
import * as net from 'node:net';
import { CCCCClient, DaemonAPIError } from '../src/index.js';

async function fixture(
  respond: (request: Record<string, unknown>) => Record<string, unknown>,
  run: (client: CCCCClient, calls: Record<string, unknown>[]) => Promise<void>,
): Promise<void> {
  const calls: Record<string, unknown>[] = [];
  const server = net.createServer(socket => {
    let line = '';
    socket.on('data', chunk => {
      line += chunk.toString();
      if (!line.endsWith('\n')) return;
      const request = JSON.parse(line) as Record<string, unknown>;
      calls.push(request);
      socket.end(`${JSON.stringify(respond(request))}\n`);
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  assert(address && typeof address !== 'string');
  try {
    const client = await CCCCClient.create({
      endpoint: { transport: 'tcp', host: '127.0.0.1', port: address.port, path: '' },
    });
    await run(client, calls);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

it('use keeps actual call data and skipped writeback rather than old enable proof', async () => {
  const actual = {
    capability_id: 'mcp:fixture', tool_name: 'echo', real_tool_name: 'echo',
    result: { content: [{ type: 'text', text: 'external action completed' }] },
    state_update_skipped: true, state_update_skipped_reason: 'installation_changed',
    future_metadata: { keep: true },
  };
  await fixture(request => ({
    v: 1, ok: true,
    result: request['op'] === 'capability_enable' ? { enabled: true, state: 'runnable' } : actual,
  }), async (client, calls) => {
    const result = await client.capabilityUse({
      groupId: 'g_fixture', actorId: 'member', by: 'member',
      capabilityId: 'mcp:fixture', toolName: 'echo', toolArguments: { value: 7 },
    });
    assert.deepEqual(result, actual);
    assert.equal('enabled' in result, false);
    assert.deepEqual(calls.map(request => request['op']), ['capability_enable', 'capability_tool_call']);
  });
});

it('keeps conflict and uncertainty details and never replays daemon failures', async () => {
  for (const [code, details] of [
    ['capability_conflict', { reason: 'recipe_changed' }],
    ['permission_denied', { external_action_may_have_occurred: true, automatic_retry: false }],
  ] as const) {
    const response = { v: 1, ok: false, error: { code, message: 'state changed', details } };
    await fixture(() => response, async (client, calls) => {
      await assert.rejects(client.capabilityToolCall({
        groupId: 'g_fixture', capabilityId: 'mcp:fixture', toolName: 'echo',
      }), error => {
        assert(error instanceof DaemonAPIError);
        assert.equal(error.code, code);
        assert.deepEqual(error.details, details);
        assert.deepEqual(error.raw, response);
        return true;
      });
      assert.equal(calls.length, 1);
    });
  }
});
