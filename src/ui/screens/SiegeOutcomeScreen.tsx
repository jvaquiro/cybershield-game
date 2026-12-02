import { m } from 'motion/react';
import type { SubstationData } from '../../data/schema';
import { siegeReport, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { CityScene } from '../components/CityScene';
import { NameForm } from '../components/NameForm';
import { ScreenLayout } from '../components/ScreenLayout';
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
      <div className="grid h-full grid-cols-[1.2fr_1fr] items-center gap-8">
        <div className="aspect-[1000/190]">
          <CityScene
            onPercent={winner === 'defender' ? delivered : 0}
            caption={t.delivered(delivered)}
          />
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
          {report.perfectBlocks > 0 && (
            <p className="text-2xl font-bold text-city-light">
              {t.perfectBlocks(report.perfectBlocks)}
            </p>
          )}
          {report.bestCombo > 1 && (
            <p className="text-2xl text-city-light">{t.bestCombo(report.bestCombo)}</p>
          )}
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
