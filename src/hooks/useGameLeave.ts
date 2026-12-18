import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { roomStore } from '@/store';
import { clearSession } from '@/store/sessionStore';

export function useGameLeave(roomId: string, userNickname: string) {
  const navigate = useNavigate();
  const [showConfirm, setShowConfirm] = useState(false);

  const requestLeave = useCallback(() => setShowConfirm(true), []);

  const confirmLeave = useCallback(async () => {
    setShowConfirm(false);
    try {
      await roomStore.leaveSeat(roomId, userNickname, false);
      // Clear only after the seat is really gone (same order as Lobby/GameRoom)
      // — clearing first meant a failed remove left us in the room with no way
      // to reconnect.
      clearSession();
      navigate('/');
    } catch {
      // Leave didn't stick (offline) — keep the session so the reconnect
      // banner can still bring us back.
    }
  }, [roomId, userNickname, navigate]);

  const cancelLeave = useCallback(() => setShowConfirm(false), []);

  return { requestLeave, confirmLeave, cancelLeave, showConfirm };
}
