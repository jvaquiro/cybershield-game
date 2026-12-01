import { useEffect, useState } from 'react';
import type { SubstationData } from '../../data/schema';
import type { SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { MuteButton } from '../components/MuteButton';
import { AttackerPanel, DefenderPanel } from '../components/SiegePanels';
import { SiegeStage } from '../components/SiegeStage';
import { useSiege } from '../hooks/useSiege';
import { useSiegeSounds } from '../hooks/useSiegeSounds';
import { actionForKey, COUNTDOWN_FROM, COUNTDOWN_STEP_MS, END_PAUSE_MS } from '../logic/siege';
import { loadMuted } from '../logic/sound';

interface SiegeScreenProps {
  data: SubstationData;
  /** Called once, shortly after the match ends. Must be stable. */
  onDone: (final: SiegeState) => void;
  onExit: () => void;
}

/** Single-device match: defender on the left, attacker on the right, substation in the middle. */
export function SiegeScreen({ data, onDone, onExit }: SiegeScreenProps) {
  const [countdown, setCountdown] = useState(COUNTDOWN_FROM);
  const [muted, setMuted] = useState(loadMuted);
  const { siege, drawTime, act } = useSiege(data, countdown === 0);
  useSiegeSounds(siege, muted);

  useEffect(() => {
    if (countdown === 0) return;
    const timer = window.setTimeout(() => setCountdown((value) => value - 1), COUNTDOWN_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const action = actionForKey(data, event.key);
      if (action) act(action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, data]);

  // The state stops changing once somebody wins, so this fires once.
  useEffect(() => {
    if (siege.winner === null) return;
    const timer = window.setTimeout(() => onDone(siege), END_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [siege, onDone]);

  return (
    <SiegeStage
      data={data}
      siege={siege}
      drawTime={drawTime}
      countdown={countdown}
      onRaise={(controlId) => act({ type: 'raise', controlId })}
      actions={
        <>
          <MuteButton muted={muted} onChange={setMuted} />
          <Button variant="secondary" onClick={onExit} className="text-xl">
            {es.siege.exit}
          </Button>
        </>
      }
      left={<DefenderPanel data={data} siege={siege} act={act} />}
      right={<AttackerPanel data={data} siege={siege} act={act} />}
    />
  );
}
