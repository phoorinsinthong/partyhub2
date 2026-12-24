import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Flame,
  Gift,
  PartyPopper,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { NeonCard, GiantButton } from '@/components/ui';
import { buildInviteUrl } from '@/utils/inviteLink';
import {
  GIFT_CHAOS_CARDS,
  PARTY_CHARACTERS,
  PARTY_DARES,
  SAMPLE_NAMES,
  buildSpotlightPath,
  pickRandomItem,
  type PartyDrawWinner,
} from '../randomizer/randomizerLogic';
import {
  announceWinnerVoice,
  playSuspenseTick,
  playWinnerFanfare,
  stopSpeaking,
} from '../randomizer/randomizerAudio';
import { ParticipantManager, type GuideStep } from '../randomizer/ParticipantManager';

interface PartyDrawProps {
  soloMode?: boolean;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    title: 'เปิดหน้าจอใหญ่ + สแกน QR',
    desc: 'กดปุ่ม "QR ขึ้นจอ" ให้ทุกคนสแกนเข้ามา (หรือพิมพ์/วางรายชื่อเองก็ได้) — ทุกคนจะกลายเป็นตัวละครเดินเล่นรอบต้นคริสต์มาส!',
  },
  {
    title: 'ตั้งชื่อของรางวัล & เลือกโหมด',
    desc: 'ใส่ชื่อของรางวัลประจำรอบได้ เลือกได้ทั้ง "โหมดปกติ" และ "โหมดปั่น" (แถมการ์ดป่วน/ภารกิจ)',
  },
  {
    title: 'ลุ้นพร้อมกันทุกจอ!',
    desc: 'กด "สุ่มผู้โชคดี!" ไฟสปอตไลท์จะวิ่งลุ้นพร้อมกันทุกเครื่อง และมือถือของคนที่ถูกเลือกจะเด้งแจ้งเตือนสีทองเต็มจอทันที!',
  },
];

const SNOW_FLAKES = Array.from({ length: 18 }, (_, i) => ({
  left: `${((i * 19 + 7) % 94) + 3}%`,
  top: `${((i * 29 + 11) % 80) + 5}%`,
  size: 4 + (i % 4) * 2,
  delay: `${(i % 6) * 0.45}s`,
}));

