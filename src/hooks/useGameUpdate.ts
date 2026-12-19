import { useState, useCallback, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { roomStore } from '@/store';

const ERROR_AUTO_CLEAR_MS = 3500;

export const useGameUpdate = (roomId: string | null) => {
  const { t } = useTranslation();
  const [errorMsg, setErrorMsgState] = useState('');
  const clearTimerRef = useRef<number | null>(null);

  const clearError = useCallback(() => {
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    setErrorMsgState('');
  }, []);

  const setErrorMsg = useCallback((msg: string) => {
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    setErrorMsgState(msg);
    if (msg) {
      clearTimerRef.current = window.setTimeout(() => {
        clearTimerRef.current = null;
        setErrorMsgState('');
      }, ERROR_AUTO_CLEAR_MS);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
    };
  }, []);

  // Temporary compatibility bridge over RoomStore while games migrate.
  // Resolves true when the write reached the database, false when skipped or
  // failed — callers that must not repeat side effects (e.g. recordWin) gate
  // on this so a retry doesn't double-count.
  const safeUpdate = useCallback(async (arg1: any, arg2?: any): Promise<boolean> => {
    if (!roomId) return false;
    try {
      let targetPath: string;
      let updatesObj: Record<string, unknown> | undefined;

      if (typeof arg1 === 'string') {
        targetPath = arg1;
        updatesObj = arg2;
      } else if (typeof arg2 === 'string') {
        targetPath = arg2;
        updatesObj = arg1;
      } else {
        targetPath = `rooms/${roomId}/gameData`;
        updatesObj = arg1;
      }

      if (updatesObj && typeof updatesObj === 'object') {
        await roomStore.adapter.update(targetPath, updatesObj);
      }
      return true;
    } catch (error) {
      console.error('Game update failed', error);
      setErrorMsg(t('common.error') || 'เกิดข้อผิดพลาด ลองอีกครั้ง');
      return false;
    }
  }, [roomId, t, setErrorMsg]);

  return { safeUpdate, errorMsg, setErrorMsg, clearError };
};
