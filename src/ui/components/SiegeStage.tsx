import { memo, type ReactNode } from 'react';
import type { SubstationData } from '../../data/schema';
import { SIEGE_CONFIG, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { enduranceLeft, lastBreachAt } from '../logic/siege';
import { CityScene } from './CityScene';
import { SiegeOverlay } from './SiegeOverlay';
import { SubstationMap } from './SubstationMap';

const SHAKE_MS = 500;
const SURGE_BANNER_MS = 2_000;

// The board does not change during the match; the overlay changes every frame.
const Board = memo(SubstationMap);

interface SiegeStageProps {
  data: SubstationData;
  siege: SiegeState;
  drawTime: number;
  /** Seconds before the match starts; 0 while it runs. */
  countdown: number;
  onRaise?: (controlId: string) => void;
  /** Buttons at the top right. */
  actions?: ReactNode;
  /** Side panels of the single-device mode. */
  left?: ReactNode;
  right?: ReactNode;
  /** Message over the board, e.g. the pause of the three-screen mode. */
  notice?: ReactNode;
}

/** The match as everybody sees it: city endurance, timer, board with the attacks, and city. */
export function SiegeStage({
  data,
  siege,
  drawTime,
  countdown,
  onRaise,
  actions,
  left,
  right,
  notice,
}: SiegeStageProps) {
  const t = es.siege;
  const { winner } = siege;
  const msLeft = SIEGE_CONFIG.durationMs - siege.timeMs;
  const surge = msLeft <= SIEGE_CONFIG.surgeMs;
  const surgeBanner = surge && winner === null && msLeft > SIEGE_CONFIG.surgeMs - SURGE_BANNER_MS;
  const endurance = enduranceLeft(siege, SIEGE_CONFIG);
  const breachAt = lastBreachAt(siege);
  const hit = winner === null && breachAt !== null && siege.timeMs - breachAt < SHAKE_MS;
  // At the end the whole city relights, or goes dark.
  let cityOn = 100 - siege.cityOff;
  if (winner !== null) cityOn = winner === 'defender' ? 100 : 0;

  return (
    <main className="relative h-dvh overflow-hidden">
      {/* One flash per breach (launches are at least 0.5 s apart), never a strobe. */}
      {hit && (
        <div
          key={breachAt}
          aria-hidden="true"
          className="siege-flash pointer-events-none absolute inset-0 z-20 bg-attack"
        />
      )}
      {surge && winner === null && (
        <div aria-hidden="true" className="siege-edges pointer-events-none absolute inset-0 z-10" />
      )}
      {/* The shake moves the content, clipped by the fixed main element. */}
      <div className={`flex h-full flex-col gap-2 px-4 pt-3 pb-3 ${hit ? 'siege-shake' : ''}`}>
        <header className="flex items-center gap-4">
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
          <p
            className={`font-display w-32 text-center text-7xl leading-none ${
              surge ? 'siege-pulse text-attack' : 'text-cyan-accent'
            }`}
          >
            {Math.ceil(msLeft / 1000)}
          </p>
          {actions}
        </header>

        <div
          className={`grid min-h-0 flex-1 gap-4 ${
            left || right
              ? 'grid-cols-[12.5rem_minmax(0,1fr)_12.5rem]'
              : 'grid-cols-[minmax(0,1fr)]'
          }`}
        >
          {left}
          <div className="flex min-h-0 flex-col gap-1">
            <div className="relative min-h-0 flex-[3.1]">
              <Board data={data} compact />
              <SiegeOverlay data={data} siege={siege} drawTime={drawTime} onRaise={onRaise} />
              {surgeBanner && (
                <p
                  role="status"
                  className="siege-banner font-display pointer-events-none absolute inset-x-0 top-1/3 bg-attack py-2 text-center text-6xl text-navy-950"
                >
                  {t.surge}
                </p>
              )}
              {(countdown > 0 || winner !== null || notice) && (
                <div
                  role="status"
                  className="absolute inset-0 flex items-center justify-center bg-navy-950/60"
                >
                  {winner !== null ? (
                    <span
                      className={`pop-in font-display text-8xl ${
                        winner === 'defender' ? 'text-blocked' : 'text-attack'
                      }`}
                    >
                      {t.verdicts[winner]}
                    </span>
                  ) : (
                    (notice ?? (
                      <span
                        key={countdown}
                        className="pop-in font-display text-[12rem] leading-none"
                      >
                        {countdown}
                      </span>
                    ))
                  )}
                </div>
              )}
            </div>
            <div className="min-h-0 flex-1">
              <CityScene onPercent={cityOn} />
            </div>
          </div>
          {right}
        </div>
      </div>
    </main>
  );
}
