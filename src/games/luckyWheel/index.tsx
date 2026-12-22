import React, { useState, useEffect, useRef, useMemo } from 'react';
import { RotateCw, Sparkles, Dices, Flame, RotateCcw } from 'lucide-react';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { NeonCard, GiantButton } from '@/components/ui';
import {
  SAMPLE_NAMES,
  WHEEL_COLORS,
  PARTY_DARES,
  pickRandomItem,
} from '../randomizer/randomizerLogic';
import {
  playSuspenseTick,
  playTrollNudge,
  playWinnerFanfare,
  announceWinnerVoice,
  stopSpeaking,
} from '../randomizer/randomizerAudio';
import { ParticipantManager, type GuideStep } from '../randomizer/ParticipantManager';

const GUIDE_STEPS: GuideStep[] = [
  { title: 'ใส่รายชื่อผู้ร่วมสนุก', desc: 'ถ้าเล่นในห้องระบบจะดึงชื่อเพื่อนมาให้อัตโนมัติ หรือพิมพ์เพิ่ม/ลบชื่อเองได้ทันที' },
  { title: 'เลือกโหมดปั่น (Troll Mode)', desc: 'เปิดโหมดปั่นเพื่อให้วงล้อแกล้งทำท่าจะหยุดแล้วกระตุกเลยไปอีกช่องให้ลุ้นเสียวเล่น!' },
  { title: 'กดหมุนวงล้อ & ลุ้นเสียงประกาศ', desc: 'กดหมุนแล้วฟังเสียงติ๊ก-ติ๊ก พร้อมเสียงพากย์ประกาศชื่อ และกดสุ่มบทลงโทษแถมท้ายได้เลย' },
];

