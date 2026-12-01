import type { ReactNode } from 'react';
import { SIEGE_CONFIG, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { enduranceLeft, lastBreachAt } from '../logic/siege';
import { PanelMeter } from './PanelMeter';

const FLASH_MS = 500;
const SURGE_BANNER_MS = 2_000;

interface SiegeStage3DProps {
  siege: SiegeState;
  countdown: number;
  actions?: ReactNode;
  notice?: ReactNode;
}

/** Instruments and messages over the 3D scene. */
export function SiegeStage3D({ siege, countdown, actions, notice }: SiegeStage3DProps) {
  const t = es.siege;
  const { winner } = siege;
  const msLeft = SIEGE_CONFIG.durationMs - siege.timeMs;
  const surge = msLeft <= SIEGE_CONFIG.surgeMs;
  const surgeBanner = surge && winner === null && msLeft > SIEGE_CONFIG.surgeMs - SURGE_BANNER_MS;
  const breachAt = lastBreachAt(siege);
  const hit = winner === null && breachAt !== null && siege.timeMs - breachAt < FLASH_MS;

  return (
    <main className="absolute inset-0 overflow-hidden">
      {hit && (
        <div
          key={breachAt}
          aria-hidden="true"
          className="siege-flash pointer-events-none absolute inset-0 bg-text"
        />
      )}
      <div className="absolute top-4 right-4 flex gap-3">{actions}</div>
      <div className="absolute bottom-4 left-4 w-60">
        <PanelMeter value={enduranceLeft(siege, SIEGE_CONFIG)} />
      </div>
      <p
        className={`font-display scene-shadow absolute right-8 bottom-3 text-[9rem] leading-none ${
          surge ? 'text-city-light' : 'text-text'
        }`}
      >
        {Math.ceil(msLeft / 1000)}
      </p>
      {surgeBanner && (
        <p
          role="status"
          className="siege-banner font-display absolute inset-x-0 top-1/3 bg-city-light py-3 text-center text-7xl text-navy-950"
        >
          {t.surge}
        </p>
      )}
      {(countdown > 0 || winner !== null || notice) && (
        <div role="status" className="absolute inset-0 flex items-center justify-center">
          {winner !== null ? (
            <span
              className={`font-display scene-shadow text-[10rem] leading-none ${
                winner === 'defender' ? 'text-city-light' : 'text-text'
              }`}
            >
              {t.verdicts[winner]}
            </span>
          ) : (
            (notice ?? (
              <span
                key={countdown}
                className="pop-in font-display scene-shadow text-[20rem] leading-none"
              >
                {countdown}
              </span>
            ))
          )}
        </div>
      )}
    </main>
  );
}
