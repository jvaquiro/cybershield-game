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
  browserStorage,
  emptyRanking,
  loadRanking,
  recordDuel,
  saveRanking,
  type Ranking,
} from './ui/logic/ranking';
import { roleFromSearch } from './net/protocol';
import { LanDisplay } from './ui/lan/LanDisplay';
import { LanPlayer } from './ui/lan/LanPlayer';
import { DataErrorScreen } from './ui/screens/DataErrorScreen';
import { RankingScreen } from './ui/screens/RankingScreen';
import { StartScreen } from './ui/screens/StartScreen';

type Mode = 'start' | 'simulation' | 'duel' | 'ranking';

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
  // The simulation is explained at the booth's own pace: no idle reset there.
  const secondsLeft = useIdleTimer(kiosk && mode !== 'start' && mode !== 'simulation', goHome);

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

const lanRole = roleFromSearch(window.location.search);

function Root({ data }: { data: SubstationData }) {
  if (lanRole === 'display') return <LanDisplay data={data} />;
  if (lanRole !== null) return <LanPlayer data={data} role={lanRole} />;
  return <Game data={data} />;
}

export default function App() {
  return (
    <>
      {loadResult.ok ? (
        <Root data={loadResult.data} />
      ) : (
        <DataErrorScreen errors={loadResult.errors} />
      )}
      {/* Controllers have no room for it; the big screen shows it. */}
      {showPlaceholderBadge && lanRole === null && <PlaceholderBadge />}
      {showPlaceholderBadge && lanRole === 'display' && (
        <PlaceholderBadge className="top-24 right-4" />
      )}
    </>
  );
}
