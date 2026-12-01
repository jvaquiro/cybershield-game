import type { MatchPhase, PlayerRole, Presence } from './protocol';

/** State of the three-screen session around a match. Pure, so it can be tested. */
export interface MatchFlow {
  phase: Exclude<MatchPhase, 'paused'>;
  countdown: number;
  ready: Record<PlayerRole, boolean>;
  connected: Record<PlayerRole, boolean>;
  /** Changes on every new match: the display starts a fresh siege. */
  matchId: number;
  savedName: string | null;
}

export type FlowEvent =
  | { type: 'presence'; presence: Presence }
  | { type: 'ready'; role: PlayerRole; countdownFrom: number }
  | { type: 'tick' }
  | { type: 'ended' }
  | { type: 'lobby' }
  | { type: 'named'; name: string };

const nobody = { attacker: false, defender: false };

export const initialFlow: MatchFlow = {
  phase: 'lobby',
  countdown: 0,
  ready: nobody,
  connected: nobody,
  matchId: 0,
  savedName: null,
};

export function flowReducer(flow: MatchFlow, event: FlowEvent): MatchFlow {
  switch (event.type) {
    case 'presence': {
      const { attacker, defender } = event.presence;
      return {
        ...flow,
        connected: { attacker, defender },
        // Whoever leaves is no longer ready.
        ready: {
          attacker: flow.ready.attacker && attacker,
          defender: flow.ready.defender && defender,
        },
      };
    }
    case 'ready': {
      if (flow.phase !== 'lobby' && flow.phase !== 'outcome') return flow;
      if (!flow.connected[event.role]) return flow;
      const ready = { ...flow.ready, [event.role]: true };
      if (!ready.attacker || !ready.defender) return { ...flow, ready };
      return {
        ...flow,
        phase: 'countdown',
        countdown: event.countdownFrom,
        ready: nobody,
        matchId: flow.matchId + 1,
        savedName: null,
      };
    }
    case 'tick': {
      // The countdown waits for both devices.
      if (flow.phase !== 'countdown' || !bothConnected(flow)) return flow;
      const countdown = flow.countdown - 1;
      return { ...flow, countdown, phase: countdown > 0 ? 'countdown' : 'match' };
    }
    case 'ended':
      return flow.phase === 'match' ? { ...flow, phase: 'outcome' } : flow;
    case 'lobby':
      return { ...flow, phase: 'lobby', countdown: 0, ready: nobody, savedName: null };
    case 'named':
      return flow.phase === 'outcome' ? { ...flow, savedName: event.name } : flow;
  }
}

export function bothConnected(flow: MatchFlow): boolean {
  return flow.connected.attacker && flow.connected.defender;
}

/** Phase as shown: a running match or countdown pauses while a device is missing. */
export function shownPhase(flow: MatchFlow): MatchPhase {
  const running = flow.phase === 'match' || flow.phase === 'countdown';
  return running && !bothConnected(flow) ? 'paused' : flow.phase;
}
