import { useEffect, useState } from 'react';
import { m } from 'motion/react';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { colors } from '../theme';

export type PassTarget = 'defender' | 'attacker' | 'both';

interface PassScreenProps {
  target: PassTarget;
  onReady: () => void;
  onExit: () => void;
}

/** The ready button waits this long, so a double tap on the previous screen cannot skip it. */
const READY_DELAY_MS = 1000;

const content: Record<
  PassTarget,
  { title: string; handTo?: string; avoid: string; ready: string; color: string }
> = {
  defender: {
    title: es.pass.defenderTitle,
    handTo: es.pass.handTo(es.roles.defender),
    avoid: es.pass.defenderAvoid,
    ready: es.pass.ready,
    color: colors.blocked,
  },
  attacker: {
    title: es.pass.attackerTitle,
    handTo: es.pass.handTo(es.roles.attacker),
    avoid: es.pass.attackerAvoid,
    ready: es.pass.ready,
    color: colors.attack,
  },
  both: {
    title: es.pass.revealTitle,
    avoid: es.pass.revealAvoid,
    ready: es.pass.launch,
    color: colors.cyan,
  },
};

/** Shield for the defender, crosshair for the attacker, both for the reveal. */
function RoleIcon({ target }: { target: PassTarget }) {
  const shield = (
    <path
      d="M 60 12 L 100 26 V 58 C 100 84 82 100 60 110 C 38 100 20 84 20 58 V 26 Z"
      fill="none"
      stroke={colors.blocked}
      strokeWidth={8}
      strokeLinejoin="round"
    />
  );
  const crosshair = (
    <g fill="none" stroke={colors.attack} strokeWidth={8} strokeLinecap="round">
      <circle cx={60} cy={60} r={36} />
      <line x1={60} y1={8} x2={60} y2={34} />
      <line x1={60} y1={86} x2={60} y2={112} />
      <line x1={8} y1={60} x2={34} y2={60} />
      <line x1={86} y1={60} x2={112} y2={60} />
    </g>
  );
  return (
    <svg
      viewBox={target === 'both' ? '0 0 260 120' : '0 0 120 120'}
      className="h-36"
      aria-hidden="true"
    >
      {target === 'attacker' ? crosshair : shield}
      {target === 'both' && <g transform="translate(140 0)">{crosshair}</g>}
    </svg>
  );
}

/** "Pass the device" screen between secret turns. */
export function PassScreen({ target, onReady, onExit }: PassScreenProps) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setEnabled(true), READY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const c = content[target];

  return (
    <main className="relative flex h-dvh flex-col items-center justify-center gap-6 px-12 text-center">
      <Button variant="secondary" onClick={onExit} className="absolute top-5 right-6 text-xl">
        {es.pass.exit}
      </Button>
      <m.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="flex flex-col items-center gap-5"
      >
        <RoleIcon target={target} />
        <h1 className="text-7xl leading-none" style={{ color: c.color }}>
          {c.title}
        </h1>
        {c.handTo && <p className="text-3xl text-text-muted">{c.handTo}</p>}
        <p className="font-display text-6xl leading-tight">{c.avoid}</p>
        <Button onClick={onReady} disabled={!enabled} className="mt-4 min-h-16 min-w-80 text-3xl">
          {c.ready}
        </Button>
      </m.div>
    </main>
  );
}
