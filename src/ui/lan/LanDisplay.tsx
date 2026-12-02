import { useCallback, useEffect, useReducer, useRef, useState, type RefObject } from 'react';
import type { SubstationData } from '../../data/schema';
import { createSiege, siegeReport } from '../../engine/siege';
import { es } from '../../i18n/es';
import type { LanClient } from '../../net/lanClient';
import {
  flowReducer,
  initialFlow,
  shownPhase,
  type FlowEvent,
  type MatchFlow,
} from '../../net/matchFlow';
import {
  parsePlayerMessage,
  siegeFor,
  type MatchSummary,
  type PlayerRole,
  type PlayerView,
  type ServerMessage,
} from '../../net/protocol';
import { Button } from '../components/Button';
import { MuteButton } from '../components/MuteButton';
import { SiegeStage } from '../components/SiegeStage';
import { SiegeStage3D } from '../components/SiegeStage3D';
import { useLan, type LanStatus } from '../hooks/useLan';
import { useSiege } from '../hooks/useSiege';
import { useSiegeSounds } from '../hooks/useSiegeSounds';
import {
  addSave,
  browserStorage,
  loadRanking,
  normalizeName,
  recordDuel,
  saveRanking,
} from '../logic/ranking';
import {
  COUNTDOWN_FROM,
  COUNTDOWN_STEP_MS,
  END_PAUSE_MS,
  energyDelivered,
  type SiegeAction,
} from '../logic/siege';
import { loadMuted } from '../logic/sound';
import { Scene3D, type SceneFeed } from '../three/Scene3D';
import { LanLobby } from './LanLobby';
import { LanOutcome } from './LanOutcome';

/** With nobody asking for a rematch, the result gives way to the QR codes after this long. */
const OUTCOME_MS = 40_000;

interface LanMatchProps {
  data: SubstationData;
  flow: MatchFlow;
  dispatch: (event: FlowEvent) => void;
  client: RefObject<LanClient | null>;
  /** Filled with the function that applies a player's action to this match. */
  actRef: RefObject<((action: SiegeAction) => void) | null>;
  status: LanStatus;
  onFree: (role: PlayerRole) => void;
  /** What the 3D scene draws, or null when it is not available. */
  feedRef: RefObject<SceneFeed> | null;
}

