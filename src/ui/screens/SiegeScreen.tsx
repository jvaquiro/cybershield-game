import { memo, useEffect, useRef, useState } from 'react';
import type { SubstationData } from '../../data/schema';
import { SIEGE_CONFIG, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { CityScene } from '../components/CityScene';
import { SiegeOverlay } from '../components/SiegeOverlay';
import { AttackerPanel, DefenderPanel } from '../components/SiegePanels';
import { SubstationMap } from '../components/SubstationMap';
import { useSiege } from '../hooks/useSiege';
import { actionForKey, enduranceLeft, lastBreachAt, siegeEvents } from '../logic/siege';
import { loadMuted, playSound, saveMuted } from '../logic/sound';

interface SiegeScreenProps {
  data: SubstationData;
  /** Called once, shortly after the match ends. Must be stable. */
  onDone: (final: SiegeState) => void;
  onExit: () => void;
}

const COUNTDOWN_FROM = 3;
const COUNTDOWN_STEP_MS = 900;
/** The final position stays on screen this long before the result. */
const END_PAUSE_MS = 2_600;
const SHAKE_MS = 500;
const SURGE_BANNER_MS = 2_000;

// The board does not change during the match; the overlay changes every frame.
const Board = memo(SubstationMap);

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-7"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      <path d="M 4 9 H 8 L 13 5 V 19 L 8 15 H 4 Z" strokeWidth={2} strokeLinejoin="round" />
      <path
        d={muted ? 'M 16 9 L 22 15 M 22 9 L 16 15' : 'M 16 9 Q 19 12 16 15 M 19 6 Q 24 12 19 18'}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Plays the sound of everything that changed since the last render. */
function useSiegeSounds(siege: SiegeState, muted: boolean) {
  const previous = useRef(siege);
  useEffect(() => {
    const events = siegeEvents(previous.current, siege, SIEGE_CONFIG);
    previous.current = siege;
    if (!muted) events.forEach(playSound);
  }, [siege, muted]);
}

/** The live match: defender on the left, attacker on the right, substation in the middle. */
export function SiegeScreen({ data, onDone, onExit }: SiegeScreenProps) {
  const t = es.siege;
  const [countdown, setCountdown] = useState(COUNTDOWN_FROM);
  const [muted, setMuted] = useState(loadMuted);
  const { siege, drawTime, act } = useSiege(data, countdown === 0);
  const { winner } = siege;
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

  const toggleMuted = () => {
    saveMuted(!muted);
    setMuted(!muted);
  };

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
          <Button
            variant="secondary"
            onClick={toggleMuted}
            aria-label={muted ? t.unmute : t.mute}
            className="px-4!"
          >
            <SoundIcon muted={muted} />
          </Button>
          <Button variant="secondary" onClick={onExit} className="text-xl">
            {t.exit}
          </Button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-[12.5rem_minmax(0,1fr)_12.5rem] gap-4">
          <DefenderPanel data={data} siege={siege} act={act} />
          <div className="flex min-h-0 flex-col gap-1">
            <div className="relative min-h-0 flex-[3.1]">
              <Board data={data} compact />
              <SiegeOverlay
                data={data}
                siege={siege}
                drawTime={drawTime}
                onRaise={(controlId) => act({ type: 'raise', controlId })}
              />
              {surgeBanner && (
                <p
                  role="status"
                  className="siege-banner font-display pointer-events-none absolute inset-x-0 top-1/3 bg-attack py-2 text-center text-6xl text-navy-950"
                >
                  {t.surge}
                </p>
              )}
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
                      className={`pop-in font-display text-8xl ${
                        winner === 'defender' ? 'text-blocked' : 'text-attack'
                      }`}
                    >
                      {t.verdicts[winner]}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="min-h-0 flex-1">
              <CityScene onPercent={cityOn} />
            </div>
          </div>
          <AttackerPanel data={data} siege={siege} act={act} />
        </div>
      </div>
    </main>
  );
}
