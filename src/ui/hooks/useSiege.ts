import { useCallback, useEffect, useState } from 'react';
import type { SubstationData } from '../../data/schema';
import {
  advanceSiege,
  createSiege,
  launchIntrusion,
  raiseControl,
  SIEGE_CONFIG,
  type SiegeState,
} from '../../engine/siege';
import { matchSpeed, type SiegeAction } from '../logic/siege';

/** A longer gap between frames (hidden tab, slow device) pauses the match instead of skipping. */
const MAX_FRAME_MS = 250;

interface Frame {
  siege: SiegeState;
  /** Milliseconds since the last engine tick: only used to draw smooth movement. */
  lead: number;
}

function nextFrame(data: SubstationData, frame: Frame, elapsedMs: number): Frame {
  const total = frame.lead + elapsedMs * matchSpeed(frame.siege);
  const ticks = Math.floor(total / SIEGE_CONFIG.tickMs);
  return {
    siege: ticks > 0 ? advanceSiege(data, frame.siege, ticks) : frame.siege,
    lead: total - ticks * SIEGE_CONFIG.tickMs,
  };
}

/** Runs the match in fixed engine ticks while `running`, driven by the display refresh. */
export function useSiege(data: SubstationData, running: boolean) {
  const [frame, setFrame] = useState<Frame>(() => ({ siege: createSiege(data), lead: 0 }));
  const active = running && frame.siege.winner === null;

  useEffect(() => {
    if (!active) return;
    let last = performance.now();
    let request = requestAnimationFrame(function loop(now) {
      const elapsed = Math.min(Math.max(now - last, 0), MAX_FRAME_MS);
      last = now;
      setFrame((f) => nextFrame(data, f, elapsed));
      request = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(request);
  }, [active, data]);

  const act = useCallback(
    (action: SiegeAction) => {
      if (!active) return;
      setFrame((f) => ({
        ...f,
        siege:
          action.type === 'raise'
            ? raiseControl(data, f.siege, action.controlId, action.seenAt)
            : launchIntrusion(data, f.siege, action.routeId, action.feint),
      }));
    },
    [active, data],
  );

  return { siege: frame.siege, drawTime: frame.siege.timeMs + frame.lead, act };
}
