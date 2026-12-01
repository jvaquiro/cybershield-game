import { useEffect, useState } from 'react';
import { es } from '../../i18n/es';
import type { MatchFlow } from '../../net/matchFlow';
import type { PlayerRole } from '../../net/protocol';
import { Button } from '../components/Button';
import { QrCode } from '../components/QrCode';
import { RoleIcon } from '../components/RoleIcon';

interface LanLobbyProps {
  flow: MatchFlow;
  online: boolean;
  onFree: (role: PlayerRole) => void;
}

/** Addresses of this computer on its networks, from the local server. */
function useAddresses(online: boolean): string[] | null {
  const [urls, setUrls] = useState<string[] | null>(null);
  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    fetch('/api/info')
      .then((response) => response.json() as Promise<{ urls: string[] }>)
      .then((info) => {
        if (!cancelled) setUrls(info.urls);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [online]);
  return urls;
}

function Seat({
  role,
  base,
  flow,
  onFree,
}: {
  role: PlayerRole;
  base: string | undefined;
  flow: MatchFlow;
  onFree: (role: PlayerRole) => void;
}) {
  const t = es.lan;
  const defender = role === 'defender';
  const connected = flow.connected[role];
  const url = base ? `${base}/?role=${role}` : null;
  let state: string = t.waitingDevice;
  if (flow.ready[role]) state = `✓ ${t.ready}`;
  else if (connected) state = t.connected;
  return (
    <section
      className={`flex min-h-0 flex-col items-center gap-3 rounded-md border-2 bg-navy-900/90 px-6 py-4 ${
        defender ? 'border-blocked' : 'border-attack'
      }`}
    >
      <div className="flex items-center gap-4">
        <RoleIcon role={role} className="h-16" />
        <h2 className={`text-5xl ${defender ? 'text-blocked' : 'text-attack'}`}>
          {es.roles[role]}
        </h2>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {connected ? (
          <RoleIcon role={role} className="h-full max-h-64" />
        ) : (
          url && <QrCode text={url} className="h-full max-h-96 rounded-md" />
        )}
      </div>
      <p
        role="status"
        className={`text-3xl font-bold ${connected ? 'text-blocked' : 'text-text-muted'}`}
      >
        {state}
      </p>
      <div className="flex min-h-14 items-center">
        {connected ? (
          <Button variant="secondary" onClick={() => onFree(role)} className="text-xl">
            {t.free}
          </Button>
        ) : (
          url && <p className="text-xl text-text-muted select-text">{url}</p>
        )}
      </div>
    </section>
  );
}

/** QR codes to join. The match starts when both devices say they are ready. */
export function LanLobby({ flow, online, onFree }: LanLobbyProps) {
  const t = es.lan;
  const urls = useAddresses(online);
  const [index, setIndex] = useState(0);
  const base = urls?.[index % Math.max(urls.length, 1)];

  let hint: string = t.scan;
  if (!online) hint = t.serverLost;
  else if (urls?.length === 0) hint = t.noNetwork;

  return (
    <main className="flex h-dvh flex-col gap-4 px-6 pt-4 pb-4">
      <header className="flex items-center justify-between gap-6">
        <div>
          <h1 className="text-5xl leading-none text-cyan-accent">{t.title}</h1>
          <p className={`mt-2 text-2xl ${online ? 'text-text-muted' : 'text-attack'}`}>{hint}</p>
        </div>
        {urls && urls.length > 1 && (
          <Button variant="secondary" onClick={() => setIndex((value) => value + 1)}>
            {t.otherAddress}
          </Button>
        )}
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-5 pb-12">
        <Seat role="attacker" base={base} flow={flow} onFree={onFree} />
        <Seat role="defender" base={base} flow={flow} onFree={onFree} />
      </div>
    </main>
  );
}
