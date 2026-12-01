import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const variants: Record<Variant, string> = {
  primary:
    'bg-city-light text-navy-950 active:brightness-90 disabled:bg-navy-700 disabled:text-text-muted',
  secondary: 'bg-navy-800 text-text active:bg-navy-700 disabled:text-dim',
};

/** Touch-first button: at least 48 px tall, no hover-only feedback. */
export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`font-display min-h-14 rounded-xs px-7 text-2xl transition active:translate-y-px disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
