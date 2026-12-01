import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request as httpRequest } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLanServer, lanAddresses } from './lanServer.mjs';

let server;
let base;
let streams;
let time;

beforeEach(async () => {
  const html = join(mkdtempSync(join(tmpdir(), 'cs-')), 'index.html');
  writeFileSync(html, '<p>game</p>');
  streams = [];
  time = 0;
  server = createLanServer({ html, now: () => time });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  streams.forEach((stream) => stream.close());
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

/** Opens the event stream of a role and collects its messages. */
async function join_(role, client) {
  const abort = new AbortController();
  const response = await fetch(`${base}/api/events?role=${role}&client=${client}`, {
    signal: abort.signal,
  });
  const messages = [];
  const stream = { status: response.status, messages, close: () => abort.abort() };
  streams.push(stream);
  (async () => {
    let buffer = '';
    const decoder = new TextDecoder();
    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop();
      for (const part of parts) {
        if (part.startsWith('data: ')) messages.push(JSON.parse(part.slice(6)));
      }
    }
  })().catch(() => undefined);
  return stream;
}

const send = (role, client, body, headers = {}) =>
  fetch(`${base}/api/send?role=${role}&client=${client}`, {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

async function until(check) {
  for (let i = 0; i < 100; i++) {
    const value = check();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('timeout');
}
const find = (stream, type) => until(() => stream.messages.findLast((m) => m.type === type));

describe('lan server', () => {
  it('serves the game and the addresses', async () => {
    expect(await (await fetch(`${base}/?role=attacker`)).text()).toBe('<p>game</p>');
    expect((await (await fetch(`${base}/api/info`)).json()).urls).toBeInstanceOf(Array);
    expect((await fetch(`${base}/../package.json`)).status).toBe(404);
  });

  it('relays player messages to the display and each view to its player only', async () => {
    const display = await join_('display', 'display-1');
    const attacker = await join_('attacker', 'attacker-1');
    const defender = await join_('defender', 'defender-1');
    await until(() => display.messages.some((m) => m.attacker && m.defender));

    await send('attacker', 'attacker-1', { type: 'ready' });
    expect(await find(display, 'player')).toEqual({
      type: 'player',
      role: 'attacker',
      message: { type: 'ready' },
    });

    await send('display', 'display-1', { type: 'views', attacker: 'A', defender: 'D' });
    expect((await find(attacker, 'view')).view).toBe('A');
    expect((await find(defender, 'view')).view).toBe('D');
    expect(JSON.stringify(defender.messages)).not.toContain('"A"');
  });

  it('a second device cannot take a busy place, the same one can come back', async () => {
    await join_('attacker', 'attacker-1');
    const other = await join_('attacker', 'attacker-2');
    await find(other, 'busy');
    expect((await send('attacker', 'attacker-2', { type: 'ready' })).status).toBe(409);
    const again = await join_('attacker', 'attacker-1');
    await find(again, 'presence');
    expect((await send('attacker', 'attacker-1', { type: 'ready' })).status).toBe(204);
  });

  it('tells the display when a device leaves; its place frees up later', async () => {
    const display = await join_('display', 'display-1');
    const attacker = await join_('attacker', 'attacker-1');
    await until(() => display.messages.at(-1)?.attacker);
    attacker.close();
    await until(() => display.messages.at(-1)?.attacker === false);
    await find(await join_('attacker', 'attacker-2'), 'busy');
    time += 21_000;
    await find(await join_('attacker', 'attacker-3'), 'presence');
  });

  it('the display can free a place', async () => {
    await join_('display', 'display-1');
    const attacker = await join_('attacker', 'attacker-1');
    await find(attacker, 'presence');
    await send('display', 'display-1', { type: 'kick', role: 'attacker' });
    await find(attacker, 'replaced');
    await find(await join_('attacker', 'attacker-2'), 'presence');
  });

  it('rejects bad requests', async () => {
    expect((await join_('hacker', 'client-01')).status).toBe(400);
    expect((await join_('attacker', 'x')).status).toBe(400);
    await join_('attacker', 'attacker-1');
    expect((await send('attacker', 'attacker-1', '{bad')).status).toBe(400);
    expect((await send('attacker', 'attacker-1', 'x'.repeat(70_000))).status).toBe(413);
    expect((await fetch(`${base}/nope`)).status).toBe(404);
  });

  it('rejects requests coming from another website', async () => {
    await join_('attacker', 'attacker-1');
    const status = await new Promise((resolve, reject) => {
      const req = httpRequest(
        `${base}/api/send?role=attacker&client=attacker-1`,
        { method: 'POST', headers: { origin: 'http://evil.example' } },
        (res) => resolve(res.statusCode),
      );
      req.on('error', reject);
      req.end('{}');
    });
    expect(status).toBe(403);
  });
});

describe('lanAddresses', () => {
  it('lists real adapters before virtual ones and skips internal addresses', () => {
    const v4 = (address, internal = false) => ({ family: 'IPv4', address, internal });
    expect(
      lanAddresses({
        'vEthernet (WSL)': [v4('172.20.0.1')],
        Loopback: [v4('127.0.0.1', true)],
        'Wi-Fi': [v4('192.168.1.20'), { family: 'IPv6', address: 'fe80::1', internal: false }],
        Ethernet: [v4('169.254.3.3')],
      }),
    ).toEqual(['192.168.1.20', '172.20.0.1']);
  });
});
