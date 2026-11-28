import { it } from 'node:test';
import assert from 'node:assert/strict';
import * as net from 'node:net';
import { CCCCClient } from '../src/index.js';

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

const results: Record<string, Record<string, unknown>> = {
  unattended_get: { unattended: { enabled: true, since: '2026-11-23T00:00:00Z' } },
  ledger_statuses: {
    statuses: {
      ev_request: {
        obligation_status: { user: { read: false, replied: true } },
        user_request: { question: 'valid', requester: 'available', reply_event_id: 'ev_answer', reply_by: 'svc:chet' },
      },
      ev_send: {
        obligation_status: {
          peer: { delivery_state: 'accepted', delivery_evidence: 'terminal_written' },
          reviewer: { delivery_state: '', waiting_reason: 'group_paused' },
        },
      },
    },
  },
};

it('keeps unattended mode, Chet closure, delivery evidence and waiting reasons', async () => {
  await fixture(request => ({ v: 1, ok: true, result: results[request['op'] as string] ?? {} }), async (client, calls) => {
    assert.deepEqual(await client.call('unattended_get', {}), results['unattended_get']);
    const args = { group_id: 'g_fixture', event_ids: ['ev_request', 'ev_send'] };
    assert.deepEqual(await client.call('ledger_statuses', args), results['ledger_statuses']);
    assert.deepEqual(calls.map(request => [request['op'], request['args']]), [
      ['unattended_get', {}],
      ['ledger_statuses', args],
    ]);
  });
});
