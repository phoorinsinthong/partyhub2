import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import { GAME_NAMES } from '@/utils/gameData';
import { safeSetItem } from '@/utils/safeStorage';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { clearSession, verifySession, type SessionRecord } from '@/store/sessionStore';

const ReconnectBanner = () => {
  const [session, setSession] = useState<SessionRecord | null>(null);
  const [roomMeta, setRoomMeta] = useState<{ gameName: string | null; playerCount: number } | null>(null);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { setUserNickname } = useGame();

  useEffect(() => {
    let active = true;
    verifySession(roomStore).then((result) => {
      if (!active || !result) return;
      const { session: verified, room } = result;
      setSession(verified);
      setRoomMeta({
        gameName: GAME_NAMES[room.currentGame as keyof typeof GAME_NAMES] || null,
        playerCount: room.players ? Object.keys(room.players).length : 0,
      });
      setVisible(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleReconnect = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const room = await roomStore.getRoom(session.roomId);
      if (!room) {
        clearSession();
        setVisible(false);
        return;
      }
      safeSetItem('nickname', session.nickname);
      setUserNickname(session.nickname);
      if (room.status === 'playing' || room.status === 'finished') {
        navigate(`/game/${session.roomId}`);
      } else {
        navigate(`/lobby/${session.roomId}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    clearSession();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -20, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -20, height: 0 }}
          transition={{ duration: 0.2 }}
          className="mb-3 overflow-hidden"
        >
          <div className="card p-4 border-2 border-sage-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-sage-100 flex-center shrink-0">
                <RotateCcw size={18} className="text-sage-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold text-olive-700">คุณเคยอยู่ในห้อง</p>
                <p className="text-[15px] font-black text-sage-600 tracking-wider font-display">{session?.roomId}</p>
                {roomMeta && (
                  <p className="text-[11px] text-olive-400 font-semibold mt-0.5">
                    {[roomMeta.gameName, roomMeta.playerCount ? `${roomMeta.playerCount} คน` : null].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>
              <button
                onClick={handleDismiss}
                className="w-8 h-8 rounded-xl bg-olive-50 flex-center text-olive-300 active:bg-olive-100 shrink-0"
              >
                <X size={14} />
              </button>
            </div>
            <button
              onClick={handleReconnect}
              disabled={loading}
              className="btn btn-primary w-full mt-3 py-3 text-[14px]"
            >
              <RotateCcw size={15} className={loading ? 'animate-spin' : ''} />
              {loading ? 'กำลังเชื่อมต่อ...' : 'กลับเข้าห้อง'}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ReconnectBanner;
