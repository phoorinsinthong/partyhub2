import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Flag, Dices, Trophy, Skull, Play } from 'lucide-react';
import { useGame } from '@/contexts/GameContext';
import { roomStore } from '@/store';
import { NeonCard, GiantButton } from '@/components/ui';
import {
  SAMPLE_NAMES,
  PARTY_DARES,
  pickRandomItem,
  generateRaceSimulation,
  type RaceSimulation,
} from '../randomizer/randomizerLogic';
import {
  playSuspenseTick,
  playWinnerFanfare,
  announceWinnerVoice,
  stopSpeaking,
} from '../randomizer/randomizerAudio';
import { ParticipantManager, type GuideStep } from '../randomizer/ParticipantManager';

const GUIDE_STEPS: GuideStep[] = [
  { title: 'ใส่รายชื่อนักวิ่ง', desc: 'ดึงชื่อเพื่อนจากห้องอัตโนมัติ หรือพิมพ์ชื่อเองได้เลย (รองรับ 2 คนขึ้นไป)' },
  { title: 'เลือกกติกาหาผู้ชนะหรือผู้โชคร้าย', desc: 'เลือกได้ว่าจะเอา "คนเข้าเส้นชัยคนแรก" หรือ "คนเข้าบ๊วย (ผู้โชคร้าย)"' },
  { title: 'กดปล่อยตัว & ลุ้นเหตุการณ์ปั่นๆ', desc: 'ระหว่างทางมีติดเทอร์โบ สะดุดเปลือกกล้วย แอบงีบ! ลุ้นได้ทั้งเสียงเชียร์และเสียงประกาศชื่อ' },
];

interface SyncedRace {
  id: number;
  simulation: RaceSimulation;
}