interface SpinState {
  id: number;
  winner: string;
  targetRotation: number;
  trollFakeout: boolean;
  nudgeDeg: number;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

const LuckyWheel: React.FC<{ soloMode?: boolean }> = ({ soloMode = false }) => {
  const { roomId, roomData, isHost } = useGame();
  const isRoomSynced = !soloMode && Boolean(roomId && roomData);
  const canControl = !isRoomSynced || isHost;
  const roomPlayers = useMemo(() => Object.keys(roomData?.players || {}), [roomData?.players]);

  const gameData = roomData?.gameData || {};

  // Local state (used directly in Solo mode, mirrored from gameData in Room mode)
  const [localNames, setLocalNames] = useState<string[]>(() =>
    roomPlayers.length > 0 ? roomPlayers : SAMPLE_NAMES
  );
  const [localTrollMode, setLocalTrollMode] = useState(true);
  const [localRemoveAfter, setLocalRemoveAfter] = useState(false);
  const [localSpin, setLocalSpin] = useState<SpinState | null>(null);
  const [localHistory, setLocalHistory] = useState<string[]>([]);
  const [localDare, setLocalDare] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  // Synced state view
  const names: string[] = isRoomSynced
    ? Array.isArray(gameData.names)
      ? gameData.names
      : roomPlayers
    : localNames;
  const trollMode: boolean = isRoomSynced ? (gameData.trollMode ?? true) : localTrollMode;
  const removeAfterPick: boolean = isRoomSynced ? Boolean(gameData.removeAfterPick) : localRemoveAfter;
  const activeSpin: SpinState | null = isRoomSynced ? (gameData.spinState || null) : localSpin;
  const history: string[] = isRoomSynced ? (gameData.history || []) : localHistory;
  const currentDare: string | null = isRoomSynced ? (gameData.dare || null) : localDare;

  // Animation state
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [trollBanner, setTrollBanner] = useState(false);
  const [announcedWinner, setAnnouncedWinner] = useState<string | null>(null);
  const lastSpinIdRef = useRef<number>(0);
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

  // Initialize names in Room mode once Host enters
  useEffect(() => {
    if (isRoomSynced && isHost && roomId && !Array.isArray(gameData.names) && roomPlayers.length > 0) {
      void roomStore.patchGameData(roomId, {
        names: roomPlayers,
        trollMode: true,
        removeAfterPick: false,
        history: [],
      });
    }
  }, [isRoomSynced, isHost, roomId, gameData.names, roomPlayers]);

  const patchState = (patch: Record<string, unknown>) => {
    if (isRoomSynced && roomId) {
      void roomStore.patchGameData(roomId, patch);
    } else {
      if ('names' in patch) setLocalNames(patch.names as string[]);
      if ('trollMode' in patch) setLocalTrollMode(Boolean(patch.trollMode));
      if ('removeAfterPick' in patch) setLocalRemoveAfter(Boolean(patch.removeAfterPick));
      if ('spinState' in patch) setLocalSpin((patch.spinState as SpinState | null) ?? null);
      if ('history' in patch) setLocalHistory((patch.history as string[]) || []);
      if ('dare' in patch) setLocalDare((patch.dare as string | null) ?? null);
    }
  };

  // Play wheel animation + suspense ticks whenever a new spin arrives (works identically on Solo & Room clients)
  useEffect(() => {
    if (!activeSpin || activeSpin.id === lastSpinIdRef.current) return;
    lastSpinIdRef.current = activeSpin.id;
    clearTimers();

    const firstStop = activeSpin.trollFakeout
      ? activeSpin.targetRotation - activeSpin.nudgeDeg
      : activeSpin.targetRotation;

    timersRef.current.push(
      window.setTimeout(() => {
        setIsSpinning(true);
        setTrollBanner(false);
        setAnnouncedWinner(null);
        setRotation(firstStop);
      }, 0)
    );

    // Schedule decelerating suspense ticks over ~3.4s
    const tickSchedule = [120, 240, 380, 540, 720, 930, 1180, 1460, 1780, 2140, 2550, 3000];
    tickSchedule.forEach((ms, i) => {
      timersRef.current.push(
        window.setTimeout(() => {
          playSuspenseTick(680 + i * 25);
        }, ms)
      );
    });

    const finalize = () => {
      setIsSpinning(false);
      setAnnouncedWinner(activeSpin.winner);
      playWinnerFanfare();
      announceWinnerVoice(activeSpin.winner, ttsEnabled, 'วงล้อเลือกได้แก่');
    };

    if (activeSpin.trollFakeout) {
      timersRef.current.push(
        window.setTimeout(() => {
          setTrollBanner(true);
          playTrollNudge();
          setRotation(activeSpin.targetRotation);
        }, 3550)
      );
      timersRef.current.push(window.setTimeout(finalize, 4450));
    } else {
      timersRef.current.push(window.setTimeout(finalize, 3600));
    }
  }, [activeSpin, ttsEnabled]);

  const handleSpin = () => {
    if (!canControl || isSpinning || names.length < 2) return;
    const sliceDeg = 360 / names.length;
    const winnerIdx = Math.floor(Math.random() * names.length);
    const winner = names[winnerIdx];

    // Pointer is at top (0 deg). To land slice center at 0 deg: rotate clockwise by (360 - centerAngle).
    const sliceCenter = winnerIdx * sliceDeg + sliceDeg / 2;
    const currentMod = ((rotation % 360) + 360) % 360;
    const desiredMod = (360 - sliceCenter + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const extraSpins = 5 * 360;
    const targetRotation = rotation + extraSpins + delta;

    const trollFakeout = trollMode && names.length >= 2 && Math.random() < 0.55;
    const nudgeDeg = sliceDeg * 0.85;

    const nextSpin: SpinState = {
      id: Date.now(),
      winner,
      targetRotation,
      trollFakeout,
      nudgeDeg,
    };

    const nextHistory = [winner, ...history].slice(0, 15);
    const nextNames = removeAfterPick ? names.filter((n) => n !== winner) : names;

    patchState({
      spinState: nextSpin,
      history: nextHistory,
      dare: null,
      ...(removeAfterPick ? { pendingRemove: winner } : {}),
    });

    // Delay removing winner from wheel until after animation finishes so slices don't jump mid-spin
    if (removeAfterPick) {
      timersRef.current.push(
        window.setTimeout(() => {
          patchState({ names: nextNames });
        }, trollFakeout ? 4600 : 3750)
      );
    }
  };

  const handlePickDare = () => {
    const dare = pickRandomItem(PARTY_DARES);
    if (!dare) return;
    patchState({ dare });
    if (ttsEnabled) {
      announceWinnerVoice(dare, true, 'ภารกิจคือ');
    }
  };

  const wheelNames = names.length > 0 ? names : ['เพิ่มรายชื่อ'];
  const sliceDeg = 360 / wheelNames.length;

  return (
    <div className="flex-1 flex flex-col gap-4 py-3 px-2 animate-fade-in pb-10">
      {/* Wheel Stage */}
      <NeonCard color="amber" className="p-4 sm:p-5 flex flex-col items-center gap-4">
        <div className="text-center">
          <h2 className="font-display font-black text-xl text-kingdom-cream">🎡 วงล้อวัดดวง</h2>
          <p className="text-xs text-kingdom-lavender">
            {trollMode ? 'โหมดปั่นเปิดอยู่ — ระวังวงล้อลื่นเลยช่อง! 😈' : 'โหมดสุ่มปกติ ยุติธรรม 100%'}
          </p>
        </div>

        {/* SVG Wheel + Top Pointer */}
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center my-1">
          {/* Pointer */}
          <div
            aria-hidden="true"
            className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[22px] border-l-transparent border-r-transparent border-t-kingdom-gold drop-shadow-[0_2px_8px_rgba(245,196,81,0.8)]"
          />
          <div
            className="w-full h-full rounded-full border-4 border-kingdom-gold/70 shadow-[0_0_30px_rgba(245,196,81,0.25)] overflow-hidden"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: isSpinning
                ? trollBanner
                  ? 'transform 0.75s cubic-bezier(0.22, 1.4, 0.36, 1)'
                  : 'transform 3.4s cubic-bezier(0.12, 0.85, 0.18, 1)'
                : 'none',
            }}
          >
            <svg viewBox="0 0 240 240" className="w-full h-full">
              {wheelNames.map((label, idx) => {
                const startAngle = idx * sliceDeg;
                const endAngle = startAngle + sliceDeg;
                const midAngle = startAngle + sliceDeg / 2;
                const textPos = polarToCartesian(120, 120, 74, midAngle);
                const color = WHEEL_COLORS[idx % WHEEL_COLORS.length];
                return (
                  <g key={`${label}-${idx}`}>
                    {wheelNames.length === 1 ? (
                      <circle cx="120" cy="120" r="118" fill={color} />
                    ) : (
                      <path
                        d={buildSlicePath(120, 120, 118, startAngle, endAngle)}
                        fill={color}
                        stroke="#0f172a"
                        strokeWidth="2"
                      />
                    )}
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      fill="#ffffff"
                      fontSize={wheelNames.length > 10 ? '9' : '12'}
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle}, ${textPos.x}, ${textPos.y})`}
                    >
                      {label.length > 9 ? `${label.slice(0, 8)}…` : label}
                    </text>
                  </g>
                );
              })}
              <circle cx="120" cy="120" r="20" fill="#10172F" stroke="#F5C451" strokeWidth="3" />
              <text x="120" y="121" fill="#F5C451" fontSize="14" textAnchor="middle" dominantBaseline="middle">
                ★
              </text>
            </svg>
          </div>
        </div>

        {/* Troll Fakeout Toast */}
        {trollBanner && (
          <div className="px-4 py-1.5 rounded-full bg-pink-500/20 border border-pink-400/50 text-pink-300 text-xs font-black animate-bounce">
            😈 อุ๊ย! วงล้อลื่นเลยไปอีกช่อง!
          </div>
        )}

        {/* Winner Result Card */}
        {announcedWinner && !isSpinning && (
          <div className="w-full p-4 rounded-2xl bg-kingdom-gold/15 border border-kingdom-gold/60 text-center space-y-2.5 animate-fade-in">
            <p className="text-[11px] font-black text-kingdom-gold uppercase tracking-widest">
              🎉 ผู้ถูกเลือก ได้แก่
            </p>
            <p className="font-display font-black text-3xl text-white drop-shadow">{announcedWinner}</p>

            {currentDare && (
              <div className="p-3 rounded-xl bg-pink-950/60 border border-pink-500/40 text-xs font-bold text-pink-200">
                🔥 ภารกิจ: {currentDare}
              </div>
            )}

            {canControl && (
              <button
                type="button"
                onClick={handlePickDare}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-pink-600/25 border border-pink-400/50 text-pink-200 text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-pink-600/35 active:scale-95 transition-all"
              >
                <Dices size={14} /> สุ่มภารกิจ/บทลงโทษปั่นๆ ให้ {announcedWinner}
              </button>
            )}
          </div>
        )}

        {/* Mode Toggles & Spin CTA */}
        {canControl ? (
          <div className="w-full space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => patchState({ trollMode: !trollMode })}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  trollMode
                    ? 'bg-pink-500/20 border-pink-400/60 text-pink-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <Flame size={14} /> โหมดปั่น: {trollMode ? 'เปิด' : 'ปิด'}
              </button>
              <button
                type="button"
                onClick={() => patchState({ removeAfterPick: !removeAfterPick })}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  removeAfterPick
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <Sparkles size={14} /> คัดออกหลังสุ่ม: {removeAfterPick ? 'เปิด' : 'ปิด'}
              </button>
            </div>

            <GiantButton
              color="amber"
              onClick={handleSpin}
              disabled={isSpinning || names.length < 2}
              className="w-full"
            >
              <RotateCw size={18} className={isSpinning ? 'animate-spin' : ''} />
              {isSpinning ? 'กำลังหมุนลุ้น...' : names.length < 2 ? 'ต้องมีอย่างน้อย 2 ชื่อ' : 'หมุนวงล้อเลย!'}
            </GiantButton>
          </div>
        ) : (
          <p className="text-xs text-slate-400 font-bold">รอ Host กดหมุนวงล้อ...</p>
        )}
      </NeonCard>

      {/* Participant Manager */}
      <NeonCard color="slate" className="p-4">
        <ParticipantManager
          names={names}
          onChangeNames={(next) => patchState({ names: next })}
          canEdit={canControl && !isSpinning}
          roomPlayers={roomPlayers}
          ttsEnabled={ttsEnabled}
          onToggleTts={() => {
            if (ttsEnabled) stopSpeaking();
            setTtsEnabled((v) => !v);
          }}
          guideTitle="🎡 วิธีเล่น วงล้อวัดดวง"
          guideSteps={GUIDE_STEPS}
        />
      </NeonCard>

      {/* History */}
      {history.length > 0 && (
        <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-400 uppercase tracking-wider">
              ประวัติการสุ่ม ({history.length})
            </span>
            {canControl && (
              <button
                type="button"
                onClick={() => patchState({ history: [], dare: null })}
                className="text-[11px] font-bold text-slate-400 hover:text-white inline-flex items-center gap-1"
              >
                <RotateCcw size={12} /> ล้างประวัติ
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {history.map((h, i) => (
              <span
                key={`${h}-${i}`}
                className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold text-kingdom-gold"
              >
                #{history.length - i} {h}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default LuckyWheel;
