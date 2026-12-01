import { memo } from 'react';
import { es } from '../../i18n/es';
import { colors } from '../theme';

interface CitySceneProps {
  /** Percentage of the city that keeps power (0–100). */
  onPercent: number;
  /** Text in the sky; the lit percentage by default. */
  caption?: string;
}

type Kind = 'tower' | 'house' | 'hospital' | 'factory' | 'stadium';

const WIDTH = 1000;
const HEIGHT = 190;
const GROUND = 164;

// Fixed city, purely decorative. Ordered from the substation outwards: power goes off and comes
// back as a wave in this order.
const PLAN: [Kind, number, number][] = [
  ['house', 36, 34],
  ['house', 34, 30],
  ['tower', 34, 74],
  ['factory', 66, 52],
  ['house', 36, 32],
  ['tower', 32, 92],
  ['tower', 38, 66],
  ['hospital', 62, 70],
  ['house', 34, 30],
  ['tower', 34, 108],
  ['tower', 40, 82],
  ['tower', 32, 118],
  ['tower', 36, 70],
  ['stadium', 92, 44],
  ['house', 36, 34],
  ['tower', 34, 88],
  ['tower', 36, 62],
  ['house', 38, 34],
  ['tower', 32, 56],
];
const FIRST_X = 88;
const GAP = 6;

interface Lot {
  kind: Kind;
  x: number;
  width: number;
  height: number;
}

const LOTS: Lot[] = PLAN.map(([kind, width, height], i) => ({
  kind,
  width,
  height,
  x: FIRST_X + PLAN.slice(0, i).reduce((sum, [, w]) => sum + w + GAP, 0),
}));

const STARS: [number, number][] = [
  [40, 20],
  [120, 48],
  [190, 14],
  [265, 40],
  [330, 60],
  [415, 12],
  [640, 18],
  [700, 44],
  [770, 12],
  [820, 58],
  [905, 24],
  [960, 50],
];

function Windows({ lot, index }: { lot: Lot; index: number }) {
  const { x, width, height } = lot;
  const top = GROUND - height;
  const columns = Math.max(2, Math.floor(width / 13));
  const step = width / columns;
  const windows = [];
  let row = 0;
  for (let y = top + 8; y < GROUND - 10; y += 13, row++) {
    for (let col = 0; col < columns; col++) {
      // A few windows stay dark even with power, so the city looks lived in.
      const empty = (row * 7 + col * 3 + index) % 6 === 0;
      windows.push(
        <rect
          key={`${row}-${col}`}
          x={x + col * step + step / 2 - 3}
          y={y}
          width={6}
          height={7}
          className={empty ? undefined : 'city-light'}
          fill={colors.cityOff}
        />,
      );
    }
  }
  return <>{windows}</>;
}

function Shape({ lot, index }: { lot: Lot; index: number }) {
  const { kind, x, width, height } = lot;
  const top = GROUND - height;
  const box = (
    <rect x={x} y={top} width={width} height={height} className="city-wall" strokeWidth={1} />
  );
  switch (kind) {
    case 'tower':
      return (
        <>
          <line
            x1={x + width / 2}
            x2={x + width / 2}
            y1={top - 9}
            y2={top}
            stroke={colors.dim}
            strokeWidth={2}
          />
          {box}
          <Windows lot={lot} index={index} />
        </>
      );
    case 'house':
      return (
        <>
          <path
            d={`M ${x - 3} ${top} L ${x + width / 2} ${top - 16} L ${x + width + 3} ${top} Z`}
            className="city-wall"
          />
          {box}
          <Windows lot={lot} index={index} />
        </>
      );
    case 'hospital':
      return (
        <>
          {box}
          <Windows lot={{ ...lot, height: height - 24 }} index={index} />
          {/* Its own generator: the cross never goes off. */}
          <path
            d={`M ${x + width / 2 - 4} ${top + 4} h 8 v 5 h 5 v 8 h -5 v 5 h -8 v -5 h -5 v -8 h 5 Z`}
            fill={colors.attack}
          />
        </>
      );
    case 'factory':
      return (
        <>
          <rect
            x={x + 8}
            y={top - 30}
            width={10}
            height={30}
            className="city-wall"
            strokeWidth={1}
          />
          <rect
            x={x + 26}
            y={top - 20}
            width={10}
            height={20}
            className="city-wall"
            strokeWidth={1}
          />
          <circle cx={x + 13} cy={top - 38} r={6} className="city-smoke" fill={colors.dim} />
          <circle cx={x + 31} cy={top - 27} r={5} className="city-smoke" fill={colors.dim} />
          {box}
          <Windows lot={lot} index={index} />
        </>
      );
    case 'stadium':
      return (
        <>
          <path
            d={`M ${x} ${GROUND} L ${x + 6} ${top + 10} Q ${x + width / 2} ${top - 6} ${x + width - 6} ${top + 10} L ${x + width} ${GROUND} Z`}
            className="city-wall"
            strokeWidth={1}
          />
          {[0.15, 0.85].map((t) => (
            <g key={t}>
              <line
                x1={x + width * t}
                x2={x + width * t}
                y1={top - 26}
                y2={top + 10}
                stroke={colors.dim}
                strokeWidth={2}
              />
              <rect
                x={x + width * t - 9}
                y={top - 32}
                width={18}
                height={8}
                className="city-light"
                fill={colors.cityOff}
              />
            </g>
          ))}
          <rect
            x={x + 14}
            y={GROUND - 22}
            width={width - 28}
            height={9}
            className="city-light"
            fill={colors.cityOff}
          />
        </>
      );
  }
}

