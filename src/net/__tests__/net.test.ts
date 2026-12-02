import { describe, expect, it } from 'vitest';
import { placeholder as data } from '../../engine/__tests__/fixtures';
import { createSiege, launchIntrusion, SIEGE_CONFIG } from '../../engine/siege';
import { flowReducer, initialFlow, shownPhase, type FlowEvent } from '../matchFlow';
import { parsePlayerMessage, roleFromSearch, siegeFor } from '../protocol';

describe('siegeFor', () => {
  const siege = launchIntrusion(data, createSiege(data), 'remote', true);

  it('never tells the defender which intrusions are feints', () => {
    const real = launchIntrusion(data, createSiege(data), 'remote', false);
    expect(siegeFor('defender', siege)).toEqual(siegeFor('defender', real));
  });

  it('shows the attacker its own feints but not the rival energy', () => {
    const view = siegeFor('attacker', siege);
    expect(view.intrusions[0]!.feint).toBe(true);
    expect(view.attackerEnergy).toBe(siege.attackerEnergy);
    expect(view.defenderEnergy).toBe(0);
  });

  it('leaves out intrusions that ended a while ago', () => {
    const old = {
      ...siege,
      timeMs: SIEGE_CONFIG.durationMs,
      intrusions: [{ ...siege.intrusions[0]!, status: 'faded' as const, endedAt: 100 }],
    };
    expect(siegeFor('attacker', old).intrusions).toEqual([]);
  });
});

describe('parsePlayerMessage', () => {
  const raise = { type: 'action', action: { type: 'raise', controlId: 'usb-policy' } };
  const launch = { type: 'action', action: { type: 'launch', routeId: 'local', feint: true } };

  it('each role may only do its own actions', () => {
    expect(parsePlayerMessage(data, 'defender', raise)).toEqual(raise);
    const timed = { type: 'action', action: { ...raise.action, seenAt: 1234 } };
    expect(parsePlayerMessage(data, 'defender', timed)).toEqual(timed);
    expect(parsePlayerMessage(data, 'attacker', launch)).toEqual(launch);
    expect(parsePlayerMessage(data, 'attacker', raise)).toBeNull();
    expect(parsePlayerMessage(data, 'defender', launch)).toBeNull();
    expect(parsePlayerMessage(data, 'attacker', { type: 'name', name: 'Ana' })).toBeNull();
  });

  it('rejects unknown ids and malformed messages', () => {
    const ghost = { type: 'action', action: { type: 'raise', controlId: 'ghost' } };
    expect(parsePlayerMessage(data, 'defender', ghost)).toBeNull();
    for (const bad of [null, 1, 'x', {}, { type: 'action' }, { type: 'name', name: 3 }]) {
      expect(parsePlayerMessage(data, 'defender', bad)).toBeNull();
    }
    const noFeint = { type: 'action', action: { type: 'launch', routeId: 'local' } };
    expect(parsePlayerMessage(data, 'attacker', noFeint)).toBeNull();
  });
});

describe('match flow', () => {
  const run = (events: FlowEvent[], from = initialFlow) => events.reduce(flowReducer, from);
  const presence = (attacker: boolean, defender: boolean): FlowEvent => ({
    type: 'presence',
    presence: { display: true, attacker, defender },
  });
  const ready = (role: 'attacker' | 'defender'): FlowEvent => ({
    type: 'ready',
    role,
    countdownFrom: 2,
  });
  const both = [presence(true, true), ready('attacker'), ready('defender')];
  const tick: FlowEvent = { type: 'tick' };

  it('starts when both connected players are ready', () => {
    expect(run([presence(true, true), ready('attacker')]).phase).toBe('lobby');
    expect(run(both)).toMatchObject({ phase: 'countdown', countdown: 2, matchId: 1 });
    expect(run([...both, tick, tick]).phase).toBe('match');
    expect(run([ready('attacker'), ready('defender')]).phase).toBe('lobby');
  });

  it('whoever leaves the lobby is no longer ready', () => {
    const flow = run([presence(true, true), ready('attacker'), presence(false, true)]);
    expect(flow.ready.attacker).toBe(false);
  });

  it('pauses while a device is missing, and goes on when it returns', () => {
    const playing = run([...both, tick, tick, presence(true, false)]);
    expect(shownPhase(playing)).toBe('paused');
    expect(shownPhase(run([presence(true, true)], playing))).toBe('match');
    const counting = run([...both, presence(false, true), tick]);
    expect(counting.countdown).toBe(2);
  });

  it('a rematch is a new match without the old name', () => {
    const ended = run([...both, tick, tick, { type: 'ended' }, { type: 'named', name: 'Ana' }]);
    expect(ended).toMatchObject({ phase: 'outcome', savedName: 'Ana' });
    expect(run([ready('attacker'), ready('defender')], ended)).toMatchObject({
      phase: 'countdown',
      matchId: 2,
      savedName: null,
    });
  });
});

describe('roleFromSearch', () => {
  it('reads the role from the address', () => {
    expect(roleFromSearch('?role=display')).toBe('display');
    expect(roleFromSearch('?role=admin')).toBeNull();
    expect(roleFromSearch('')).toBeNull();
  });
});