/** One match. Remounted for every new match, so each starts from a fresh siege. */
function LanMatch({
  data,
  flow,
  dispatch,
  client,
  actRef,
  status,
  onFree,
  feedRef,
}: LanMatchProps) {
  const [muted, setMuted] = useState(loadMuted);
  const phase = shownPhase(flow);
  const { siege, drawTime, act } = useSiege(data, phase === 'match');
  useSiegeSounds(siege, muted);

  useEffect(() => {
    actRef.current = act;
  }, [act, actRef]);

  useEffect(() => {
    if (phase !== 'countdown') return;
    const timer = window.setTimeout(() => dispatch({ type: 'tick' }), COUNTDOWN_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [phase, flow.countdown, dispatch]);

  const { winner } = siege;
  useEffect(() => {
    if (winner === null) return;
    const storage = browserStorage();
    saveRanking(storage, recordDuel(loadRanking(storage), winner === 'defender'));
    const timer = window.setTimeout(() => dispatch({ type: 'ended' }), END_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [winner, dispatch]);

  const someoneReady = flow.ready.attacker || flow.ready.defender;
  useEffect(() => {
    if (flow.phase !== 'outcome' || someoneReady) return;
    const timer = window.setTimeout(() => dispatch({ type: 'lobby' }), OUTCOME_MS);
    return () => window.clearTimeout(timer);
  }, [flow.phase, someoneReady, dispatch]);

  useEffect(() => {
    if (!feedRef) return;
    if (flow.phase === 'outcome') {
      // Attacks that were still on their way disappear with the match.
      feedRef.current = { siege: { ...siege, intrusions: [] }, drawTime, mood: 'result' };
    } else {
      feedRef.current = { siege, drawTime, mood: flow.phase === 'lobby' ? 'lobby' : 'match' };
    }
  }, [feedRef, siege, drawTime, flow.phase]);

  // Every change of the match or the session goes to the players.
  useEffect(() => {
    let summary: MatchSummary | null = null;
    if (siege.winner !== null) {
      const { blocked, attacks, perfectBlocks, bestCombo, feintsBlocked } = siegeReport(
        data,
        siege,
      );
      summary = {
        winner: siege.winner,
        delivered: energyDelivered(siege),
        blocked,
        attacks,
        perfectBlocks,
        bestCombo,
        feintsBlocked,
      };
    }
    const view = (role: PlayerRole): PlayerView => ({
      phase,
      countdown: flow.countdown,
      ready: flow.ready,
      connected: flow.connected,
      siege: siegeFor(role, siege),
      summary,
      savedName: flow.savedName,
    });
    client.current?.sendLatest({
      type: 'views',
      attacker: view('attacker'),
      defender: view('defender'),
    });
  }, [siege, flow, phase, data, client]);

  if (flow.phase === 'lobby') return <LanLobby flow={flow} status={status} onFree={onFree} />;
  if (flow.phase === 'outcome') {
    return <LanOutcome data={data} siege={siege} flow={flow} />;
  }
  const missing: PlayerRole = flow.connected.attacker ? 'defender' : 'attacker';
  const shared = {
    siege,
    countdown: flow.countdown,
    actions: (
      <>
        <MuteButton muted={muted} onChange={setMuted} />
        <Button variant="secondary" onClick={() => dispatch({ type: 'lobby' })} className="text-xl">
          {es.lan.stop}
        </Button>
      </>
    ),
    notice:
      phase === 'paused' ? (
        <div className="flex flex-col items-center gap-3 bg-navy-950/85 px-16 py-8 text-center">
          <p className="font-display text-8xl text-city-light">{es.lan.pausedTitle}</p>
          <p className="text-4xl">{es.lan.paused(es.roles[missing])}</p>
        </div>
      ) : undefined,
  };
  return feedRef ? (
    <SiegeStage3D {...shared} />
  ) : (
    <SiegeStage {...shared} data={data} drawTime={drawTime} />
  );
}

/** ?3d=off forces the flat board. */
const flatRequested = () => new URLSearchParams(window.location.search).get('3d') === 'off';

/** Big screen of the three-screen mode. It runs the match; the players' devices only control it. */
export function LanDisplay({ data }: { data: SubstationData }) {
  const [flow, dispatch] = useReducer(flowReducer, initialFlow);
  const actRef = useRef<((action: SiegeAction) => void) | null>(null);
  const flowRef = useRef(flow);
  const winnerName = useRef(false);
  useEffect(() => {
    flowRef.current = flow;
    if (flow.phase !== 'outcome') winnerName.current = false;
  }, [flow]);

  const onMessage = useCallback(
    (message: ServerMessage) => {
      if (message.type === 'presence') {
        dispatch({ type: 'presence', presence: message });
        return;
      }
      if (message.type !== 'player') return;
      const parsed = parsePlayerMessage(data, message.role, message.message);
      if (!parsed) return;
      if (parsed.type === 'ready') {
        dispatch({ type: 'ready', role: message.role, countdownFrom: COUNTDOWN_FROM });
      } else if (parsed.type === 'action') {
        actRef.current?.(parsed.action);
      } else if (parsed.type === 'name') {
        const name = normalizeName(parsed.name);
        // Once per match, even if two copies of the message arrive together.
        if (!name || winnerName.current || flowRef.current.phase !== 'outcome') return;
        winnerName.current = true;
        const storage = browserStorage();
        saveRanking(storage, addSave(loadRanking(storage), name));
        dispatch({ type: 'named', name });
      }
    },
    [data],
  );
  const { status, client } = useLan('display', onMessage);

  const [flat, setFlat] = useState(flatRequested);
  const feedRef = useRef<SceneFeed>({ siege: createSiege(data), drawTime: 0, mood: 'lobby' });

  return (
    <div className="relative h-dvh overflow-hidden">
      {!flat && <Scene3D data={data} feed={feedRef} onFail={() => setFlat(true)} />}
      <LanMatch
        key={flow.matchId}
        data={data}
        flow={flow}
        dispatch={dispatch}
        client={client}
        actRef={actRef}
        status={status}
        onFree={(role) => client.current?.send({ type: 'kick', role })}
        feedRef={flat ? null : feedRef}
      />
    </div>
  );
}
