import { useState } from 'react';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import type { Ranking } from '../logic/ranking';

interface RankingScreenProps {
  ranking: Ranking;
  onClear: () => void;
  onBack: () => void;
}

const TOP = 10;

export function RankingScreen({ ranking, onClear, onBack }: RankingScreenProps) {
  const t = es.ranking;
  // Clearing takes two taps so a visitor cannot wipe it by accident.
  const [confirming, setConfirming] = useState(false);
  const top = ranking.entries.slice(0, TOP);

  return (
    <ScreenLayout
      title={t.title}
      hint={`${t.duels(ranking.duels)} · ${t.citiesSaved(ranking.citiesSaved)}`}
      footer={
        <>
          <Button
            variant="secondary"
            disabled={ranking.duels === 0 && ranking.entries.length === 0}
            onClick={() => {
              if (confirming) {
                onClear();
                setConfirming(false);
              } else {
                setConfirming(true);
              }
            }}
          >
            {confirming ? t.clearConfirm : t.clear}
          </Button>
          <Button onClick={onBack}>{t.back}</Button>
        </>
      }
    >
      {top.length === 0 ? (
        <p className="flex h-full items-center justify-center text-3xl text-text-muted">
          {t.empty}
        </p>
      ) : (
        <ol
          aria-label={t.listAria}
          className="mx-auto grid h-full max-w-5xl grid-flow-col grid-cols-2 grid-rows-5 gap-x-8 gap-y-3"
        >
          {top.map((entry, i) => (
            <li
              key={entry.name}
              className={`flex items-center gap-5 rounded-md border px-5 ${
                i === 0
                  ? 'border-2 border-city-light bg-city-light/10'
                  : 'border-navy-700 bg-navy-900/90'
              }`}
            >
              <span className="font-display w-10 text-5xl leading-none text-cyan-accent">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-3xl">{entry.name}</span>
              <span className="font-display text-3xl text-city-light">{t.count(entry.saved)}</span>
            </li>
          ))}
        </ol>
      )}
    </ScreenLayout>
  );
}
