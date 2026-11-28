import { it } from 'node:test';
import assert from 'node:assert/strict';
import * as net from 'node:net';
import { CCCCClient, DaemonAPIError, IncompatibleDaemonError } from '../src/index.js';

const UUID = '6f1c1f9e-2d0b-4f7e-9a51-0d5c3a8e7b10';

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

it('shutdown passes the pid/request fences and keeps the receipt unchanged', async () => {
  const receipt = { shutting_down: true, request_id: UUID, mode: 'stop' };
  await fixture(() => ({ v: 1, ok: true, result: receipt }), async (client, calls) => {
    assert.deepEqual(await client.shutdown({ expectedPid: 4242, requestId: UUID }), receipt);
    assert.deepEqual(calls[0]?.['args'], { expected_pid: 4242, request_id: UUID });
    await client.shutdown();
    assert.deepEqual(calls[1]?.['args'], {});
    await assert.rejects(client.shutdown({ expectedPid: 0 }), DaemonAPIError);
    assert.equal(calls.length, 2);
  });
});

it('shutdownPreservingAgents never falls back to shutdown', async () => {
  for (const code of ['unknown_op', 'unsupported_platform', 'shutdown_in_progress']) {
    await fixture(() => ({ v: 1, ok: false, error: { code, message: 'no' } }), async (client, calls) => {
      await assert.rejects(client.shutdownPreservingAgents({ requestId: UUID }), (error: unknown) => {
        assert(error instanceof DaemonAPIError);
        assert.equal(error.code, code);
        return true;
      });
      assert.deepEqual(calls.map(call => call['op']), ['shutdown_preserving_agents']);
    });
  }
});

it('shutdownPreservingAgents keeps refusal details and passes update through', async () => {
  const update = { transaction: 'tx1', candidate: { build: { version: '0.4.61', source_id: 's' } } };
  const details = {
    request_id: UUID,
    shutdown_requested: false,
    decision: { allowed: false, refusals: [{ code: 'holder_busy', message: 'busy' }] },
  };
  await fixture(
    () => ({ v: 1, ok: false, error: { code: 'keep_preflight_refused', message: 'refused', details } }),
    async (client, calls) => {
      await assert.rejects(
        client.shutdownPreservingAgents({ expectedPid: 7, requestId: UUID, update }),
        (error: unknown) => {
          assert(error instanceof DaemonAPIError);
          assert.deepEqual(error.details, details);
          return true;
        },
      );
      assert.deepEqual(calls[0]?.['args'], { expected_pid: 7, request_id: UUID, update });
    },
  );
});

it('Hermes helpers send only the 0.4.61 arguments', async () => {
  await fixture(() => ({ v: 1, ok: true, result: { ok: true } }), async (client, calls) => {
    await client.runtimeHermesPrepare({ cwd: '/repo' });
    await client.runtimeHermesPrepare();
    await client.runtimeHermesMcpTest();
    assert.deepEqual(calls.map(call => call['args']), [{ cwd: '/repo' }, {}, {}]);
  });
});

it('new 0.4.58-0.4.61 operations are never probed with empty arguments', async () => {
  const ops = [
    'shutdown_preserving_agents', 'unattended_update', 'chet_group_wait_expired',
    'actor_terminal_ready', 'browser_resource_close', 'session_node_stop', 'connect_direct_delete_invite',
  ];
  for (const op of ops) {
    await fixture(() => ({ v: 1, ok: true, result: { ipc_v: 1, capabilities: {} } }), async (client, calls) => {
      await assert.rejects(client.assertCompatible({ requireOps: [op] }), IncompatibleDaemonError);
      assert.deepEqual(calls.map(call => call['op']), ['ping']);
    });
  }
});
