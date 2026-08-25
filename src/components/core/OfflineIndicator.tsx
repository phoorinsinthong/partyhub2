import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff, Zap } from 'lucide-react';
import { useHaptics } from '@/hooks';

const OfflineIndicator = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showReconnected, setShowReconnected] = useState(false);
  const { vibrateHeavy, vibrateMedium } = useHaptics();

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      vibrateMedium();
      setTimeout(() => setShowReconnected(false), 3000);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowReconnected(false);
      vibrateHeavy();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [vibrateHeavy, vibrateMedium]);

  return (
    <AnimatePresence>
      {!isOnline && (
        // A full-screen takeover here locked players out of the whole app on
        // any transient offline blip (wifi handoff, brief sleep) — mid-turn in
        // a game there was nothing they could do but stare at it. A banner
        // still warns loudly without hijacking the screen.
        <motion.div
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -80, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            padding: '12px 16px',
            background: 'rgba(15, 23, 42, 0.95)',
            borderBottom: '2px solid var(--danger, #ef4444)',
            color: '#fff',
          }}
        >
          <WifiOff size={20} className="text-danger animate-neon-flicker" strokeWidth={2} />
          <span className="font-display font-black text-[13px] text-danger tracking-widest uppercase">
            Connection Lost
          </span>
          <span className="text-white/70 font-body text-[11px] font-medium">
            สัญญาณขาดหาย — ตรวจสอบอินเทอร์เน็ตของคุณ
          </span>
        </motion.div>
      )}

      {showReconnected && isOnline && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          style={{
            position: 'fixed',
            top: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 24px',
            background: 'rgba(15, 23, 42, 0.9)',
            border: '2px solid var(--neon-green)',
            borderRadius: '20px',
            color: '#fff',
            fontFamily: "'Prompt', sans-serif",
            fontWeight: 700,
            fontSize: '14px',
            boxShadow: '0 0 20px rgba(57, 255, 20, 0.4), inset 0 0 10px rgba(57, 255, 20, 0.2)',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Zap size={18} className="text-success" />
          ไฟมาแล้ว! ออนไลน์สำเร็จ
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default OfflineIndicator;
