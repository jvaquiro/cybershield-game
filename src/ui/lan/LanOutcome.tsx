import type { ReactNode } from 'react';
import type { SubstationData } from '../../data/schema';
import { recommend } from '../../engine/recommendation';
import { riskReduction } from '../../engine/risk';
import { siegeReport, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import type { MatchFlow } from '../../net/matchFlow';
import { PLAYER_ROLES } from '../../net/protocol';
import { energyDelivered } from '../logic/siege';

interface LanOutcomeProps {
  data: SubstationData;
  siege: SiegeState;
  flow: MatchFlow;
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-lg leading-tight text-text-muted">{title}</dt>
      <dd className="text-2xl leading-tight">{children}</dd>
    </div>
  );
}

/** Result for the audience: the verdict and the risk analysis beside the lit or dark city. */
export function LanOutcome({ data, siege, flow }: LanOutcomeProps) {
  const t = es.siege;
  const winner = siege.winner ?? 'defender';
  const report = siegeReport(data, siege);
  const nameOf = (id: string) => data.controls.find((c) => c.id === id)?.name ?? id;
  const best = report.controls.find((item) => item.controlId === report.bestControlId);
  const advice = recommend(data);
  const total = riskReduction(data, advice.controlIds);

  return (
    <main className="absolute inset-y-0 left-0 flex w-[44%] flex-col justify-between bg-navy-900/95 px-10 pt-8 pb-6">
      <div className="flex flex-col gap-3">
        <h1
          className={`text-[5.4rem] leading-[0.88] ${
            winner === 'defender' ? 'text-city-light' : 'text-attack'
          }`}
        >
          {t.verdicts[winner]}
        </h1>
        <p className="text-2xl">
          {t.winner(es.roles[winner])}. {t.summary(report.blocked, report.attacks)}.
        </p>
        {report.perfectBlocks > 0 && (
          <p className="text-2xl text-city-light">
            {report.bestCombo > 1
              ? t.bestCombo(report.bestCombo)
              : t.perfectBlocks(report.perfectBlocks)}
          </p>
        )}
        {flow.savedName && <p className="text-3xl text-blocked">{t.savedOk(flow.savedName)}</p>}
      </div>
      <dl className="flex flex-col gap-3">
        <Fact title={t.deliveredTitle}>{es.formatPercent(energyDelivered(siege))}</Fact>
        <Fact title={t.matchRisk}>{t.fromTo(report.riskBefore, report.riskAfter)}</Fact>
        <Fact title={t.bestControl}>
          {best ? (
            <>
              {nameOf(best.controlId)}
              <span className="block text-lg text-text-muted">
                {t.bestControlDetail(best.blocks, best.riskAvoided)}
              </span>
            </>
          ) : (
            t.noBlocks
          )}
        </Fact>
        <Fact title={t.recommendation(data.defenderBudget)}>
          {advice.controlIds.map(nameOf).join(' + ')}
          <span className="block text-lg text-text-muted">
            {t.totalRisk(total.before, total.after)}
          </span>
        </Fact>
      </dl>
      <p className="text-2xl text-city-light">
        {PLAYER_ROLES.some((role) => flow.ready[role])
          ? es.lan.oneReady(
              PLAYER_ROLES.filter((role) => flow.ready[role]).map((role) => es.roles[role])[0]!,
            )
          : es.lan.again}
      </p>
    </main>
  );
}
