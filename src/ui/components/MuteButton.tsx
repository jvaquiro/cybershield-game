import { es } from '../../i18n/es';
import { saveMuted } from '../logic/sound';
import { Button } from './Button';

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-7"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      <path d="M 4 9 H 8 L 13 5 V 19 L 8 15 H 4 Z" strokeWidth={2} strokeLinejoin="round" />
      <path
        d={muted ? 'M 16 9 L 22 15 M 22 9 L 16 15' : 'M 16 9 Q 19 12 16 15 M 19 6 Q 24 12 19 18'}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </svg>
  );
}

interface MuteButtonProps {
  muted: boolean;
  onChange: (muted: boolean) => void;
}

/** Sound on/off, remembered on this device. */
export function MuteButton({ muted, onChange }: MuteButtonProps) {
  return (
    <Button
      variant="secondary"
      onClick={() => {
        saveMuted(!muted);
        onChange(!muted);
      }}
      aria-label={muted ? es.siege.unmute : es.siege.mute}
      className="px-4!"
    >
      <SoundIcon muted={muted} />
    </Button>
  );
}
