import { useCallback, useState } from 'react';
import type { SubstationData } from './data/schema';
import { loadResult, showPlaceholderBadge } from './data/load';
import { IdleWarning } from './ui/components/IdleWarning';
import { PlaceholderBadge } from './ui/components/PlaceholderBadge';
import { DuelFlow } from './ui/flows/DuelFlow';
import { SimulationFlow } from './ui/flows/SimulationFlow';
import { useIdleTimer } from './ui/hooks/useIdleTimer';
import { kioskEnabled } from './ui/logic/idle';
import {
  addSave,
  emptyRanking,
  loadRanking,
  recordDuel,
  saveRanking,
  type Ranking,
} from './ui/logic/ranking';
import { DataErrorScreen } from './ui/screens/DataErrorScreen';
import { RankingScreen } from './ui/screens/RankingScreen';
import { StartScreen } from './ui/screens/StartScreen';

type Mode = 'start' | 'simulation' | 'duel' | 'ranking';

/** localStorage, or undefined where reading it throws (blocked storage). */
function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const kiosk = kioskEnabled(window.location.search);

function Game({ data }: { data: SubstationData }) {
  const [mode, setMode] = useState<Mode>('start');
  // Bumped on every return to the start screen so the flows start fresh.
  const [session, setSession] = useState(0);
  const [ranking, setRanking] = useState<Ranking>(() => loadRanking(browserStorage()));

  const goHome = useCallback(() => {
    setMode('start');
    setSession((value) => value + 1);
  }, []);
  const secondsLeft = useIdleTimer(kiosk && mode !== 'start', goHome);

  const updateRanking = useCallback((next: Ranking) => {
    setRanking(next);
    saveRanking(browserStorage(), next);
  }, []);
  // Stable between renders: the match waits on it to show the result.
  const finishDuel = useCallback(
    (saved: boolean) => updateRanking(recordDuel(ranking, saved)),
    [ranking, updateRanking],
  );

  let screen;
  switch (mode) {
    case 'start':
      screen = (
        <StartScreen
          stationName={data.name}
          onDuel={() => setMode('duel')}
          onSimulation={() => setMode('simulation')}
          onRanking={() => setMode('ranking')}
        />
      );
      break;
    case 'simulation':
      screen = <SimulationFlow key={session} data={data} onExit={goHome} />;
      break;
    case 'duel':
      screen = (
        <DuelFlow
          key={session}
          data={data}
          onDuelFinished={finishDuel}
          onSaveName={(name) => updateRanking(addSave(ranking, name))}
          onRanking={() => setMode('ranking')}
          onExit={goHome}
        />
      );
      break;
    case 'ranking':
      screen = (
        <RankingScreen
          ranking={ranking}
          onClear={() => updateRanking(emptyRanking())}
          onBack={goHome}
        />
      );
      break;
  }

  return (
    <>
      {screen}
      {secondsLeft !== null && <IdleWarning secondsLeft={secondsLeft} />}
    </>
  );
}

export default function App() {
  return (
    <>
      {loadResult.ok ? (
        <Game data={loadResult.data} />
      ) : (
        <DataErrorScreen errors={loadResult.errors} />
      )}
      {showPlaceholderBadge && <PlaceholderBadge />}
    </>
  );
}
