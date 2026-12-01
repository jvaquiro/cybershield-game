import { useState, type FormEvent } from 'react';
import { m } from 'motion/react';
import type { SubstationData } from '../../data/schema';
import { siegeReport, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { CityLights } from '../components/CityLights';
import { ScreenLayout } from '../components/ScreenLayout';
import { NAME_MAX_LENGTH, normalizeName } from '../logic/ranking';
import { energyDelivered } from '../logic/siege';

interface SiegeOutcomeScreenProps {
  data: SubstationData;
  siege: SiegeState;
  /** Name already saved to the ranking for this match, if any. */
  savedName: string | null;
  onSaveName: (name: string) => void;
  onAnalysis: () => void;
  onRematch: () => void;
  onHome: () => void;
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
        {es.siege.nameLabel}
      </label>
      <div className="flex gap-3">
        <input
          id="defender-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={NAME_MAX_LENGTH}
          placeholder={es.siege.namePlaceholder}
          autoComplete="off"
          enterKeyHint="done"
          className="min-h-14 min-w-0 flex-1 rounded-md border-2 border-navy-700 bg-navy-950 px-4 text-2xl text-text placeholder:text-dim focus:border-cyan-accent focus:outline-none"
        />
        <Button type="submit" disabled={!valid}>
          {es.siege.save}
        </Button>
      </div>
    </form>
  );
}

export function SiegeOutcomeScreen({
  data,
  siege,
  savedName,
  onSaveName,
  onAnalysis,
  onRematch,
  onHome,
}: SiegeOutcomeScreenProps) {
  const t = es.siege;
  const winner = siege.winner ?? 'defender';
  const delivered = energyDelivered(siege);
  const report = siegeReport(data, siege);

  return (
    <ScreenLayout
      title={t.verdicts[winner]}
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
        <div className="flex flex-col gap-3">
          <CityLights onPercent={delivered} heightClass="h-56" caption={false} />
          <p className="text-center text-2xl font-bold text-city-light">{t.delivered(delivered)}</p>
        </div>
        <m.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="flex flex-col gap-4"
        >
          <p
            className={`font-display text-7xl leading-none ${
              winner === 'defender' ? 'text-blocked' : 'text-attack'
            }`}
          >
            {t.winner(es.roles[winner])}
          </p>
          <p className="text-3xl leading-tight">{t.summary(report.blocked, report.attacks)}</p>
          {report.feintsBlocked > 0 && (
            <p className="text-2xl text-text-muted">{t.feintsBlocked(report.feintsBlocked)}</p>
          )}
          {winner === 'defender' &&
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
