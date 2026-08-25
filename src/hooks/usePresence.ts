import { useEffect, useRef, useState } from 'react';
import { ref, onValue, onDisconnect, update, set, serverTimestamp, remove, get, runTransaction, OnDisconnect } from 'firebase/database';
import { db } from '@/firebase';

const GRACE_PERIOD_MS = 600000;
const GRACE_PERIOD_PLAYING_MS = 900000;
// How often host-takeover attempts rotate to the next online player and how
// often non-designated clients re-check that the attempt actually happened.
const HOST_TAKEOVER_RECHECK_MS = 20000;

export function useHostPromotedToast(): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const handler = () => { setShow(true); setTimeout(() => setShow(false), 4000); };
    window.addEventListener('partyhub:hostPromoted', handler);
    return () => window.removeEventListener('partyhub:hostPromoted', handler);
  }, []);
  return show;
}

export function usePresence(roomId: string, nickname: string, isHost: boolean): void {
  const visibilityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasOfflineDueToVisibilityRef = useRef(false);
  const kickedRef = useRef(false);
  const onDisconnectRefs = useRef<OnDisconnect[]>([]);
  const cleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasBeenOnlineRef = useRef(false);

  useEffect(() => {
    if (!roomId || !nickname) return;

    kickedRef.current = false;
    hasBeenOnlineRef.current = false;

    const connectedRef = ref(db, '.info/connected');
    const playerRef = ref(db, `rooms/${roomId}/players/${nickname}`);
    const playerPresenceRef = ref(db, `rooms/${roomId}/players/${nickname}/online`);
    const playerLastSeenRef = ref(db, `rooms/${roomId}/players/${nickname}/lastSeen`);
    const hostDisconnectedRef = ref(db, `rooms/${roomId}/hostDisconnectedAt`);

    // Watch own player node — if deleted (kicked), stop all writes
    const unsubPlayer = onValue(playerRef, (snap) => {
      if (snap.exists()) {
        hasBeenOnlineRef.current = true;
      } else if (hasBeenOnlineRef.current) {
        kickedRef.current = true;
        onDisconnectRefs.current.forEach(od => {
          try { od.cancel(); } catch { /* ignore */ }
        });
        onDisconnectRefs.current = [];
      }
    });

    const unsubConnected = onValue(connectedRef, async (snap) => {
      if (!snap.val() || kickedRef.current) return;

      // Presence may only UPDATE an existing seat — join/create owns seat
      // creation. An unconditional write here resurrected seats that cleanup
      // or a kick had removed, bringing ghost players back to life.
      try {
        const seatSnap = await get(playerRef);
        if (kickedRef.current || !seatSnap.exists()) return;
      } catch {
        return;
      }

      // Cancel any previously registered onDisconnect handlers before re-registering
      onDisconnectRefs.current.forEach(od => { try { od.cancel(); } catch { /* ignore */ } });
      onDisconnectRefs.current = [];

      update(playerRef, {
        online: true,
        lastSeen: serverTimestamp()
      });

      const odPlayer = onDisconnect(playerPresenceRef);
      odPlayer.set(false);
      onDisconnectRefs.current.push(odPlayer);

      const odLastSeen = onDisconnect(playerLastSeenRef);
      odLastSeen.set(serverTimestamp());
      onDisconnectRefs.current.push(odLastSeen);

      if (isHost) {
        const odHost = onDisconnect(hostDisconnectedRef);
        odHost.set(serverTimestamp());
        onDisconnectRefs.current.push(odHost);

        update(ref(db, `rooms/${roomId}`), { hostDisconnectedAt: null });
      }
    });

    const handleBackground = () => {
      if (kickedRef.current) return;
      if (visibilityTimerRef.current) {
        clearTimeout(visibilityTimerRef.current);
      }
      visibilityTimerRef.current = setTimeout(async () => {
        if (kickedRef.current) return;
        wasOfflineDueToVisibilityRef.current = true;
        // Same no-resurrection rule as the connect handler: never write to a
        // seat that no longer exists.
        try {
          const seatSnap = await get(playerRef);
          if (kickedRef.current || !seatSnap.exists()) return;
        } catch {
          return;
        }
        update(playerRef, {
          online: false,
          lastSeen: Date.now()
        });
        if (isHost) {
          set(hostDisconnectedRef, Date.now());
        }
      }, 5000);
    };

    const handleForeground = () => {
      if (kickedRef.current) return;
      if (visibilityTimerRef.current) {
        clearTimeout(visibilityTimerRef.current);
        visibilityTimerRef.current = null;
      }
      if (wasOfflineDueToVisibilityRef.current) {
        wasOfflineDueToVisibilityRef.current = false;
        (async () => {
          try {
            const seatSnap = await get(playerRef);
            if (kickedRef.current || !seatSnap.exists()) return;
          } catch {
            return;
          }
          update(playerRef, {
            online: true,
            lastSeen: serverTimestamp()
          });
          if (isHost) {
            set(hostDisconnectedRef, null);
          }
        })();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBackground();
      } else if (document.visibilityState === 'visible') {
        handleForeground();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleBackground);

    return () => {
      unsubPlayer();
      unsubConnected();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleBackground);
      if (visibilityTimerRef.current) {
        clearTimeout(visibilityTimerRef.current);
        visibilityTimerRef.current = null;
      }
      onDisconnectRefs.current.forEach(od => {
        try { od.cancel(); } catch { /* ignore */ }
      });
      onDisconnectRefs.current = [];
    };
  }, [roomId, nickname, isHost]);

  // Watch for host disconnection (non-host players) — attempt host transfer or delete room
  useEffect(() => {
    if (!roomId || !nickname || isHost) return;

    const hostDisconnectedRef = ref(db, `rooms/${roomId}/hostDisconnectedAt`);

    const unsubHost = onValue(hostDisconnectedRef, (snap) => {
      const disconnectedAt = snap.val();

      if (cleanupTimerRef.current) {
        clearTimeout(cleanupTimerRef.current);
        cleanupTimerRef.current = null;
      }

      if (!disconnectedAt) return;

      const hostDisconnectedTime = typeof disconnectedAt === 'number' ? disconnectedAt : Date.now();
      const elapsed = Date.now() - hostDisconnectedTime;
      const remaining = GRACE_PERIOD_MS - elapsed;

      const GM_GAMES = ['werewolf', 'werewolf_physical', 'twentyquestions'];

      const handleHostGone = async () => {
        // Every online client runs this at grace expiry; the transaction
        // claim below decides the single promoter.
        const playersSnap = await get(ref(db, `rooms/${roomId}/players`));
        if (!playersSnap.exists()) {
          remove(ref(db, `rooms/${roomId}`));
          return;
        }

        const players = playersSnap.val();
        const onlinePlayers = Object.entries(players)
          .filter(([, p]: [string, Record<string, unknown>]) => p.online === true)
          .sort(([a], [b]) => a.localeCompare(b));

        if (onlinePlayers.length === 0) {
          remove(ref(db, `rooms/${roomId}`));
          return;
        }

        // Re-check hostDisconnectedAt fresh — this run may be a scheduled
        // retry long after the snapshot that scheduled it.
        const hostStillGone = await get(ref(db, `rooms/${roomId}/hostDisconnectedAt`));
        const stillGoneAt = hostStillGone.val();
        if (!stillGoneAt) return;

        // Claim the takeover with an exact-value CAS so exactly one client
        // promotes, regardless of clock skew or simultaneous retries — the
        // previous rotation index saturated after one grace period (every
        // client picked the last-alphabetical player forever) and skewed
        // clocks could elect two promoters at once. Losers re-check shortly;
        // a winner that dies before finishing leaves an expiring claim that
        // another client steals (see the string branch of the watcher).
        const claimValue = `claim:${nickname}:${Date.now() + HOST_TAKEOVER_RECHECK_MS}`;
        const claimResult = await runTransaction(hostStillGone.ref, (cur) =>
          cur === stillGoneAt ? claimValue : undefined
        );
        if (!claimResult.committed) {
          cleanupTimerRef.current = setTimeout(handleHostGone, HOST_TAKEOVER_RECHECK_MS);
          return;
        }

        const roomSnap = await get(ref(db, `rooms/${roomId}`));
        if (!roomSnap.exists()) return;
        const room = roomSnap.val();

        // Games with a GM/moderator role — never transfer host mid-game,
        // just clear the disconnect flag so the host can reconnect as GM.
        if (GM_GAMES.includes(room.currentGame) && room.status === 'playing') {
          await update(ref(db, `rooms/${roomId}`), { hostDisconnectedAt: null });
          return;
        }

        const oldHost = room.host;
        // The live claimer promotes itself: it demonstrably has working JS,
        // which is exactly what a wedged candidate used to lack.
        const newHostName = nickname;

        // Perform atomic update for all changes to prevent race conditions or invalid states
        const updates: Record<string, unknown> = {};
        updates['host'] = newHostName;
        updates['hostDisconnectedAt'] = null; // also releases our own claim
        updates[`players/${newHostName}/isHost`] = true;
        if (oldHost && players[oldHost]) {
          updates[`players/${oldHost}/isHost`] = false;
        }

        try {
          await update(ref(db, `rooms/${roomId}`), updates);
          window.dispatchEvent(new CustomEvent('partyhub:hostPromoted'));
        } catch {
          // Promotion failed — release the claim so someone else can try.
          await set(hostDisconnectedRef, stillGoneAt).catch(() => {});
          cleanupTimerRef.current = setTimeout(handleHostGone, HOST_TAKEOVER_RECHECK_MS);
        }
      };

      // A string value is a takeover claim (`claim:<name>:<deadline>`): some
      // client won the CAS above and is mid-promotion. Wait out its deadline,
      // then re-check — a claimer that died before finishing gets stolen.
      // (Kept below handleHostGone's declaration: referencing it from up
      // there threw a TDZ ReferenceError and killed the watcher.)
      if (typeof disconnectedAt === 'string') {
        const sep = disconnectedAt.lastIndexOf(':');
        const holder = sep >= 0 ? disconnectedAt.slice(6, sep) : '';
        const deadline = Number(disconnectedAt.slice(sep + 1)) || 0;
        if (holder !== nickname && Date.now() < deadline) {
          cleanupTimerRef.current = setTimeout(handleHostGone, deadline - Date.now() + 1000);
        } else if (holder !== nickname) {
          cleanupTimerRef.current = setTimeout(handleHostGone, 1000);
        }
        return;
      }

      if (remaining <= 0) {
        handleHostGone();
      } else {
        cleanupTimerRef.current = setTimeout(handleHostGone, remaining);
      }
    });

    return () => {
      unsubHost();
      if (cleanupTimerRef.current) {
        clearTimeout(cleanupTimerRef.current);
      }
    };
  }, [roomId, nickname, isHost]);
}

