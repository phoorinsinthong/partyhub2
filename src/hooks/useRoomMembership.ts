import { useEffect, useRef, MutableRefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '@/contexts/GameContext';
import { usePresence, usePlayerCleanup } from '@/hooks/usePresence';
import { saveSession, clearSession } from '@/store/sessionStore';
import { roomStore } from '@/store';
import { safeGetItem } from '@/utils/safeStorage';

interface UseRoomMembershipOptions {
  roomId: string | undefined;
  leavingRef?: MutableRefObject<boolean>;
}

/**
 * Shared Room-membership module used by Lobby and GameRoom:
 * syncs roomId, hydrates nickname, attaches presence/cleanup, persists Session,
 * notifies on Host promotion, and bounces on missing Room or kicked Seat.
 */
export function useRoomMembership({ roomId, leavingRef }: UseRoomMembershipOptions) {
  const navigate = useNavigate();
  const { roomData, userNickname, isHost, isLoading, roomMissing, setRoomId, setUserNickname } = useGame();
  const prevIsHostRef = useRef<boolean | null>(null);

  useEffect(() => {
    setRoomId(roomId || null);
    prevIsHostRef.current = null;
  }, [roomId, setRoomId]);

  // Trigger the Host Promoted toast whenever an existing Player receives Host
  // authority (manual Host Transfer or automatic takeover).
  useEffect(() => {
    if (!roomData) return;
    if (prevIsHostRef.current === false && isHost) {
      window.dispatchEvent(new CustomEvent('partyhub:hostPromoted'));
    }
    prevIsHostRef.current = isHost;
  }, [roomData, isHost]);

  const effectiveNickname = userNickname || safeGetItem('nickname');

  useEffect(() => {
    if (!userNickname && effectiveNickname) {
      setUserNickname(effectiveNickname);
    }
  }, [userNickname, effectiveNickname, setUserNickname]);

  usePresence(roomId || '', effectiveNickname || '', isHost);
  usePlayerCleanup(roomId || '');

  useEffect(() => {
    if (!effectiveNickname && !isLoading) {
      navigate('/');
    }
  }, [effectiveNickname, navigate, isLoading]);

  useEffect(() => {
    if (roomId && effectiveNickname) {
      saveSession(roomId, effectiveNickname, roomStore.adapter.getCurrentUid());
    }
  }, [roomId, effectiveNickname]);

  useEffect(() => {
    if (leavingRef?.current) return;

    if (!roomData && roomMissing && roomId) {
      clearSession();
      navigate('/');
      return;
    }

    if (roomData && userNickname && roomData.players) {
      const playerKeys = Object.keys(roomData.players);
      const isPlayerInRoom = playerKeys.some((k) => k.toLowerCase() === userNickname.toLowerCase());
      if (playerKeys.length > 0 && !isPlayerInRoom) {
        clearSession();
        navigate('/', { state: { kicked: true } });
      }
    }
  }, [roomData, roomMissing, roomId, navigate, userNickname, leavingRef]);

  return {
    roomData,
    userNickname,
    effectiveNickname,
    isHost,
    isLoading,
    roomMissing,
  };
}
