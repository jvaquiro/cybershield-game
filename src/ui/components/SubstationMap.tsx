import { useMemo, useRef } from 'react';
import { m, useReducedMotion } from 'motion/react';
import type { SubstationData } from '../../data/schema';
import type { RouteResult } from '../../engine/simulation';
import { es } from '../../i18n/es';
import {
  attackPath,
  BLOCK_ARRIVAL,
  computeMapLayout,
  ENTRY_LINE_HEIGHT,
  wrapText,
  type AttackPath,
  type Segment,
} from '../logic/mapLayout';
import { colors, mapGeometry as g } from '../theme';

interface SubstationMapProps {
  data: SubstationData;
  /** When given, the map shows the attack result instead of the plain routes. */
  results?: readonly RouteResult[];
  /** Touch, pen or keyboard: open the asset's info card. */
  onAssetTap?: (assetId: string) => void;
  /** Mouse over an asset (with its screen box), or null when the mouse leaves it. */
  onAssetHover?: (assetId: string | null, anchor?: DOMRect) => void;
  /** Seconds between two consecutive attack steps in the result animation. */
  stepSeconds?: number;
  /** Draw a token that moves along each attacked route (Stage 2). */
  showAttacker?: boolean;
}

/** Default seconds between two consecutive attack steps (Stage 1 result). */
const STEP_SECONDS = 0.5;
/** Width of the Purdue level rail drawn left of the layout (viewBox units). */
const RAIL = 236;

type SegmentState = 'idle' | 'attack' | 'blocked' | 'dim';

const markerColor: Record<Exclude<SegmentState, 'blocked'>, string> = {
  idle: colors.cyan,
  attack: colors.attack,
  dim: colors.dim,
};

function segmentState(
  segment: Segment,
  result: RouteResult | undefined,
  hasResults: boolean,
): SegmentState {
  // With results, a route without one was not attacked (Stage 2 shows only the chosen route).
  if (!result) return hasResults ? 'dim' : 'idle';
  if (result.blockedAt === null || segment.index < result.blockedAt) return 'attack';
  return segment.index === result.blockedAt ? 'blocked' : 'dim';
}

