import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Gift, Flame, ShieldCheck, Eye, EyeOff, RotateCcw, Shuffle, Dices } from 'lucide-react';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { NeonCard, GiantButton, HoldToRevealCard } from '@/components/ui';
import {
  SAMPLE_NAMES,
  GIFT_CHAOS_CARDS,
  PARTY_DARES,
  createDerangement,
  pickRandomItem,
  type GiftChaosCard,
  type GiftPair,
} from '../randomizer/randomizerLogic';
import {
  playSuspenseTick,
  playWinnerFanfare,
  announceWinnerVoice,
  stopSpeaking,
} from '../randomizer/randomizerAudio';
import { ParticipantManager, type GuideStep } from '../randomizer/ParticipantManager';

const GUIDE_STEPS: GuideStep[] = [
  { title: 'เลือกสไตล์จับฉลาก', desc: 'เลือกได้ 2 แบบ: "เปิดทีละคน" (จับคิวรับของขวัญหน้างาน) หรือ "จับคู่ Secret Santa" (รับประกันไม่มีใครได้ชื่อตัวเอง 100%)' },
  { title: 'เลือกโหมดปั่น หรือ โหมดปกติ (ไม่ปั่น)', desc: 'โหมดปกติ = แฟร์ๆ รับของขวัญตรงๆ; โหมดปั่น = แถมการ์ดป่วน (ขโมย/สลับ/โล่กันขโมย) หรือธีมของขวัญสุดฮา!' },
  { title: 'กดสุ่ม & ลุ้นเสียงประกาศ', desc: 'มีเสียงลุ้นตอนเขย่ากล่อง + เสียงพากย์ประกาศชื่อ และในโหมดจับคู่แต่ละคนกดค้างดูเฉพาะชื่อที่ตัวเองต้องให้ได้' },
];

interface QueueDrawResult {
  id: number;
  winner: string;
  chaosCard: GiftChaosCard | null;
}

