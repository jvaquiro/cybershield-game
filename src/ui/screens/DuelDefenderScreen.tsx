import type { SubstationData } from '../../data/schema';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { ControlCard } from '../components/ControlCard';
import { ScreenLayout } from '../components/ScreenLayout';

interface DuelDefenderScreenProps {
  data: SubstationData;
  selected: string | null;
  onSelect: (controlId: string | null) => void;
  onConfirm: () => void;
  onExit: () => void;
}

/** Defender's secret turn: exactly one control. */
export function DuelDefenderScreen({
  data,
  selected,
  onSelect,
  onConfirm,
  onExit,
}: DuelDefenderScreenProps) {
  return (
    <ScreenLayout
      title={es.duel.defenderTitle}
      hint={es.duel.defenderHint}
      step={0}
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
      <div className="grid h-full auto-rows-fr grid-cols-2 gap-4 overflow-y-auto">
        {data.controls.map((control) => (
          <ControlCard
            key={control.id}
            data={data}
            control={control}
            selected={selected === control.id}
            onPress={() => onSelect(selected === control.id ? null : control.id)}
          />
        ))}
      </div>
    </ScreenLayout>
  );
}
