import type { Control, SubstationData } from '../../data/schema';
import { RouteStrip } from './RouteStrip';

interface ControlCardProps {
  data: SubstationData;
  control: Control;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/** Selectable card for one control: name, description and where it stops each route. */
export function ControlCard({ data, control, selected, disabled, onPress }: ControlCardProps) {
  const routeById = new Map(data.routes.map((route) => [route.id, route]));
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onPress}
      className={`relative flex flex-col items-start gap-2 rounded-md border-2 px-5 py-4 text-left transition ${
        selected
          ? 'border-blocked bg-navy-800 shadow-[inset_6px_0_0_var(--color-blocked)]'
          : 'border-navy-700 bg-navy-900/90 active:bg-navy-800'
      } disabled:opacity-50`}
    >
      <span className="flex w-full items-start justify-between gap-3">
        <span className="font-display text-3xl leading-none">{control.name}</span>
        <span
          aria-hidden="true"
          className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 text-2xl font-bold ${
            selected ? 'border-blocked bg-blocked text-navy-950' : 'border-navy-700'
          }`}
        >
          {selected ? '✓' : ''}
        </span>
      </span>
      <span className="text-lg leading-snug text-text-muted">{control.description}</span>
      <span className="mt-auto flex w-full flex-col gap-3">
        {control.blocks.map((block) => {
          const route = routeById.get(block.routeId);
          return route ? (
            <RouteStrip
              key={`${block.routeId}-${block.stepIndex}`}
              route={route}
              assets={data.assets}
              stepIndex={block.stepIndex}
            />
          ) : null;
        })}
      </span>
    </button>
  );
}
