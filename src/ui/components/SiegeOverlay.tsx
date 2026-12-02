import { useMemo } from 'react';
import type { SubstationData } from '../../data/schema';
import { SIEGE_CONFIG, type Intrusion, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { computeMapLayout, type Point } from '../logic/mapLayout';
import {
  approachTime,
  compromisedAssets,
  computeGates,
  intrusionPosition,
  intrusionTrail,
  visibleIntrusions,
  WARN_MS,
  whiffed,
  type Gate,
} from '../logic/siege';
import { colors, mapGeometry as g } from '../theme';
import { EndEffect } from './SiegeEffects';

interface SiegeOverlayProps {
  data: SubstationData;
  siege: SiegeState;
  /** Match time used for drawing (engine time plus the current frame). */
  drawTime: number;
  /** Defender taps a gate on the map; without it the gates are not tappable. */
  onRaise?: (controlId: string) => void;
  /** Attacker's own device: mark which intrusions are feints. */
  showFeints?: boolean;
}

const GATE_RADIUS = 21;
/** Invisible tap area: about 55 px on a 1366 px wide screen. */
const GATE_HIT_RADIUS = 34;
const RING = GATE_RADIUS + 9;
const RING_LENGTH = 2 * Math.PI * RING;
/** Comet tail: ghosts this far back in time. */
const TAIL_STEP_MS = 55;
const TAIL_DOTS = 5;
const LAUNCH_PULSE_MS = 450;

interface GateViewProps {
  gate: Gate;
  siege: SiegeState;
  drawTime: number;
  /** Time until the next intrusion crosses this gate, or null if none is close. */
  approach: number | null;
  onRaise?: (controlId: string) => void;
}

function GateView({ gate, siege, drawTime, approach, onRaise }: GateViewProps) {
  const control = siege.controls[gate.controlId]!;
  const active = drawTime < control.activeUntil;
  const cooling = !active && drawTime < control.readyAt;
  let color: string = colors.cyan;
  let left = 0;
  if (active) {
    color = colors.blocked;
    left = (control.activeUntil - drawTime) / SIEGE_CONFIG.controlActiveMs;
  } else if (cooling) {
    color = colors.dim;
    left = Math.max(0, 1 - (control.readyAt - drawTime) / SIEGE_CONFIG.controlCooldownMs);
  }
  // Pops when it is raised.
  const age = drawTime - control.raisedAt;
  const pop = active && age < 250 ? 1 + 0.5 * (1 - age / 250) : 1;
  const warn = !active && approach !== null ? approach / WARN_MS : null;
  const missed = whiffed(control, drawTime);
  if (missed) color = colors.attack;
  const perfectNow = approach !== null && approach <= SIEGE_CONFIG.perfectMs;

  return (
    <g transform={`translate(${gate.x} ${gate.y})`}>
      {/* Closing ring: yellow while a raise would be perfect. */}
      {warn !== null && (
        <circle
          r={GATE_RADIUS + 4 + warn * 48}
          fill="none"
          stroke={perfectNow ? colors.cityLight : colors.attack}
          strokeWidth={perfectNow ? 7 : 4}
          strokeOpacity={1 - warn * 0.7}
        />
      )}
      <g transform={`scale(${pop})`}>
        {left > 0 && (
          <circle
            r={RING}
            fill="none"
            stroke={color}
            strokeWidth={6}
            strokeDasharray={`${left * RING_LENGTH} ${RING_LENGTH}`}
            transform="rotate(-90)"
          />
        )}
        <circle
          r={GATE_RADIUS}
          fill={active ? colors.blocked : colors.navy950}
          stroke={color}
          strokeWidth={4}
          strokeDasharray={cooling ? '5 5' : undefined}
        />
        <text
          y={9}
          textAnchor="middle"
          fontSize={26}
          fontWeight={700}
          fill={active ? colors.navy950 : color}
        >
          {gate.number}
        </text>
      </g>
      {missed && (
        <text y={-34} textAnchor="middle" fontSize={26} fontWeight={700} fill={colors.attack}>
          {es.siege.whiff}
        </text>
      )}
      {onRaise && (
        <circle
          r={GATE_HIT_RADIUS}
          fill="transparent"
          className="pointer-events-auto touch-none"
          onPointerDown={() => onRaise(gate.controlId)}
        />
      )}
    </g>
  );
}

const toPoints = (points: readonly Point[]) => points.map((p) => `${p.x},${p.y}`).join(' ');

/** Comet with the stretch of route it has burned. Feints look exactly the same. */
interface CometProps {
  trail: Point[];
  tail: Point[];
  age: number;
  /** Own feint, shown only to the attacker. */
  marked: boolean;
}

function Comet({ trail, tail, age, marked }: CometProps) {
  const at = tail[0]!;
  const entry = trail[0]!;
  const pulse = age / LAUNCH_PULSE_MS;
  return (
    <g>
      <polyline
        points={toPoints(trail)}
        fill="none"
        stroke={colors.attack}
        strokeWidth={7}
        strokeOpacity={0.75}
        strokeLinejoin="round"
      />
      {pulse < 1 && (
        <circle
          cx={entry.x}
          cy={entry.y}
          r={10 + pulse * 50}
          fill="none"
          stroke={colors.attack}
          strokeWidth={5}
          strokeOpacity={1 - pulse}
        />
      )}
      {tail.slice(1).map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={12 - i * 2}
          fill={colors.attack}
          fillOpacity={0.6 - i * 0.1}
        />
      ))}
      <g transform={`translate(${at.x} ${at.y})`}>
        <circle r={30} fill={colors.attack} fillOpacity={0.25} className="attacker-halo" />
        <circle r={15} fill={colors.attack} stroke={colors.text} strokeWidth={3} />
        {marked && (
          <circle r={26} fill="none" stroke={colors.text} strokeWidth={4} strokeDasharray="8 7" />
        )}
      </g>
    </g>
  );
}

