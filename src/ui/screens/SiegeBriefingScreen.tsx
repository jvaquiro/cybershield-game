import { useState } from 'react';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { RoleIcon } from '../components/RoleIcon';

type Role = 'defender' | 'attacker';

interface SiegeBriefingScreenProps {
  onStart: () => void;
  onExit: () => void;
}

/** Each player has half of the screen; the match starts when both are ready. */
export function SiegeBriefingScreen({ onStart, onExit }: SiegeBriefingScreenProps) {
  const t = es.siege;
  const [ready, setReady] = useState<Record<Role, boolean>>({ defender: false, attacker: false });

  const confirm = (role: Role) => {
    const next = { ...ready, [role]: true };
    setReady(next);
    if (next.defender && next.attacker) onStart();
  };

  const side = (role: Role) => (
    <section
      className={`flex flex-col justify-between min-h-0 gap-3 px-10 pt-5 pb-16 ${
        role === 'defender' ? 'bg-navy-800' : 'bg-navy-950'
      }`}
    >
      <div className="flex items-center gap-5">
        <RoleIcon role={role} className="h-18" />
        <h2
          className={`text-6xl leading-none ${role === 'defender' ? 'text-blocked' : 'text-attack'}`}
        >
          {es.roles[role]}
        </h2>
      </div>
      <div className="flex max-w-xl flex-col gap-3 text-2xl leading-snug">
        {t.rules[role].map((rule) => (
          <p key={rule}>{rule}</p>
        ))}
      </div>
      <Button
        onClick={() => confirm(role)}
        disabled={ready[role]}
        className="min-h-16 w-full text-3xl"
      >
        {ready[role] ? t.waiting : t.ready}
      </Button>
    </section>
  );

  return (
    <main className="flex h-dvh flex-col">
      <header className="flex items-center justify-between gap-6 bg-navy-900 px-10 py-4">
        <div>
          <h1 className="text-5xl leading-none">{t.briefingTitle}</h1>
          <p className="mt-2 text-2xl text-text-muted">{t.goal}</p>
        </div>
        <Button variant="secondary" onClick={onExit}>
          {t.exit}
        </Button>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-2">
        {side('defender')}
        {side('attacker')}
      </div>
    </main>
  );
}
