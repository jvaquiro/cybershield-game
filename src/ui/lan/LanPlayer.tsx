import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { SubstationData } from '../../data/schema';
import { SIEGE_CONFIG } from '../../engine/siege';
import { es } from '../../i18n/es';
import type { PlayerRole, PlayerView, ServerMessage } from '../../net/protocol';
import { Button } from '../components/Button';
import { NameForm } from '../components/NameForm';
import { RoleIcon } from '../components/RoleIcon';
import { SiegeOverlay } from '../components/SiegeOverlay';
import { AttackerPanel, DefenderPanel } from '../components/SiegePanels';
import { SubstationMap } from '../components/SubstationMap';
import { useLan } from '../hooks/useLan';
import { lastBreachAt, matchSpeed, type SiegeAction } from '../logic/siege';

/** Without news for this long, attacks stop moving instead of guessing. */
const MAX_LEAD_MS = 150;

const Board = memo(SubstationMap);

interface Snapshot {
  view: PlayerView;
  at: number;
}

/** Match time for drawing: the last snapshot plus the time since it arrived. */
function useDrawTime(snapshot: Snapshot | null): number {
  const [now, setNow] = useState(0);
  const playing = snapshot?.view.phase === 'match' && snapshot.view.siege.winner === null;
  useEffect(() => {
    if (!playing) return;
    let request = requestAnimationFrame(function loop() {
      setNow(performance.now());
      request = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(request);
  }, [playing]);
  if (!snapshot) return 0;
  const { siege } = snapshot.view;
  if (!playing) return siege.timeMs;
  const lead = Math.min(Math.max(now - snapshot.at, 0), MAX_LEAD_MS) * matchSpeed(siege);
  return siege.timeMs + lead;
}

/** Strong buzz on a parry, long one on a breach (Android; Safari has no vibration). */
function useHaptics(snapshot: Snapshot | null) {
  const siege = snapshot?.view.siege;
  const parries = siege?.parries ?? 0;
  const breach = siege ? lastBreachAt(siege) : null;
  const before = useRef({ parries, breach });
  useEffect(() => {
    if (parries > before.current.parries) navigator.vibrate?.([40, 30, 90]);
    else if (breach !== null && breach !== before.current.breach) navigator.vibrate?.(250);
    before.current = { parries, breach };
  }, [parries, breach]);
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-5 overflow-y-auto px-6 text-center">
      {children}
    </main>
  );
}

interface PlayingProps {
  data: SubstationData;
  role: PlayerRole;
  view: PlayerView;
  drawTime: number;
  act: (action: SiegeAction) => void;
}

/** Map plus this player's buttons, in portrait or landscape. */
function Playing({ data, role, view, drawTime, act }: PlayingProps) {
  const { siege } = view;
  const left = Math.ceil((SIEGE_CONFIG.durationMs - siege.timeMs) / 1000);
  const defender = role === 'defender';
  return (
    <main className="flex h-dvh flex-col gap-3 overflow-hidden p-3 select-none landscape:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1 portrait:flex-[0.65]">
        <Board data={data} compact />
        <SiegeOverlay
          data={data}
          siege={siege}
          drawTime={drawTime}
          onRaise={defender ? (controlId) => act({ type: 'raise', controlId }) : undefined}
          showFeints={!defender}
        />
        <p
          className={`font-display pointer-events-none absolute top-1 right-2 text-5xl leading-none ${
            left <= 20 ? 'text-attack' : 'text-cyan-accent'
          }`}
        >
          {left}
        </p>
        {(view.phase !== 'match' || siege.winner !== null) && (
          <div
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-navy-950/70 text-center"
          >
            {view.phase === 'countdown' ? (
              <p className="font-display text-8xl leading-none">{view.countdown}</p>
            ) : (
              <p className="font-display text-5xl text-city-light">
                {siege.winner === null ? es.lan.pausedTitle : es.siege.verdicts[siege.winner]}
              </p>
            )}
            <p className="text-2xl">{es.lan.lookUp}</p>
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col landscape:w-72 landscape:flex-none">
        {defender ? (
          <DefenderPanel data={data} siege={siege} act={act} remote />
        ) : (
          <AttackerPanel data={data} siege={siege} act={act} remote />
        )}
      </div>
    </main>
  );
}

/** A player's device: tablet or phone. */
export function LanPlayer({ data, role }: { data: SubstationData; role: PlayerRole }) {
  const t = es.lan;
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [displayOn, setDisplayOn] = useState(true);
  const onMessage = useCallback((message: ServerMessage) => {
    if (message.type === 'view') setSnapshot({ view: message.view, at: performance.now() });
    else if (message.type === 'presence') setDisplayOn(message.display);
  }, []);
  const { status, client } = useLan(role, onMessage);
  const drawTime = useDrawTime(snapshot);
  useHaptics(snapshot);
  const color = role === 'defender' ? 'text-blocked' : 'text-attack';

  if (status === 'busy' || status === 'replaced') {
    return (
      <Centered>
        <RoleIcon role={role} />
        <p className="text-3xl">{status === 'busy' ? t.busy : t.replaced}</p>
        <Button onClick={() => window.location.reload()}>{t.reconnect}</Button>
      </Centered>
    );
  }
  if (status !== 'online' || !displayOn || !snapshot) {
    let text: string = t.connecting;
    if (status === 'lost') text = t.lost;
    else if (!displayOn) text = t.noDisplay;
    return (
      <Centered>
        <RoleIcon role={role} />
        <p className="text-3xl">{text}</p>
      </Centered>
    );
  }

  const { view } = snapshot;
  const send = (message: object) => client.current?.send(message);
  const readyButton = (label: string) => (
    <Button
      onClick={() => send({ type: 'ready' })}
      disabled={view.ready[role]}
      className="min-h-16 w-full max-w-md text-3xl"
    >
      {view.ready[role] ? t.waitingRival : label}
    </Button>
  );

  if (view.phase === 'lobby') {
    return (
      <Centered>
        <div className="flex items-center gap-4">
          <RoleIcon role={role} className="h-16" />
          <h1 className={`text-5xl ${color}`}>{es.roles[role]}</h1>
        </div>
        <div className="flex max-w-xl flex-col gap-2 text-xl">
          {es.siege.rules[role].map((rule) => (
            <p key={rule}>{rule}</p>
          ))}
        </div>
        {readyButton(es.siege.ready)}
      </Centered>
    );
  }

  if (view.phase === 'outcome' && view.summary) {
    const won = view.summary.winner === role;
    const { blocked, attacks } = view.summary;
    return (
      <Centered>
        <h1 className={`text-7xl leading-none ${won ? 'text-blocked' : 'text-attack'}`}>
          {won ? t.won : t.lostMatch}
        </h1>
        <p className="text-2xl">{es.siege.summary(blocked, attacks)}</p>
        {won && role === 'defender' && (
          <div className="w-full max-w-md">
            {view.savedName ? (
              <p className="text-2xl font-bold text-blocked">{es.siege.savedOk(view.savedName)}</p>
            ) : (
              <NameForm onSave={(name) => send({ type: 'name', name })} />
            )}
          </div>
        )}
        {readyButton(t.rematch)}
      </Centered>
    );
  }

  return (
    <Playing
      data={data}
      role={role}
      view={view}
      drawTime={drawTime}
      act={(action) => {
        // A short buzz where supported (Android): the press was felt.
        navigator.vibrate?.(15);
        // The display judges the tap by what this screen was showing.
        const seen = action.type === 'raise' ? { ...action, seenAt: drawTime } : action;
        send({ type: 'action', action: seen });
      }}
    />
  );
}