const Building = memo(function Building({
  lot,
  index,
  on,
}: {
  lot: Lot;
  index: number;
  on: boolean;
}) {
  return (
    <g className={on ? 'city-lot city-on' : 'city-lot'} style={{ ['--i' as string]: index }}>
      <ellipse
        cx={lot.x + lot.width / 2}
        cy={GROUND}
        rx={lot.width * 0.9}
        ry={lot.height * 0.55}
        className="city-glow"
        fill={colors.cityLight}
      />
      <Shape lot={lot} index={index} />
      {/* Street lamp */}
      <line
        x1={lot.x + lot.width + GAP / 2}
        x2={lot.x + lot.width + GAP / 2}
        y1={GROUND - 12}
        y2={GROUND}
        stroke={colors.dim}
        strokeWidth={1.5}
      />
      <circle
        cx={lot.x + lot.width + GAP / 2}
        cy={GROUND - 13}
        r={2.5}
        className="city-light"
        fill={colors.cityOff}
      />
    </g>
  );
});

/** Substation and line that feed the city, at the left edge. */
function Pylon() {
  return (
    <g stroke={colors.cyan} strokeWidth={2} fill="none" strokeLinecap="round">
      <path
        d={`M 22 ${GROUND} L 38 62 L 54 ${GROUND} M 29 120 L 47 120 M 18 76 H 58 M 22 92 H 54`}
      />
      <path d={`M 58 76 Q 120 108 ${FIRST_X + 70} ${GROUND - 34}`} strokeOpacity={0.6} />
      <path d={`M 18 76 Q 8 84 0 86`} strokeOpacity={0.6} />
    </g>
  );
}

/** Cars keep moving: their headlights are the only light in a full blackout. */
const Traffic = memo(function Traffic() {
  return (
    <g>
      <rect x={0} y={GROUND} width={WIDTH} height={HEIGHT - GROUND} fill={colors.navy900} />
      <line
        x1={0}
        x2={WIDTH}
        y1={GROUND + 13}
        y2={GROUND + 13}
        stroke={colors.dim}
        strokeWidth={1.5}
        strokeDasharray="14 12"
      />
      {[0, 1, 2, 3, 4].map((i) => {
        const back = i % 2 === 1;
        return (
          <g
            key={i}
            className={back ? 'city-car city-car-back' : 'city-car'}
            style={{ animationDelay: `${-i * 3.1}s`, animationDuration: `${11 + i * 2}s` }}
          >
            <rect
              x={-12}
              y={back ? GROUND + 3 : GROUND + 16}
              width={24}
              height={7}
              rx={3}
              fill={colors.dim}
            />
            <circle
              cx={back ? -12 : 12}
              cy={back ? GROUND + 6 : GROUND + 19}
              r={3}
              fill={colors.text}
            />
          </g>
        );
      })}
    </g>
  );
});

/** The city fed by the substation. Buildings go off and come back one by one. */
export const CityScene = memo(function CityScene({ onPercent, caption }: CitySceneProps) {
  const lit = Math.round((onPercent / 100) * LOTS.length);
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-full w-full"
      preserveAspectRatio="xMidYMax meet"
      role="img"
      aria-label={es.result.cityAria(onPercent)}
    >
      <g className="city-stars" style={{ opacity: 1 - lit / LOTS.length }} fill={colors.text}>
        {STARS.map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r={1.8} />
        ))}
      </g>
      <Pylon />
      {LOTS.map((lot, i) => (
        <Building key={i} lot={lot} index={i} on={i < lit} />
      ))}
      <Traffic />
      <text
        x={WIDTH / 2}
        y={26}
        textAnchor="middle"
        fontSize={25}
        fontWeight={700}
        fill={onPercent > 0 ? colors.cityLight : colors.attack}
        stroke={colors.navy950}
        strokeWidth={5}
        paintOrder="stroke"
      >
        {caption ?? es.result.cityOn(onPercent)}
      </text>
    </svg>
  );
});
