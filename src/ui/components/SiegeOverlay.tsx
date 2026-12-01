import { useMemo } from 'react';
import type { SubstationData } from '../../data/schema';
import { SIEGE_CONFIG, type Intrusion, type SiegeState } from '../../engine/siege';
import { es } from '../../i18n/es';
import { computeMapLayout, segmentMidpoint, type MapLayout, type Point } from '../logic/mapLayout';
import { compromisedAssets, intrusionPosition, visibleIntrusions } from '../logic/siege';
import { colors, mapGeometry as g } from '../theme';

interface SiegeOverlayProps {
  data: SubstationData;
  siege: SiegeState;
  /** Match time used for drawing (engine time plus the current frame). */
  drawTime: number;
}

interface Gate extends Point {
  key: string;
  controlId: string;
  number: number;
}

const GATE_RADIUS = 21;

/** One gate per control block; gates on the same step are placed side by side. */
function computeGates(data: SubstationData, layout: MapLayout): Gate[] {
  const used = new Map<string, number>();
  return data.controls.flatMap((control, index) =>
    control.blocks.map((block) => {
      const key = `${block.routeId}-${block.stepIndex}`;
      const taken = used.get(key) ?? 0;
      used.set(key, taken + 1);
      const route = layout.routes.find((item) => item.routeId === block.routeId)!;
      const mid = segmentMidpoint(route.segments[block.stepIndex]!);
      return {
        key: `${control.id}-${key}`,
        controlId: control.id,
        number: index + 1,
        x: mid.x + taken * GATE_RADIUS * 2.2,
        y: mid.y,
      };
    }),
  );
}

function GateView({ gate, siege }: { gate: Gate; siege: SiegeState }) {
  const control = siege.controls[gate.controlId]!;
  const active = siege.timeMs < control.activeUntil;
  const cooling = !active && siege.timeMs < control.readyAt;
  const color = active ? colors.blocked : cooling ? colors.dim : colors.cyan;
  return (
    <g transform={`translate(${gate.x} ${gate.y})`}>
      {active && <circle r={GATE_RADIUS + 9} fill="none" stroke={colors.blocked} strokeWidth={5} />}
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
  );
}

const endColor = {
  blocked: colors.blocked,
  faded: colors.textMuted,
  breached: colors.attack,
} as const;

function IntrusionView({ intrusion, at }: { intrusion: Intrusion; at: Point }) {
  if (intrusion.status === 'moving') {
    // Feints look exactly like real intrusions until they vanish.
    return (
      <g transform={`translate(${at.x} ${at.y})`}>
        <circle r={30} fill={colors.attack} fillOpacity={0.25} className="attacker-halo" />
        <circle r={15} fill={colors.attack} stroke={colors.text} strokeWidth={3} />
      </g>
    );
  }
  const label = es.siege.ends[intrusion.status];
  const color = endColor[intrusion.status];
  const width = label.length * 13 + 28;
  return (
    <g transform={`translate(${at.x} ${at.y - 34})`}>
      <g className="pop-in">
        <rect
          x={-width / 2}
          y={-19}
          width={width}
          height={38}
          rx={6}
          fill={colors.navy950}
          stroke={color}
          strokeWidth={3}
        />
        <text y={8} textAnchor="middle" fontSize={24} fontWeight={700} fill={color}>
          {label}
        </text>
      </g>
    </g>
  );
}

/** Moving parts of the match, drawn over a compact SubstationMap with the same viewBox. */
export function SiegeOverlay({ data, siege, drawTime }: SiegeOverlayProps) {
  const layout = useMemo(() => computeMapLayout(data), [data]);
  const gates = useMemo(() => computeGates(data, layout), [data, layout]);

  const intrusions = visibleIntrusions(siege);
  const view = (intrusion: Intrusion) => (
    <IntrusionView
      key={intrusion.id}
      intrusion={intrusion}
      at={intrusionPosition(data, layout, intrusion, drawTime, SIEGE_CONFIG)}
    />
  );

  return (
    <svg
      viewBox={`0 0 ${layout.width + g.compactRail} ${layout.height}`}
      className="pointer-events-none absolute inset-0 h-full w-full"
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
            />
          );
        })}
        {/* Gates go over the moving tokens so their numbers never hide. */}
        {intrusions.filter((item) => item.status === 'moving').map(view)}
        {gates.map((gate) => (
          <GateView key={gate.key} gate={gate} siege={siege} />
        ))}
        {intrusions.filter((item) => item.status !== 'moving').map(view)}
      </g>
    </svg>
  );
}