export function usePlayerCleanup(roomId: string): void {
  const cleanupTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const isPlayingRef = useRef(false);

  useEffect(() => {
    if (!roomId) return;

    const unsubStatus = onValue(ref(db, `rooms/${roomId}/status`), (snap) => {
      isPlayingRef.current = snap.val() === 'playing';
    });

    const unsubPlayers = onValue(ref(db, `rooms/${roomId}/players`), (snap) => {
      if (!snap.exists()) {
        remove(ref(db, `rooms/${roomId}`));
        return;
      }

      const players = snap.val();
      const gracePeriod = isPlayingRef.current ? GRACE_PERIOD_PLAYING_MS : GRACE_PERIOD_MS;
      const now = Date.now();

      Object.entries(players).forEach(([name, data]: [string, Record<string, unknown>]) => {
        if (data.online === false && data.lastSeen) {
          const lastSeenTime = typeof data.lastSeen === 'number' ? data.lastSeen : Date.now();
          const elapsed = now - lastSeenTime;
          const remaining = gracePeriod - elapsed;

          if (!cleanupTimersRef.current[name]) {
            if (remaining <= 0) {
              remove(ref(db, `rooms/${roomId}/players/${name}`));
            } else {
              cleanupTimersRef.current[name] = setTimeout(() => {
                remove(ref(db, `rooms/${roomId}/players/${name}`));
                delete cleanupTimersRef.current[name];
              }, remaining);
            }
          }
        } else {
          if (cleanupTimersRef.current[name]) {
            clearTimeout(cleanupTimersRef.current[name]);
            delete cleanupTimersRef.current[name];
          }
        }
      });
    });

    return () => {
      unsubStatus();
      unsubPlayers();
      Object.values(cleanupTimersRef.current).forEach(clearTimeout);
      cleanupTimersRef.current = {};
    };
  }, [roomId]);
}
