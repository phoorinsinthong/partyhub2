import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { roomStore as defaultRoomStore, type RoomStore } from '@/store';
import { safeGetItem } from '@/utils/safeStorage';

export interface Player {
  name: string;
  avatar?: string;
  avatarColor?: string;
  isHost?: boolean;
  joinedAt?: number;
  lastActive?: number;
  [key: string]: any;
}

export interface RoomData {
  status: 'waiting' | 'playing' | 'finished';
  currentGame: string;
  host: string;
  players: Record<string, Player>;
  gameData?: any;
  [key: string]: any;
}

interface GameContextType {
  roomId: string | null;
  roomData: RoomData | null;
  userNickname: string | null;
  isHost: boolean;
  isLoading: boolean;
  /** Live subscription has confirmed the room does not exist. */
  roomMissing: boolean;
  error: string | null;
  setRoomId: (id: string | null) => void;
  setUserNickname: (name: string | null) => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: ReactNode; store?: RoomStore }> = ({
  children,
  store = defaultRoomStore,
}) => {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [userNickname, setUserNickname] = useState<string | null>(() => safeGetItem('nickname'));
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // True only once the live subscription has PROVEN the room absent (empty
  // snapshot or permission error). `roomData === null` alone is ambiguous —
  // it also means "subscribed, first delivery still in flight" — and pages
  // bounced off rooms that existed purely because of that race.
  const [roomMissing, setRoomMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isHost = roomData?.host === userNickname;

  useEffect(() => {
    if (!roomId) return;

    let active = true;
    const unsubscribe = store.subscribeRoom(
      roomId,
      (exists, value) => {
        if (!active) return;
        if (exists && value) {
          setRoomData(value);
          setError(null);
          setRoomMissing(false);
        } else {
          setRoomData(null);
          setRoomMissing(true);
          setError('Room not found');
        }
        setIsLoading(false);
      },
      (err) => {
        if (!active) return;
        console.error('Firebase sync error:', err);
        // Deliberately NOT marking roomMissing here: transient errors
        // (offline blips, brief rule rejections) must not eject players;
        // a genuinely deleted room arrives as an empty snapshot above.
        setError('Connection lost');
        setIsLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [roomId, store]);

  const updateRoomId = (id: string | null) => {
    if (id !== roomId) {
      setRoomId(id);
      if (id) {
        setRoomData(null);
        setIsLoading(true);
        // A "missing" verdict belongs to the PREVIOUS room — never carry it
        // into the next one or its pre-snapshot window would look absent too.
        setRoomMissing(false);
      } else {
        setRoomData(null);
        setIsLoading(false);
        setRoomMissing(false);
      }
    }
  };

  const value = {
    roomId,
    roomData,
    userNickname,
    isHost,
    isLoading,
    roomMissing,
    error,
    setRoomId: updateRoomId,
    setUserNickname
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
