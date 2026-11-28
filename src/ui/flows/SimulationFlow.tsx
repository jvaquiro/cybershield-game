import { useState } from 'react';
import type { SubstationData } from '../../data/schema';
import { DefenseScreen } from '../screens/DefenseScreen';
import { MapScreen } from '../screens/MapScreen';
import { ResultScreen } from '../screens/ResultScreen';

type Step = 'map' | 'defense' | 'result';

/** Stage 1: map, pick controls, see the simulated attack and the risk. */
export function SimulationFlow({ data, onExit }: { data: SubstationData; onExit: () => void }) {
  const [step, setStep] = useState<Step>('map');
  const [selected, setSelected] = useState<string[]>([]);

  switch (step) {
    case 'map':
      return <MapScreen data={data} onNext={() => setStep('defense')} />;
    case 'defense':
      return (
        <DefenseScreen
          data={data}
          selected={selected}
          onChange={setSelected}
          onBack={() => setStep('map')}
          onSimulate={() => setStep('result')}
        />
      );
    case 'result':
      return (
        <ResultScreen
          data={data}
          selected={selected}
          onRetry={() => setStep('defense')}
          onHome={onExit}
        />
      );
  }
}