/** Moving parts of the match, drawn over a compact SubstationMap with the same viewBox. */
export function SiegeOverlay({
  data,
  siege,
  drawTime,
  onRaise,
  showFeints = false,
}: SiegeOverlayProps) {
  const layout = useMemo(() => computeMapLayout(data), [data]);
  const gates = useMemo(() => computeGates(data, layout), [data, layout]);
  const intrusions = visibleIntrusions(siege);
  const positionAt = (intrusion: Intrusion, time: number) =>
    intrusionPosition(data, layout, intrusion, time, SIEGE_CONFIG);

  return (
    <svg
      viewBox={`0 0 ${layout.width + g.compactRail} ${layout.height}`}
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <g transform={`translate(${g.compactRail} 0)`}>
        {[...compromisedAssets(data, siege)].map((id) => {
          const box = layout.assets[id]!;
          return (
            <rect
              key={id}
              x={box.x - g.cardWidth / 2}
              y={box.y - g.cardHeight / 2}
              width={g.cardWidth}
              height={g.cardHeight}
              rx={6}
              fill={colors.attack}
              fillOpacity={0.35}
              stroke={colors.attack}
              strokeWidth={5}
              className="asset-hit"
            />
          );
        })}
        {intrusions
          .filter((item) => item.status === 'moving')
          .map((item) => (
            <Comet
              key={item.id}
              trail={intrusionTrail(data, layout, item, drawTime, SIEGE_CONFIG)}
              tail={Array.from({ length: TAIL_DOTS }, (_, i) =>
                positionAt(item, drawTime - i * TAIL_STEP_MS),
              )}
              age={drawTime - item.launchedAt}
              marked={showFeints && item.feint}
            />
          ))}
        {/* Gates go over the comets so their numbers never hide. */}
        {gates.map((gate) => (
          <GateView
            key={gate.key}
            gate={gate}
            siege={siege}
            drawTime={drawTime}
            approach={approachTime(siege, gate, drawTime, SIEGE_CONFIG)}
            onRaise={onRaise}
          />
        ))}
        {intrusions
          .filter((item) => item.endedAt !== null)
          .map((item) => (
            <EndEffect
              key={item.id}
              intrusion={item}
              at={positionAt(item, drawTime)}
              age={drawTime - item.endedAt!}
              floor={layout.height}
            />
          ))}
      </g>
    </svg>
  );
}
