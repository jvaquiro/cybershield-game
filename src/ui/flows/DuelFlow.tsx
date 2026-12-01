import { useCallback, useState } from 'react';
import type { SubstationData } from '../../data/schema';
import type { SiegeState } from '../../engine/siege';
import { normalizeName } from '../logic/ranking';
import { SiegeAnalysisScreen } from '../screens/SiegeAnalysisScreen';
import { SiegeBriefingScreen } from '../screens/SiegeBriefingScreen';
import { SiegeOutcomeScreen } from '../screens/SiegeOutcomeScreen';
import { SiegeScreen } from '../screens/SiegeScreen';

type Step = 'briefing' | 'match' | 'outcome' | 'analysis';

interface DuelFlowProps {
  data: SubstationData;
  /** Called once per match, when it ends. */
  onDuelFinished: (saved: boolean) => void;
  onSaveName: (name: string) => void;
  onRanking: () => void;
  onExit: () => void;
}

/** Stage 2, 1 vs 1 on one device: a live siege that both players play at the same time. */
export function DuelFlow({ data, onDuelFinished, onSaveName, onRanking, onExit }: DuelFlowProps) {
  const [step, setStep] = useState<Step>('briefing');
  const [final, setFinal] = useState<SiegeState | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);

  const finish = useCallback(
    (siege: SiegeState) => {
      setFinal(siege);
      onDuelFinished(siege.winner === 'defender');
      setStep('outcome');
    },
    [onDuelFinished],
  );

  const rematch = () => {
    setFinal(null);
    setSavedName(null);
    setStep('briefing');
  };

  if (step === 'briefing') {
    return <SiegeBriefingScreen onStart={() => setStep('match')} onExit={onExit} />;
  }
  if (step === 'match') return <SiegeScreen data={data} onDone={finish} onExit={onExit} />;
  // Remaining steps need a finished match; it is always set by now.
  if (!final) return null;
  if (step === 'outcome') {
    return (
      <SiegeOutcomeScreen
        data={data}
        siege={final}
        savedName={savedName}
        onSaveName={(name) => {
          onSaveName(name);
          setSavedName(normalizeName(name));
        }}
        onAnalysis={() => setStep('analysis')}
        onRematch={rematch}
        onHome={onExit}
      />
    );
  }
  return (
    <SiegeAnalysisScreen
      data={data}
      siege={final}
      onBack={() => setStep('outcome')}
      onRanking={onRanking}
      onRematch={rematch}
    />
  );
}
