import type { LanRole, ServerMessage } from './protocol';

const PING_MS = 2000;
const RETRY_MS = 1000;
const CLIENT_KEY = 'cybershield.client.v1';

/** Not crypto.randomUUID: it does not exist on plain http pages, which is what tablets open. */
function newClientId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Kept per tab, so reloading the page gets the same place back. */
function clientId(role: LanRole): string {
  const key = `${CLIENT_KEY}.${role}`;
  try {
    const saved = window.sessionStorage.getItem(key);
    if (saved) return saved;
    const id = newClientId();
    window.sessionStorage.setItem(key, id);
    return id;
  } catch {
    return newClientId();
  }
}

export interface LanHandlers {
  onOpen: () => void;
  /** Connection lost; the client keeps retrying. */
  onLost: () => void;
  onMessage: (message: ServerMessage) => void;
}

export interface LanClient {
  send: (message: object) => void;
  /**
   * Sends only the newest value: while one is on its way, older pending ones are dropped. For the
   * match state, where a late message is worthless.
   */
  sendLatest: (message: object) => void;
  close: () => void;
}

export function connectLan(role: LanRole, handlers: LanHandlers): LanClient {
  const query = `role=${role}&client=${clientId(role)}`;
  let source: EventSource | null = null;
  let retry: number | undefined;
  let stopped = false;

  const post = (message: object) =>
    fetch(`/api/send?${query}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(message),
    });

  const open = () => {
    const current = new EventSource(`/api/events?${query}`);
    source = current;
    current.onopen = () => handlers.onOpen();
    current.onmessage = (event: MessageEvent<string>) => {
      const message = JSON.parse(event.data) as ServerMessage;
      // Somebody else has this place: stop, or both devices would fight for it.
      if (message.type === 'busy' || message.type === 'replaced') close();
      handlers.onMessage(message);
    };
    current.onerror = () => {
      current.close();
      if (stopped) return;
      handlers.onLost();
      retry = window.setTimeout(open, RETRY_MS);
    };
  };

  const send = (message: object) => {
    post(message).catch(() => {
      // The event stream notices the lost connection and retries.
    });
  };

  let busy = false;
  let pending: object | null = null;
  const sendLatest = (message: object) => {
    if (busy) {
      pending = message;
      return;
    }
    busy = true;
    post(message)
      .catch(() => undefined)
      .finally(() => {
        busy = false;
        const next = pending;
        pending = null;
        if (next && !stopped) sendLatest(next);
      });
  };

  const ping = window.setInterval(() => send({ type: 'ping' }), PING_MS);

  function close() {
    stopped = true;
    window.clearInterval(ping);
    window.clearTimeout(retry);
    source?.close();
  }

  open();
  return { send, sendLatest, close };
}
