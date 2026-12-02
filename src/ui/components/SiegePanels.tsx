import type { ReactNode } from 'react';
import type { SubstationData } from '../../data/schema';
import { canLaunch, canRaise, SIEGE_CONFIG, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { ATTACK_KEYS, CONTROL_KEYS, FEINT_KEYS, whiffed, type SiegeAction } from '../logic/siege';

interface PanelProps {
  data: SubstationData;
  siege: SiegeState;
  act: (action: SiegeAction) => void;
  /** On its own device: fits phones in both orientations and hides the keyboard hints. */
  remote?: boolean;
}

/** Engine energy (thousandths) as the points shown to the players. */
const points = (energy: number) => energy / 1000;

function Energy({ value, side }: { value: number; side: 'defender' | 'attacker' }) {
  const pips = points(SIEGE_CONFIG.energyMax);
  const current = points(value);
  const fill = side === 'defender' ? 'bg-blocked' : 'bg-attack';
  return (
    <div
      role="meter"
      aria-label={es.siege.energy}
      aria-valuemin={0}
      aria-valuemax={pips}
      aria-valuenow={Math.floor(current)}
      className="flex items-center gap-2"
    >
      <span className="font-display w-9 text-4xl leading-none">{Math.floor(current)}</span>
      <span className="flex h-6 flex-1 gap-0.5">
        {Array.from({ length: pips }, (_, i) => (
          <span key={i} className="relative flex-1 overflow-hidden rounded-xs bg-navy-800">
            <span
              className={`absolute inset-y-0 left-0 ${fill}`}
              style={{ width: `${Math.min(Math.max(current - i, 0), 1) * 100}%` }}
            />
          </span>
        ))}
      </span>
    </div>
  );
}

interface ActionButtonProps {
  enabled: boolean;
  className: string;
  label?: string;
  onPress: () => void;
  children: ReactNode;
}

/**
 * Acts on pointerdown: two fingers pressing at once (one per player) both count, which click does
 * not guarantee. A click without pointer (Enter, screen reader) works too.
 */
function ActionButton({ enabled, className, label, onPress, children }: ActionButtonProps) {
  return (
    <button
      type="button"
      aria-disabled={!enabled}
      aria-label={label}
      onPointerDown={onPress}
      onClick={(event) => {
        if (event.detail === 0) onPress();
      }}
      onContextMenu={(event) => event.preventDefault()}
      className={`relative touch-none overflow-hidden rounded-xs border-2 text-left select-none ${className}`}
    >
      {children}
    </button>
  );
}

/** What an action costs, as the same cells of the energy bar. */
function Cost({ value }: { value: number }) {
  return (
    <span className="flex gap-1" aria-hidden="true">
      {Array.from({ length: value }, (_, i) => (
        <span key={i} className="h-5 w-2.5 bg-current" />
      ))}
    </span>
  );
}

function Key({ label }: { label: string | undefined }) {
  if (!label) return null;
  return (
    <kbd
      aria-hidden="true"
      className="font-display flex size-8 shrink-0 items-center justify-center rounded-sm border border-current text-xl uppercase opacity-80"
    >
      {label}
    </kbd>
  );
}

export function DefenderPanel({ data, siege, act, remote = false }: PanelProps) {
  return (
    <section className={`flex min-h-0 flex-col gap-2 ${remote ? 'flex-1' : 'pb-14'}`}>
      <h2 className="text-3xl leading-none text-blocked short:hidden">{es.roles.defender}</h2>
      <Energy value={siege.defenderEnergy} side="defender" />
      <p className="text-text-muted short:hidden">
        {es.siege.controlCost(points(SIEGE_CONFIG.controlCost))}
      </p>
      <div
        className={
          remote
            ? 'grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2 landscape:grid-cols-1'
            : 'flex min-h-0 flex-1 flex-col gap-2'
        }
      >
        {data.controls.map((control, i) => {
          const { activeUntil, readyAt } = siege.controls[control.id]!;
          const active = siege.timeMs < activeUntil;
          const cooling = !active && siege.timeMs < readyAt;
          const ready = canRaise(siege, control.id);
          let left = 0;
          if (active) left = (activeUntil - siege.timeMs) / SIEGE_CONFIG.controlActiveMs;
          else if (cooling)
            left = Math.min(1, (readyAt - siege.timeMs) / SIEGE_CONFIG.controlCooldownMs);
          let style = 'border-navy-700 bg-navy-900 text-dim';
          if (whiffed(siege.controls[control.id]!, siege.timeMs)) {
            style = 'border-attack bg-attack/25 text-dim';
          }
          if (active) style = 'border-blocked bg-blocked/25';
          else if (ready) style = 'border-cyan-accent bg-navy-800 active:bg-navy-700';
          return (
            <ActionButton
              key={control.id}
              enabled={ready}
              onPress={() => act({ type: 'raise', controlId: control.id })}
              className={`min-h-12 flex-1 px-2 py-1 ${style}`}
            >
              <span
                className={`flex items-center gap-2 ${remote ? 'portrait:flex-col portrait:text-center' : ''}`}
              >
                <span
                  aria-hidden="true"
                  className={`font-display flex size-11 shrink-0 items-center justify-center rounded-full border-3 text-3xl ${
                    active ? 'border-blocked bg-blocked text-navy-950' : 'border-current'
                  }`}
                >
                  {CONTROL_KEYS[i] ?? i + 1}
                </span>
                <span className="font-display text-xl leading-tight">{control.name}</span>
              </span>
              {left > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 h-2 ${active ? 'bg-blocked' : 'bg-dim'}`}
                  style={{ width: `${left * 100}%` }}
                />
              )}
            </ActionButton>
          );
        })}
      </div>
    </section>
  );
}

export function AttackerPanel({ data, siege, act, remote = false }: PanelProps) {
  const t = es.siege;
  const off = 'border-navy-700 bg-navy-900 text-dim';
  const canAttack = canLaunch(siege, false);
  const canFeint = canLaunch(siege, true);
  return (
    <section className={`flex min-h-0 flex-col gap-2 ${remote ? 'flex-1' : 'pb-14'}`}>
      <h2 className="text-3xl leading-none text-attack short:hidden">{es.roles.attacker}</h2>
      <Energy value={siege.attackerEnergy} side="attacker" />
      <p className="min-h-6 leading-6 text-city-light" role="status">
        {siege.timeMs < siege.stunUntil ? t.stunned : ''}
      </p>
      <div
        className={`flex min-h-0 flex-1 gap-2 ${remote ? 'flex-row landscape:flex-col' : 'flex-col'}`}
      >
        {data.routes.map((route, i) => (
          <div key={route.id} className="flex min-h-0 flex-1 flex-col gap-2">
            <h3 className="font-display text-2xl leading-none">{route.name}</h3>
            <ActionButton
              enabled={canAttack}
              label={t.costs(t.attack, points(SIEGE_CONFIG.attackCost))}
              onPress={() => act({ type: 'launch', routeId: route.id, feint: false })}
              className={`min-h-12 flex-1 px-3 ${
                canAttack ? 'border-attack bg-attack text-navy-950 active:brightness-90' : off
              }`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-display text-2xl whitespace-nowrap">{t.attack}</span>
                <span className="flex items-center gap-2">
                  <Cost value={points(SIEGE_CONFIG.attackCost)} />
                  {!remote && <Key label={ATTACK_KEYS[i]} />}
                </span>
              </span>
            </ActionButton>
            <ActionButton
              enabled={canFeint}
              label={t.costs(t.feint, points(SIEGE_CONFIG.feintCost))}
              onPress={() => act({ type: 'launch', routeId: route.id, feint: true })}
              className={`min-h-12 flex-1 px-3 ${
                canFeint ? 'border-attack bg-navy-950 text-attack active:bg-navy-800' : off
              }`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-display text-2xl whitespace-nowrap">{t.feint}</span>
                <span className="flex items-center gap-2">
                  <Cost value={points(SIEGE_CONFIG.feintCost)} />
                  {!remote && <Key label={FEINT_KEYS[i]} />}
                </span>
              </span>
            </ActionButton>
          </div>
        ))}
      </div>
    </section>
  );
}
