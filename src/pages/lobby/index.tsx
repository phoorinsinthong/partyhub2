import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, Check, QrCode, X, Link2, Crown } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { roomStore } from '@/store';
import { motion, AnimatePresence } from 'framer-motion';
import { buildInviteUrl } from '@/utils/inviteLink';
import { useRoomMembership, useHostPromotedToast, useHaptics } from '@/hooks';
import { Scoreboard } from '@/components/features';
import PersonalStats from '@/components/features/PersonalStats';
import { ConnectionIndicator } from '@/components/core';
import { clearSession } from '@/store/sessionStore';
import { EpicPopup } from '@/components/ui';
import SmartTutorialOverlay, { TutorialStep } from '@/components/features/SmartTutorialOverlay';

import PlayerList from './PlayerList';
import GameSelector, { allGames } from './GameSelector';

const Lobby: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const leavingRef = useRef(false);
  const { roomData, userNickname, isHost } = useRoomMembership({ roomId, leavingRef });
  const { vibrateLight, vibrateMedium, vibrateHeavy, vibrateSuccess } = useHaptics();
  
  const [selectedGame, setSelectedGame] = useState('drinking');
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showInviteQR, setShowInviteQR] = useState(false);
  const [transferTarget, setTransferTarget] = useState<string | null>(null);
  const [leaveError, setLeaveError] = useState('');
  const [showTutorial, setShowTutorial] = useState(false);
  const [startingPopup, setStartingPopup] = useState(false);

  const startingRef = useRef(false);
  const startingNavTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startingHandledRef = useRef(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showHostPromotedToast = useHostPromotedToast();

  // Handle transition into game when room starts playing
  useEffect(() => {
    if (leavingRef.current || !roomData) return;
    if (roomData.status === 'playing' || roomData.status === 'finished') {
      if (!isHost) {
        if (!startingHandledRef.current) {
          startingHandledRef.current = true;
          setTimeout(() => setStartingPopup(true), 0);
          vibrateSuccess();
          startingNavTimerRef.current = setTimeout(() => {
            startingNavTimerRef.current = null;
            navigate(`/game/${roomId}`);
          }, 1500);
        }
      } else {
        navigate(`/game/${roomId}`);
      }
    }
  }, [roomData, roomId, navigate, isHost, vibrateSuccess]);

  useEffect(() => () => {
    if (startingNavTimerRef.current) clearTimeout(startingNavTimerRef.current);
  }, []);

  const handleStartGame = async () => {
    if (!isHost || startingRef.current) return;
    startingRef.current = true;
    vibrateSuccess();
    try {
      if (roomId) await roomStore.startGame(roomId, selectedGame);
    } catch (error: any) {
      console.error("Start Game Error:", error);
      setLeaveError(`Start failed: ${error.message}`);
      setTimeout(() => setLeaveError(''), 5000);
    } finally {
      startingRef.current = false;
    }
  };

  const handleLeaveRoom = async () => {
    leavingRef.current = true;
    vibrateMedium();
    try {
      if (roomId && (isHost || userNickname)) {
        await roomStore.leaveSeat(roomId, userNickname || '', isHost);
      }
      // Clear the session only once the seat is really gone — clearing before
      // the write meant a failed remove left us in the room with no way to
      // reconnect.
      clearSession();
      navigate('/');
    } catch {
      leavingRef.current = false;
      setLeaveError('ออกจากห้องไม่สำเร็จ ลองอีกครั้ง');
      vibrateHeavy();
      setTimeout(() => setLeaveError(''), 3000);
    }
  };

  const handleKickPlayer = async (name: string) => { 
    if (isHost && roomId) {
      vibrateHeavy();
      await roomStore.kickPlayer(roomId, name);
    }
  };

  const handleConfirmTransferHost = async () => {
    if (!isHost || !roomId || !userNickname || !transferTarget) return;
    const target = transferTarget;
    setTransferTarget(null);
    vibrateMedium();
    const res = await roomStore.transferHost(roomId, userNickname, target);
    if (!res.ok) {
      const msg =
        res.reason === 'target_offline'
          ? 'โอนสิทธิ์ไม่ได้ ผู้เล่นคนนี้กำลังออฟไลน์'
          : res.reason === 'gm_game_locked'
            ? 'ไม่สามารถโอนสิทธิ์ Host ระหว่างเกม GM ได้'
            : 'โอนสิทธิ์ Host ไม่สำเร็จ ลองอีกครั้ง';
      setLeaveError(msg);
      vibrateHeavy();
      setTimeout(() => setLeaveError(''), 3000);
    }
  };

  const inviteUrl = roomId ? buildInviteUrl(roomId) : '';

  const copyInviteLink = () => {
    if (!inviteUrl) return;
    vibrateLight();
    navigator.clipboard.writeText(inviteUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const copyRoomCode = () => {
    if (!roomId) return;
    vibrateLight();
    // Clipboard can reject (insecure context / permission denied) — don't let
    // that become an unhandled rejection.
    navigator.clipboard.writeText(roomId).catch(() => {});
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    return () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); };
  }, []);

  if (!roomData) return (
    <div className="flex-center flex-1 flex-col gap-3">
      <div className="w-8 h-8 border-[3px] border-neon-blue/30 border-t-neon-blue rounded-full animate-spin"></div>
      <p className="text-neon-blue text-[13px] font-bold tracking-widest uppercase animate-pulse">Connecting...</p>
    </div>
  );

  const playersList = Object.entries(roomData.players || {}).map(([key, val]: [string, any]) => ({
    key,
    ...val,
    name: val.name || key
  }));

  const tutorialSteps: TutorialStep[] =
    selectedGame === 'partydraw'
      ? [
          { title: 'ขึ้นจอใหญ่ + สแกน QR', description: 'กดปุ่ม "QR ขึ้นจอ" ให้ทุกคนสแกนเข้าห้อง ตัวละครจะเดินเล่นรอบต้นคริสต์มาสทันที!', icon: '🎄' },
          { title: 'ตั้งชื่อรางวัล & เลือกโหมด', description: 'ใส่ชื่อของรางวัลประจำรอบได้ เลือกได้ทั้งโหมดปกติ และโหมดปั่น (แถมการ์ดป่วน/ภารกิจ)', icon: '🎁' },
          { title: 'ลุ้นพร้อมกันทุกจอ!', description: 'ไฟสปอตไลท์วิ่งลุ้นพร้อมเสียงติ๊กๆ คนที่ได้รางวัลจะมีเด้งเตือนสีทองเต็มจอบนมือถือตัวเอง!', icon: '🎉' },
        ]
      : selectedGame === 'luckywheel'
      ? [
          { title: 'เตรียมรายชื่อ', description: 'ระบบดึงชื่อคนในห้องให้อัตโนมัติ หรือเพิ่ม/แก้ไขชื่อเองได้ทันที', icon: '🎡' },
          { title: 'เปิดโหมดปั่น (Troll Mode)', description: 'วงล้อจะแกล้งทำท่าจะหยุดแล้วดีดขยับไปอีกช่องให้ลุ้นหัวใจวาย!', icon: '😈' },
          { title: 'ประกาศผลพร้อมเสียง', description: 'มีเสียงติ๊กๆ ลุ้น + แตรฉลอง + เสียงประกาศชื่อภาษาไทย และสุ่มภารกิจปั่นต่อได้', icon: '📢' },
        ]
      : selectedGame === 'duckrace'
      ? [
          { title: 'เลือกกติกาแข่ง', description: 'เลือกได้ว่าจะหา "ผู้ชนะเข้าที่ 1" หรือหา "ผู้โชคร้ายเข้าบ๊วย"', icon: '🦆' },
          { title: 'ลุ้นเหตุการณ์ป่วนกลางสนาม', description: 'ระหว่างวิ่ง เป็ดอาจเหยียบเปลือกกล้วย หลับกลางทาง หรือติดเทอร์โบแซงโค้ง!', icon: '🍌' },
          { title: 'รับผล + สุ่มบทลงโทษ', description: 'ประกาศผลพร้อมเสียงพากย์และแตรฉลอง กดสุ่มภารกิจให้ผู้โดนเลือกได้ทันที', icon: '🏆' },
        ]
      : selectedGame === 'giftdraw'
      ? [
          { title: 'เลือกโหมดปกติ หรือ โหมดปั่น', description: 'โหมดปกติจับฉลากเรียบง่าย ส่วนโหมดปั่นมีการ์ดป่วน White Elephant และธีมของขวัญสุดฮา!', icon: '🎁' },
          { title: 'เลือกวิธีจับฉลาก', description: 'เปิดทีละคน (คิวสุ่ม) หรือ จับคู่ใครให้ใคร (Secret Santa รับรองไม่ได้ชื่อตัวเอง 100%)', icon: '🎅' },
          { title: 'กดค้างเพื่อแอบดู', description: 'โหมดจับคู่มีการ์ด "กดค้างเพื่อเปิดดู" ป้องกันเพื่อนข้างๆ แอบเห็น!', icon: '🤫' },
        ]
      : [
          { title: 'เตรียมตัว', description: 'ให้ทุกคนชาร์จแบตให้พร้อม และเปิดเสียงมือถือไว้', icon: '🔋' },
          { title: 'เริ่มเกม', description: 'Host จะเป็นคนกดเริ่มเกม และระบบจะสุ่มบทบาทให้ทุกคน', icon: '🎲' },
          { title: 'ลุยเลย!', description: 'ทำตามคำสั่งบนหน้าจอของตัวเอง ห้ามให้เพื่อนเห็นนะ!', icon: '🤫' },
        ];

  return (
    <div className="animate-fade-in flex flex-col flex-1 relative z-10 p-2">
      <EpicPopup 
        isOpen={showHostPromotedToast}
        title="Host Promoted"
        subtitle="คุณได้รับตำแหน่ง Host ดูแลห้องนี้แล้ว!"
        icon="👑"
        type="warning"
        autoCloseMs={3000}
      />
      <EpicPopup 
        isOpen={startingPopup}
        title="Game Start"
        subtitle="กำลังเข้าสู่เกม..."
        icon="🚀"
        type="success"
      />
      <SmartTutorialOverlay
        isOpen={showTutorial}
        onClose={() => setShowTutorial(false)}
        gameName={allGames.find(g => g.id === selectedGame)?.name || ''}
        steps={tutorialSteps}
      />

      {leaveError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-red-600 border border-red-500 text-white px-4 py-2 rounded-2xl font-bold text-sm shadow-[0_0_15px_rgba(220,38,38,0.5)]">
          {leaveError}
        </div>
      )}
      
      <div className="flex-between py-2 mb-2 gap-2">
        <button className="btn py-2 px-3.5 min-h-[44px] text-[13px] bg-slate-800 border-slate-700 text-slate-300 hover:text-white" onClick={handleLeaveRoom}>
          <ArrowLeft size={16} />
          {isHost && playersList.length <= 1 ? 'ปิดห้อง' : 'ออก'}
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={copyRoomCode}
            className="flex items-center gap-3 glass-panel px-4 py-2 active:scale-95 transition-transform border-neon-pink/50 shadow-[0_0_10px_rgba(255,20,147,0.2)]"
          >
            <span className="text-[10px] text-neon-pink font-bold uppercase tracking-widest">CODE</span>
            <span className="text-[20px] font-black text-white tracking-[0.2em] font-display">{roomId}</span>
            {copied ? <Check size={16} className="text-neon-green" /> : <Copy size={14} className="text-slate-400" />}
          </button>
          <button
            onClick={() => { vibrateLight(); setShowInviteQR(true); }}
            title="ชวนเพื่อนด้วย QR / ลิงก์"
            className="w-11 h-11 rounded-2xl bg-slate-800 border border-neon-blue/50 flex-center text-neon-blue active:scale-95 transition-transform shadow-sm"
          >
            <QrCode size={18} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showInviteQR && roomId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex-center p-6 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setShowInviteQR(false)}
          >
            <motion.div
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92 }}
              className="bg-slate-900 border border-slate-700 rounded-3xl p-6 w-full max-w-[320px] flex flex-col items-center gap-4 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setShowInviteQR(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-slate-800 flex-center text-slate-400 hover:text-white"
              >
                <X size={16} />
              </button>
              <div className="text-center">
                <p className="text-[11px] font-bold text-neon-blue uppercase tracking-widest">Invite to Room</p>
                <p className="text-2xl font-black font-display tracking-[0.25em] text-white mt-0.5">{roomId}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl shadow-lg">
                <QRCodeSVG value={inviteUrl} size={184} />
              </div>
              <p className="text-[12px] text-slate-400 text-center">ให้เพื่อนสแกน QR เพื่อเข้าห้องนี้ทันทีไม่ต้องพิมพ์รหัส</p>
              <button
                onClick={copyInviteLink}
                className="btn btn-primary w-full py-3 text-[14px] flex-center gap-2"
              >
                {copiedLink ? <Check size={16} /> : <Link2 size={16} />}
                {copiedLink ? 'คัดลอกลิงก์แล้ว!' : 'คัดลอกลิงก์เชิญ'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {transferTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex-center p-6 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setTransferTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92 }}
              className="bg-slate-900 border border-amber-400/50 rounded-2xl p-6 w-full max-w-[300px] flex flex-col gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col items-center gap-2 text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex-center text-amber-400">
                  <Crown size={22} />
                </div>
                <p className="font-bold text-[15px] text-white leading-relaxed">
                  โอนสิทธิ์ Host ให้ <span className="text-amber-300">{transferTarget}</span>?
                </p>
                <p className="text-[12px] text-slate-400">
                  {transferTarget} จะเป็นผู้เลือกเกมและคุมห้องแทนคุณทันที
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  className="bg-slate-800 border border-slate-700 text-slate-300 font-bold rounded-xl py-3 flex-1 text-[14px]"
                  onClick={() => setTransferTarget(null)}
                >
                  ยกเลิก
                </button>
                <button
                  className="bg-amber-400 text-slate-950 font-black rounded-xl py-3 flex-1 text-[14px]"
                  onClick={handleConfirmTransferHost}
                >
                  โอนสิทธิ์
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-center md:justify-between gap-3 mb-5 flex-wrap">
        <div className="inline-flex items-center gap-2 bg-kingdom-midnight/85 border border-kingdom-gold/40 rounded-full px-4 py-2 shadow-gold">
          <span className="w-2.5 h-2.5 bg-kingdom-gold rounded-full animate-pulse shadow-[0_0_8px_#F5C451]"></span>
          <span className="text-[12px] font-extrabold text-kingdom-cream uppercase tracking-wider">Players: {playersList.length}</span>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap justify-center">
          <Scoreboard roomId={roomId || ''} isHost={isHost} players={roomData?.players} />
          <PersonalStats />
          <ConnectionIndicator />
        </div>
      </div>

      {/* Responsive 2-column layout on Tablet/Desktop; single-column on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start flex-1">
        <div className="lg:col-span-4 lg:sticky lg:top-6">
          <PlayerList 
            playersList={playersList} 
            userNickname={userNickname} 
            isHost={isHost} 
            handleKickPlayer={handleKickPlayer}
            onTransferHost={isHost ? (name) => { vibrateLight(); setTransferTarget(name); } : undefined}
          />
        </div>

        <div className="lg:col-span-8 flex flex-col flex-1">
          {isHost ? (
            /* Gate the min-players check on seats actually connected — offline
               ghosts linger up to 10 min and used to let the host start a
               4-player game with only 2 people present. */
            <GameSelector
              selectedGame={selectedGame}
              setSelectedGame={setSelectedGame}
              setShowTutorial={setShowTutorial}
              handleStartGame={handleStartGame}
              playersCount={playersList.filter((p) => p.online !== false).length}
              vibrateLight={vibrateLight}
            />
          ) : (
            <section className="card-glass flex-center flex-col gap-6 p-8 sm:p-10 flex-1 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-b from-kingdom-gold/5 to-transparent pointer-events-none"></div>
              
              <motion.div 
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ repeat: Infinity, duration: 2.6 }}
                className="w-24 h-24 rounded-full bg-kingdom-midnight border-2 border-kingdom-gold flex-center shadow-gold relative z-10"
              >
                <Crown size={40} strokeWidth={1.8} className="text-kingdom-gold" />
              </motion.div>
              <div className="text-center relative z-10">
                <h2 className="font-display font-black text-2xl text-kingdom-cream tracking-wide mb-2">เตรียมพร้อมเข้าสู่อาณาจักร</h2>
                <p className="text-kingdom-gold text-[13px] font-bold tracking-wider">กำลังรอ Host เลือกเกม...</p>
              </div>
              <div className="flex gap-2 mt-2 relative z-10">
                <span className="w-2 h-2 bg-kingdom-gold rounded-full animate-pulse shadow-[0_0_8px_#F5C451]"></span>
                <span className="w-2 h-2 bg-kingdom-pink rounded-full animate-pulse shadow-[0_0_8px_#F9A8D4]" style={{animationDelay:'0.3s'}}></span>
                <span className="w-2 h-2 bg-kingdom-lavender rounded-full animate-pulse shadow-[0_0_8px_#C4B5FD]" style={{animationDelay:'0.6s'}}></span>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default Lobby;
