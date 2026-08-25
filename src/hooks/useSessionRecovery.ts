import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ref, get } from 'firebase/database';
import { db, authReady } from '@/firebase';
import { safeGetItem, safeSetItem, safeRemoveItem } from '@/utils/safeStorage';
import { useGame } from '@/contexts/GameContext';

/**
 * Hook สำหรับคืนชีพสถานะ (Seamless Recovery)
 * ถ้าผู้เล่นเผลอปิดหน้าจอ หรือเน็ตหลุดตู้ม
 * พอเข้ามาใหม่ จะถูกดึงกลับเข้าห้องและสถานะเดิมทันที
 */
export function useSessionRecovery() {
  const { roomId, userNickname, setRoomId } = useGame();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Only act while sitting on the home page
    if (location.pathname !== '/') return;

    // 1. ดึงข้อมูลจาก LocalStorage
    const savedRoomId = safeGetItem('lastRoomId');
    const savedNickname = safeGetItem('nickname');
    if (!savedRoomId || !savedNickname) return;

    let cancelled = false;

    const restore = async () => {
      const savedTimestamp = safeGetItem('lastActiveTime');
      const lastActive = savedTimestamp ? parseInt(savedTimestamp, 10) : 0;

      // ถ้าเกิน 1 ชั่วโมง ถือว่า session หมดอายุ
      if (Date.now() - lastActive >= 3600000) {
        safeRemoveItem('lastRoomId');
        safeRemoveItem('lastPath');
        return;
      }

      // Validate before yanking the user anywhere — a stale entry pointing at
      // a closed room or a cleaned seat used to teleport them into a ghost
      // room (and presence then recreated their seat). If we cannot verify
      // (still offline), leave the user where they are.
      try {
        await authReady;
        const snap = await get(ref(db, `rooms/${savedRoomId}/players/${savedNickname}`));
        if (!snap.exists()) {
          safeRemoveItem('lastRoomId');
          safeRemoveItem('lastPath');
          return;
        }
      } catch {
        return;
      }

      if (cancelled) return;
      console.log('[Recovery] Restoring session for', savedNickname, 'in room', savedRoomId);
      setRoomId(savedRoomId);

      // เช็คก่อนว่าตอนหลุด หลุดจากหน้าเล่นเกม หรือหน้าล็อบบี้
      const lastPath = safeGetItem('lastPath');
      navigate(lastPath || `/game/${savedRoomId}`, { replace: true });
    };

    restore();
    return () => { cancelled = true; };
  }, [location.pathname, navigate, setRoomId]);

  // คอยอัปเดต timestamp ล่าสุดเสมอเวลาที่อยู่หน้าล็อบบี้หรือหน้าเกม
  useEffect(() => {
    if (roomId && userNickname) {
      safeSetItem('lastRoomId', roomId);
      safeSetItem('lastActiveTime', Date.now().toString());
      safeSetItem('lastPath', location.pathname);
    }
  }, [roomId, userNickname, location.pathname]);
}
