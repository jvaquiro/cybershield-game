import type { Route, SubstationData } from '../../data/schema';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';

interface DuelAttackerScreenProps {
  data: SubstationData;
  selected: string | null;
  onSelect: (routeId: string | null) => void;
  onConfirm: () => void;
  onExit: () => void;
}

function RouteCard({
  data,
  route,
  selected,
  onPress,
}: {
  data: SubstationData;
  route: Route;
  selected: boolean;
  onPress: () => void;
}) {
  const t = es.duel;
  const assetById = new Map(data.assets.map((asset) => [asset.id, asset]));
  const target = assetById.get(route.steps[route.steps.length - 1]!);
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onPress}
      className={`flex flex-col items-start gap-3 rounded-md border-2 px-6 py-5 text-left transition ${
        selected
          ? 'border-attack bg-navy-800 shadow-[inset_6px_0_0_var(--color-attack)]'
          : 'border-navy-700 bg-navy-900/90 active:bg-navy-800'
      }`}
    >
      <span className="flex w-full items-start justify-between gap-3">
        <span className="font-display text-4xl leading-none">{route.name}</span>
        <span
          aria-hidden="true"
          className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 text-2xl font-bold ${
            selected ? 'border-attack bg-attack text-navy-950' : 'border-navy-700'
          }`}
        >
          {selected ? '✓' : ''}
        </span>
      </span>
      <span className="text-2xl text-attack">{t.entry(route.entry)}</span>
      {/* Assets in attack order, each with its Purdue level. */}
      <span role="list" aria-label={t.routeAria(route.name)} className="mt-2 flex flex-col gap-3">
        {route.steps.map((id, i) => {
          const asset = assetById.get(id);
          return (
            <span key={`${id}-${i}`} role="listitem" className="flex items-center gap-4 text-3xl">
              <span
                aria-hidden="true"
                className="font-display w-10 text-center text-5xl leading-none text-cyan-accent"
              >
                {asset?.level}
              </span>
              <span>{asset?.name ?? id}</span>
            </span>
          );
        })}
      </span>
      {target && (
        <span className="mt-auto text-xl font-bold text-text-muted">{t.target(target.name)}</span>
      )}
    </button>
  );
}

/** Attacker's secret turn: exactly one route. */
export function DuelAttackerScreen({
  data,
  selected,
  onSelect,
  onConfirm,
  onExit,
}: DuelAttackerScreenProps) {
  return (
    <ScreenLayout
      title={es.duel.attackerTitle}
      hint={es.duel.attackerHint}
      step={1}
      steps={es.duelSteps}
      footer={
        <>
          <Button variant="secondary" onClick={onExit}>
            {es.pass.exit}
          </Button>
          <Button onClick={onConfirm} disabled={selected === null}>
            {es.duel.confirm}
          </Button>
        </>
      }
    >
      <div
        className="grid h-full gap-4 overflow-y-auto"
        style={{
          gridTemplateColumns: `repeat(${Math.min(data.routes.length, 3)}, minmax(0, 1fr))`,
        }}
      >
        {data.routes.map((route) => (
          <RouteCard
            key={route.id}
            data={data}
            route={route}
            selected={selected === route.id}
            onPress={() => onSelect(selected === route.id ? null : route.id)}
          />
        ))}
      </div>
    </ScreenLayout>
  );
}
