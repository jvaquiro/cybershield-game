import { useState } from 'react';
import { es } from '../../i18n/es';
import { Button } from '../components/Button';
import { RoleIcon } from '../components/RoleIcon';

type Role = 'defender' | 'attacker';

interface SiegeBriefingScreenProps {
  onStart: () => void;
  onExit: () => void;
}

/** Rules for both sides; the match starts when both players are ready. */
export function SiegeBriefingScreen({ onStart, onExit }: SiegeBriefingScreenProps) {
  const t = es.siege;
  const [ready, setReady] = useState<Record<Role, boolean>>({ defender: false, attacker: false });

  const confirm = (role: Role) => {
    const next = { ...ready, [role]: true };
    setReady(next);
    if (next.defender && next.attacker) onStart();
  };

  const side = (role: Role) => {
    const defender = role === 'defender';
    return (
      <section
        className={`flex flex-col items-center justify-between gap-4 rounded-md border-2 bg-navy-900/90 px-6 py-5 ${
          defender ? 'border-blocked' : 'border-attack'
        }`}
      >
        <div className="flex items-center gap-4">
          <RoleIcon role={role} className="h-20" />
          <h2 className={`text-5xl ${defender ? 'text-blocked' : 'text-attack'}`}>
            {es.roles[role]}
          </h2>
        </div>
        <ul className="flex flex-col gap-4 text-2xl leading-snug">
          {t.rules[role].map((rule) => (
            <li key={rule} className="flex gap-3">
              <span aria-hidden="true" className={defender ? 'text-blocked' : 'text-attack'}>
                ▸
              </span>
              {rule}
            </li>
          ))}
        </ul>
        <Button
          onClick={() => confirm(role)}
          disabled={ready[role]}
          className="min-h-16 w-full text-3xl"
        >
          {ready[role] ? t.waiting : t.ready}
        </Button>
      </section>
    );
  };

  return (
    <main className="flex h-dvh flex-col gap-4 px-6 pt-4 pb-4">
      <header className="flex items-center justify-between gap-6">
        <div>
          <h1 className="text-5xl leading-none text-cyan-accent">{t.briefingTitle}</h1>
          <p className="mt-2 text-2xl text-text-muted">{t.goal}</p>
        </div>
        <Button variant="secondary" onClick={onExit}>
          {t.exit}
        </Button>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-5 pb-12">
        {side('defender')}
        {side('attacker')}
      </div>
    </main>
  );
}
