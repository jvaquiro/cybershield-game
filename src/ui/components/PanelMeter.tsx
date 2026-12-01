import { es } from '../../i18n/es';
import { colors, sceneColors } from '../theme';

const CENTER_X = 130;
const CENTER_Y = 138;
const RADIUS = 102;
const SWEEP = 100;
const DANGER = 35;

const angleOf = (value: number) => ((-SWEEP / 2 + (value / 100) * SWEEP - 90) * Math.PI) / 180;
const at = (value: number, radius: number) =>
  `${CENTER_X + Math.cos(angleOf(value)) * radius} ${CENTER_Y + Math.sin(angleOf(value)) * radius}`;

/** Moving-coil panel meter, like the ones on a substation switchboard. */
export function PanelMeter({ value }: { value: number }) {
  const shown = Math.min(Math.max(value, 0), 100);
  return (
    <svg
      viewBox="0 0 260 176"
      className="block w-full"
      role="meter"
      aria-label={es.siege.endurance}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(shown)}
    >
      <rect width={260} height={176} rx={6} fill={sceneColors.cautionInk} />
      <rect x={8} y={8} width={244} height={132} fill={sceneColors.vehicle} />
      <path
        d={`M ${at(0, RADIUS)} A ${RADIUS} ${RADIUS} 0 0 1 ${at(DANGER, RADIUS)}`}
        stroke={sceneColors.signal}
        strokeWidth={10}
        fill="none"
      />
      <path
        d={`M ${at(DANGER, RADIUS)} A ${RADIUS} ${RADIUS} 0 0 1 ${at(100, RADIUS)}`}
        stroke={sceneColors.cautionInk}
        strokeWidth={2.5}
        fill="none"
      />
      {Array.from({ length: 21 }, (_, i) => {
        const tick = i * 5;
        const major = tick % 25 === 0;
        return (
          <path
            key={tick}
            d={`M ${at(tick, RADIUS)} L ${at(tick, RADIUS + (major ? 14 : 8))}`}
            stroke={sceneColors.cautionInk}
            strokeWidth={major ? 3 : 1.5}
          />
        );
      })}
      <g
        style={{
          transform: `rotate(${-SWEEP / 2 + (shown / 100) * SWEEP}deg)`,
          transformOrigin: `${CENTER_X}px ${CENTER_Y}px`,
        }}
      >
        <path
          d={`M ${CENTER_X - 3} ${CENTER_Y} L ${CENTER_X} ${CENTER_Y - RADIUS - 6} L ${CENTER_X + 3} ${CENTER_Y} Z`}
          fill={sceneColors.signal}
        />
      </g>
      <rect x={8} y={128} width={244} height={40} fill={sceneColors.cautionInk} />
      <circle cx={CENTER_X} cy={128} r={11} fill={sceneColors.cautionInk} />
      <text x={130} y={158} textAnchor="middle" fontSize={20} fill={colors.text}>
        {es.siege.endurance}
      </text>
    </svg>
  );
}
