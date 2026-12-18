import {
  ref,
  onValue,
  get,
  set,
  update,
  remove,
  runTransaction,
  onDisconnect,
  serverTimestamp,
  increment,
} from 'firebase/database';
import { db, auth, authReady } from '@/firebase';
import type { RoomAdapter, OnDisconnectHandle, TransactionResult } from './types';

export function createFirebaseRoomAdapter(): RoomAdapter {
  return {
    async waitForAuth(): Promise<string | null> {
      await authReady;
      return auth.currentUser?.uid ?? null;
    },

    getCurrentUid(): string | null {
      return auth.currentUser?.uid ?? null;
    },

    serverTimestamp() {
      return serverTimestamp();
    },

    increment(delta: number) {
      return increment(delta);
    },

    async get<T = unknown>(path: string) {
      const snap = await get(ref(db, path));
      return {
        exists: snap.exists(),
        value: snap.exists() ? (snap.val() as T) : null,
      };
    },

    async set(path: string, value: unknown) {
      await set(ref(db, path), value);
    },

    async update(path: string, updates: Record<string, unknown>) {
      await update(ref(db, path), updates);
    },

    async remove(path: string) {
      await remove(ref(db, path));
    },

    async runTransaction<T = unknown>(
      path: string,
      updater: (current: T | null) => T | undefined
    ): Promise<TransactionResult<T>> {
      const result = await runTransaction(ref(db, path), (cur) => updater(cur as T | null));
      return {
        committed: result.committed,
        value: result.snapshot.exists() ? (result.snapshot.val() as T) : null,
      };
    },

    subscribe<T = unknown>(
      path: string,
      onData: (exists: boolean, value: T | null) => void,
      onError?: (err: Error) => void
    ) {
      return onValue(
        ref(db, path),
        (snap) => {
          onData(snap.exists(), snap.exists() ? (snap.val() as T) : null);
        },
        (err) => {
          onError?.(err);
        }
      );
    },

    onDisconnectSet(path: string, value: unknown): OnDisconnectHandle {
      const od = onDisconnect(ref(db, path));
      od.set(value);
      return {
        cancel: () => {
          try {
            od.cancel();
          } catch {
            // ignore
          }
        },
      };
    },
  };
}
