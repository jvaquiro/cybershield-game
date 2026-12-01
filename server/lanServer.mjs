// Local network server for the fair: serves the single-file game and relays messages between the
// big screen (display, on this computer) and the two player devices. No dependencies, no internet.
//
// The match runs on the display; this server only relays. Server → browser uses server-sent
// events, browser → server uses small POST requests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';

export const PLAYER_ROLES = ['attacker', 'defender'];
const ROLES = ['display', ...PLAYER_ROLES];
const MAX_BODY = 64 * 1024;
const HEARTBEAT_MS = 2000;
/** A device that stops pinging for this long counts as disconnected. */
const SILENCE_MS = 6000;
/** A disconnected device keeps its place this long, so it can come back. */
const HOLD_MS = 20_000;

/** IPv4 addresses other devices can use, real adapters first. */
export function lanAddresses(interfaces = networkInterfaces()) {
  const virtual = /vethernet|virtualbox|vmware|wsl|hyper-v|docker|tailscale|zerotier|vpn/i;
  const found = [];
  for (const [name, list] of Object.entries(interfaces)) {
    for (const item of list ?? []) {
      if (item.family !== 'IPv4' || item.internal || item.address.startsWith('169.254.')) continue;
      found.push({ address: item.address, name, virtual: virtual.test(name) });
    }
  }
  return found.sort((a, b) => Number(a.virtual) - Number(b.virtual)).map(({ address }) => address);
}

const isLoopback = (address) => /^(::1|(::ffff:)?127\.\d+\.\d+\.\d+)$/.test(address ?? '');

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) tooLarge = true;
      else chunks.push(chunk);
    });
    request.on('end', () =>
      tooLarge ? reject(new Error('too large')) : resolve(Buffer.concat(chunks).toString('utf8')),
    );
    request.on('error', reject);
  });
}

/**
 * @param {{ html: string | URL, now?: () => number }} options html: path of the single-file game.
 */
export function createLanServer({ html, now = Date.now }) {
  /** role → { client, stream, seen, lost } */
  const slots = new Map();

  const emit = (stream, message) => stream.write(`data: ${JSON.stringify(message)}\n\n`);
  const sendTo = (role, message) => {
    const slot = slots.get(role);
    if (slot?.stream) emit(slot.stream, message);
  };
  const presence = () => ({
    type: 'presence',
    display: Boolean(slots.get('display')?.stream),
    attacker: Boolean(slots.get('attacker')?.stream),
    defender: Boolean(slots.get('defender')?.stream),
  });
  const broadcastPresence = () => ROLES.forEach((role) => sendTo(role, presence()));

  const drop = (role, slot) => {
    if (slots.get(role) !== slot || !slot.stream) return;
    slot.stream.end();
    slot.stream = null;
    slot.lost = now();
    broadcastPresence();
  };

  const canTake = (role, client) => {
    const slot = slots.get(role);
    // The display is this computer: reopening it always wins.
    if (!slot || role === 'display' || slot.client === client) return true;
    return !slot.stream && now() - slot.lost > HOLD_MS;
  };

  function openEvents(request, response, role, client) {
    response.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-store',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    response.write('retry: 1000\n\n');
    if (!canTake(role, client)) {
      emit(response, { type: 'busy' });
      response.end();
      return;
    }
    const previous = slots.get(role);
    if (previous?.stream) {
      if (previous.client !== client) emit(previous.stream, { type: 'replaced' });
      const old = previous.stream;
      previous.stream = null;
      old.end();
    }
    const slot = { client, stream: response, seen: now(), lost: 0 };
    slots.set(role, slot);
    request.on('close', () => {
      if (slot.stream === response) drop(role, slot);
    });
    broadcastPresence();
  }

  function receive(role, message) {
    if (message.type === 'ping') return;
    if (role === 'display') {
      // Batch of per-player messages: { type: 'views', attacker, defender }
      if (message.type === 'views') {
        for (const player of PLAYER_ROLES) {
          if (message[player]) sendTo(player, { type: 'view', view: message[player] });
        }
      } else if (message.type === 'kick' && PLAYER_ROLES.includes(message.role)) {
        const slot = slots.get(message.role);
        if (!slot) return;
        if (slot.stream) emit(slot.stream, { type: 'replaced' });
        drop(message.role, slot);
        slots.delete(message.role);
      }
      return;
    }
    sendTo('display', { type: 'player', role, message });
  }

  const server = createServer(async (request, response) => {
    const reply = (status, body = '', type = 'text/plain') => {
      response.writeHead(status, {
        'content-type': `${type}; charset=utf-8`,
        'cache-control': 'no-store',
      });
      response.end(body);
    };
    try {
      const url = new URL(request.url ?? '/', 'http://lan');
      // Another website open in a browser must not be able to talk to this server.
      const { origin, host } = request.headers;
      if (origin && origin !== `http://${host}`) return reply(403);
      const local = isLoopback(request.socket.remoteAddress);

      if (request.method === 'GET' && url.pathname === '/') {
        return reply(200, await readFile(html, 'utf8'), 'text/html');
      }
      if (request.method === 'GET' && url.pathname === '/api/info') {
        if (!local) return reply(403);
        const { port } = server.address();
        const urls = lanAddresses().map((address) => `http://${address}:${port}`);
        return reply(200, JSON.stringify({ urls }), 'application/json');
      }

      const role = url.searchParams.get('role') ?? '';
      const client = url.searchParams.get('client') ?? '';
      if (url.pathname === '/api/events' || url.pathname === '/api/send') {
        if (!ROLES.includes(role) || !/^[\w-]{8,64}$/.test(client)) return reply(400);
        // The display sees everything (feints too): only this computer may open it.
        if (role === 'display' && !local) return reply(403);
      }
      if (request.method === 'GET' && url.pathname === '/api/events') {
        return openEvents(request, response, role, client);
      }
      if (request.method === 'POST' && url.pathname === '/api/send') {
        const body = await readBody(request);
        let message;
        try {
          message = JSON.parse(body);
        } catch {
          return reply(400);
        }
        if (typeof message !== 'object' || message === null) return reply(400);
        const slot = slots.get(role);
        if (!slot?.stream || slot.client !== client) return reply(409);
        slot.seen = now();
        receive(role, message);
        return reply(204);
      }
      return reply(404);
    } catch (error) {
      if (response.headersSent) return response.end();
      const tooLarge = error instanceof Error && error.message === 'too large';
      return reply(tooLarge ? 413 : 500, tooLarge ? '' : 'Run "npm run build:offline" first');
    }
  });

  const heartbeat = setInterval(() => {
    for (const [role, slot] of slots) {
      if (!slot.stream) continue;
      slot.stream.write(': alive\n\n');
      if (now() - slot.seen > SILENCE_MS) drop(role, slot);
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();
  server.on('close', () => clearInterval(heartbeat));
  return server;
}
