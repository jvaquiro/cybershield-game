import { colors } from '../theme';

interface RoleIconProps {
  role: 'defender' | 'attacker';
  className?: string;
}

/** Shield for the defender, crosshair for the attacker. */
export function RoleIcon({ role, className = 'h-24' }: RoleIconProps) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      {role === 'defender' ? (
        <path
          d="M 60 12 L 100 26 V 58 C 100 84 82 100 60 110 C 38 100 20 84 20 58 V 26 Z"
          fill="none"
          stroke={colors.blocked}
          strokeWidth={8}
          strokeLinejoin="round"
        />
      ) : (
        <g fill="none" stroke={colors.attack} strokeWidth={8} strokeLinecap="round">
          <circle cx={60} cy={60} r={36} />
          <line x1={60} y1={8} x2={60} y2={34} />
          <line x1={60} y1={86} x2={60} y2={112} />
          <line x1={8} y1={60} x2={34} y2={60} />
          <line x1={86} y1={60} x2={112} y2={60} />
        </g>
      )}
    </svg>
  );
}
