import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ref, onValue, DatabaseReference } from 'firebase/database';
import { db } from '@/firebase';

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

export const GameProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [roomId, setRoomId] = useState<string | null>(null);
  // try/catch: blocked-storage browsers throw on any touch and this runs
  // during the provider's first render.
  const [userNickname, setUserNickname] = useState<string | null>(() => {
    try { return localStorage.getItem('nickname'); } catch { return null; }
  });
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
    if (!roomId) {
      if (roomData !== null) setTimeout(() => setRoomData(null), 0);
      if (isLoading) setTimeout(() => setIsLoading(false), 0);
      if (roomMissing) setTimeout(() => setRoomMissing(false), 0);
      return;
    }

    const roomRef = ref(db, `rooms/${roomId}`);

    const unsubscribe = onValue(roomRef, (snapshot) => {
      setTimeout(() => {
        if (snapshot.exists()) {
          setRoomData(snapshot.val() as RoomData);
          setError(null);
          if (roomMissing) setRoomMissing(false);
        } else {
          setRoomData(null);
          setRoomMissing(true);
          setError('Room not found');
        }
        setIsLoading(false);
      }, 0);
    }, (err) => {
      console.error('Firebase sync error:', err);
      // Deliberately NOT marking roomMissing here: transient errors
      // (offline blips, brief rule rejections) must not eject players;
      // a genuinely deleted room arrives as an empty snapshot above.
      setError('Connection lost');
      setIsLoading(false);
    });

    return () => {
      // Detach only OUR listener — bare off(roomRef) removed every listener at
      // rooms/{roomId}, including useGameState's identical-path subscription
      // (masked today only by child-before-parent teardown order).
      unsubscribe();
    };
  }, [roomId]);

  const updateRoomId = (id: string | null) => {
    if (id !== roomId) {
      setRoomId(id);
      if (id) {
        setIsLoading(true);
        // A "missing" verdict belongs to the PREVIOUS room — never carry it
        // into the next one or its pre-snapshot window would look absent too.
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
