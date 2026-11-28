import { es } from '../../i18n/es';

/** Kiosk countdown. Any tap (caught by the idle timer) dismisses it. */
export function IdleWarning({ secondsLeft }: { secondsLeft: number }) {
  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-labelledby="idle-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-navy-950/90 text-center backdrop-blur-[2px]"
    >
      <h2 id="idle-title" className="text-7xl text-cyan-accent">
        {es.kiosk.title}
      </h2>
      <p className="font-display text-5xl">{es.kiosk.countdown(secondsLeft)}</p>
      <p className="text-3xl text-text-muted">{es.kiosk.tapToContinue}</p>
    </div>
  );
}
