import type { Intrusion } from '../../engine/siege';
import { es } from '../../i18n/es';
import type { Point } from '../logic/mapLayout';
import { LINGER_MS } from '../logic/siege';
import { colors } from '../theme';

/** Everything here follows match time, so slow motion slows the effects down too. */

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const progress = (age: number, duration: number) => Math.min(Math.max(age / duration, 0), 1);

const SPARKS = 12;

/** Shockwave and sparks; bigger and golden on a perfect block. */
function BlockBurst({ age, perfect }: { age: number; perfect: boolean }) {
  const t = progress(age, perfect ? 900 : 650);
  const reach = easeOut(t) * (perfect ? 130 : 80);
  const color = perfect ? colors.cityLight : colors.blocked;
  return (
    <g opacity={1 - t}>
      <circle r={20 + reach} fill="none" stroke={color} strokeWidth={10 * (1 - t) + 1} />
      {perfect && (
        <circle
          r={20 + reach * 0.6}
          fill={color}
          fillOpacity={0.25}
          stroke={colors.text}
          strokeWidth={3}
        />
      )}
      {Array.from({ length: SPARKS }, (_, i) => {
        const angle = (i / SPARKS) * Math.PI * 2 + 0.3;
        const far = reach * (i % 2 ? 1.15 : 0.8) + 12;
        return (
          <line
            key={i}
            x1={Math.cos(angle) * (far - 12)}
            y1={Math.sin(angle) * (far - 12)}
            x2={Math.cos(angle) * far}
            y2={Math.sin(angle) * far}
            stroke={i % 3 ? color : colors.attack}
            strokeWidth={5}
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

/** The feint breaks into pixels that drift apart. */
function Pixels({ age, seed }: { age: number; seed: number }) {
  const t = progress(age, 900);
  return (
    <g opacity={1 - t} fill={colors.attack}>
      {Array.from({ length: 16 }, (_, i) => {
        const col = (i % 4) - 1.5;
        const row = Math.floor(i / 4) - 1.5;
        const drift = ((i * 7 + seed * 3) % 5) - 2;
        const spread = 8 + easeOut(t) * 22;
        return (
          <rect
            key={i}
            x={col * spread + drift * t * 14 - 4}
            y={row * spread - t * 24 + drift * 3 * t - 4}
            width={8 * (1 - t * 0.6)}
            height={8 * (1 - t * 0.6)}
          />
        );
      })}
    </g>
  );
}

/** Lightning from the process level down to the city, and a red shockwave. */
function BreachBurst({ age, at, floor }: { age: number; at: Point; floor: number }) {
  const t = progress(age, 900);
  const reach = easeOut(t);
  const drop = floor - at.y + 130;
  const bolt = Array.from({ length: 7 }, (_, i) => {
    const side = i === 0 || i === 6 ? 0 : i % 2 ? 22 : -22;
    return `${side},${(drop * i) / 6}`;
  }).join(' ');
  const boltOpacity = 1 - progress(age, 600);
  return (
    <g>
      <circle
        r={30 + reach * 220}
        fill="none"
        stroke={colors.attack}
        strokeWidth={14 * (1 - t) + 1}
        opacity={1 - t}
      />
      <g opacity={boltOpacity} fill="none" strokeLinejoin="round">
        <polyline points={bolt} stroke={colors.cityLight} strokeWidth={14} strokeOpacity={0.5} />
        <polyline points={bolt} stroke={colors.text} strokeWidth={5} />
      </g>
    </g>
  );
}

function Label({ text, color, age }: { text: string; color: string; age: number }) {
  const width = text.length * 14 + 28;
  const grow = 0.6 + 0.4 * easeOut(progress(age, 200));
  return (
    <g transform={`translate(0 -42) scale(${grow})`}>
      <rect
        x={-width / 2}
        y={-20}
        width={width}
        height={40}
        rx={6}
        fill={colors.navy950}
        stroke={color}
        strokeWidth={3}
      />
      <text y={9} textAnchor="middle" fontSize={26} fontWeight={700} fill={color}>
        {text}
      </text>
    </g>
  );
}

interface EndEffectProps {
  intrusion: Intrusion;
  at: Point;
  /** Match time since it ended. */
  age: number;
  /** Bottom of the map, where the city starts. */
  floor: number;
}

/** How an intrusion ends: blocked, vanished or breached. */
export function EndEffect({ intrusion, at, age, floor }: EndEffectProps) {
  const t = es.siege.ends;
  const { status, perfect, refund } = intrusion;
  if (status === 'moving') return null;
  const fadeOut = 1 - progress(age - (LINGER_MS - 250), 250);
  const color = {
    blocked: perfect ? colors.cityLight : colors.blocked,
    faded: colors.textMuted,
    breached: colors.attack,
  }[status];
  return (
    <g transform={`translate(${at.x} ${at.y})`} opacity={fadeOut}>
      {status === 'blocked' && <BlockBurst age={age} perfect={perfect} />}
      {status === 'faded' && <Pixels age={age} seed={intrusion.id} />}
      {status === 'breached' && <BreachBurst age={age} at={at} floor={floor} />}
      <Label text={perfect ? t.perfect : t[status]} color={color} age={age} />
      {refund > 0 && (
        <text
          x={58}
          y={14 - easeOut(progress(age, LINGER_MS)) * 34}
          fontSize={34}
          fontWeight={700}
          fill={color}
          stroke={colors.navy950}
          strokeWidth={6}
          paintOrder="stroke"
        >
          {es.siege.refund(refund / 1000)}
        </text>
      )}
    </g>
  );
}
