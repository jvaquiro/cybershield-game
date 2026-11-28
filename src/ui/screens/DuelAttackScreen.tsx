import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import type { SubstationData } from '../../data/schema';
import type { DuelResult } from '../../engine/simulation';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { CityLights } from '../components/CityLights';
import { ScreenLayout } from '../components/ScreenLayout';
import { SubstationMap } from '../components/SubstationMap';
import { duelTimeline } from '../logic/duel';
import { BLOCK_ARRIVAL } from '../logic/mapLayout';

interface DuelAttackScreenProps {
  data: SubstationData;
  result: DuelResult;
  onDone: () => void;
}

/** Seconds per attack step: slower than Stage 1 so the audience can follow it. */
const DUEL_STEP_SECONDS = 1;
/** Pause after the attack ends before the result button turns on. */
const END_PAUSE_SECONDS = 0.8;

/** The attack walks down the levels; the city dims each time it reaches a deeper level. */
export function DuelAttackScreen({ data, result, onDone }: DuelAttackScreenProps) {
  const reduced = useReducedMotion();
  const frames = useMemo(() => duelTimeline(data, result), [data, result]);
  const lastFrame = frames.length - 1;
  const [frameIndex, setFrameIndex] = useState(reduced ? lastFrame : 0);
  const [done, setDone] = useState(Boolean(reduced));

  useEffect(() => {
    if (reduced) return;
    const s = DUEL_STEP_SECONDS * 1000;
    // Frame k (k assets reached) lands when the token arrives on asset k - 1.
    const timers = frames
      .slice(1)
      .map((_, i) => window.setTimeout(() => setFrameIndex(i + 1), (i + 1) * s));
    const endSteps =
      result.blockedAt !== null ? result.blockedAt + BLOCK_ARRIVAL : result.reachedAssetIds.length;
    timers.push(window.setTimeout(() => setDone(true), (endSteps + END_PAUSE_SECONDS) * s));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [frames, reduced, result]);

  const controlName = data.controls.find((c) => c.id === result.controlId)?.name ?? '';
  const routeName = data.routes.find((r) => r.id === result.routeId)?.name ?? '';
  const cityOn = 100 - frames[Math.min(frameIndex, lastFrame)]!.cityOffPercent;

  return (
    <ScreenLayout
      title={es.duel.attackTitle}
      hint={es.duel.matchup(controlName, routeName)}
      step={1}
      steps={es.duelSteps}
      footer={
        <Button onClick={onDone} disabled={!done}>
          {es.duel.seeResult}
        </Button>
      }
    >
      <div className="flex h-full flex-col gap-2">
        <div className="min-h-0 flex-1">
          <SubstationMap
            data={data}
            results={[result]}
            stepSeconds={DUEL_STEP_SECONDS}
            showAttacker
          />
        </div>
        <div className="mx-auto w-full max-w-3xl">
          <CityLights onPercent={cityOn} heightClass="h-20" />
        </div>
      </div>
    </ScreenLayout>
  );
}
