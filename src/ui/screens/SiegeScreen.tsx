import { memo, useEffect, useState } from 'react';
import type { SubstationData } from '../../data/schema';
import { SIEGE_CONFIG, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { CityLights } from '../components/CityLights';
import { SiegeOverlay } from '../components/SiegeOverlay';
import { AttackerPanel, DefenderPanel } from '../components/SiegePanels';
import { SubstationMap } from '../components/SubstationMap';
import { useSiege } from '../hooks/useSiege';
import { actionForKey, enduranceLeft } from '../logic/siege';

interface SiegeScreenProps {
  data: SubstationData;
  /** Called once, shortly after the match ends. Must be stable. */
  onDone: (final: SiegeState) => void;
  onExit: () => void;
}

const COUNTDOWN_FROM = 3;
const COUNTDOWN_STEP_MS = 900;
/** The final position stays on screen this long before the result. */
const END_PAUSE_MS = 1_800;

// The board and the city rarely change during the match; the overlay changes every frame.
const Board = memo(SubstationMap);
const City = memo(CityLights);

/** The live match: defender on the left, attacker on the right, substation in the middle. */
export function SiegeScreen({ data, onDone, onExit }: SiegeScreenProps) {
  const t = es.siege;
  const [countdown, setCountdown] = useState(COUNTDOWN_FROM);
  const { siege, drawTime, act } = useSiege(data, countdown === 0);
  const { winner } = siege;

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

  const msLeft = SIEGE_CONFIG.durationMs - siege.timeMs;
  const surge = msLeft <= SIEGE_CONFIG.surgeMs;
  const endurance = enduranceLeft(siege, SIEGE_CONFIG);

  return (
    <main
      className={`flex h-dvh flex-col gap-2 px-4 pt-3 pb-3 transition-colors duration-300 ${
        siege.cityOff >= 50 ? 'bg-attack/15' : ''
      }`}
    >
      <header className="flex items-center gap-6">
        <div className="flex flex-1 flex-col gap-2">
          <span className="leading-none text-text-muted">{t.endurance}</span>
          <div
            role="meter"
            aria-label={t.endurance}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(endurance)}
            className="h-6 overflow-hidden rounded-xs bg-navy-800"
          >
            <div
              className={`h-full ${endurance > 35 ? 'bg-city-light' : 'bg-attack'}`}
              style={{ width: `${endurance}%` }}
            />
          </div>
        </div>
        <div className={`w-44 text-center ${surge ? 'text-attack' : 'text-cyan-accent'}`}>
          <p className="font-display text-6xl leading-none">{Math.ceil(msLeft / 1000)}</p>
          <p className="h-6 leading-none font-bold">{surge ? t.surge : ''}</p>
        </div>
        <Button variant="secondary" onClick={onExit} className="text-xl">
          {t.exit}
        </Button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[12.5rem_minmax(0,1fr)_12.5rem] gap-4">
        <DefenderPanel data={data} siege={siege} act={act} />
        <div className="flex min-h-0 flex-col gap-1">
          <div className="relative min-h-0 flex-1">
            <Board data={data} compact />
            <SiegeOverlay data={data} siege={siege} drawTime={drawTime} />
            {(countdown > 0 || winner !== null) && (
              <div
                role="status"
                className="absolute inset-0 flex items-center justify-center bg-navy-950/60"
              >
                {winner === null ? (
                  <span key={countdown} className="pop-in font-display text-[12rem] leading-none">
                    {countdown}
                  </span>
                ) : (
                  <span
                    className={`pop-in font-display text-7xl ${
                      winner === 'defender' ? 'text-blocked' : 'text-attack'
                    }`}
                  >
                    {t.verdicts[winner]}
                  </span>
                )}
              </div>
            )}
          </div>
          <City onPercent={100 - siege.cityOff} heightClass="h-20" />
        </div>
        <AttackerPanel data={data} siege={siege} act={act} />
      </div>
    </main>
  );
}
