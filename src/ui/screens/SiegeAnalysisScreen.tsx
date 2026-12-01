import { useMemo } from 'react';
import type { SubstationData } from '../../data/schema';
import { recommend } from '../../engine/recommendation';
import { riskReduction } from '../../engine/risk';
import { siegeReport, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { RiskMeter } from './ResultScreen';

interface SiegeAnalysisScreenProps {
  data: SubstationData;
  siege: SiegeState;
  onBack: () => void;
  onRanking: () => void;
  onRematch: () => void;
}

const panel = 'flex flex-col justify-center gap-3 rounded-md bg-navy-900/90 px-5 py-4';

/** Risk of the attacks in this match, the control that helped most, and the recommendation. */
export function SiegeAnalysisScreen({
  data,
  siege,
  onBack,
  onRanking,
  onRematch,
}: SiegeAnalysisScreenProps) {
  const t = es.siege;
  const a = useMemo(() => {
    const report = siegeReport(data, siege);
    const nameOf = (id: string) => data.controls.find((c) => c.id === id)?.name ?? id;
    const recommendation = recommend(data);
    return {
      report,
      best: report.controls.find((c) => c.controlId === report.bestControlId) ?? null,
      bestName: report.bestControlId ? nameOf(report.bestControlId) : '',
      recName: recommendation.controlIds.map(nameOf).join(' + '),
      total: riskReduction(data, recommendation.controlIds),
    };
  }, [data, siege]);

  return (
    <ScreenLayout
      title={t.analysisTitle}
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            {t.backToResult}
          </Button>
          <Button variant="secondary" onClick={onRanking}>
            {t.ranking}
          </Button>
          <Button onClick={onRematch}>{t.rematch}</Button>
        </>
      }
    >
      <div className="grid h-full grid-cols-3 gap-4 overflow-y-auto">
        <section className={`${panel} border border-navy-700`}>
          <h2 className="text-2xl text-text-muted">{t.matchRisk}</h2>
          <p className="font-display text-6xl leading-none">
            <span>{a.report.riskBefore}</span>
            <span className="text-text-muted">{' → '}</span>
            <span className="text-attack">{a.report.riskAfter}</span>
          </p>
          <RiskMeter before={a.report.riskBefore} after={a.report.riskAfter} />
          <p className="text-xl text-text-muted">{t.matchRiskHint}</p>
        </section>

        <section className={`${panel} border border-navy-700`}>
          <h2 className="text-2xl text-text-muted">{t.bestControl}</h2>
          {a.best ? (
            <>
              <p className="font-display text-4xl text-blocked">{a.bestName}</p>
              <p className="text-xl">{t.bestControlDetail(a.best.blocks, a.best.riskAvoided)}</p>
            </>
          ) : (
            <p className="text-2xl">{t.noBlocks}</p>
          )}
        </section>

        <section className={`${panel} border-2 border-cyan-accent`}>
          <h2 className="text-2xl text-text-muted">{t.recommendation(data.defenderBudget)}</h2>
          <p className="font-display text-4xl text-cyan-accent">{a.recName}</p>
          <p className="text-xl">
            {`${es.result.totalRisk}: ${a.total.before} → `}
            <span className="font-bold text-attack">{a.total.after}</span>
          </p>
          <p className="text-xl text-text-muted">
            {es.result.reduction(a.total.reduction, a.total.percent)}
          </p>
        </section>
      </div>
    </ScreenLayout>
  );
}