const DuckRace: React.FC<{ soloMode?: boolean }> = ({ soloMode = false }) => {
  const { roomId, roomData, isHost } = useGame();
  const isRoomSynced = !soloMode && Boolean(roomId && roomData);
  const canControl = !isRoomSynced || isHost;
  const roomPlayers = useMemo(() => Object.keys(roomData?.players || {}), [roomData?.players]);

  const gameData = roomData?.gameData || {};

  const [localNames, setLocalNames] = useState<string[]>(() =>
    roomPlayers.length > 0 ? roomPlayers : SAMPLE_NAMES
  );
  const [localMode, setLocalMode] = useState<'first' | 'last'>('first');
  const [localRace, setLocalRace] = useState<SyncedRace | null>(null);
  const [localDare, setLocalDare] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  const names: string[] = isRoomSynced
    ? Array.isArray(gameData.names)
      ? gameData.names
      : roomPlayers
    : localNames;
  const raceMode: 'first' | 'last' = isRoomSynced ? (gameData.raceMode || 'first') : localMode;
  const activeRace: SyncedRace | null = isRoomSynced ? (gameData.race || null) : localRace;
  const currentDare: string | null = isRoomSynced ? (gameData.dare || null) : localDare;

  const [frameIdx, setFrameIdx] = useState(0);
  const [isRacing, setIsRacing] = useState(false);
  const [liveEvent, setLiveEvent] = useState<string>('');
  const [announcedWinner, setAnnouncedWinner] = useState<string | null>(null);
  const lastRaceIdRef = useRef<number>(0);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    if (isRoomSynced && isHost && roomId && !Array.isArray(gameData.names) && roomPlayers.length > 0) {
      void roomStore.patchGameData(roomId, { names: roomPlayers, raceMode: 'first' });
    }
  }, [isRoomSynced, isHost, roomId, gameData.names, roomPlayers]);

  const patchState = (patch: Record<string, unknown>) => {
    if (isRoomSynced && roomId) {
      void roomStore.patchGameData(roomId, patch);
    } else {
      if ('names' in patch) setLocalNames(patch.names as string[]);
      if ('raceMode' in patch) setLocalMode(patch.raceMode as 'first' | 'last');
      if ('race' in patch) setLocalRace((patch.race as SyncedRace | null) ?? null);
      if ('dare' in patch) setLocalDare((patch.dare as string | null) ?? null);
    }
  };

  // Animate precomputed frames deterministically so all players watch the exact same race
  useEffect(() => {
    if (!activeRace || activeRace.id === lastRaceIdRef.current) return;
    lastRaceIdRef.current = activeRace.id;

    const frames = activeRace.simulation.frames;
    if (!frames || frames.length === 0) return;

    const startTimer = window.setTimeout(() => {
      setIsRacing(true);
      setFrameIdx(0);
      setLiveEvent('🏁 ปล่อยตัวแล้ว! ลุยยย!');
      setAnnouncedWinner(null);
    }, 0);

    let step = 0;
    const interval = window.setInterval(() => {
      step += 1;
      if (step >= frames.length) {
        window.clearInterval(interval);
        setIsRacing(false);
        const winName = activeRace.simulation.winner;
        setAnnouncedWinner(winName);
        playWinnerFanfare();
        announceWinnerVoice(
          winName,
          ttsEnabled,
          activeRace.simulation.mode === 'last' ? 'ผู้เข้าบ๊วยสุดปั่น ได้แก่' : 'ผู้ชนะเข้าเส้นชัย ได้แก่'
        );
        return;
      }
      setFrameIdx(step);
      playSuspenseTick(580 + Math.min(400, step * 14));
      if (frames[step].eventText) {
        setLiveEvent(frames[step].eventText!);
      }
    }, 170);

    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(interval);
    };
  }, [activeRace, ttsEnabled]);

  const handleStartRace = () => {
    if (!canControl || isRacing || names.length < 2) return;
    const simulation = generateRaceSimulation(names, raceMode);
    patchState({
      race: { id: Date.now(), simulation },
      dare: null,
    });
  };

  const handlePickDare = () => {
    const dare = pickRandomItem(PARTY_DARES);
    if (!dare) return;
    patchState({ dare });
    if (ttsEnabled) {
      announceWinnerVoice(dare, true, 'ภารกิจคือ');
    }
  };

  const currentPositions =
    activeRace?.simulation.frames[Math.min(frameIdx, activeRace.simulation.frames.length - 1)]?.positions || {};
  const racers = activeRace?.simulation.racers || names.map((name, i) => ({
    name,
    emoji: ['🦆', '🐎', '🐢', '🐸', '🦄', '🐧', '🦖', '🐙'][i % 8],
    color: '#f59e0b',
  }));

  return (
    <div className="flex-1 flex flex-col gap-4 py-3 px-2 animate-fade-in pb-10">
      <NeonCard color="blue" className="p-4 sm:p-5 space-y-4">
        <div className="text-center">
          <h2 className="font-display font-black text-xl text-kingdom-cream">🦆 แข่งเป็ดวัดดวง</h2>
          <p className="text-xs text-kingdom-lavender">
            {raceMode === 'first' ? 'ใครเข้าเส้นชัยคนแรกชนะ!' : 'ใครเข้าบ๊วยสุดโดนเลย!'}
          </p>
        </div>

        {/* Live Event Ticker */}
        {liveEvent && (
          <div className="px-3.5 py-2 rounded-xl bg-kingdom-gold/15 border border-kingdom-gold/40 text-center text-xs font-extrabold text-kingdom-gold">
            📢 {liveEvent}
          </div>
        )}

        {/* Race Track */}
        <div className="space-y-2.5 bg-slate-950/70 p-3 rounded-2xl border border-slate-800 relative">
          <div
            aria-hidden="true"
            className="absolute top-2 bottom-2 right-5 w-1 border-r-2 border-dashed border-kingdom-gold/50 pointer-events-none"
          />
          {racers.map((r) => {
            const pct = Math.min(100, Math.max(0, currentPositions[r.name] ?? 0));
            const isWin = announcedWinner === r.name && !isRacing;
            return (
              <div key={r.name} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className={isWin ? 'text-kingdom-gold font-black' : 'text-slate-200'}>
                    {r.name} {isWin && (raceMode === 'last' ? '💀' : '🏆')}
                  </span>
                  <span className="text-slate-500 text-[10px]">{Math.round(pct)}%</span>
                </div>
                <div className="relative h-8 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex items-center px-2">
                  <div
                    className="h-full absolute left-0 top-0 opacity-20 transition-all duration-150"
                    style={{ width: `${pct}%`, backgroundColor: r.color }}
                  />
                  <div
                    className="relative z-10 text-xl transition-all duration-150 ease-linear select-none"
                    style={{ marginLeft: `calc(${Math.min(pct, 88)}% )` }}
                  >
                    {r.emoji}
                  </div>
                  <Flag size={13} className="ml-auto text-kingdom-gold/50 shrink-0" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Winner Card */}
        {announcedWinner && !isRacing && (
          <div className="w-full p-4 rounded-2xl bg-kingdom-gold/15 border border-kingdom-gold/60 text-center space-y-2.5 animate-fade-in">
            <p className="text-[11px] font-black text-kingdom-gold uppercase tracking-widest">
              {raceMode === 'last' ? '💀 ผู้เข้าบ๊วยสุดปั่น ได้แก่' : '🏆 ผู้ชนะเข้าเส้นชัย ได้แก่'}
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

        {/* Controls */}
        {canControl ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => patchState({ raceMode: 'first' })}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  raceMode === 'first'
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <Trophy size={14} /> หาคนเข้าที่ 1
              </button>
              <button
                type="button"
                onClick={() => patchState({ raceMode: 'last' })}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  raceMode === 'last'
                    ? 'bg-pink-500/20 border-pink-400/60 text-pink-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <Skull size={14} /> หาคนเข้าบ๊วย
              </button>
            </div>

            <GiantButton
              color="emerald"
              onClick={handleStartRace}
              disabled={isRacing || names.length < 2}
              className="w-full"
            >
              <Play size={18} />
              {isRacing ? 'กำลังแข่งกันสุดมันส์...' : names.length < 2 ? 'ต้องมีอย่างน้อย 2 ชื่อ' : 'ปล่อยตัวเลย!'}
            </GiantButton>
          </div>
        ) : (
          <p className="text-xs text-slate-400 font-bold text-center">รอ Host กดปล่อยตัว...</p>
        )}
      </NeonCard>

      <NeonCard color="slate" className="p-4">
        <ParticipantManager
          names={names}
          onChangeNames={(next) => patchState({ names: next })}
          canEdit={canControl && !isRacing}
          roomPlayers={roomPlayers}
          ttsEnabled={ttsEnabled}
          onToggleTts={() => {
            if (ttsEnabled) stopSpeaking();
            setTtsEnabled((v) => !v);
          }}
          guideTitle="🦆 วิธีเล่น แข่งเป็ดวัดดวง"
          guideSteps={GUIDE_STEPS}
        />
      </NeonCard>
    </div>
  );
};

export default DuckRace;
