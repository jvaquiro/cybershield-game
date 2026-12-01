import { useEffect, useState } from 'react';
import { es } from '../../i18n/es';
import type { MatchFlow } from '../../net/matchFlow';
import type { PlayerRole } from '../../net/protocol';
import { Button } from '../components/Button';
import { QrCode } from '../components/QrCode';
import type { LanStatus } from '../hooks/useLan';
import { RoleIcon } from '../components/RoleIcon';

interface LanLobbyProps {
  flow: MatchFlow;
  status: LanStatus;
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

interface SeatProps {
  role: PlayerRole;
  base: string | undefined;
  flow: MatchFlow;
  onFree: (role: PlayerRole) => void;
}

function Seat({ role, base, flow, onFree }: SeatProps) {
  const t = es.lan;
  const connected = flow.connected[role];
  const url = base ? `${base}/?role=${role}` : null;
  let state: string = t.waitingDevice;
  if (flow.ready[role]) state = t.ready;
  else if (connected) state = t.connected;
  return (
    <section
      className={`flex items-center gap-6 p-4 ${
        role === 'defender' ? 'bg-blocked text-navy-950' : 'bg-attack text-navy-950'
      }`}
    >
      <div className="flex size-52 shrink-0 items-center justify-center bg-navy-950">
        {connected || !url ? (
          <RoleIcon role={role} className="size-36" />
        ) : (
          <QrCode text={url} className="size-52" />
        )}
      </div>
      <div className="flex min-w-0 flex-col items-start gap-2">
        <h2 className="text-6xl leading-none">{es.roles[role]}</h2>
        <p role="status" className="text-3xl leading-tight">
          {state}
        </p>
        {connected ? (
          <Button variant="secondary" onClick={() => onFree(role)} className="text-xl">
            {t.free}
          </Button>
        ) : (
          url && <p className="text-lg break-all select-text">{url.replace('http://', '')}</p>
        )}
      </div>
    </section>
  );
}

/** Title over the lit city, and one QR code per player. */
export function LanLobby({ flow, status, onFree }: LanLobbyProps) {
  const online = status === 'online';
  const t = es.lan;
  const urls = useAddresses(online);
  const [index, setIndex] = useState(0);
  const base = urls?.[index % Math.max(urls.length, 1)];

  let hint: string = t.scan;
  if (status === 'connecting') hint = t.connecting;
  else if (!online) hint = t.serverLost;
  else if (urls?.length === 0) hint = t.noNetwork;

  return (
    <main className="absolute inset-0 flex flex-col justify-between">
      <header className="flex items-start justify-between gap-6 px-10 pt-8">
        <div className="scene-shadow">
          <h1 className="text-[7rem] leading-[0.85] tracking-tight">{es.appTitle}</h1>
        </div>
        {urls && urls.length > 1 && (
          <Button variant="secondary" onClick={() => setIndex((value) => value + 1)}>
            {t.otherAddress}
          </Button>
        )}
      </header>
      <div>
        <p
          className={`px-10 py-3 text-3xl ${status === 'lost' ? 'bg-attack text-navy-950' : 'scene-shadow'}`}
        >
          {hint}
        </p>
        <div className="grid grid-cols-2">
          <Seat role="defender" base={base} flow={flow} onFree={onFree} />
          <Seat role="attacker" base={base} flow={flow} onFree={onFree} />
        </div>
      </div>
    </main>
  );
}
