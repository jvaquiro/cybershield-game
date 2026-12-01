import { useEffect, useRef, useState } from 'react';
import { connectLan, type LanClient } from '../../net/lanClient';
import type { LanRole, ServerMessage } from '../../net/protocol';

export type LanStatus = 'connecting' | 'online' | 'lost' | 'busy' | 'replaced';

/** Connection to the local server for the lifetime of the component. */
export function useLan(role: LanRole, onMessage: (message: ServerMessage) => void) {
  const [status, setStatus] = useState<LanStatus>('connecting');
  const client = useRef<LanClient | null>(null);
  const handler = useRef(onMessage);
  useEffect(() => {
    handler.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    const connection = connectLan(role, {
      onOpen: () => setStatus('online'),
      onLost: () => setStatus('lost'),
      onMessage: (message) => {
        if (message.type === 'busy' || message.type === 'replaced') setStatus(message.type);
        else handler.current(message);
      },
    });
    client.current = connection;
    return () => {
      client.current = null;
      connection.close();
    };
  }, [role]);

  return { status, client };
}
