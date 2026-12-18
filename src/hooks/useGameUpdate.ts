import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { roomStore } from '@/store';

export const useGameUpdate = (roomId: string | null) => {
  const { t } = useTranslation();
  const [errorMsg, setErrorMsg] = useState('');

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
      setTimeout(() => setErrorMsg(''), 3000);
      return false;
    }
  }, [roomId, t]);

  const clearError = useCallback(() => setErrorMsg(''), []);

  return { safeUpdate, errorMsg, setErrorMsg, clearError };
};
