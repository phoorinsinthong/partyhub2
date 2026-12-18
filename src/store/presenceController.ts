import type { RoomAdapter, OnDisconnectHandle } from './types';

export const GRACE_PERIOD_MS = 600000;
export const GRACE_PERIOD_PLAYING_MS = 900000;
export const HOST_TAKEOVER_RECHECK_MS = 20000;
export const VISIBILITY_OFFLINE_DELAY_MS = 5000;

const GM_GAMES = ['werewolf', 'werewolf_physical', 'twentyquestions'];

export interface VisibilitySource {
  subscribe(onStateChange: (hidden: boolean) => void): () => void;
}

export const browserVisibilitySource: VisibilitySource = {
  subscribe(onStateChange) {
    const onVisibility = () => onStateChange(document.visibilityState === 'hidden');
    const onPageHide = () => onStateChange(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  },
};

export interface PresenceControllerOptions {
  adapter: RoomAdapter;
  roomId: string;
  nickname: string;
  isHost: boolean;
  visibility?: VisibilitySource;
  onHostPromoted?: () => void;
}

export interface ControllerHandle {
  start(): void;
  stop(): void;
}

export function createPresenceController({
  adapter,
  roomId,
  nickname,
  isHost,
  visibility,
  onHostPromoted,
}: PresenceControllerOptions): ControllerHandle {
  let stopped = false;
  let kicked = false;
  let hasBeenOnline = false;
  let wasOfflineDueToVisibility = false;
  let visibilityTimer: ReturnType<typeof setTimeout> | null = null;
  let cleanupTimer: ReturnType<typeof setTimeout> | null = null;
  let onDisconnectHandles: OnDisconnectHandle[] = [];
  const unsubs: Array<() => void> = [];

  const playerPath = `rooms/${roomId}/players/${nickname}`;
  const playerOnlinePath = `${playerPath}/online`;
  const playerLastSeenPath = `${playerPath}/lastSeen`;
  const hostDisconnectedPath = `rooms/${roomId}/hostDisconnectedAt`;

  const cancelAllOnDisconnect = () => {
    for (const h of onDisconnectHandles) {
      try {
        h.cancel();
      } catch {
        // ignore
      }
    }
    onDisconnectHandles = [];
  };

  const handleBackground = () => {
    if (stopped || kicked) return;
    if (visibilityTimer) clearTimeout(visibilityTimer);
    visibilityTimer = setTimeout(async () => {
      if (stopped || kicked) return;
      wasOfflineDueToVisibility = true;
      try {
        const seatSnap = await adapter.get(playerPath);
        if (stopped || kicked || !seatSnap.exists) return;
      } catch {
        return;
      }
      adapter.update(playerPath, { online: false, lastSeen: Date.now() }).catch(() => {});
      if (isHost) {
        adapter.set(hostDisconnectedPath, Date.now()).catch(() => {});
      }
    }, VISIBILITY_OFFLINE_DELAY_MS);
  };

  const handleForeground = () => {
    if (stopped || kicked) return;
    if (visibilityTimer) {
      clearTimeout(visibilityTimer);
      visibilityTimer = null;
    }
    if (wasOfflineDueToVisibility) {
      wasOfflineDueToVisibility = false;
      (async () => {
        try {
          const seatSnap = await adapter.get(playerPath);
          if (stopped || kicked || !seatSnap.exists) return;
        } catch {
          return;
        }
        adapter
          .update(playerPath, { online: true, lastSeen: adapter.serverTimestamp() })
          .catch(() => {});
        if (isHost) {
          adapter.set(hostDisconnectedPath, null).catch(() => {});
        }
      })();
    }
  };

  const handleHostGone = async () => {
    if (stopped) return;
    let playersSnap;
    try {
      playersSnap = await adapter.get<Record<string, Record<string, unknown>>>(`rooms/${roomId}/players`);
    } catch {
      if (!stopped) cleanupTimer = setTimeout(handleHostGone, HOST_TAKEOVER_RECHECK_MS);
      return;
    }
    if (stopped) return;
    if (!playersSnap.exists || !playersSnap.value) {
      adapter.remove(`rooms/${roomId}`).catch(() => {});
      return;
    }

    const players = playersSnap.value;
    const onlinePlayers = Object.entries(players)
      .filter(([, p]) => p.online === true)
      .sort(([a], [b]) => a.localeCompare(b));

    if (onlinePlayers.length === 0) {
      adapter.remove(`rooms/${roomId}`).catch(() => {});
      return;
    }

    let hostStillGone;
    try {
      hostStillGone = await adapter.get<number | string | null>(hostDisconnectedPath);
    } catch {
      if (!stopped) cleanupTimer = setTimeout(handleHostGone, HOST_TAKEOVER_RECHECK_MS);
      return;
    }
    const stillGoneAt = hostStillGone.value;
    if (!stillGoneAt || stopped) return;

    const claimValue = `claim:${nickname}:${Date.now() + HOST_TAKEOVER_RECHECK_MS}`;
    let claimResult;
    try {
      claimResult = await adapter.runTransaction<number | string | null>(
        hostDisconnectedPath,
        (cur) => (cur === stillGoneAt ? claimValue : undefined)
      );
    } catch {
      if (!stopped) cleanupTimer = setTimeout(handleHostGone, HOST_TAKEOVER_RECHECK_MS);
      return;
    }
    if (!claimResult.committed) {
      if (!stopped) cleanupTimer = setTimeout(handleHostGone, HOST_TAKEOVER_RECHECK_MS);
      return;
    }

    const roomSnap = await adapter.get<any>(`rooms/${roomId}`).catch(() => ({ exists: false, value: null }));
    if (!roomSnap.exists || !roomSnap.value) return;
    const room = roomSnap.value;

    if (GM_GAMES.includes(room.currentGame) && room.status === 'playing') {
      await adapter.update(`rooms/${roomId}`, { hostDisconnectedAt: null }).catch(() => {});
      return;
    }

    const oldHost = room.host;
    const updates: Record<string, unknown> = {
      host: nickname,
      hostDisconnectedAt: null,
      [`players/${nickname}/isHost`]: true,
    };
    if (oldHost && players[oldHost]) {
      updates[`players/${oldHost}/isHost`] = false;
    }

    try {
      await adapter.update(`rooms/${roomId}`, updates);
      onHostPromoted?.();
    } catch {
      await adapter.set(hostDisconnectedPath, stillGoneAt).catch(() => {});
      if (!stopped) cleanupTimer = setTimeout(handleHostGone, HOST_TAKEOVER_RECHECK_MS);
    }
  };

  return {
    start() {
      stopped = false;
      kicked = false;
      hasBeenOnline = false;

      unsubs.push(
        adapter.subscribe(playerPath, (exists) => {
          if (exists) {
            hasBeenOnline = true;
          } else if (hasBeenOnline) {
            kicked = true;
            cancelAllOnDisconnect();
          }
        })
      );

      unsubs.push(
        adapter.subscribe<boolean>('.info/connected', async (_exists, connected) => {
          if (!connected || stopped || kicked) return;
          try {
            const seatSnap = await adapter.get(playerPath);
            if (stopped || kicked || !seatSnap.exists) return;
          } catch {
            return;
          }

          cancelAllOnDisconnect();

          adapter
            .update(playerPath, { online: true, lastSeen: adapter.serverTimestamp() })
            .catch(() => {});

          onDisconnectHandles.push(adapter.onDisconnectSet(playerOnlinePath, false));
          onDisconnectHandles.push(adapter.onDisconnectSet(playerLastSeenPath, adapter.serverTimestamp()));

          if (isHost) {
            onDisconnectHandles.push(adapter.onDisconnectSet(hostDisconnectedPath, adapter.serverTimestamp()));
            adapter.update(`rooms/${roomId}`, { hostDisconnectedAt: null }).catch(() => {});
          }
        })
      );

      if (visibility) {
        unsubs.push(
          visibility.subscribe((hidden) => {
            if (hidden) handleBackground();
            else handleForeground();
          })
        );
      }

      if (!isHost) {
        unsubs.push(
          adapter.subscribe<number | string | null>(hostDisconnectedPath, (_exists, disconnectedAt) => {
            if (cleanupTimer) {
              clearTimeout(cleanupTimer);
              cleanupTimer = null;
            }
            if (!disconnectedAt || stopped) return;

            if (typeof disconnectedAt === 'string') {
              const sep = disconnectedAt.lastIndexOf(':');
              const holder = sep >= 0 ? disconnectedAt.slice(6, sep) : '';
              const deadline = Number(disconnectedAt.slice(sep + 1)) || 0;
              if (holder !== nickname && Date.now() < deadline) {
                cleanupTimer = setTimeout(handleHostGone, deadline - Date.now() + 1000);
              } else if (holder !== nickname) {
                cleanupTimer = setTimeout(handleHostGone, 1000);
              }
              return;
            }

            const elapsed = Date.now() - disconnectedAt;
            const remaining = GRACE_PERIOD_MS - elapsed;
            if (remaining <= 0) {
              handleHostGone();
            } else {
              cleanupTimer = setTimeout(handleHostGone, remaining);
            }
          })
        );
      }
    },

    stop() {
      stopped = true;
      for (const unsub of unsubs) unsub();
      unsubs.length = 0;
      if (visibilityTimer) {
        clearTimeout(visibilityTimer);
        visibilityTimer = null;
      }
      if (cleanupTimer) {
        clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }
      cancelAllOnDisconnect();
    },
  };
}

export function createPlayerCleanupController({
  adapter,
  roomId,
}: {
  adapter: RoomAdapter;
  roomId: string;
}): ControllerHandle {
  const timers: Record<string, ReturnType<typeof setTimeout>> = {};
  let isPlaying = false;
  const unsubs: Array<() => void> = [];

  return {
    start() {
      unsubs.push(
        adapter.subscribe<string>(`rooms/${roomId}/status`, (_exists, val) => {
          isPlaying = val === 'playing';
        })
      );

      unsubs.push(
        adapter.subscribe<Record<string, Record<string, unknown>>>(
          `rooms/${roomId}/players`,
          (exists, players) => {
            if (!exists || !players) {
              adapter.remove(`rooms/${roomId}`).catch(() => {});
              return;
            }

            const gracePeriod = isPlaying ? GRACE_PERIOD_PLAYING_MS : GRACE_PERIOD_MS;
            const now = Date.now();

            for (const [name, data] of Object.entries(players)) {
              if (data.online === false && data.lastSeen) {
                const lastSeenTime = typeof data.lastSeen === 'number' ? data.lastSeen : now;
                const remaining = gracePeriod - (now - lastSeenTime);
                if (!timers[name]) {
                  if (remaining <= 0) {
                    adapter.remove(`rooms/${roomId}/players/${name}`).catch(() => {});
                  } else {
                    timers[name] = setTimeout(() => {
                      adapter.remove(`rooms/${roomId}/players/${name}`).catch(() => {});
                      delete timers[name];
                    }, remaining);
                  }
                }
              } else if (timers[name]) {
                clearTimeout(timers[name]);
                delete timers[name];
              }
            }
          }
        )
      );
    },

    stop() {
      for (const unsub of unsubs) unsub();
      unsubs.length = 0;
      for (const t of Object.values(timers)) clearTimeout(t);
      for (const k of Object.keys(timers)) delete timers[k];
    },
  };
}
