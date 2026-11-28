import { useEffect, useRef, useState } from 'react';
import { idleState } from '../logic/idle';

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
const TICK_MS = 250;

/**
 * Calls onIdle after a period without input while `enabled`. Returns the seconds left while the
 * warning should show, or null. Any input restarts the count.
 */
export function useIdleTimer(enabled: boolean, onIdle: () => void): number | null {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastActivity = useRef(0);
  const onIdleRef = useRef(onIdle);
  useEffect(() => {
    onIdleRef.current = onIdle;
  }, [onIdle]);

  useEffect(() => {
    if (!enabled) return;
    lastActivity.current = Date.now();
    const onActivity = () => {
      lastActivity.current = Date.now();
      setSecondsLeft(null);
    };
    for (const name of ACTIVITY_EVENTS) {
      window.addEventListener(name, onActivity, { passive: true, capture: true });
    }
    const interval = window.setInterval(() => {
      const state = idleState(Date.now() - lastActivity.current);
      if (state.expired) {
        lastActivity.current = Date.now();
        setSecondsLeft(null);
        onIdleRef.current();
      } else {
        setSecondsLeft(state.secondsLeft);
      }
    }, TICK_MS);
    return () => {
      for (const name of ACTIVITY_EVENTS) {
        window.removeEventListener(name, onActivity, { capture: true });
      }
      window.clearInterval(interval);
      setSecondsLeft(null);
    };
  }, [enabled]);

  return secondsLeft;
}
