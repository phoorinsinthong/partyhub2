import type { RoomData } from '@/contexts/GameContext';
import type {
  RoomAdapter,
  RoomStore,
  CreateRoomInput,
  CreateRoomResult,
  JoinSeatInput,
  JoinSeatResult,
} from './types';

import { GM_GAMES } from '@/utils/gameCatalog';

export { GM_GAMES };

function generateRoomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function createRoomStore(adapter: RoomAdapter): RoomStore {
  return {
    adapter,

    subscribeRoom(roomId, onData, onError) {
      return adapter.subscribe<RoomData>(`rooms/${roomId}`, onData, onError);
    },

    async getRoom(roomId) {
      const snap = await adapter.get<RoomData>(`rooms/${roomId}`);
      return snap.exists ? snap.value : null;
    },

    async createRoom({ nickname, avatar, avatarColor, codeGenerator = generateRoomCode }: CreateRoomInput): Promise<CreateRoomResult> {
      try {
        const uid = await adapter.waitForAuth();
        if (!uid) return { ok: false, reason: 'unauthenticated' };

        for (let i = 0; i < 5; i++) {
          const code = codeGenerator();
          const result = await adapter.runTransaction<RoomData | null>(`rooms/${code}`, (room) => {
            if (room) return undefined;
            return {
              host: nickname,
              status: 'waiting',
              createdAt: adapter.serverTimestamp(),
              currentGame: null as unknown as string,
              players: {
                [nickname]: {
                  name: nickname,
                  isHost: true,
                  joinedAt: adapter.serverTimestamp() as unknown as number,
                  avatar,
                  avatarColor,
                  uid,
                },
              },
            };
          });
          if (result.committed) {
            return { ok: true, roomId: code, uid };
          }
        }
        return { ok: false, reason: 'code_exhausted' };
      } catch (err: any) {
        return { ok: false, reason: 'error', message: err?.message || String(err) };
      }
    },

    async joinSeat({ roomId, nickname, avatar, avatarColor }: JoinSeatInput): Promise<JoinSeatResult> {
      let stopRoomWatch: (() => void) | null = null;
      try {
        const uid = await adapter.waitForAuth();
        if (!uid) return { ok: false, reason: 'unauthenticated' };

        // Hold a LIVE listener across the transaction so local cache is hydrated
        // and never aborts a cold join.
        const firstSnap = await new Promise<{ exists: boolean; room: RoomData | null }>((resolve, reject) => {
          const timer = setTimeout(() => {
            stopRoomWatch?.();
            reject(new Error('watch timeout'));
          }, 8000);
          let settled = false;
          const stop = adapter.subscribe<RoomData>(
            `rooms/${roomId}`,
            (exists, value) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              resolve({ exists, room: value });
            },
            (err) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              reject(err);
            }
          );
          stopRoomWatch = stop;
        });

        if (!firstSnap.exists || !firstSnap.room) {
          return { ok: false, reason: 'not_found' };
        }
        const roomInfo = firstSnap.room;
        if (roomInfo.status !== 'waiting') {
          return { ok: false, reason: 'already_playing' };
        }
        const maxLimit = 50;
        if (!roomInfo.players?.[nickname] && Object.keys(roomInfo.players || {}).length >= maxLimit) {
          return { ok: false, reason: 'room_full', maxLimit };
        }

        const seatResult = await adapter.runTransaction<any>(
          `rooms/${roomId}/players/${nickname}`,
          (seat) => {
            if (seat && seat.uid && seat.uid !== uid) return undefined;
            return {
              name: nickname,
              isHost: seat?.isHost ?? false,
              joinedAt: seat?.joinedAt || adapter.serverTimestamp(),
              avatar,
              avatarColor,
              uid,
            };
          }
        );

        if (!seatResult.committed) {
          return { ok: false, reason: 'name_taken' };
        }
        return { ok: true, uid, isHost: Boolean(seatResult.value?.isHost) };
      } catch (err: any) {
        if (err?.message === 'watch timeout') {
          return { ok: false, reason: 'timeout' };
        }
        return { ok: false, reason: 'error', message: err?.message || String(err) };
      } finally {
        stopRoomWatch?.();
      }
    },

    async leaveSeat(roomId, nickname) {
      await adapter.runTransaction<RoomData | null>(`rooms/${roomId}`, (current) => {
        if (!current) return undefined;

        const players = current.players || {};
        const remaining = Object.entries(players).filter(([name]) => name !== nickname);
        const onlineRemaining = remaining.filter(([, seat]) => seat?.online !== false);
        const wasHost = current.host === nickname;

        // Delete the ephemeral room when the last player leaves, or when the Host leaves
        // with only offline ghost seats remaining (no backend cron to clean ghosts).
        if (remaining.length === 0 || (wasHost && onlineRemaining.length === 0)) {
          return null;
        }

        const nextPlayers: RoomData['players'] = {};
        for (const [name, seat] of remaining) {
          nextPlayers[name] = { ...seat };
        }

        if (wasHost) {
          onlineRemaining.sort(
            (a, b) =>
              (a[1]?.joinedAt ?? Number.MAX_SAFE_INTEGER) -
              (b[1]?.joinedAt ?? Number.MAX_SAFE_INTEGER)
          );
          const [nextHost] = onlineRemaining[0];
          nextPlayers[nextHost] = { ...nextPlayers[nextHost], isHost: true };

          const nextRoom: RoomData = {
            ...current,
            host: nextHost,
            players: nextPlayers,
          };
          delete nextRoom.hostDisconnectedAt;

          // Never promote an active player into GM mid-round during moderator-led games
          // (would leak secret roles/words); safely return the room to Lobby instead.
          if (current.status === 'playing' && GM_GAMES.includes(current.currentGame)) {
            nextRoom.status = 'waiting';
            delete nextRoom.gameData;
            delete nextRoom.drawingStrokes;
          }

          return nextRoom;
        }

        return {
          ...current,
          players: nextPlayers,
        };
      });
    },

    async kickPlayer(roomId, targetNickname) {
      await adapter.remove(`rooms/${roomId}/players/${targetNickname}`);
    },

    async transferHost(roomId, currentHost, targetNickname) {
      try {
        const snap = await adapter.get<RoomData>(`rooms/${roomId}`);
        if (!snap.exists || !snap.value) return { ok: false, reason: 'not_found' };
        const room = snap.value;
        if (room.host !== currentHost) return { ok: false, reason: 'not_host' };
        if (room.status === 'playing' && GM_GAMES.includes(room.currentGame)) {
          return { ok: false, reason: 'gm_game_locked' };
        }
        const target = room.players?.[targetNickname];
        if (!target) return { ok: false, reason: 'target_not_found' };
        if (target.online === false) return { ok: false, reason: 'target_offline' };

        const updates: Record<string, unknown> = {
          host: targetNickname,
          hostDisconnectedAt: null,
          [`players/${targetNickname}/isHost`]: true,
        };
        if (room.players?.[currentHost]) {
          updates[`players/${currentHost}/isHost`] = false;
        }
        await adapter.update(`rooms/${roomId}`, updates);
        return { ok: true };
      } catch {
        return { ok: false, reason: 'error' };
      }
    },

    async startGame(roomId, gameId) {
      await adapter.update(`rooms/${roomId}`, {
        status: 'playing',
        currentGame: gameId,
        gameData: { status: 'waiting', startTime: Date.now() },
      });
    },

    async switchGame(roomId, gameId) {
      await adapter.update(`rooms/${roomId}`, {
        status: 'playing',
        currentGame: gameId,
        gameData: { status: 'waiting', startTime: Date.now() },
        drawingStrokes: null,
      });
    },

    async returnToLobby(roomId) {
      await adapter.update(`rooms/${roomId}`, {
        status: 'waiting',
        gameData: null,
        drawingStrokes: null,
      });
    },

    async patchGameData(roomId, updates) {
      try {
        await adapter.update(`rooms/${roomId}/gameData`, updates);
        return true;
      } catch {
        return false;
      }
    },

    async patchRoom(roomId, updates) {
      try {
        await adapter.update(`rooms/${roomId}`, updates);
        return true;
      } catch {
        return false;
      }
    },

    async patchPlayer(roomId, nickname, updates) {
      try {
        await adapter.update(`rooms/${roomId}/players/${nickname}`, updates);
        return true;
      } catch {
        return false;
      }
    },

    async recordWin(roomId, winnerName, gameId) {
      if (!roomId || !winnerName) return false;
      try {
        await adapter.update(`rooms/${roomId}/scoreboard/${winnerName}`, {
          wins: adapter.increment(1),
          [`games/${gameId}`]: adapter.increment(1),
        });
        return true;
      } catch {
        return false;
      }
    },

    async resetScoreboard(roomId) {
      await adapter.remove(`rooms/${roomId}/scoreboard`);
    },
  };
}