const GiftDraw: React.FC<{ soloMode?: boolean }> = ({ soloMode = false }) => {
  const { roomId, roomData, userNickname, isHost } = useGame();
  const isRoomSynced = !soloMode && Boolean(roomId && roomData);
  const canControl = !isRoomSynced || isHost;
  const roomPlayers = useMemo(() => Object.keys(roomData?.players || {}), [roomData?.players]);

  const gameData = roomData?.gameData || {};

  const [localNames, setLocalNames] = useState<string[]>(() =>
    roomPlayers.length > 0 ? roomPlayers : SAMPLE_NAMES
  );
  const [localTab, setLocalTab] = useState<'queue' | 'pair'>('queue');
  const [localChaosMode, setLocalChaosMode] = useState(true);
  const [localDrawn, setLocalDrawn] = useState<Array<{ name: string; cardTitle?: string }>>([]);
  const [localLatestDraw, setLocalLatestDraw] = useState<QueueDrawResult | null>(null);
  const [localPairs, setLocalPairs] = useState<GiftPair[]>([]);
  const [localRevealAll, setLocalRevealAll] = useState(false);
  const [localDare, setLocalDare] = useState<string | null>(null);

  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isShaking, setIsShaking] = useState(false);
  const [shownDraw, setShownDraw] = useState<QueueDrawResult | null>(null);
  const [soloPeekGiver, setSoloPeekGiver] = useState<string | null>(null);
  const lastDrawIdRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const names: string[] = isRoomSynced
    ? Array.isArray(gameData.names)
      ? gameData.names
      : roomPlayers
    : localNames;
  const tab: 'queue' | 'pair' = isRoomSynced ? (gameData.tab || 'queue') : localTab;
  const chaosMode: boolean = isRoomSynced ? (gameData.chaosMode ?? true) : localChaosMode;
  const drawnList: Array<{ name: string; cardTitle?: string }> = isRoomSynced
    ? (gameData.drawnList || [])
    : localDrawn;
  const latestDraw: QueueDrawResult | null = isRoomSynced ? (gameData.latestDraw || null) : localLatestDraw;
  const pairs: GiftPair[] = isRoomSynced ? (gameData.pairs || []) : localPairs;
  const revealAllPairs: boolean = isRoomSynced ? Boolean(gameData.revealAllPairs) : localRevealAll;
  const currentDare: string | null = isRoomSynced ? (gameData.dare || null) : localDare;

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

  useEffect(() => {
    if (isRoomSynced && isHost && roomId && !Array.isArray(gameData.names) && roomPlayers.length > 0) {
      void roomStore.patchGameData(roomId, {
        names: roomPlayers,
        tab: 'queue',
        chaosMode: true,
        drawnList: [],
        pairs: [],
        revealAllPairs: false,
      });
    }
  }, [isRoomSynced, isHost, roomId, gameData.names, roomPlayers]);

  const patchState = (patch: Record<string, unknown>) => {
    if (isRoomSynced && roomId) {
      void roomStore.patchGameData(roomId, patch);
    } else {
      if ('names' in patch) setLocalNames(patch.names as string[]);
      if ('tab' in patch) setLocalTab(patch.tab as 'queue' | 'pair');
      if ('chaosMode' in patch) setLocalChaosMode(Boolean(patch.chaosMode));
      if ('drawnList' in patch) setLocalDrawn((patch.drawnList as Array<{ name: string; cardTitle?: string }>) || []);
      if ('latestDraw' in patch) setLocalLatestDraw((patch.latestDraw as QueueDrawResult | null) ?? null);
      if ('pairs' in patch) setLocalPairs((patch.pairs as GiftPair[]) || []);
      if ('revealAllPairs' in patch) setLocalRevealAll(Boolean(patch.revealAllPairs));
      if ('dare' in patch) setLocalDare((patch.dare as string | null) ?? null);
    }
  };

  // Animate gift-box shake + ticks whenever a new queue draw arrives
  useEffect(() => {
    if (!latestDraw || latestDraw.id === lastDrawIdRef.current) return;
    lastDrawIdRef.current = latestDraw.id;
    clearTimers();

    timersRef.current.push(
      window.setTimeout(() => {
        setIsShaking(true);
        setShownDraw(null);
      }, 0)
    );

    [150, 320, 500, 700, 920, 1180].forEach((ms, i) => {
      timersRef.current.push(window.setTimeout(() => playSuspenseTick(640 + i * 50), ms));
    });

    timersRef.current.push(
      window.setTimeout(() => {
        setIsShaking(false);
        setShownDraw(latestDraw);
        playWinnerFanfare();
        const extra = latestDraw.chaosCard ? ` ได้การ์ด ${latestDraw.chaosCard.title}` : '';
        announceWinnerVoice(`${latestDraw.winner}${extra}`, ttsEnabled, 'คิวรับของขวัญ ได้แก่');
      }, 1450)
    );
  }, [latestDraw, ttsEnabled]);

  const alreadyDrawnSet = new Set(drawnList.map((d) => d.name));
  const remainingPool = names.filter((n) => !alreadyDrawnSet.has(n));

  const handleDrawNext = () => {
    if (!canControl || isShaking || remainingPool.length === 0) return;
    const winner = pickRandomItem(remainingPool);
    if (!winner) return;
    const chaosCard = chaosMode ? pickRandomItem(GIFT_CHAOS_CARDS) : null;
    const nextDraw: QueueDrawResult = { id: Date.now(), winner, chaosCard };
    patchState({
      latestDraw: nextDraw,
      drawnList: [
        ...drawnList,
        { name: winner, ...(chaosCard ? { cardTitle: chaosCard.title } : {}) },
      ],
      dare: null,
    });
  };

  const handleResetQueue = () => {
    clearTimers();
    setIsShaking(false);
    setShownDraw(null);
    patchState({ drawnList: [], latestDraw: null, dare: null });
  };

  const handleGeneratePairs = () => {
    if (!canControl || names.length < 2) return;
    const generated = createDerangement(names, { chaosMode });
    setSoloPeekGiver(null);
    patchState({ pairs: generated, revealAllPairs: false });
    playWinnerFanfare();
    announceWinnerVoice('จับคู่ของขวัญเรียบร้อยแล้ว กดดูชื่อผู้รับของตัวเองได้เลย', ttsEnabled, '');
  };

  const handlePickDare = () => {
    const dare = pickRandomItem(PARTY_DARES);
    if (!dare) return;
    patchState({ dare });
    if (ttsEnabled) announceWinnerVoice(dare, true, 'ภารกิจคือ');
  };

  const myPair = userNickname ? pairs.find((p) => p.giver === userNickname) : null;

  return (
    <div className="flex-1 flex flex-col gap-4 py-3 px-2 animate-fade-in pb-10">
      <NeonCard color="pink" className="p-4 sm:p-5 space-y-4">
        <div className="text-center">
          <h2 className="font-display font-black text-xl text-kingdom-cream">🎁 จับฉลากของขวัญ</h2>
          <p className="text-xs text-kingdom-lavender">
            เลือกเล่นได้ทั้งแบบปกติแฟร์ๆ และแบบปั่นๆ ป่วนของขวัญ!
          </p>
        </div>

        {/* Mode Switcher: Queue vs Secret Santa Pairs */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-950/70 border border-slate-800">
          <button
            type="button"
            onClick={() => canControl && patchState({ tab: 'queue' })}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold transition-all ${
              tab === 'queue'
                ? 'bg-kingdom-gold text-kingdom-deep shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🎁 เปิดทีละคน
          </button>
          <button
            type="button"
            onClick={() => canControl && patchState({ tab: 'pair' })}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold transition-all ${
              tab === 'pair'
                ? 'bg-kingdom-gold text-kingdom-deep shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🤫 จับคู่ใครให้ใคร
          </button>
        </div>

        {/* Chaos vs Normal Toggle */}
        {canControl && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => patchState({ chaosMode: false })}
              className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                !chaosMode
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <ShieldCheck size={14} /> โหมดปกติ (ไม่ปั่น)
            </button>
            <button
              type="button"
              onClick={() => patchState({ chaosMode: true })}
              className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                chaosMode
                  ? 'bg-pink-500/20 border-pink-400/60 text-pink-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <Flame size={14} /> โหมดปั่น (ป่วน!)
            </button>
          </div>
        )}

        {/* ─── TAB 1: QUEUE / ONE-BY-ONE DRAW ─── */}
        {tab === 'queue' && (
          <div className="space-y-4">
            <div className="flex flex-col items-center justify-center py-4">
              <div
                className={`text-7xl select-none transition-transform ${
                  isShaking ? 'animate-bounce scale-110' : ''
                }`}
              >
                🎁
              </div>
              <p className="text-xs font-bold text-slate-400 mt-2">
                เหลือรอจับ {remainingPool.length} / {names.length} คน
              </p>
            </div>

            {shownDraw && !isShaking && (
              <div className="p-4 rounded-2xl bg-kingdom-gold/15 border border-kingdom-gold/60 text-center space-y-2.5 animate-fade-in">
                <p className="text-[11px] font-black text-kingdom-gold uppercase tracking-widest">
                  🎉 คิวที่ {drawnList.length} ได้แก่
                </p>
                <p className="font-display font-black text-3xl text-white">{shownDraw.winner}</p>

                {shownDraw.chaosCard && (
                  <div className="p-3 rounded-xl bg-pink-950/60 border border-pink-500/40 space-y-1">
                    <p className="text-sm font-black text-pink-300">
                      {shownDraw.chaosCard.icon} {shownDraw.chaosCard.title}
                    </p>
                    <p className="text-xs text-pink-100/90 leading-relaxed">
                      {shownDraw.chaosCard.desc}
                    </p>
                  </div>
                )}

                {currentDare && (
                  <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs font-bold text-amber-200">
                    🔥 ภารกิจเสริม: {currentDare}
                  </div>
                )}

                {canControl && (
                  <button
                    type="button"
                    onClick={handlePickDare}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-pink-600/25 border border-pink-400/50 text-pink-200 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Dices size={14} /> สุ่มภารกิจปั่นๆ แถมท้าย
                  </button>
                )}
              </div>
            )}

            {canControl ? (
              <div className="flex gap-2">
                <GiantButton
                  color="pink"
                  onClick={handleDrawNext}
                  disabled={isShaking || remainingPool.length === 0}
                  className="flex-1"
                >
                  <Gift size={18} />
                  {isShaking
                    ? 'กำลังเขย่ากล่อง...'
                    : remainingPool.length === 0
                    ? 'จับครบทุกคนแล้ว!'
                    : 'จับฉลากคนถัดไป!'}
                </GiantButton>
                {drawnList.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetQueue}
                    aria-label="เริ่มจับใหม่ทั้งหมด"
                    className="px-4 rounded-2xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white active:scale-95"
                  >
                    <RotateCcw size={18} />
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400 text-center font-bold">รอ Host กดจับฉลาก...</p>
            )}

            {drawnList.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                  ลำดับที่จับได้แล้ว ({drawnList.length})
                </p>
                <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  {drawnList.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                    >
                      <span className="font-bold text-white">
                        #{idx + 1} {item.name}
                      </span>
                      {item.cardTitle && (
                        <span className="text-[11px] font-bold text-pink-300 truncate">{item.cardTitle}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 2: SECRET SANTA PAIRS (GUARANTEED DERANGEMENT) ─── */}
        {tab === 'pair' && (
          <div className="space-y-4">
            {canControl && (
              <div className="flex gap-2">
                <GiantButton
                  color="amber"
                  onClick={handleGeneratePairs}
                  disabled={names.length < 2}
                  className="flex-1"
                >
                  <Shuffle size={18} />
                  {pairs.length > 0 ? 'สุ่มจับคู่ใหม่' : 'สุ่มจับคู่ใครให้ใคร!'}
                </GiantButton>
                {pairs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => patchState({ revealAllPairs: !revealAllPairs })}
                    className="px-3.5 rounded-2xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {revealAllPairs ? <EyeOff size={15} /> : <Eye size={15} />}
                    {revealAllPairs ? 'ซ่อน' : 'เฉลยทั้งหมด'}
                  </button>
                )}
              </div>
            )}

            {pairs.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4 bg-slate-950/60 rounded-2xl border border-slate-800">
                รับประกัน 100% ไม่มีใครจับได้ชื่อตัวเอง (ต้องมีอย่างน้อย 2 คน)
              </p>
            ) : revealAllPairs ? (
              <div className="space-y-2">
                {pairs.map((p) => (
                  <div
                    key={p.giver}
                    className="p-3 rounded-xl bg-slate-900 border border-kingdom-gold/30 space-y-1"
                  >
                    <p className="text-sm font-black text-white">
                      🎁 {p.giver} <span className="text-kingdom-gold">→</span> {p.receiver}
                    </p>
                    {p.theme && (
                      <p className="text-[11px] text-pink-300 font-bold">😈 ธีมปั่น: {p.theme}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : isRoomSynced && myPair ? (
              <HoldToRevealCard placeholderText="กดค้างไว้เพื่อดูว่าคุณต้องให้ของขวัญใคร">
                <div className="text-center space-y-2">
                  <p className="text-xs font-bold text-kingdom-lavender">คุณ ({myPair.giver}) ต้องให้ของขวัญกับ</p>
                  <p className="font-display font-black text-3xl text-kingdom-gold">{myPair.receiver}</p>
                  {myPair.theme && (
                    <p className="text-xs font-bold text-pink-300 bg-pink-950/60 border border-pink-500/40 px-3 py-1.5 rounded-xl">
                      😈 ธีมของขวัญ: {myPair.theme}
                    </p>
                  )}
                </div>
              </HoldToRevealCard>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-kingdom-lavender text-center font-bold">
                  แตะชื่อตัวเองเพื่อแอบดู (ส่งมือถือวนทีละคน) หรือกด "เฉลยทั้งหมด":
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {pairs.map((p) => (
                    <button
                      key={p.giver}
                      type="button"
                      onClick={() => setSoloPeekGiver(soloPeekGiver === p.giver ? null : p.giver)}
                      className={`min-h-[44px] p-2.5 rounded-xl border text-xs font-bold transition-all ${
                        soloPeekGiver === p.giver
                          ? 'bg-kingdom-gold/20 border-kingdom-gold text-kingdom-gold'
                          : 'bg-slate-900 border-slate-700 text-slate-200'
                      }`}
                    >
                      {p.giver}
                    </button>
                  ))}
                </div>
                {soloPeekGiver && (() => {
                  const found = pairs.find((p) => p.giver === soloPeekGiver);
                  if (!found) return null;
                  return (
                    <HoldToRevealCard placeholderText={`กดค้างไว้เพื่อดูของ ${found.giver}`}>
                      <div className="text-center space-y-2">
                        <p className="text-xs text-kingdom-lavender">{found.giver} ต้องให้ของขวัญกับ</p>
                        <p className="font-display font-black text-3xl text-kingdom-gold">{found.receiver}</p>
                        {found.theme && (
                          <p className="text-xs font-bold text-pink-300">😈 ธีม: {found.theme}</p>
                        )}
                      </div>
                    </HoldToRevealCard>
                  );
                })()}
              </div>
            )}
          </div>
        )}
      </NeonCard>

      <NeonCard color="slate" className="p-4">
        <ParticipantManager
          names={names}
          onChangeNames={(next) => patchState({ names: next })}
          canEdit={canControl && !isShaking}
          roomPlayers={roomPlayers}
          ttsEnabled={ttsEnabled}
          onToggleTts={() => {
            if (ttsEnabled) stopSpeaking();
            setTtsEnabled((v) => !v);
          }}
          guideTitle="🎁 วิธีเล่น จับฉลากของขวัญ"
          guideSteps={GUIDE_STEPS}
        />
      </NeonCard>
    </div>
  );
};

export default GiftDraw;
