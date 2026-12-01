import { useState, type FormEvent } from 'react';
import { es } from '../../i18n/es';
import { NAME_MAX_LENGTH, normalizeName } from '../logic/ranking';
import { Button } from './Button';

/** Winner's name for the ranking. */
export function NameForm({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  const valid = normalizeName(name) !== '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) onSave(name);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor="defender-name" className="text-xl text-text-muted">
        {es.siege.nameLabel}
      </label>
      <div className="flex gap-3">
        <input
          id="defender-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={NAME_MAX_LENGTH}
          placeholder={es.siege.namePlaceholder}
          autoComplete="off"
          enterKeyHint="done"
          className="min-h-14 min-w-0 flex-1 rounded-md border-2 border-navy-700 bg-navy-950 px-4 text-2xl text-text placeholder:text-dim focus:border-cyan-accent focus:outline-none"
        />
        <Button type="submit" disabled={!valid}>
          {es.siege.save}
        </Button>
      </div>
    </form>
  );
}
