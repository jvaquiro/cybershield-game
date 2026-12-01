import type { SubstationData } from '../../data/schema';
import type { SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { SiegeAnalysis } from '../components/SiegeAnalysis';

interface SiegeAnalysisScreenProps {
  data: SubstationData;
  siege: SiegeState;
  onBack: () => void;
  onRanking: () => void;
  onRematch: () => void;
}

export function SiegeAnalysisScreen({
  data,
  siege,
  onBack,
  onRanking,
  onRematch,
}: SiegeAnalysisScreenProps) {
  const t = es.siege;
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
      <SiegeAnalysis data={data} siege={siege} />
    </ScreenLayout>
  );
}
