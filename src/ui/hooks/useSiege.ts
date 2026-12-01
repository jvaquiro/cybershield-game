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
import type { SiegeAction } from '../logic/siege';

/** A longer gap between frames (hidden tab, slow device) pauses the match instead of skipping. */
const MAX_FRAME_MS = 250;

interface Frame {
  siege: SiegeState;
  /** Milliseconds since the last engine tick: only used to draw smooth movement. */
  lead: number;
}

/** Runs the match in fixed engine ticks while `running`, driven by the display refresh. */
export function useSiege(data: SubstationData, running: boolean) {
  const [frame, setFrame] = useState<Frame>(() => ({ siege: createSiege(data), lead: 0 }));
  const active = running && frame.siege.winner === null;

  useEffect(() => {
    if (!active) return;
    let last = performance.now();
    let pending = 0;
    let request = requestAnimationFrame(function loop(now) {
      pending += Math.min(Math.max(now - last, 0), MAX_FRAME_MS);
      last = now;
      const ticks = Math.floor(pending / SIEGE_CONFIG.tickMs);
      pending -= ticks * SIEGE_CONFIG.tickMs;
      const lead = pending;
      setFrame((f) => ({ siege: ticks > 0 ? advanceSiege(data, f.siege, ticks) : f.siege, lead }));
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
            ? raiseControl(f.siege, action.controlId)
            : launchIntrusion(data, f.siege, action.routeId, action.feint),
      }));
    },
    [active, data],
  );

  return { siege: frame.siege, drawTime: frame.siege.timeMs + frame.lead, act };
}
