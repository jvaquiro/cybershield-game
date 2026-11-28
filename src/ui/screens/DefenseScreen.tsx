import type { SubstationData } from '../../data/schema';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { ControlCard } from '../components/ControlCard';
import { ScreenLayout } from '../components/ScreenLayout';
import { toggleSelection } from '../logic/selection';

interface DefenseScreenProps {
  data: SubstationData;
  selected: string[];
  onChange: (selected: string[]) => void;
  onBack: () => void;
  onSimulate: () => void;
}

export function DefenseScreen({
  data,
  selected,
  onChange,
  onBack,
  onSimulate,
}: DefenseScreenProps) {
  const t = es.defense;
  const budget = data.defenderBudget;
  const complete = selected.length === budget;

  return (
    <ScreenLayout
      title={t.title}
      step={1}
      hint={
        <span className="flex items-baseline gap-3">
          {t.hint(budget)}
          <span
            aria-label={t.selectedAria(selected.length, budget)}
            className={`rounded-sm border-2 px-2 font-bold ${
              complete ? 'border-blocked text-blocked' : 'border-navy-700 text-text'
            }`}
          >
            {t.selected(selected.length, budget)}
          </span>
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            {t.back}
          </Button>
          <Button onClick={onSimulate} disabled={!complete}>
            {t.simulate}
          </Button>
        </>
      }
    >
      <div className="grid h-full auto-rows-fr grid-cols-2 gap-4 overflow-y-auto">
        {data.controls.map((control) => {
          const isSelected = selected.includes(control.id);
          // At full budget (and budget > 1), unselected cards are locked until one is removed.
          const locked = !isSelected && complete && budget > 1;
          return (
            <ControlCard
              key={control.id}
              data={data}
              control={control}
              selected={isSelected}
              disabled={locked}
              onPress={() => onChange(toggleSelection(selected, control.id, budget))}
            />
          );
        })}
      </div>
    </ScreenLayout>
  );
}
