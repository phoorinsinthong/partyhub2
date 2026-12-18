import type { RoomData } from '@/contexts/GameContext';

export interface OnDisconnectHandle {
  cancel: () => void;
}

export interface TransactionResult<T = unknown> {
  committed: boolean;
  value: T | null;
}

/**
 * Seam for real-time Room persistence.
 * Two real adapters satisfy this interface:
 *   - Firebase RTDB adapter (production)
 *   - In-memory adapter with firebase-rules.json validation (tests)
 */
export interface RoomAdapter {
  waitForAuth(): Promise<string | null>;
  getCurrentUid(): string | null;
  serverTimestamp(): unknown;
  increment(delta: number): unknown;

  get<T = unknown>(path: string): Promise<{ exists: boolean; value: T | null }>;
  set(path: string, value: unknown): Promise<void>;
  update(path: string, updates: Record<string, unknown>): Promise<void>;
  remove(path: string): Promise<void>;
  runTransaction<T = unknown>(
    path: string,
    updater: (current: T | null) => T | undefined
  ): Promise<TransactionResult<T>>;

  subscribe<T = unknown>(
    path: string,
    onData: (exists: boolean, value: T | null) => void,
    onError?: (err: Error) => void
  ): () => void;

  onDisconnectSet(path: string, value: unknown): OnDisconnectHandle;
}

export interface CreateRoomInput {
  nickname: string;
  avatar: string;
  avatarColor: string;
  codeGenerator?: () => string;
}

export type CreateRoomResult =
  | { ok: true; roomId: string; uid: string }
  | { ok: false; reason: 'unauthenticated' | 'code_exhausted' | 'error'; message?: string };

export interface JoinSeatInput {
  roomId: string;
  nickname: string;
  avatar: string;
  avatarColor: string;
}

export type JoinSeatResult =
  | { ok: true; uid: string; isHost: boolean }
  | {
      ok: false;
      reason: 'unauthenticated' | 'not_found' | 'already_playing' | 'room_full' | 'name_taken' | 'timeout' | 'error';
      maxLimit?: number;
      message?: string;
    };

export type TransferHostResult =
  | { ok: true }
  | { ok: false; reason: 'not_found' | 'not_host' | 'target_not_found' | 'target_offline' | 'gm_game_locked' | 'error' };

export interface RoomStore {
  readonly adapter: RoomAdapter;

  subscribeRoom(
    roomId: string,
    onData: (exists: boolean, room: RoomData | null) => void,
    onError?: (err: Error) => void
  ): () => void;

  getRoom(roomId: string): Promise<RoomData | null>;
  createRoom(input: CreateRoomInput): Promise<CreateRoomResult>;
  joinSeat(input: JoinSeatInput): Promise<JoinSeatResult>;
  leaveSeat(roomId: string, nickname: string, isHost: boolean): Promise<void>;
  kickPlayer(roomId: string, targetNickname: string): Promise<void>;
  transferHost(roomId: string, currentHost: string, targetNickname: string): Promise<TransferHostResult>;

  startGame(roomId: string, gameId: string): Promise<void>;
  switchGame(roomId: string, gameId: string): Promise<void>;
  returnToLobby(roomId: string): Promise<void>;

  patchGameData(roomId: string, updates: Record<string, unknown>): Promise<boolean>;
  patchRoom(roomId: string, updates: Record<string, unknown>): Promise<boolean>;
  patchPlayer(roomId: string, nickname: string, updates: Record<string, unknown>): Promise<boolean>;

  recordWin(roomId: string, winnerName: string, gameId: string): Promise<boolean>;
  resetScoreboard(roomId: string): Promise<void>;
}
