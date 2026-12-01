import type { SubstationData } from '../../data/schema';
import type { SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import type { MatchFlow } from '../../net/matchFlow';
import { PLAYER_ROLES } from '../../net/protocol';
import { CityScene } from '../components/CityScene';
import { SiegeAnalysis } from '../components/SiegeAnalysis';
import { energyDelivered } from '../logic/siege';

interface LanOutcomeProps {
  data: SubstationData;
  siege: SiegeState;
  flow: MatchFlow;
}

/** Result for the audience: winner, city and the risk analysis on one screen. */
export function LanOutcome({ data, siege, flow }: LanOutcomeProps) {
  const t = es.siege;
  const winner = siege.winner ?? 'defender';
  const delivered = energyDelivered(siege);
  return (
    <main className="flex h-dvh flex-col gap-3 px-6 pt-4 pb-4">
      <div className="grid min-h-0 flex-1 grid-cols-2 items-center gap-8">
        <div className="flex flex-col gap-3">
          <h1
            className={`text-7xl leading-none ${
              winner === 'defender' ? 'text-blocked' : 'text-attack'
            }`}
          >
            {t.verdicts[winner]}
          </h1>
          <p className="font-display text-5xl">{t.winner(es.roles[winner])}</p>
          {flow.savedName && (
            <p className="text-3xl font-bold text-blocked">{t.savedOk(flow.savedName)}</p>
          )}
        </div>
        <div className="aspect-[1000/190]">
          <CityScene
            onPercent={winner === 'defender' ? delivered : 0}
            caption={t.delivered(delivered)}
          />
        </div>
      </div>
      <div className="min-h-0 flex-[1.3]">
        <SiegeAnalysis data={data} siege={siege} />
      </div>
      <footer className="flex min-h-12 items-center justify-end gap-6 pl-56 text-2xl">
        <p className="text-text-muted">{es.lan.again}</p>
        {PLAYER_ROLES.filter((role) => flow.ready[role]).map((role) => (
          <p key={role} className="font-bold text-blocked">{`✓ ${es.roles[role]}`}</p>
        ))}
      </footer>
    </main>
  );
}
