import { useState, type FormEvent } from 'react';
import { m } from 'motion/react';
import type { SubstationData } from '../../data/schema';
import type { DuelResult } from '../../engine/simulation';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { CityLights } from '../components/CityLights';
import { ScreenLayout } from '../components/ScreenLayout';
import { duelVerdict, type DuelVerdict } from '../logic/duel';
import { NAME_MAX_LENGTH, normalizeName } from '../logic/ranking';

interface DuelOutcomeScreenProps {
  data: SubstationData;
  result: DuelResult;
  /** Name already saved to the ranking for this duel, if any. */
  savedName: string | null;
  onSaveName: (name: string) => void;
  onAnalysis: () => void;
  onRematch: () => void;
  onHome: () => void;
}

const verdictColor: Record<DuelVerdict, string> = {
  saved: 'text-blocked',
  partial: 'text-city-light',
  blackout: 'text-attack',
};

/** What stopped the attack, or how far it got. */
function explanation(data: SubstationData, result: DuelResult): string {
  const t = es.duel;
  const control = data.controls.find((c) => c.id === result.controlId)?.name ?? result.controlId;
  const route = data.routes.find((r) => r.id === result.routeId);
  const assetName = (id: string | undefined) =>
    data.assets.find((asset) => asset.id === id)?.name ?? id ?? '';
  if (result.blockedAt === 0) return t.stoppedAtEntry(control);
  if (result.blockedAt !== null) {
    return t.stoppedBefore(control, assetName(route?.steps[result.blockedAt]));
  }
  return t.notStopped(control, assetName(result.reachedAssetIds.at(-1)));
}

function NameForm({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  const valid = normalizeName(name) !== '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) onSave(name);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor="defender-name" className="text-xl text-text-muted">
        {es.duel.nameLabel}
      </label>
      <div className="flex gap-3">
        <input
          id="defender-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={NAME_MAX_LENGTH}
          placeholder={es.duel.namePlaceholder}
          autoComplete="off"
          enterKeyHint="done"
          className="min-h-14 min-w-0 flex-1 rounded-md border-2 border-navy-700 bg-navy-950 px-4 text-2xl text-text placeholder:text-dim focus:border-cyan-accent focus:outline-none"
        />
        <Button type="submit" disabled={!valid}>
          {es.duel.save}
        </Button>
      </div>
    </form>
  );
}

export function DuelOutcomeScreen({
  data,
  result,
  savedName,
  onSaveName,
  onAnalysis,
  onRematch,
  onHome,
}: DuelOutcomeScreenProps) {
  const t = es.duel;
  const verdict = duelVerdict(result.cityOffPercent);
  const winner = verdict === 'saved' ? es.roles.defender : es.roles.attacker;

  return (
    <ScreenLayout
      title={t.verdicts[verdict]}
      step={2}
      steps={es.duelSteps}
      footer={
        <>
          <Button variant="secondary" onClick={onHome}>
            {t.home}
          </Button>
          <Button variant="secondary" onClick={onRematch}>
            {t.rematch}
          </Button>
          <Button onClick={onAnalysis}>{t.analysis}</Button>
        </>
      }
    >
      <div className="grid h-full grid-cols-2 items-center gap-8">
        <CityLights onPercent={100 - result.cityOffPercent} heightClass="h-56" />
        <m.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="flex flex-col gap-4"
        >
          <p className={`font-display text-7xl leading-none ${verdictColor[verdict]}`}>
            {t.winner(winner)}
          </p>
          <p className="text-3xl leading-tight">{explanation(data, result)}</p>
          {verdict !== 'saved' && (
            <p className="text-2xl text-text-muted">{t.cityOff(result.cityOffPercent)}</p>
          )}
          {verdict === 'saved' &&
            (savedName ? (
              <p className="text-2xl font-bold text-blocked">{t.savedOk(savedName)}</p>
            ) : (
              <NameForm onSave={onSaveName} />
            ))}
        </m.div>
      </div>
    </ScreenLayout>
  );
}
