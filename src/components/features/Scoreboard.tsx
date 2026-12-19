import React, { useState, useEffect } from 'react';
import { roomStore } from '@/store';
import { Trophy, Crown, X, Trash2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GAME_NAMES } from '@/utils/gameCatalog';
import { PlayerAvatar } from '@/components/ui';

export async function recordWin(roomId: string, winnerName: string, gameName: string) {
  await roomStore.recordWin(roomId, winnerName, gameName);
}

interface ScoreEntry {
  name: string;
  wins: number;
  games: Record<string, number>;
}

interface ScoreboardPlayerMeta {
  avatar?: string;
  avatarColor?: string;
}

interface ScoreboardProps {
  roomId: string;
  isHost?: boolean;
  players?: Record<string, ScoreboardPlayerMeta>;
}

const RANK_LABELS = ['อันดับ 1', 'อันดับ 2', 'อันดับ 3'];

const Scoreboard: React.FC<ScoreboardProps> = ({ roomId, isHost = false, players }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleReset = async () => {
    if (roomId) await roomStore.resetScoreboard(roomId);
    setConfirmReset(false);
    setIsOpen(false);
  };

  useEffect(() => {
    if (!roomId) return;
    const unsub = roomStore.adapter.subscribe(`rooms/${roomId}/scoreboard`, (exists, data) => {
      if (!exists || !data) {
        setScores([]);
        return;
      }
      const list: ScoreEntry[] = Object.entries(data as Record<string, any>)
        .map(([name, info]) => ({
          name,
          wins: info?.wins || 0,
          games: info?.games || {},
        }))
        .sort((a, b) => b.wins - a.wins);
      setScores(list);
    });
    return () => unsub();
  }, [roomId]);

  if (scores.length === 0) return null;

  // Arrange top 3 in classic podium order: [2nd, 1st, 3rd]
  const podiumSlots = [
    scores[1] ? { entry: scores[1], rank: 2, height: 'h-16', tone: 'from-kingdom-lavender/30 to-kingdom-royal/40 border-kingdom-lavender/45 text-kingdom-lavender' } : null,
    scores[0] ? { entry: scores[0], rank: 1, height: 'h-24', tone: 'from-kingdom-gold/35 to-amber-500/20 border-kingdom-gold/70 text-kingdom-gold' } : null,
    scores[2] ? { entry: scores[2], rank: 3, height: 'h-12', tone: 'from-kingdom-pink/25 to-kingdom-purple/35 border-kingdom-pink/45 text-kingdom-pink' } : null,
  ].filter((slot): slot is NonNullable<typeof slot> => Boolean(slot));

  return (
    <>
      {/* Mini scoreboard pill button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="เปิดตารางคะแนนปาร์ตี้"
        className="inline-flex items-center gap-1.5 bg-kingdom-midnight/90 border border-kingdom-gold/45 px-3.5 py-2 min-h-[38px] rounded-full shadow-gold hover:bg-kingdom-royal/70 active:scale-95 transition-all"
      >
        <Crown size={14} strokeWidth={2.2} className="text-kingdom-gold" />
        <span className="text-[12px] font-bold text-kingdom-cream max-w-[110px] truncate">
          {scores[0]?.name}
        </span>
        <span className="text-[11px] font-black text-kingdom-gold bg-kingdom-deep/80 px-1.5 py-0.5 rounded-full">
          {scores[0]?.wins}
        </span>
      </button>

      {/* Full Party Podium & Scoreboard Modal */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex-center p-4 sm:p-6 bg-kingdom-deep/85 backdrop-blur-md"
            onClick={() => setIsOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 20 }}
              transition={{ duration: 0.18 }}
              className="bg-kingdom-midnight/95 border border-kingdom-gold/40 rounded-3xl p-5 w-full max-w-[390px] max-h-[82vh] flex flex-col shadow-kingdom-lg"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-kingdom-gold/15 border border-kingdom-gold/50 flex-center text-kingdom-gold">
                    <Trophy size={16} strokeWidth={2.2} />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-[16px] text-kingdom-cream leading-tight">
                      ทำเนียบแชมป์ปาร์ตี้
                    </h3>
                    <p className="text-[11px] text-kingdom-lavender/80 font-medium">
                      คะแนนรวมทุกเกมในห้องนี้
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="ปิดหน้าต่างคะแนน"
                  onClick={() => setIsOpen(false)}
                  className="w-10 h-10 rounded-xl bg-kingdom-deep/80 border border-kingdom-lavender/20 flex-center text-kingdom-lavender hover:text-kingdom-cream active:scale-95 transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Top 3 Magical Podium */}
              {podiumSlots.length > 0 && (
                <div className="grid grid-cols-3 items-end gap-2.5 mb-5 pt-3 px-1">
                  {podiumSlots.map(({ entry, rank, height, tone }) => {
                    const meta = players?.[entry.name];
                    return (
                      <div key={entry.name} className="flex flex-col items-center">
                        <div className="relative mb-2">
                          {rank === 1 && (
                            <motion.div
                              animate={{ y: [0, -3, 0] }}
                              transition={{ duration: 2, repeat: Infinity }}
                              className="absolute -top-4 left-1/2 -translate-x-1/2 text-kingdom-gold drop-shadow-[0_0_8px_rgba(245,196,81,0.8)]"
                            >
                              <Crown size={18} strokeWidth={2.4} />
                            </motion.div>
                          )}
                          <PlayerAvatar
                            seed={meta?.avatar}
                            gradient={meta?.avatarColor}
                            name={entry.name}
                            size={rank === 1 ? 'md' : 'sm'}
                            ring={rank === 1 ? 'gold' : 'lavender'}
                          />
                        </div>
                        <p className="text-[12px] font-bold text-kingdom-cream truncate max-w-[96px] mb-1">
                          {entry.name}
                        </p>
                        <div
                          className={`w-full ${height} rounded-t-2xl border-t border-x bg-gradient-to-b ${tone} flex flex-col items-center justify-center px-1`}
                        >
                          <span className="text-[10px] font-extrabold opacity-90">
                            {RANK_LABELS[rank - 1]}
                          </span>
                          <span className="font-display font-black text-[18px] leading-tight">
                            {entry.wins}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Full Scores Breakdown */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
                {scores.map((player, idx) => {
                  const meta = players?.[player.name];
                  return (
                    <div
                      key={player.name}
                      className={`flex items-center gap-3 p-3 rounded-2xl border ${
                        idx === 0
                          ? 'bg-kingdom-gold/10 border-kingdom-gold/40'
                          : 'bg-kingdom-deep/65 border-kingdom-lavender/15'
                      }`}
                    >
                      <span className="text-[12px] font-black w-6 text-center text-kingdom-gold">
                        #{idx + 1}
                      </span>
                      <PlayerAvatar
                        seed={meta?.avatar}
                        gradient={meta?.avatarColor}
                        name={player.name}
                        size="xs"
                        ring={idx === 0 ? 'gold' : 'lavender'}
                      />
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-[13px] text-kingdom-cream block truncate">
                          {player.name}
                        </span>
                        {Object.keys(player.games).length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {Object.entries(player.games).map(([game, count]) => (
                              <span
                                key={game}
                                className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-kingdom-midnight/90 text-kingdom-lavender px-1.5 py-0.5 rounded-md border border-kingdom-lavender/15"
                              >
                                <Sparkles size={9} className="text-kingdom-gold" />
                                {GAME_NAMES[game] || game} ×{count}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="text-center shrink-0">
                        <span className="font-display font-black text-[18px] text-kingdom-gold block leading-none">
                          {player.wins}
                        </span>
                        <span className="text-[10px] font-bold text-kingdom-lavender/75">ชนะ</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reset button for host */}
              {isHost && (
                <div className="mt-4 pt-3 border-t border-kingdom-lavender/15">
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="flex items-center justify-center gap-1.5 w-full min-h-[44px] py-2.5 rounded-xl text-[13px] font-bold text-rose-300 bg-rose-500/15 border border-rose-400/40 hover:bg-rose-500/25 active:scale-[0.99] transition-all"
                    >
                      <Trash2 size={14} /> รีเซ็ตคะแนนปาร์ตี้ทั้งหมด
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="bg-kingdom-deep border border-kingdom-lavender/25 text-kingdom-cream font-bold rounded-xl flex-1 min-h-[44px] py-2.5 text-[13px]"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="flex-1 min-h-[44px] py-2.5 rounded-xl text-[13px] font-black text-white bg-rose-600 hover:bg-rose-500 active:scale-[0.99] transition-all"
                      >
                        ยืนยันรีเซ็ต
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Scoreboard;
