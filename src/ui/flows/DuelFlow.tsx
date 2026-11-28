import { useMemo, useState } from 'react';
import type { SubstationData } from '../../data/schema';
import { duel } from '../../engine/simulation';
import { normalizeName } from '../logic/ranking';
import { DuelAnalysisScreen } from '../screens/DuelAnalysisScreen';
import { DuelAttackerScreen } from '../screens/DuelAttackerScreen';
import { DuelAttackScreen } from '../screens/DuelAttackScreen';
import { DuelDefenderScreen } from '../screens/DuelDefenderScreen';
import { DuelOutcomeScreen } from '../screens/DuelOutcomeScreen';
import { PassScreen } from '../screens/PassScreen';

type Step =
  | 'passDefender'
  | 'defender'
  | 'passAttacker'
  | 'attacker'
  | 'reveal'
  | 'attack'
  | 'outcome'
  | 'analysis';

interface DuelFlowProps {
  data: SubstationData;
  /** Called once per duel, when the attack animation ends. */
  onDuelFinished: (saved: boolean) => void;
  onSaveName: (name: string) => void;
  onRanking: () => void;
  onExit: () => void;
}

/**
 * Stage 2, 1 vs 1 on one device: the defender secretly picks a control, then the attacker
 * secretly picks a route (like a penalty kick), then both watch the attack.
 */
export function DuelFlow({ data, onDuelFinished, onSaveName, onRanking, onExit }: DuelFlowProps) {
  const [step, setStep] = useState<Step>('passDefender');
  const [controlId, setControlId] = useState<string | null>(null);
  const [routeId, setRouteId] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);

  const result = useMemo(
    () => (controlId && routeId ? duel(data, controlId, routeId) : null),
    [data, controlId, routeId],
  );

  const rematch = () => {
    setControlId(null);
    setRouteId(null);
    setSavedName(null);
    setStep('passDefender');
  };

  switch (step) {
    case 'passDefender':
      return <PassScreen target="defender" onReady={() => setStep('defender')} onExit={onExit} />;
    case 'defender':
      return (
        <DuelDefenderScreen
          data={data}
          selected={controlId}
          onSelect={setControlId}
          onConfirm={() => setStep('passAttacker')}
          onExit={onExit}
        />
      );
    case 'passAttacker':
      return <PassScreen target="attacker" onReady={() => setStep('attacker')} onExit={onExit} />;
    case 'attacker':
      return (
        <DuelAttackerScreen
          data={data}
          selected={routeId}
          onSelect={setRouteId}
          onConfirm={() => setStep('reveal')}
          onExit={onExit}
        />
      );
    case 'reveal':
      return <PassScreen target="both" onReady={() => setStep('attack')} onExit={onExit} />;
  }

  // Remaining steps need both choices; they are always set by now.
  if (!result) return null;

  switch (step) {
    case 'attack':
      return (
        <DuelAttackScreen
          data={data}
          result={result}
          onDone={() => {
            onDuelFinished(result.cityOffPercent === 0);
            setStep('outcome');
          }}
        />
      );
    case 'outcome':
      return (
        <DuelOutcomeScreen
          data={data}
          result={result}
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
    case 'analysis':
      return (
        <DuelAnalysisScreen
          data={data}
          result={result}
          onBack={() => setStep('outcome')}
          onRanking={onRanking}
          onRematch={rematch}
        />
      );
  }
}
