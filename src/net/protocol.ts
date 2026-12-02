import type { SubstationData } from '../data/schema';
import type { SiegeState } from '../engine/siege';
import { visibleIntrusions, type SiegeAction } from '../ui/logic/siege';

/** Messages of the three-screen mode: the match runs on the display, players are controllers. */

export const PLAYER_ROLES = ['attacker', 'defender'] as const;
export type PlayerRole = (typeof PLAYER_ROLES)[number];
export type LanRole = 'display' | PlayerRole;

export type MatchPhase = 'lobby' | 'countdown' | 'match' | 'paused' | 'outcome';

export interface MatchSummary {
  winner: PlayerRole;
  delivered: number;
  blocked: number;
  attacks: number;
  perfectBlocks: number;
  bestCombo: number;
  feintsBlocked: number;
}

/** What a player device shows. It never carries what the rival should not know. */
export interface PlayerView {
  phase: MatchPhase;
  countdown: number;
  ready: Record<PlayerRole, boolean>;
  connected: Record<PlayerRole, boolean>;
  siege: SiegeState;
  summary: MatchSummary | null;
  savedName: string | null;
}

export type PlayerMessage =
  | { type: 'ready' }
  | { type: 'action'; action: SiegeAction }
  | { type: 'name'; name: string }
  | { type: 'ping' };

export interface Presence {
  display: boolean;
  attacker: boolean;
  defender: boolean;
}

export type ServerMessage =
  | ({ type: 'presence' } & Presence)
  | { type: 'view'; view: PlayerView }
  | { type: 'player'; role: PlayerRole; message: unknown }
  | { type: 'busy' }
  | { type: 'replaced' };

/**
 * Match state as one player may see it. The defender gets no hint of which intrusions are feints:
 * neither the flag nor the attacker's energy (a feint is cheaper). Old intrusions are left out to
 * keep messages small.
 */
export function siegeFor(role: PlayerRole, siege: SiegeState): SiegeState {
  const intrusions = visibleIntrusions(siege);
  if (role === 'attacker') return { ...siege, intrusions, defenderEnergy: 0 };
  return {
    ...siege,
    attackerEnergy: 0,
    intrusions: intrusions.map((item) => ({ ...item, feint: false })),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Validates what a device sent. Each role may only do its own actions. */
export function parsePlayerMessage(
  data: SubstationData,
  role: PlayerRole,
  value: unknown,
): PlayerMessage | null {
  if (!isRecord(value)) return null;
  switch (value.type) {
    case 'ready':
      return { type: 'ready' };
    case 'name':
      return role === 'defender' && typeof value.name === 'string'
        ? { type: 'name', name: value.name }
        : null;
    case 'action': {
      const action = value.action;
      if (!isRecord(action)) return null;
      if (action.type === 'raise' && role === 'defender') {
        const control = data.controls.find((item) => item.id === action.controlId);
        if (!control) return null;
        const seenAt = Number.isFinite(action.seenAt) ? Number(action.seenAt) : undefined;
        return { type: 'action', action: { type: 'raise', controlId: control.id, seenAt } };
      }
      if (action.type === 'launch' && role === 'attacker') {
        const route = data.routes.find((item) => item.id === action.routeId);
        return route && typeof action.feint === 'boolean'
          ? {
              type: 'action',
              action: { type: 'launch', routeId: route.id, feint: action.feint },
            }
          : null;
      }
      return null;
    }
    default:
      return null;
  }
}

/** Role from the page address, or null for the normal single-device game. */
export function roleFromSearch(search: string): LanRole | null {
  const role = new URLSearchParams(search).get('role');
  return role === 'display' || role === 'attacker' || role === 'defender' ? role : null;
}
