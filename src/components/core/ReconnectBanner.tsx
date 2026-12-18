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
          <div className="card-glass p-4 border border-kingdom-gold/45 shadow-gold">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-kingdom-gold/15 border border-kingdom-gold/40 flex-center shrink-0">
                <RotateCcw size={18} className="text-kingdom-gold" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-semibold text-kingdom-lavender">คุณเคยอยู่ในห้อง</p>
                <p className="text-[17px] font-black text-kingdom-gold tracking-[0.2em] font-display">{session?.roomId}</p>
                {roomMeta && (
                  <p className="text-[12px] text-kingdom-cream/80 font-medium mt-0.5">
                    {[roomMeta.gameName, roomMeta.playerCount ? `${roomMeta.playerCount} คน` : null].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>
              <button
                onClick={handleDismiss}
                aria-label="ปิดแถบกลับเข้าห้อง"
                className="w-11 h-11 rounded-xl bg-kingdom-deep/60 border border-kingdom-lavender/20 flex-center text-kingdom-lavender hover:text-kingdom-cream active:scale-95 transition-all shrink-0"
              >
                <X size={16} />
              </button>
            </div>
            <button
              onClick={handleReconnect}
              disabled={loading}
              className="btn btn-gold w-full mt-3 py-3 text-[14px] font-extrabold"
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
