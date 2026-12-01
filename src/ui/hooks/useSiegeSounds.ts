import { useEffect, useRef } from 'react';
import { SIEGE_CONFIG, type SiegeState } from '../../engine/siege';
import { siegeEvents } from '../logic/siege';
import { playSound } from '../logic/sound';

/** Plays the sound of everything that changed since the last render. */
export function useSiegeSounds(siege: SiegeState, muted: boolean) {
  const previous = useRef(siege);
  useEffect(() => {
    const events = siegeEvents(previous.current, siege, SIEGE_CONFIG);
    previous.current = siege;
    if (!muted) events.forEach(playSound);
  }, [siege, muted]);
}