function Shield({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <g className="pop-in" style={{ animationDelay: `${delay}s` }}>
      <circle cx={x} cy={y} r={20} fill={colors.blocked} stroke={colors.navy950} strokeWidth={3} />
      <path
        d={`M ${x - 8} ${y} l 6 6 l 11 -12`}
        fill="none"
        stroke={colors.navy950}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

interface SegmentViewProps {
  segment: Segment;
  state: SegmentState;
  stepSeconds: number;
}

function SegmentView({ segment, state, stepSeconds }: SegmentViewProps) {
  const { from, to } = segment;
  const delay = segment.index * stepSeconds;

  if (state === 'blocked') {
    // Attack travels half the segment, then hits the green block.
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const half = segment.length / 2;
    return (
      <g>
        <line
          x1={mid.x}
          y1={mid.y}
          x2={to.x}
          y2={to.y}
          stroke={colors.dim}
          strokeWidth={4}
          strokeDasharray="6 8"
        />
        <line
          x1={from.x}
          y1={from.y}
          x2={mid.x}
          y2={mid.y}
          stroke={colors.attack}
          strokeWidth={6}
          className="attack-segment"
          style={{
            ['--len' as string]: half,
            animationDelay: `${delay}s`,
            animationDuration: `${BLOCK_ARRIVAL * stepSeconds}s`,
          }}
        />
        <Shield x={mid.x} y={mid.y} delay={delay + BLOCK_ARRIVAL * stepSeconds} />
      </g>
    );
  }

  const attack = state === 'attack';
  return (
    <line
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      stroke={markerColor[state]}
      strokeWidth={attack ? 6 : 4}
      strokeDasharray={state === 'dim' ? '6 8' : undefined}
      markerEnd={`url(#arrow-${state})`}
      className={attack ? 'attack-segment' : undefined}
      style={
        attack
          ? {
              ['--len' as string]: segment.length,
              animationDelay: `${delay}s`,
              animationDuration: `${stepSeconds}s`,
            }
          : undefined
      }
    />
  );
}

interface AttackerTokenProps {
  path: AttackPath;
  stepSeconds: number;
  /** The token fades out on the block so the green shield shows. */
  blocked: boolean;
}

/** Red token that walks the attack path; it stays where the attack ends unless blocked. */
function AttackerToken({ path, stepSeconds, blocked }: AttackerTokenProps) {
  const reduced = useReducedMotion();
  const last = path.points[path.points.length - 1]!;
  const total = path.times[path.times.length - 1]! * stepSeconds;
  const animated = !reduced && total > 0;
  const endOpacity = blocked ? 0 : 1;
  const opacity = path.points.map((_, i) => (i === path.points.length - 1 ? endOpacity : 1));
  return (
    <m.g
      initial={
        animated
          ? { x: path.points[0]!.x, y: path.points[0]!.y, opacity: 1 }
          : { x: last.x, y: last.y, opacity: endOpacity }
      }
      animate={
        animated
          ? { x: path.points.map((p) => p.x), y: path.points.map((p) => p.y), opacity }
          : { x: last.x, y: last.y, opacity: endOpacity }
      }
      transition={
        animated
          ? {
              duration: total,
              times: path.times.map((t) => (t * stepSeconds) / total),
              ease: 'linear',
            }
          : { duration: 0 }
      }
      pointerEvents="none"
    >
      <circle r={30} fill={colors.attack} fillOpacity={0.25} className="attacker-halo" />
      <circle r={15} fill={colors.attack} stroke={colors.text} strokeWidth={3} />
    </m.g>
  );
}

export function SubstationMap({
  data,
  results,
  onAssetTap,
  onAssetHover,
  stepSeconds = STEP_SECONDS,
  showAttacker = false,
}: SubstationMapProps) {
  const layout = useMemo(() => computeMapLayout(data), [data]);
  // A mouse click adds nothing: the hover card already shows the asset. Taps still open the card.
  const lastPointer = useRef<string>('');
  const resultById = new Map(results?.map((result) => [result.routeId, result]));

  // When each reached asset turns red: the earliest step at which any route reaches it.
  const arrival = new Map<string, number>();
  for (const result of results ?? []) {
    result.reachedAssetIds.forEach((id, step) => {
      const time = (step + 1) * stepSeconds;
      arrival.set(id, Math.min(arrival.get(id) ?? Infinity, time));
    });
  }

  return (
    <svg
      viewBox={`0 0 ${layout.width + RAIL} ${layout.height}`}
      className="h-full w-full"
      role="img"
      aria-label={es.map.ariaLabel}
    >
      <defs>
        {(['idle', 'attack', 'dim'] as const).map((state) => (
          <marker
            key={state}
            id={`arrow-${state}`}
            viewBox="0 0 10 10"
            refX={9}
            refY={5}
            markerWidth={4}
            markerHeight={4}
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={markerColor[state]} />
          </marker>
        ))}
      </defs>

      {layout.bands.map((band, i) => (
        <g key={band.level}>
          <rect
            x={0}
            y={band.top}
            width={layout.width + RAIL}
            height={g.bandHeight}
            fill={i % 2 === 0 ? colors.navy900 : colors.navy950}
            fillOpacity={0.85}
          />
          {/* Zone boundary between Purdue levels */}
          {i > 0 && (
            <line
              x1={0}
              x2={layout.width + RAIL}
              y1={band.top}
              y2={band.top}
              stroke={colors.navy700}
              strokeWidth={2}
              strokeDasharray="2 6"
            />
          )}
          <text
            x={16}
            y={band.top + g.bandHeight / 2 + 20}
            fill={colors.cyan}
            fillOpacity={0.9}
            fontSize={64}
            className="font-display"
          >
            {band.level}
          </text>
          <text
            x={64}
            y={band.top + g.bandHeight / 2 - 4}
            fill={colors.textMuted}
            fontSize={g.labelFontSize}
          >
            <tspan x={64}>{es.levelLabel(band.level)}</tspan>
            <tspan x={64} dy={g.labelFontSize * 1.2} fill={colors.text}>
              {es.levels[band.level]}
            </tspan>
          </text>
        </g>
      ))}
      <line
        x1={RAIL - 8}
        x2={RAIL - 8}
        y1={0}
        y2={layout.height}
        stroke={colors.navy700}
        strokeWidth={2}
      />

      <g transform={`translate(${RAIL} 0)`}>
        {layout.routes.map((routeLayout) => {
          const result = resultById.get(routeLayout.routeId);
          return routeLayout.segments.map((segment) => (
            <SegmentView
              key={`${routeLayout.routeId}-${segment.index}`}
              segment={segment}
              state={segmentState(segment, result, results !== undefined)}
              stepSeconds={stepSeconds}
            />
          ));
        })}

        {layout.routes.map((routeLayout) => {
          const route = data.routes.find((item) => item.id === routeLayout.routeId)!;
          const { entry } = routeLayout;
          // Entry points are where the attacker comes in: drawn in the attack color, unless the
          // map shows results and this route was not attacked.
          const stroke =
            results !== undefined && !resultById.has(route.id) ? colors.dim : colors.attack;
          const top = entry.y - entry.height / 2;
          return (
            <g key={route.id}>
              <rect
                x={entry.x - entry.width / 2}
                y={top}
                width={entry.width}
                height={entry.height}
                rx={4}
                fill={colors.navy950}
                stroke={stroke}
                strokeWidth={2}
                strokeDasharray="8 4"
              />
              <text textAnchor="middle" fontSize={g.labelFontSize}>
                <tspan
                  x={entry.x}
                  y={top + 9 + ENTRY_LINE_HEIGHT * 0.8}
                  fill={stroke}
                  fontWeight={700}
                >
                  {route.name}
                </tspan>
                {entry.lines.map((line, i) => (
                  <tspan
                    key={i}
                    x={entry.x}
                    y={top + 9 + ENTRY_LINE_HEIGHT * (i + 1.8)}
                    fill={stroke === colors.dim ? colors.dim : colors.text}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}

        {data.assets.map((asset) => {
          const box = layout.assets[asset.id]!;
          const reachedAt = arrival.get(asset.id);
          const dimmed = results !== undefined && reachedAt === undefined;
          const lines = wrapText(asset.name, 18);
          const x = box.x - g.cardWidth / 2;
          const y = box.y - g.cardHeight / 2;
          const interactive = onAssetTap !== undefined;
          return (
            <g
              key={asset.id}
              opacity={dimmed ? 0.4 : 1}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={interactive ? asset.name : undefined}
              onPointerDown={(event) => {
                lastPointer.current = event.pointerType;
              }}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') {
                  onAssetHover?.(asset.id, event.currentTarget.getBoundingClientRect());
                }
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') onAssetHover?.(null);
              }}
              onClick={
                interactive
                  ? () => {
                      if (lastPointer.current !== 'mouse' || !onAssetHover) onAssetTap(asset.id);
                    }
                  : undefined
              }
              onKeyDown={
                interactive
                  ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') onAssetTap(asset.id);
                    }
                  : undefined
              }
              style={interactive ? { cursor: 'pointer' } : undefined}
            >
              <rect
                x={x}
                y={y}
                width={g.cardWidth}
                height={g.cardHeight}
                rx={6}
                fill={colors.navy800}
                stroke={dimmed ? colors.dim : colors.cyan}
                strokeWidth={2.5}
              />
              {reachedAt !== undefined && (
                <rect
                  x={x}
                  y={y}
                  width={g.cardWidth}
                  height={g.cardHeight}
                  rx={6}
                  fill={colors.attack}
                  fillOpacity={0.35}
                  stroke={colors.attack}
                  strokeWidth={4}
                  className="pop-in"
                  style={{ animationDelay: `${reachedAt}s` }}
                />
              )}
              <text textAnchor="middle" fontSize={g.fontSize} fontWeight={700} fill={colors.text}>
                {lines.map((line, i) => (
                  <tspan
                    key={i}
                    x={box.x}
                    y={box.y + g.fontSize * 0.35 + (i - (lines.length - 1) / 2) * g.fontSize * 1.1}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}

        {showAttacker &&
          results?.map((result) => (
            <AttackerToken
              key={result.routeId}
              stepSeconds={stepSeconds}
              path={attackPath(layout, result.routeId, result.reachedAssetIds, result.blockedAt)}
              blocked={result.blockedAt !== null}
            />
          ))}
      </g>
    </svg>
  );
}
