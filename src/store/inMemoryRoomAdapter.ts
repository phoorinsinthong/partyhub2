import type { RoomAdapter, OnDisconnectHandle, TransactionResult } from './types';

interface Listener {
  path: string;
  onData: (exists: boolean, value: any) => void;
  onError?: (err: Error) => void;
}

interface OnDisconnectOp {
  path: string;
  value: unknown;
  cancelled: boolean;
}

export interface InMemoryRoomAdapter extends RoomAdapter {
  data: Record<string, any>;
  connected: boolean;
  authUid: string | null;
  writeErrors: string[];
  failNextTransaction: boolean;
  simulateDisconnect(): Promise<void>;
  simulateReconnect(): void;
  emitError(path: string, err: Error): void;
}

/**
 * In-memory RoomAdapter enforcing the production firebase-rules.json invariants
 * (auth != null, room required children, hostDisconnectedAt number|null|claim:,
 * joinedAt <= now + 60000, uid === auth.uid).
 */
export function createInMemoryRoomAdapter(initialData: Record<string, any> = {}): InMemoryRoomAdapter {
  let data: Record<string, any> = structuredClone(initialData);
  let connected = true;
  let authUid: string | null = 'uid-test';
  const writeErrors: string[] = [];
  let failNextTransaction = false;
  const listeners = new Set<Listener>();
  let onDisconnectOps: OnDisconnectOp[] = [];

  const getAt = (path: string): any => {
    if (path === '.info/connected') return connected;
    const parts = path.split('/').filter(Boolean);
    let cur: any = data;
    for (const part of parts) {
      if (cur == null || typeof cur !== 'object') return null;
      cur = cur[part];
    }
    return cur === undefined ? null : structuredClone(cur);
  };

  const resolveSentinels = (val: any, existingVal?: any): any => {
    if (val && typeof val === 'object') {
      if (val['.sv'] === 'timestamp') return Date.now();
      if (val['.sv'] && typeof val['.sv'] === 'object' && 'increment' in val['.sv']) {
        const base = typeof existingVal === 'number' ? existingVal : 0;
        return base + val['.sv'].increment;
      }
      if (!Array.isArray(val)) {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(val)) {
          out[k] = resolveSentinels(v, existingVal?.[k]);
        }
        return out;
      }
    }
    return val;
  };

  const setAtRaw = (root: any, path: string, val: any): any => {
    const next = structuredClone(root);
    const parts = path.split('/').filter(Boolean);
    if (parts.length === 0) return val;
    let cur = next;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i];
      if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = {};
      cur = cur[p];
    }
    const last = parts[parts.length - 1];
    if (val === null || val === undefined) {
      delete cur[last];
    } else {
      cur[last] = structuredClone(val);
    }
    return next;
  };

  const validateWrite = (nextData: any, path: string) => {
    if (!authUid) {
      throw new Error(`PERMISSION_DENIED: auth != null required for ${path}`);
    }
    const parts = path.split('/').filter(Boolean);
    if (parts[0] !== 'rooms' || !parts[1]) return;
    const roomId = parts[1];
    const room = nextData?.rooms?.[roomId];
    const oldRoom = data?.rooms?.[roomId];
    if (room == null) return;

    if (roomId.length < 4 || roomId.length > 6) {
      throw new Error(`PERMISSION_DENIED: invalid roomId length (${roomId})`);
    }
    if (room.host === undefined || room.status === undefined || room.createdAt === undefined) {
      throw new Error(`PERMISSION_DENIED: room missing [host, status, createdAt]`);
    }
    if (!['waiting', 'playing', 'finished'].includes(room.status)) {
      throw new Error(`PERMISSION_DENIED: invalid room.status (${room.status})`);
    }
    const now = Date.now();
    if (typeof room.createdAt !== 'number' || room.createdAt > now + 60000) {
      throw new Error(`PERMISSION_DENIED: invalid room.createdAt`);
    }
    if (oldRoom && oldRoom.createdAt !== room.createdAt) {
      throw new Error(`PERMISSION_DENIED: room.createdAt cannot change`);
    }
    if (room.hostDisconnectedAt !== undefined && room.hostDisconnectedAt !== null) {
      const h = room.hostDisconnectedAt;
      const validClaim = typeof h === 'string' && h.startsWith('claim:') && h.length <= 60;
      if (typeof h !== 'number' && !validClaim) {
        throw new Error(`PERMISSION_DENIED: invalid hostDisconnectedAt (${JSON.stringify(h)})`);
      }
    }
    if (room.players && typeof room.players === 'object') {
      for (const [pName, p] of Object.entries<any>(room.players)) {
        if (pName.length === 0 || pName.length > 20) {
          throw new Error(`PERMISSION_DENIED: invalid playerName (${pName})`);
        }
        if (p.joinedAt !== undefined && (typeof p.joinedAt !== 'number' || p.joinedAt > now + 60000)) {
          throw new Error(`PERMISSION_DENIED: invalid joinedAt for ${pName}`);
        }
        if (p.avatar !== undefined && (typeof p.avatar !== 'string' || p.avatar.length > 64)) {
          throw new Error(`PERMISSION_DENIED: invalid avatar length for ${pName}`);
        }
        const prevUid = oldRoom?.players?.[pName]?.uid;
        if (p.uid !== undefined) {
          if (prevUid !== undefined && p.uid !== prevUid) {
            throw new Error(`PERMISSION_DENIED: uid cannot be overwritten for ${pName}`);
          }
          if (prevUid === undefined && (typeof p.uid !== 'string' || p.uid !== authUid)) {
            throw new Error(`PERMISSION_DENIED: uid mismatch for ${pName}`);
          }
        }
      }
    }
  };

  const notifyPath = (changedPath: string) => {
    for (const l of Array.from(listeners)) {
      if (
        l.path === changedPath ||
        l.path.startsWith(changedPath + '/') ||
        changedPath.startsWith(l.path + '/')
      ) {
        const val = getAt(l.path);
        l.onData(val !== null && val !== undefined, val);
      }
    }
  };

  const adapter: InMemoryRoomAdapter = {
    get data() {
      return data;
    },
    set data(v) {
      data = v;
    },
    get connected() {
      return connected;
    },
    set connected(v) {
      connected = v;
    },
    get authUid() {
      return authUid;
    },
    set authUid(v) {
      authUid = v;
    },
    writeErrors,
    get failNextTransaction() {
      return failNextTransaction;
    },
    set failNextTransaction(v) {
      failNextTransaction = v;
    },

    async waitForAuth() {
      return authUid;
    },
    getCurrentUid() {
      return authUid;
    },
    serverTimestamp() {
      return { '.sv': 'timestamp' };
    },
    increment(delta: number) {
      return { '.sv': { increment: delta } };
    },

    async get<T = unknown>(path: string) {
      const val = getAt(path);
      return { exists: val !== null && val !== undefined, value: val as T | null };
    },

    async set(path: string, value: unknown) {
      const resolved = resolveSentinels(value, getAt(path));
      const next = setAtRaw(data, path, resolved);
      try {
        validateWrite(next, path);
      } catch (e: any) {
        writeErrors.push(e.message);
        throw e;
      }
      data = next;
      notifyPath(path);
    },

    async update(path: string, updates: Record<string, unknown>) {
      let next = structuredClone(data);
      for (const [k, v] of Object.entries(updates)) {
        const fullPath = path ? `${path}/${k}` : k;
        const resolved = resolveSentinels(v, getAt(fullPath));
        next = setAtRaw(next, fullPath, resolved);
      }
      try {
        validateWrite(next, path);
      } catch (e: any) {
        writeErrors.push(e.message);
        throw e;
      }
      data = next;
      notifyPath(path);
    },

    async remove(path: string) {
      await adapter.set(path, null);
    },

    async runTransaction<T = unknown>(
      path: string,
      updater: (current: T | null) => T | undefined
    ): Promise<TransactionResult<T>> {
      if (failNextTransaction) {
        failNextTransaction = false;
        throw new Error('TRANSIENT_NETWORK_ERROR');
      }
      const cur = getAt(path) as T | null;
      const next = updater(cur);
      if (next === undefined) {
        return { committed: false, value: cur };
      }
      await adapter.set(path, next);
      return { committed: true, value: getAt(path) as T | null };
    },

    subscribe<T = unknown>(
      path: string,
      onData: (exists: boolean, value: T | null) => void,
      onError?: (err: Error) => void
    ) {
      const listener: Listener = { path, onData, onError };
      listeners.add(listener);
      const val = getAt(path);
      onData(val !== null && val !== undefined, val);
      return () => {
        listeners.delete(listener);
      };
    },

    onDisconnectSet(path: string, value: unknown): OnDisconnectHandle {
      const op: OnDisconnectOp = { path, value, cancelled: false };
      onDisconnectOps.push(op);
      return {
        cancel: () => {
          op.cancelled = true;
        },
      };
    },

    async simulateDisconnect() {
      connected = false;
      const ops = onDisconnectOps.filter((o) => !o.cancelled);
      onDisconnectOps = [];
      for (const op of ops) {
        await adapter.set(op.path, op.value).catch(() => {});
      }
      notifyPath('.info/connected');
    },

    simulateReconnect() {
      connected = true;
      notifyPath('.info/connected');
    },

    emitError(path: string, err: Error) {
      for (const l of Array.from(listeners)) {
        if (l.path === path) l.onError?.(err);
      }
    },
  };

  return adapter;
}
