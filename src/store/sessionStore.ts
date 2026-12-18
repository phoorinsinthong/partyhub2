import { safeGetItem, safeSetItem, safeRemoveItem } from '@/utils/safeStorage';
import type { RoomStore } from './types';
import type { RoomData } from '@/contexts/GameContext';

export const SESSION_KEY = 'partyhub_session';
export const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const LEGACY_KEYS = ['lastRoomId', 'lastActiveTime', 'lastPath'] as const;

export interface SessionRecord {
  roomId: string;
  nickname: string;
  uid: string | null;
  timestamp: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const defaultStorage: StorageLike = {
  getItem: safeGetItem,
  setItem: safeSetItem,
  removeItem: safeRemoveItem,
};

export function saveSession(
  roomId: string,
  nickname: string,
  uid: string | null = null,
  storage: StorageLike = defaultStorage
): void {
  const record: SessionRecord = {
    roomId,
    nickname,
    uid,
    timestamp: Date.now(),
  };
  storage.setItem(SESSION_KEY, JSON.stringify(record));
}

export function loadSession(
  now: number = Date.now(),
  storage: StorageLike = defaultStorage
): SessionRecord | null {
  const raw = storage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SessionRecord>;
    if (!parsed.roomId || !parsed.nickname || typeof parsed.timestamp !== 'number') {
      clearSession(storage);
      return null;
    }
    if (now - parsed.timestamp > SESSION_TTL_MS) {
      clearSession(storage);
      return null;
    }
    return {
      roomId: parsed.roomId,
      nickname: parsed.nickname,
      uid: parsed.uid ?? null,
      timestamp: parsed.timestamp,
    };
  } catch {
    clearSession(storage);
    return null;
  }
}

export function clearSession(storage: StorageLike = defaultStorage): void {
  storage.removeItem(SESSION_KEY);
  for (const key of LEGACY_KEYS) {
    storage.removeItem(key);
  }
}

export async function verifySession(
  store: RoomStore,
  storage: StorageLike = defaultStorage
): Promise<{ session: SessionRecord; room: RoomData } | null> {
  const session = loadSession(Date.now(), storage);
  if (!session) return null;

  try {
    await store.adapter.waitForAuth();
    const room = await store.getRoom(session.roomId);
    if (!room) {
      clearSession(storage);
      return null;
    }

    const seat = room.players?.[session.nickname];
    if (!seat) {
      clearSession(storage);
      return null;
    }

    // Strict UID ownership check: if both sides know a uid and they disagree,
    // another device holds this seat — never offer to take it over.
    if (session.uid && seat.uid && session.uid !== seat.uid) {
      clearSession(storage);
      return null;
    }

    return { session, room };
  } catch {
    // Offline or transient error: leave session intact so user can retry later.
    return null;
  }
}
