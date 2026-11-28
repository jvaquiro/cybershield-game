import { useMemo } from 'react';
import type { SubstationData } from '../../data/schema';
import { recommendForRoute } from '../../engine/recommendation';
import { riskReduction, routeRisk } from '../../engine/risk';
import { selectControls, type DuelResult } from '../../engine/simulation';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { compareChoice, verdictText } from '../logic/compareChoice';
import { RiskMeter } from './ResultScreen';

interface DuelAnalysisScreenProps {
  data: SubstationData;
  result: DuelResult;
  onBack: () => void;
  onRanking: () => void;
  onRematch: () => void;
}

const panel = 'flex flex-col justify-center gap-2 rounded-md bg-navy-900/90 px-5 py-4';
const plainBorder = 'border border-navy-700';
const goodBorder = 'border-2 border-blocked bg-blocked/10';

/** Risk of the duel route, the best control against it, and CyberShield's overall recommendation. */
export function DuelAnalysisScreen({
  data,
  result,
  onBack,
  onRanking,
  onRematch,
}: DuelAnalysisScreenProps) {
  const t = es.duel;
  const a = useMemo(() => {
    const route = data.routes.find((r) => r.id === result.routeId)!;
    const nameOf = (id: string) => data.controls.find((c) => c.id === id)?.name ?? id;
    const chosen = selectControls(data, [result.controlId]);
    const after = routeRisk(route, chosen, data.assets);
    const best = recommendForRoute(data, route.id);
    const comparison = compareChoice(data, [result.controlId]);
    const recName = comparison.recommendation.controlIds.map(nameOf).join(' + ');
    return {
      route,
      before: routeRisk(route, [], data.assets),
      after,
      best,
      bestName: nameOf(best.controlId),
      // Same risk left on the route counts as a best choice, even if the tie-break picked another.
      bestMatch: after <= best.routeRisk,
      total: riskReduction(data, [result.controlId]),
      comparison,
      recName,
      matches: comparison.verdict === 'match' || comparison.verdict === 'equivalent',
    };
  }, [data, result]);

  return (
    <ScreenLayout
      title={t.analysisTitle}
      step={2}
      steps={es.duelSteps}
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            {t.backToDuel}
          </Button>
          <Button variant="secondary" onClick={onRanking}>
            {t.ranking}
          </Button>
          <Button onClick={onRematch}>{t.rematch}</Button>
        </>
      }
    >
      <div className="grid h-full grid-cols-3 gap-4 overflow-y-auto">
        <section className={`${panel} ${plainBorder}`}>
          <h2 className="text-2xl text-text-muted">{t.thisRoute(a.route.name)}</h2>
          <p className="font-display text-6xl leading-none">
            <span>{a.before}</span>
            <span className="text-text-muted">{' → '}</span>
            <span className="text-attack">{a.after}</span>
          </p>
          <RiskMeter before={a.before} after={a.after} />
        </section>

        <section className={`${panel} ${a.bestMatch ? goodBorder : plainBorder}`}>
          <h2 className="text-2xl text-text-muted">{t.bestForRoute}</h2>
          <p className="font-display text-4xl text-cyan-accent">{a.bestName}</p>
          <p className={`text-xl ${a.bestMatch ? 'font-bold text-blocked' : ''}`}>
            {a.bestMatch ? t.bestForRouteMatch : t.bestForRouteOther(a.bestName, a.best.routeRisk)}
          </p>
        </section>

        <section className={`${panel} ${a.matches ? goodBorder : 'border-2 border-cyan-accent'}`}>
          <h2 className="text-2xl text-text-muted">{t.overall}</h2>
          <p className="text-text-muted">{es.result.recommendation}</p>
          <p className="font-display text-4xl text-cyan-accent">{a.recName}</p>
          <p className="text-text-muted">
            {`${es.result.totalRisk}: ${a.total.before} → `}
            <span className="font-bold text-attack">{a.total.after}</span>
          </p>
          <p className={`text-xl ${a.matches ? 'font-bold text-blocked' : ''}`}>
            {verdictText(a.comparison, a.recName)}
          </p>
        </section>
      </div>
    </ScreenLayout>
  );
}
