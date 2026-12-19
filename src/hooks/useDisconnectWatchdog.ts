import { useEffect, useRef } from 'react';

export const DISCONNECT_WATCHDOG_GRACE_MS = 15_000;

interface PlayerPresence {
  online?: boolean;
}

interface UseDisconnectWatchdogOptions {
  /** Only the Host should enable the watchdog during the guarded phase. */
  enabled: boolean;
  /** Nickname of the Seat currently blocking progress. */
  subject: string | null | undefined;
  /** Room players map from roomData.players. */
  players: Record<string, PlayerPresence> | undefined;
  /** Called once when the Seat has left (immediately) or remained offline past graceMs. */
  onTrigger: () => void;
  /** Grace window in ms for offline Seats before advancing (default 15s, per ADR-0001). */
  graceMs?: number;
}

/**
 * Host-authoritative Disconnect Watchdog (see docs/adr/0001-host-authoritative-disconnect-watchdog.md).
 * - Seat still online -> does nothing.
 * - Seat removed from room -> triggers immediately on next tick.
 * - Seat offline (online === false) -> waits graceMs; cancels if Seat reconnects in time.
 */
export function useDisconnectWatchdog({
  enabled,
  subject,
  players,
  onTrigger,
  graceMs = DISCONNECT_WATCHDOG_GRACE_MS,
}: UseDisconnectWatchdogOptions): void {
  const onTriggerRef = useRef(onTrigger);
  useEffect(() => {
    onTriggerRef.current = onTrigger;
  }, [onTrigger]);

  const seatExists = Boolean(subject && players && Object.prototype.hasOwnProperty.call(players, subject));
  const seatOnline = seatExists && subject ? players?.[subject]?.online !== false : false;

  useEffect(() => {
    if (!enabled || !subject) return;
    if (seatOnline) return;

    const delay = seatExists ? graceMs : 0;
    const timer = window.setTimeout(() => {
      onTriggerRef.current();
    }, delay);

    return () => window.clearTimeout(timer);
  }, [enabled, subject, seatExists, seatOnline, graceMs]);
}