const PartyDraw: React.FC<PartyDrawProps> = ({ soloMode = false }) => {
  const { roomId, roomData, userNickname } = useGame();
  const isRoomSynced = !soloMode && Boolean(roomId && roomData);
  const isHost = isRoomSynced ? roomData?.host === userNickname : true;
  const canControl = !isRoomSynced || isHost;

  const roomPlayers = useMemo(() => {
    if (!roomData?.players) return [];
    return Object.entries(roomData.players)
      .filter(([, p]: [string, any]) => p?.online !== false)
      .map(([key, p]: [string, any]) => p?.name || key);
  }, [roomData]);

  const gameData = roomData?.gameData || {};

  // Local state for Solo mode
  const [localNames, setLocalNames] = useState<string[]>(SAMPLE_NAMES);
  const [localPrize, setLocalPrize] = useState('รางวัลใหญ่ประจำงาน 🎁');
  const [localChaosMode, setLocalChaosMode] = useState(false);
  const [localRemoveAfter, setLocalRemoveAfter] = useState(true);
  const [localLatestDraw, setLocalLatestDraw] = useState<PartyDrawWinner | null>(null);
  const [localHistory, setLocalHistory] = useState<Array<{ winner: string; prize: string; cardTitle?: string }>>([]);
  const [localDare, setLocalDare] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [showQrModal, setShowQrModal] = useState(false);

  const names: string[] = isRoomSynced
    ? Array.isArray(gameData.names)
      ? gameData.names
      : roomPlayers
    : localNames;
  const prize: string = isRoomSynced ? (gameData.prize ?? 'รางวัลใหญ่ประจำงาน 🎁') : localPrize;
  const chaosMode: boolean = isRoomSynced ? Boolean(gameData.chaosMode) : localChaosMode;
  const removeAfterPick: boolean = isRoomSynced ? (gameData.removeAfterPick ?? true) : localRemoveAfter;
  const latestDraw: PartyDrawWinner | null = isRoomSynced ? (gameData.latestDraw || null) : localLatestDraw;
  const history: Array<{ winner: string; prize: string; cardTitle?: string }> = isRoomSynced
    ? (gameData.history || [])
    : localHistory;
  const currentDare: string | null = isRoomSynced ? (gameData.dare || null) : localDare;

  // Stage animation state
  const [isDrawing, setIsDrawing] = useState(false);
  const [spotlightName, setSpotlightName] = useState<string | null>(null);
  const [announcedDraw, setAnnouncedDraw] = useState<PartyDrawWinner | null>(null);
  const [showPersonalWinAlert, setShowPersonalWinAlert] = useState(false);
  const lastDrawIdRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
      stopSpeaking();
    };
  }, []);

  // Initialize room state once Host enters; also keep room players synced if Host hasn't customized
  useEffect(() => {
    if (isRoomSynced && isHost && roomId && !Array.isArray(gameData.names) && roomPlayers.length > 0) {
      void roomStore.patchGameData(roomId, {
        names: roomPlayers,
        prize: 'รางวัลใหญ่ประจำงาน 🎁',
        chaosMode: false,
        removeAfterPick: true,
        history: [],
      });
    }
  }, [isRoomSynced, isHost, roomId, gameData.names, roomPlayers]);

  const patchState = (patch: Record<string, unknown>) => {
    if (isRoomSynced && roomId) {
      void roomStore.patchGameData(roomId, patch);
    } else {
      if ('names' in patch) setLocalNames(patch.names as string[]);
      if ('prize' in patch) setLocalPrize(String(patch.prize ?? ''));
      if ('chaosMode' in patch) setLocalChaosMode(Boolean(patch.chaosMode));
      if ('removeAfterPick' in patch) setLocalRemoveAfter(Boolean(patch.removeAfterPick));
      if ('latestDraw' in patch) setLocalLatestDraw((patch.latestDraw as PartyDrawWinner | null) ?? null);
      if ('history' in patch) {
        setLocalHistory((patch.history as Array<{ winner: string; prize: string; cardTitle?: string }>) || []);
      }
      if ('dare' in patch) setLocalDare((patch.dare as string | null) ?? null);
    }
  };

  // Spotlight sweep replay across all clients
  useEffect(() => {
    if (!latestDraw || latestDraw.id === lastDrawIdRef.current) return;
    lastDrawIdRef.current = latestDraw.id;
    clearTimers();

    const path = latestDraw.spotlightPath?.length ? latestDraw.spotlightPath : [latestDraw.winner];

    timersRef.current.push(
      window.setTimeout(() => {
        setIsDrawing(true);
        setAnnouncedDraw(null);
        setShowPersonalWinAlert(false);
      }, 0)
    );

    let elapsed = 80;
    path.forEach((targetName, idx) => {
      const isLast = idx === path.length - 1;
      // Gradually slow down the spotlight jumps for maximum suspense
      const stepDelay = 95 + Math.floor((idx / Math.max(1, path.length - 1)) * 210);
      elapsed += stepDelay;

      timersRef.current.push(
        window.setTimeout(() => {
          setSpotlightName(targetName);
          if (!isLast) {
            playSuspenseTick(600 + idx * 24);
          } else {
            setIsDrawing(false);
            setAnnouncedDraw(latestDraw);
            playWinnerFanfare();
            const prizeText = latestDraw.prize ? ` รับรางวัล ${latestDraw.prize}` : '';
            const cardText = latestDraw.chaosCard ? ` พร้อมการ์ด ${latestDraw.chaosCard.title}` : '';
            announceWinnerVoice(`${latestDraw.winner}${prizeText}${cardText}`, ttsEnabled, 'ขอแสดงความยินดีกับ');

            // Light up the winner's own phone in Room mode!
            if (isRoomSynced && userNickname && latestDraw.winner === userNickname) {
              setShowPersonalWinAlert(true);
              if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate([120, 60, 120, 60, 240]);
              }
            }
          }
        }, elapsed)
      );
    });
  }, [latestDraw, ttsEnabled, isRoomSynced, userNickname]);

  const wonSet = useMemo(() => new Set(history.map((h) => h.winner)), [history]);
  const eligiblePool = useMemo(
    () => (removeAfterPick ? names.filter((n) => !wonSet.has(n)) : names),
    [names, removeAfterPick, wonSet]
  );

  const handleDraw = () => {
    if (!canControl || isDrawing || eligiblePool.length === 0) return;
    const winner = pickRandomItem(eligiblePool);
    if (!winner) return;
    const chaosCard = chaosMode ? pickRandomItem(GIFT_CHAOS_CARDS) : null;
    const spotlightPath = buildSpotlightPath(eligiblePool, winner, Math.min(20, Math.max(12, eligiblePool.length * 2)));
    const nextDraw: PartyDrawWinner = {
      id: Date.now(),
      winner,
      prize: prize.trim() || `รางวัลรอบที่ ${history.length + 1}`,
      chaosCard,
      spotlightPath,
      drawnAt: Date.now(),
    };

    patchState({
      latestDraw: nextDraw,
      history: [
        { winner, prize: nextDraw.prize, ...(chaosCard ? { cardTitle: chaosCard.title } : {}) },
        ...history,
      ].slice(0, 50),
      dare: null,
    });
  };

  const handleResetHistory = () => {
    clearTimers();
    setIsDrawing(false);
    setSpotlightName(null);
    setAnnouncedDraw(null);
    setShowPersonalWinAlert(false);
    patchState({ history: [], latestDraw: null, dare: null });
  };

  const handlePickDare = () => {
    const dare = pickRandomItem(PARTY_DARES);
    if (!dare) return;
    patchState({ dare });
    if (ttsEnabled) announceWinnerVoice(dare, true, 'ภารกิจพิเศษคือ');
  };

  // Position characters in a cozy festive ring around the Christmas tree stage
  const stageCharacters = useMemo(() => {
    const visible = names.slice(0, 24);
    const total = visible.length;
    return visible.map((name, idx) => {
      const angle = (idx / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
      const radiusX = total > 10 ? (idx % 2 === 0 ? 41 : 28) : 37;
      const radiusY = total > 10 ? (idx % 2 === 0 ? 39 : 26) : 35;
      const leftPct = 50 + Math.cos(angle) * radiusX;
      const topPct = 52 + Math.sin(angle) * radiusY;
      return {
        name,
        emoji: PARTY_CHARACTERS[idx % PARTY_CHARACTERS.length],
        leftPct,
        topPct,
        hasWon: removeAfterPick && wonSet.has(name),
        bobDelay: `${(idx % 7) * 0.28}s`,
      };
    });
  }, [names, removeAfterPick, wonSet]);

  const inviteUrl = roomId ? buildInviteUrl(roomId) : '';

  return (
    <div className="flex-1 flex flex-col gap-4 py-3 px-2 animate-fade-in pb-10">
      {/* Personal Winner Phone Alert Overlay (lights up the winner's screen!) */}
      {showPersonalWinAlert && announcedDraw && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="คุณคือผู้โชคดี"
          className="fixed inset-0 z-[110] flex items-center justify-center p-5 bg-gradient-to-b from-amber-500/95 via-kingdom-purple/95 to-kingdom-deep/95 backdrop-blur-md animate-fade-in"
          onClick={() => setShowPersonalWinAlert(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-kingdom-deep/90 border-2 border-kingdom-gold p-6 text-center space-y-4 shadow-gold"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-6xl animate-bounce">🎉🏆🎉</div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-kingdom-gold">
              YOU ARE THE WINNER!
            </p>
            <h3 className="font-display font-black text-3xl text-white">
              ยินดีด้วย {announcedDraw.winner}!
            </h3>
            <p className="text-sm font-bold text-amber-200 bg-amber-500/20 border border-amber-400/40 rounded-2xl px-4 py-2.5">
              🎁 {announcedDraw.prize}
            </p>
            {announcedDraw.chaosCard && (
              <div className="p-3 rounded-2xl bg-pink-950/70 border border-pink-400/50 space-y-1">
                <p className="text-sm font-black text-pink-200">
                  {announcedDraw.chaosCard.icon} {announcedDraw.chaosCard.title}
                </p>
                <p className="text-xs text-pink-100/90">{announcedDraw.chaosCard.desc}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowPersonalWinAlert(false)}
              className="w-full min-h-[48px] rounded-2xl bg-kingdom-gold text-kingdom-deep font-black text-base active:scale-95 transition-transform"
            >
              เย้! รับทราบ 🎉
            </button>
          </div>
        </div>
      )}

      {/* Stage QR Modal for Big-Screen / Projector Mode */}
      {showQrModal && isRoomSynced && roomId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="QR Code สแกนเข้าเวทีจับสลาก"
          className="fixed inset-0 z-[100] flex items-center justify-center p-5 bg-slate-950/85 backdrop-blur-sm"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-xs rounded-3xl bg-kingdom-midnight border border-kingdom-gold/50 p-6 flex flex-col items-center gap-4 shadow-gold relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="ปิดหน้าต่าง QR"
              onClick={() => setShowQrModal(false)}
              className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-slate-800 text-slate-300 flex-center"
            >
              <X size={16} />
            </button>
            <div className="text-center">
              <p className="text-[11px] font-bold text-kingdom-gold uppercase tracking-widest">
                สแกนเข้าเวทีจับสลาก
              </p>
              <p className="font-display font-black text-2xl tracking-[0.25em] text-white mt-0.5">
                {roomId}
              </p>
            </div>
            <div className="p-3.5 bg-white rounded-2xl shadow-lg">
              <QRCodeSVG value={inviteUrl} size={196} level="M" />
            </div>
            <p className="text-xs text-kingdom-lavender text-center">
              ทุกคนสแกนใส่ชื่อ ตัวละครจะโผล่เดินรอบต้นคริสต์มาสทันที!
            </p>
          </div>
        </div>
      )}

      <NeonCard color="amber" className="p-4 sm:p-5 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display font-black text-xl text-kingdom-cream flex items-center gap-2">
              <PartyPopper size={20} className="text-kingdom-gold shrink-0" />
              จับสลากทั้งงาน
            </h2>
            <p className="text-xs text-kingdom-lavender mt-0.5">
              ลุ้นพร้อมกันทุกจอ คนได้รางวัลเด้งเตือนบนมือถือทันที!
            </p>
          </div>
          {isRoomSynced && roomId && (
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-kingdom-gold/15 border border-kingdom-gold/45 text-kingdom-gold text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
            >
              <QrCode size={15} />
              QR ขึ้นจอ
            </button>
          )}
        </div>

        {/* Festive Animated Party Stage */}
        <div className="relative w-full h-[270px] sm:h-[310px] rounded-3xl overflow-hidden border border-kingdom-gold/35 bg-gradient-to-b from-[#0b1332] via-[#172554] to-[#1e1b4b] shadow-inner">
          {/* Twinkling Snow / Starlight Particles */}
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
            {SNOW_FLAKES.map((f, idx) => (
              <span
                key={idx}
                className="absolute rounded-full bg-white/60 animate-pulse"
                style={{
                  left: f.left,
                  top: f.top,
                  width: f.size,
                  height: f.size,
                  animationDelay: f.delay,
                }}
              />
            ))}
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white/10 to-transparent" />
          </div>

          {/* Center Festive Tree */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none z-10">
            <div className="w-24 h-24 rounded-full bg-kingdom-gold/15 blur-2xl absolute" />
            <span className="text-5xl sm:text-6xl drop-shadow-[0_0_20px_rgba(245,196,81,0.65)] select-none">
              🎄
            </span>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-kingdom-deep/80 border border-kingdom-gold/40 text-[10px] font-black text-kingdom-gold whitespace-nowrap">
              รอสุ่ม {eligiblePool.length} / {names.length} คน
            </span>
          </div>

          {/* Walking / Orbiting Characters */}
          {stageCharacters.map((ch) => {
            const isLit = spotlightName === ch.name;
            const isWinnerNow = !isDrawing && announcedDraw?.winner === ch.name;
            const isMe = isRoomSynced && userNickname === ch.name;
            return (
              <div
                key={ch.name}
                style={{
                  left: `${ch.leftPct}%`,
                  top: `${ch.topPct}%`,
                  animationDelay: ch.bobDelay,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-150 ${
                  isLit || isWinnerNow
                    ? 'z-30 scale-125'
                    : ch.hasWon
                    ? 'z-10 opacity-35 grayscale'
                    : 'z-20'
                }`}
              >
                <div
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-xl sm:text-2xl border-2 transition-all ${
                    isLit || isWinnerNow
                      ? 'bg-kingdom-gold/30 border-kingdom-gold shadow-[0_0_24px_rgba(245,196,81,0.95)] animate-bounce'
                      : isMe
                      ? 'bg-emerald-500/25 border-emerald-400/80 shadow'
                      : 'bg-slate-900/80 border-white/25'
                  }`}
                >
                  {ch.emoji}
                </div>
                <span
                  className={`mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold max-w-[74px] truncate leading-tight ${
                    isLit || isWinnerNow
                      ? 'bg-kingdom-gold text-kingdom-deep shadow'
                      : isMe
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-950/85 text-white border border-white/10'
                  }`}
                >
                  {ch.name}
                </span>
              </div>
            );
          })}

          {names.length > 24 && (
            <div className="absolute bottom-2 right-3 px-2.5 py-1 rounded-full bg-slate-950/80 border border-slate-700 text-[10px] font-bold text-slate-300 z-20">
              +{names.length - 24} คนในรายชื่อ
            </div>
          )}
        </div>

        {/* Winner Result Banner */}
        {announcedDraw && !isDrawing && (
          <div className="p-4 rounded-2xl bg-kingdom-gold/15 border border-kingdom-gold/60 text-center space-y-2.5 animate-fade-in">
            <p className="text-[11px] font-black text-kingdom-gold uppercase tracking-widest flex items-center justify-center gap-1.5">
              <Trophy size={14} /> ผู้โชคดีประจำรอบนี้ ได้แก่
            </p>
            <p className="font-display font-black text-3xl text-white drop-shadow">
              {announcedDraw.winner}
            </p>
            <p className="text-xs font-bold text-amber-200 inline-flex items-center gap-1 bg-amber-500/15 border border-amber-400/35 px-3 py-1 rounded-full">
              <Gift size={13} /> {announcedDraw.prize}
            </p>

            {announcedDraw.chaosCard && (
              <div className="p-3 rounded-xl bg-pink-950/60 border border-pink-500/45 space-y-1 text-left">
                <p className="text-xs font-black text-pink-200">
                  {announcedDraw.chaosCard.icon} {announcedDraw.chaosCard.title}
                </p>
                <p className="text-[11px] text-pink-100/90 leading-relaxed">
                  {announcedDraw.chaosCard.desc}
                </p>
              </div>
            )}

            {currentDare && (
              <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-400/45 text-xs font-bold text-purple-200">
                🔥 ภารกิจพิเศษ: {currentDare}
              </div>
            )}

            {canControl && (
              <button
                type="button"
                onClick={handlePickDare}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-pink-600/25 border border-pink-400/50 text-pink-200 text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-pink-600/35 active:scale-95 transition-all"
              >
                <Dices size={14} /> สุ่มภารกิจปั่นๆ ให้ {announcedDraw.winner}
              </button>
            )}
          </div>
        )}

        {/* Controls */}
        {canControl ? (
          <div className="space-y-3">
            {/* Prize Label Input */}
            <div className="space-y-1">
              <label htmlFor="partydraw-prize" className="text-[11px] font-bold text-kingdom-lavender">
                ชื่อของรางวัลรอบนี้ (ไม่บังคับ)
              </label>
              <input
                id="partydraw-prize"
                type="text"
                value={prize}
                onChange={(e) => patchState({ prize: e.target.value })}
                placeholder="เช่น รางวัลที่ 1 ทองคำ, ของขวัญปาร์ตี้..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-kingdom-gold/70"
              />
            </div>

            {/* Normal vs Chaos Mode + Remove After Pick */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => patchState({ chaosMode: !chaosMode })}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  chaosMode
                    ? 'bg-pink-500/20 border-pink-400/60 text-pink-200'
                    : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                }`}
              >
                {chaosMode ? (
                  <>
                    <Flame size={14} /> โหมดปั่น: เปิด
                  </>
                ) : (
                  <>
                    <ShieldCheck size={14} /> โหมดปกติ (ไม่ปั่น)
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => patchState({ removeAfterPick: !removeAfterPick })}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  removeAfterPick
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <Sparkles size={14} /> กันชื่อซ้ำ: {removeAfterPick ? 'เปิด' : 'ปิด'}
              </button>
            </div>

            <div className="flex gap-2">
              <GiantButton
                color="amber"
                onClick={handleDraw}
                disabled={isDrawing || eligiblePool.length === 0}
                className="flex-1"
              >
                <PartyPopper size={18} />
                {isDrawing
                  ? 'ไฟสปอตไลท์กำลังวิ่งลุ้น...'
                  : eligiblePool.length === 0
                  ? 'สุ่มครบทุกคนแล้ว!'
                  : 'สุ่มผู้โชคดี!'}
              </GiantButton>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetHistory}
                  aria-label="รีเซ็ตรอบสุ่มใหม่"
                  className="px-3.5 rounded-2xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white inline-flex items-center justify-center"
                >
                  <RotateCcw size={18} />
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400 font-bold text-center">
            รอ Host กดสุ่มบนจอใหญ่... (ถ้าชื่อคุณได้รางวัล มือถือจะเด้งเตือนทันที!)
          </p>
        )}

        {/* Winner History */}
        {history.length > 0 && (
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              รายชื่อผู้โชคดี ({history.length} รางวัล)
            </p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {history.map((item, idx) => (
                <div
                  key={`${item.winner}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-xs"
                >
                  <span className="font-extrabold text-white truncate">
                    🏆 {item.winner}
                  </span>
                  <span className="text-[11px] font-bold text-kingdom-gold truncate">
                    {item.prize}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </NeonCard>

      <NeonCard color="slate" className="p-4">
        <ParticipantManager
          names={names}
          onChangeNames={(next) => patchState({ names: next })}
          canEdit={canControl && !isDrawing}
          roomPlayers={roomPlayers}
          ttsEnabled={ttsEnabled}
          onToggleTts={() => {
            if (ttsEnabled) stopSpeaking();
            setTtsEnabled((v) => !v);
          }}
          guideTitle="วิธีเล่น จับสลากทั้งงาน (Party Lucky Draw)"
          guideSteps={GUIDE_STEPS}
        />
      </NeonCard>
    </div>
  );
};

export default PartyDraw;
