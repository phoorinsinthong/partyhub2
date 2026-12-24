import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { QrCode, X, Sparkles, Crown, Users, Zap, ShieldCheck, Disc3, Gift, Flag, PartyPopper } from 'lucide-react';
import { roomStore } from '@/store';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';

import { SoundToggle } from '@/components/ui';
import ReconnectBanner from '@/components/core/ReconnectBanner';
import { saveSession } from '@/store/sessionStore';
import { loadAvatar, generateRandomSeed, getRandomGradient, saveAvatar } from '@/utils/avatars';
import { parseInviteCode } from '@/utils/inviteLink';
import { rateLimitCreateRoom, rateLimitJoinRoom } from '@/utils/rateLimit';
import { safeGetItem, safeSetItem } from '@/utils/safeStorage';
import { useGame } from '@/contexts/GameContext';
import { useHaptics } from '@/hooks';
import { ALL_GAMES } from '@/utils/gameCatalog';

import SetupStep from './SetupStep';
import ActionStep from './ActionStep';
import JoinStep from './JoinStep';

type Step = 'setup' | 'action' | 'join';

const Home: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { vibrateLight, vibrateMedium, vibrateHeavy } = useHaptics();
  
  const [step, setStep] = useState<Step>('setup');
  const [nickname, setNickname] = useState(() => safeGetItem('nickname') || '');
  const [error, setError] = useState('');
  const [showQR, setShowQR] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inviteCode = parseInviteCode(location.search);

  const { setUserNickname } = useGame();

  const [avatarSeed, setAvatarSeed] = useState(() => loadAvatar().seed || generateRandomSeed());
  const [avatarGradient, setAvatarGradient] = useState(() => loadAvatar().gradient || getRandomGradient());

  // Kicked toast state
  const [kickedToast, setKickedToast] = useState(() => !!location.state?.kicked);

  useEffect(() => {
    if (location.state?.kicked) {
      window.history.replaceState({}, '');
      const t = setTimeout(() => setKickedToast(false), 4000);
      return () => clearTimeout(t);
    }
  }, [location.state?.kicked]);

  // Save avatar if it was newly generated
  useEffect(() => {
    saveAvatar(avatarSeed, avatarGradient);
  }, [avatarSeed, avatarGradient]);

  const handleAvatarSelect = (seed: string, gradient: string) => {
    setAvatarSeed(seed);
    setAvatarGradient(gradient);
  };

  const validateNickname = (name: string) => {
    if (/[.#$[\]/]/.test(name)) {
      setError('ชื่อห้ามมีอักขระ . # $ [ ] /');
      vibrateHeavy();
      return false;
    }
    return true;
  };

  const proceedToAction = () => {
    const trimmedName = nickname.trim();
    if (!trimmedName) {
      setError('โปรดใส่ชื่อเล่นก่อนนะ!');
      vibrateHeavy();
      return;
    }
    if (!validateNickname(trimmedName)) return;
    
    setError('');
    vibrateLight();
    safeSetItem('nickname', trimmedName);
    setUserNickname(trimmedName);
    setStep('action');
  };

  const handleCreateRoom = useCallback(async () => {
    if (isSubmitting) return;
    if (!rateLimitCreateRoom()) { setError('สร้างห้องบ่อยเกินไป รอสักครู่นะ'); vibrateHeavy(); return; }
    
    setIsSubmitting(true);
    vibrateMedium();
    try {
      const res = await roomStore.createRoom({
        nickname,
        avatar: avatarSeed,
        avatarColor: avatarGradient,
      });
      if (!res.ok) {
        if (res.reason === 'unauthenticated') setError('ยังไม่ได้เข้าสู่ระบบ — ลองรีเฟรช');
        else if (res.reason === 'code_exhausted') setError('สร้างรหัสห้องไม่ได้ ลองใหม่อีกครั้ง');
        else setError('เกิดข้อผิดพลาดในการสร้างห้อง: ' + (res.message || ''));
        vibrateHeavy();
        return;
      }

      safeSetItem('isHost', 'true');
      saveSession(res.roomId, nickname, res.uid);
      vibrateMedium();
      navigate(`/lobby/${res.roomId}`);
    } finally {
      setIsSubmitting(false);
    }
  }, [isSubmitting, nickname, avatarSeed, avatarGradient, navigate, vibrateMedium, vibrateHeavy]);

  const handleJoinRoom = useCallback(async (roomCode: string, explicitNickname?: string) => {
    if (isSubmitting) return;
    if (!rateLimitJoinRoom()) { setError('เข้าห้องบ่อยเกินไป รอสักครู่นะ'); vibrateHeavy(); return; }

    const activeName = (explicitNickname ?? nickname).trim();
    if (!activeName) { setError('โปรดใส่ชื่อเล่นก่อนนะ!'); vibrateHeavy(); return; }

    setIsSubmitting(true);
    try {
      const res = await roomStore.joinSeat({
        roomId: roomCode,
        nickname: activeName,
        avatar: avatarSeed,
        avatarColor: avatarGradient,
      });
      if (!res.ok) {
        if (res.reason === 'unauthenticated') setError('ยังไม่ได้เข้าสู่ระบบ — ลองรีเฟรช');
        else if (res.reason === 'not_found') setError('ไม่พบห้องนี้ (รหัสผิดหรือปิดไปแล้ว)');
        else if (res.reason === 'already_playing') setError('ห้องนี้เริ่มเล่นไปแล้ว');
        else if (res.reason === 'room_full') setError(`ห้องเต็มแล้ว (สูงสุด ${res.maxLimit} คน)`);
        else if (res.reason === 'name_taken') setError('ชื่อนี้มีคนใช้แล้วในห้องนี้');
        else setError('เกิดข้อผิดพลาดในการเข้าห้อง: ' + (res.message || ''));
        vibrateHeavy();
        return;
      }

      safeSetItem('isHost', res.isHost ? 'true' : 'false');
      saveSession(roomCode, activeName, res.uid);
      vibrateMedium();
      navigate(`/lobby/${roomCode}`);
    } finally {
      setIsSubmitting(false);
    }
  }, [isSubmitting, nickname, avatarSeed, avatarGradient, navigate, vibrateMedium, vibrateHeavy]);

  const handleProceedFromSetup = () => {
    const trimmedName = nickname.trim();
    if (!trimmedName) {
      setError('โปรดใส่ชื่อเล่นก่อนนะ!');
      vibrateHeavy();
      return;
    }
    if (!validateNickname(trimmedName)) return;

    setError('');
    vibrateLight();
    safeSetItem('nickname', trimmedName);
    setUserNickname(trimmedName);

    if (inviteCode) {
      handleJoinRoom(inviteCode, trimmedName);
      return;
    }
    setStep('action');
  };

  const clearInvite = () => {
    navigate('/', { replace: true });
  };

  return (
    <div className="flex flex-col flex-1 animate-fade-in relative z-10 p-2">
      <AnimatePresence>
        {kickedToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.2 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white px-5 py-3 rounded-2xl shadow-[0_0_20px_rgba(220,38,38,0.5)] flex items-center gap-2.5 text-[13px] font-bold border border-red-400"
          >
            <span>🚪</span> คุณถูกเตะออกจากห้อง
          </motion.div>
        )}
      </AnimatePresence>

      <header className="relative pt-2 pb-4 mb-3 md:mb-6 flex items-center justify-between border-b border-kingdom-gold/15">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-kingdom-royal to-kingdom-purple flex-center shadow-gold border border-kingdom-gold/50 overflow-hidden">
              <Crown size={22} className="text-kingdom-gold drop-shadow" />
            </div>
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-kingdom-deep border border-kingdom-gold/70 flex-center">
              <Sparkles size={10} className="text-kingdom-gold" />
            </div>
          </div>
          <div>
            <h1 className="font-display text-[20px] sm:text-[22px] font-black text-kingdom-cream tracking-wide leading-tight">
              Party Hub
            </h1>
            <p className="text-kingdom-gold text-[11px] font-bold tracking-[0.18em] uppercase">
              Magical Kingdom
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <SoundToggle />
          <button
            onClick={() => { vibrateLight(); setShowQR(true); }}
            aria-label="แชร์ QR เข้าเว็บ"
            className="w-11 h-11 rounded-2xl bg-kingdom-midnight/85 border border-kingdom-gold/30 flex-center text-kingdom-gold hover:border-kingdom-gold/70 hover:bg-kingdom-royal/60 active:scale-95 shadow-soft transition-all"
          >
            <QrCode size={18} />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {showQR && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 z-[100] flex-center p-6 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setShowQR(false)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 400 }}
              className="glass-panel p-6 w-full max-w-[280px] flex flex-col items-center gap-5 relative border-neon-blue/50 shadow-neon-blue"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex-between w-full">
                <span className="font-display font-black text-white text-sm tracking-widest uppercase">Share Hub</span>
                <button onClick={() => setShowQR(false)} className="w-8 h-8 rounded-xl bg-slate-800 flex-center text-slate-400 hover:text-white transition-colors">
                  <X size={15} />
                </button>
              </div>
              <div className="p-4 bg-white rounded-2xl border-4 border-slate-800 shadow-xl">
                <QRCodeSVG value={"https://phoorinsinthong.github.io/partyhub2/"} size={180} level="M" bgColor="#ffffff" fgColor="#0f172a" />
              </div>
              <div className="text-center">
                <p className="text-xs text-slate-300 font-semibold mb-1">สแกนเพื่อเข้าเว็บ</p>
                <p className="text-[10px] text-neon-blue font-mono opacity-80">{"https://phoorinsinthong.github.io/partyhub2/"}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-start">
        {/* Left column on Tablet/Desktop: Enchanted Kingdom Welcome + Invite/Reconnect */}
        <div className="md:col-span-5 flex flex-col gap-4">
          <div className="hidden md:flex flex-col gap-4 card-glass p-6 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-kingdom-gold/10 blur-2xl pointer-events-none"
            />
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-kingdom-gold/15 border border-kingdom-gold/35 text-kingdom-gold text-[11px] font-bold tracking-wider uppercase">
              <Sparkles size={12} /> {ALL_GAMES.length} เกมปาร์ตี้พร้อมเล่น
            </div>
            <h2 className="font-display text-2xl lg:text-3xl font-extrabold text-kingdom-cream leading-snug">
              เปิดอาณาจักรปาร์ตี้<br />
              <span className="text-kingdom-gold">สนุกกับเพื่อนได้ทันที</span>
            </h2>
            <p className="text-sm text-kingdom-lavender/90 leading-relaxed">
              สร้างห้องแล้วแชร์ QR ให้เพื่อนสแกนเข้าได้ในแตะเดียว ไม่ต้องสมัครสมาชิก เล่นพร้อมกันได้ทั้งมือถือ แท็บเล็ต และคอม
            </p>
            <div className="grid grid-cols-1 gap-2.5 pt-2 text-xs text-kingdom-cream/90">
              <div className="flex items-center gap-2.5 bg-kingdom-deep/55 border border-kingdom-gold/15 rounded-xl px-3.5 py-2.5">
                <Users size={15} className="text-kingdom-gold shrink-0" />
                <span>รองรับวงเพื่อนหน้างาน 2–100 คน แบบ Real-time</span>
              </div>
              <div className="flex items-center gap-2.5 bg-kingdom-deep/55 border border-kingdom-gold/15 rounded-xl px-3.5 py-2.5">
                <Zap size={15} className="text-kingdom-pink shrink-0" />
                <span>ชวนเข้าห้องด้วย QR / ลิงก์ตรง โอนสิทธิ์ Host ได้ทันที</span>
              </div>
              <div className="flex items-center gap-2.5 bg-kingdom-deep/55 border border-kingdom-gold/15 rounded-xl px-3.5 py-2.5">
                <ShieldCheck size={15} className="text-emerald-400 shrink-0" />
                <span>ระบบคืนชีพ Session อัตโนมัติเมื่อสลับแอปหรือเน็ตหลุด</span>
              </div>
            </div>
          </div>

          {!inviteCode && <ReconnectBanner />}

          {/* Quick-access Solo Randomizer Shortcut (no room required) */}
          <div className="card-glass p-4 border border-kingdom-gold/35 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-kingdom-gold uppercase tracking-wider">
                  เล่นด่วนไม่ต้องสร้างห้อง
                </p>
                <h3 className="font-display font-extrabold text-sm sm:text-base text-kingdom-cream">
                  จับฉลาก & เกมสุ่มสายปั่น
                </h3>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-kingdom-gold/15 border border-kingdom-gold/35 text-kingdom-gold shrink-0">
                เล่นคนเดียวได้
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  vibrateLight();
                  navigate('/randomizer/partydraw');
                }}
                className="min-h-[44px] py-2.5 px-2 rounded-xl bg-kingdom-deep/75 border border-amber-400/40 hover:border-amber-300 hover:bg-kingdom-royal/50 text-kingdom-cream text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
              >
                <PartyPopper size={18} className="text-amber-300" />
                <span className="leading-tight text-center">จับสลากทั้งงาน</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateLight();
                  navigate('/randomizer/luckywheel');
                }}
                className="min-h-[44px] py-2.5 px-2 rounded-xl bg-kingdom-deep/75 border border-kingdom-gold/30 hover:border-kingdom-gold/70 hover:bg-kingdom-royal/50 text-kingdom-cream text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
              >
                <Disc3 size={18} className="text-kingdom-gold" />
                <span className="leading-tight text-center">วงล้อวัดดวง</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateLight();
                  navigate('/randomizer/duckrace');
                }}
                className="min-h-[44px] py-2.5 px-2 rounded-xl bg-kingdom-deep/75 border border-emerald-400/30 hover:border-emerald-400/70 hover:bg-kingdom-royal/50 text-kingdom-cream text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
              >
                <Flag size={18} className="text-emerald-400" />
                <span className="leading-tight text-center">แข่งเป็ด</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateLight();
                  navigate('/randomizer/giftdraw');
                }}
                className="min-h-[44px] py-2.5 px-2 rounded-xl bg-kingdom-deep/75 border border-kingdom-pink/35 hover:border-kingdom-pink/70 hover:bg-kingdom-royal/50 text-kingdom-cream text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
              >
                <Gift size={18} className="text-kingdom-pink" />
                <span className="leading-tight text-center">จับของขวัญ</span>
              </button>
            </div>
          </div>

          {inviteCode && (
            <div className="card-glass p-4 border border-kingdom-gold/60 shadow-gold flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-kingdom-gold uppercase tracking-widest">ลิงก์เชิญเข้าห้อง</p>
                <p className="text-[20px] font-black font-display tracking-[0.2em] text-kingdom-cream">{inviteCode}</p>
                <p className="text-[12px] text-kingdom-lavender">ตั้งชื่อเล่นแล้วกดเข้าห้องได้เลย</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleProceedFromSetup}
                  disabled={isSubmitting}
                  className="btn btn-gold py-2.5 px-4 text-[13px] font-extrabold"
                >
                  {isSubmitting ? 'กำลังเข้า...' : 'เข้าห้องเลย'}
                </button>
                <button
                  onClick={clearInvite}
                  aria-label="ยกเลิกลิงก์เชิญ"
                  title="ยกเลิกลิงก์เชิญ"
                  className="w-11 h-11 rounded-xl bg-kingdom-deep/70 border border-kingdom-lavender/25 flex-center text-kingdom-lavender hover:text-kingdom-cream"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right column on Tablet/Desktop: Setup / Action / Join flow */}
        <div className="md:col-span-7 flex flex-col">
          <AnimatePresence mode="wait">
            {step === 'setup' && (
              <SetupStep
                nickname={nickname}
                setNickname={setNickname}
                error={error}
                setError={setError}
                avatarSeed={avatarSeed}
                avatarGradient={avatarGradient}
                handleAvatarSelect={handleAvatarSelect}
                proceedToAction={inviteCode ? handleProceedFromSetup : proceedToAction}
              />
            )}
            {step === 'action' && (
              <ActionStep
                nickname={nickname}
                error={error}
                setError={setError}
                avatarSeed={avatarSeed}
                avatarGradient={avatarGradient}
                isSubmitting={isSubmitting}
                handleCreateRoom={handleCreateRoom}
                setStep={setStep}
              />
            )}
            {step === 'join' && (
              <JoinStep
                error={error}
                setError={setError}
                isSubmitting={isSubmitting}
                handleJoinRoom={handleJoinRoom}
                setStep={setStep}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      <footer className="flex-center gap-2 py-4 text-kingdom-lavender/50 text-[11px] font-medium mt-auto">
        <span>Party Hub · Enchanted Kingdom Edition</span>
      </footer>
    </div>
  );
};

export default Home;
