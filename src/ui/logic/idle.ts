/** Kiosk mode: back to the start screen after this long without input. */
export const IDLE_TIMEOUT_MS = 30_000;
/** A countdown warning is shown during the last part of the timeout. */
export const IDLE_WARNING_MS = 10_000;

export interface IdleState {
  expired: boolean;
  /** Whole seconds left while the warning shows, otherwise null. */
  secondsLeft: number | null;
}

export function idleState(
  elapsedMs: number,
  timeoutMs = IDLE_TIMEOUT_MS,
  warningMs = IDLE_WARNING_MS,
): IdleState {
  if (elapsedMs >= timeoutMs) return { expired: true, secondsLeft: null };
  if (elapsedMs >= timeoutMs - warningMs) {
    return { expired: false, secondsLeft: Math.ceil((timeoutMs - elapsedMs) / 1000) };
  }
  return { expired: false, secondsLeft: null };
}

/** Kiosk mode is on unless the URL says ?kiosk=off (for development and demos). */
export function kioskEnabled(search: string): boolean {
  return new URLSearchParams(search).get('kiosk') !== 'off';
}
