import React, { useState, useMemo } from 'react';
import { Play, ShieldAlert, Shuffle, BookOpen, Search, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { pickRandomEligibleGame } from './gamePicker';
import { GameIcon } from '@/utils/kingdomIcons';
import { GAME_CATEGORIES, ALL_GAMES } from '@/utils/gameCatalog';

export const gameCategories = GAME_CATEGORIES;
export const allGames = ALL_GAMES;

interface GameSelectorProps {
  selectedGame: string;
  setSelectedGame: (game: string) => void;
  setShowTutorial: (show: boolean) => void;
  handleStartGame: () => void;
  playersCount: number;
  vibrateLight: () => void;
}

const ALL_CATEGORY = '__ALL__';

const GameSelector: React.FC<GameSelectorProps> = ({
  selectedGame,
  setSelectedGame,
  setShowTutorial,
  handleStartGame,
  playersCount,
  vibrateLight,
}) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>(ALL_CATEGORY);

  const handleRandomPick = () => {
    vibrateLight();
    const picked = pickRandomEligibleGame(allGames, Math.max(1, playersCount), selectedGame);
    if (picked) {
      setSelectedGame(picked.id);
    }
  };

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gameCategories
      .filter((cat) => activeCategory === ALL_CATEGORY || cat.label === activeCategory)
      .map((cat) => ({
        ...cat,
        games: cat.games.filter(
          (g) =>
            !q ||
            g.name.toLowerCase().includes(q) ||
            g.id.toLowerCase().includes(q) ||
            (g.shortName && g.shortName.toLowerCase().includes(q))
        ),
      }))
      .filter((cat) => cat.games.length > 0);
  }, [searchQuery, activeCategory]);

  const selectedGameObj = allGames.find((g) => g.id === selectedGame);
  const minP = selectedGameObj?.minPlayers ?? 2;
  const notEnough = playersCount < minP;

  return (
    <section className="flex flex-col gap-4 flex-1" aria-label="คลังเกมทั้งหมด">
      <div className="glass-panel p-4 sm:p-5 space-y-4 flex-1 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-kingdom-gold/5 rounded-full blur-3xl pointer-events-none" />

        {/* Header Row */}
        <div className="flex-between gap-2 flex-wrap">
          <h3 className="font-display font-black text-[15px] text-kingdom-cream tracking-wide flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-kingdom-gold animate-pulse" />
            เลือกเกม ({allGames.length} เกม)
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRandomPick}
              aria-label="สุ่มเกมที่เล่นได้ตามจำนวนผู้เล่น"
              className="text-[12px] font-bold text-kingdom-gold border border-kingdom-gold/45 rounded-full px-3.5 py-1.5 min-h-[38px] hover:bg-kingdom-gold/10 active:scale-95 transition-all inline-flex items-center gap-1.5"
            >
              <Shuffle size={13} strokeWidth={2.2} />
              สุ่มเกม
            </button>
            <button
              type="button"
              onClick={() => {
                vibrateLight();
                setShowTutorial(true);
              }}
              aria-label="ดูวิธีเล่นเกมที่เลือก"
              className="text-[12px] font-bold text-kingdom-pink border border-kingdom-pink/45 rounded-full px-3.5 py-1.5 min-h-[38px] hover:bg-kingdom-pink/10 active:scale-95 transition-colors inline-flex items-center gap-1.5"
            >
              <BookOpen size={14} strokeWidth={2} />
              วิธีเล่น
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <label htmlFor="game-library-search" className="sr-only">
            ค้นหาเกม
          </label>
          <Search
            size={16}
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-kingdom-lavender/70 pointer-events-none"
          />
          <input
            id="game-library-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาเกม เช่น ป๊อกเด้ง, หมาป่า, สปายฟอล..."
            className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-2xl bg-kingdom-deep/80 border border-kingdom-lavender/25 text-sm font-medium text-kingdom-cream placeholder:text-kingdom-lavender/50 focus:outline-none focus:border-kingdom-gold/70 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="ล้างคำค้นหา"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex-center text-kingdom-lavender hover:text-kingdom-cream"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="หมวดหมู่เกม">
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === ALL_CATEGORY}
            onClick={() => {
              vibrateLight();
              setActiveCategory(ALL_CATEGORY);
            }}
            className={`shrink-0 px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-bold border transition-all active:scale-95 ${
              activeCategory === ALL_CATEGORY
                ? 'bg-kingdom-gold text-kingdom-deep border-kingdom-gold shadow-gold'
                : 'bg-kingdom-deep/65 text-kingdom-lavender border-kingdom-lavender/20 hover:border-kingdom-gold/40'
            }`}
          >
            ทั้งหมด ({allGames.length})
          </button>
          {gameCategories.map((cat) => (
            <button
              key={cat.label}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.label}
              onClick={() => {
                vibrateLight();
                setActiveCategory(cat.label);
              }}
              className={`shrink-0 px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-bold border transition-all active:scale-95 ${
                activeCategory === cat.label
                  ? 'bg-kingdom-gold text-kingdom-deep border-kingdom-gold shadow-gold'
                  : 'bg-kingdom-deep/65 text-kingdom-lavender border-kingdom-lavender/20 hover:border-kingdom-gold/40'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Filtered Game Grids or Empty State */}
        {filteredCategories.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl bg-kingdom-deep/60 border border-kingdom-lavender/15 space-y-3">
            <p className="text-sm font-bold text-kingdom-cream">ไม่พบเกมที่ตรงกับ "{searchQuery}"</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory(ALL_CATEGORY);
              }}
              className="px-4 py-2 min-h-[40px] rounded-xl bg-kingdom-royal border border-kingdom-gold/50 text-kingdom-gold text-xs font-bold active:scale-95 transition-all"
            >
              แสดงเกมทั้งหมด
            </button>
          </div>
        ) : (
          filteredCategories.map((category) => (
            <div key={category.label}>
              <h4 className="mb-2.5 font-bold text-[11px] text-kingdom-lavender/80 tracking-wider border-b border-kingdom-lavender/15 pb-1">
                {category.label}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {category.games.map((game) => {
                  const isSelected = selectedGame === game.id;
                  const needsMore = playersCount < game.minPlayers;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      aria-pressed={isSelected}
                      className={`rounded-2xl p-3.5 min-h-[108px] flex flex-col items-center justify-center gap-2 border transition-all active:scale-95 relative overflow-hidden cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-b from-kingdom-royal/90 to-kingdom-midnight border-kingdom-gold shadow-gold'
                          : 'bg-kingdom-deep/55 border-kingdom-lavender/20 hover:border-kingdom-gold/45 hover:bg-kingdom-midnight/75'
                      }`}
                      onClick={() => {
                        vibrateLight();
                        setSelectedGame(game.id);
                      }}
                    >
                      {isSelected && (
                        <div className="absolute inset-0 bg-gradient-to-b from-kingdom-gold/12 to-transparent pointer-events-none" />
                      )}
                      <GameIcon gameId={game.id} size="lg" framed className="relative z-10" />
                      <span className="font-bold text-[13px] text-kingdom-cream relative z-10 text-center leading-tight">
                        {game.name}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md relative z-10 border ${
                          needsMore
                            ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                            : 'text-kingdom-lavender bg-kingdom-deep/80 border-kingdom-lavender/15'
                        }`}
                      >
                        ขั้นต่ำ {game.minPlayers} คน
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Primary Action Footer */}
      <div className="flex flex-col gap-3 pt-1 pb-6">
        <button
          type="button"
          className="min-h-[48px] py-3 px-4 rounded-2xl bg-kingdom-purple/25 border border-kingdom-lavender/35 hover:bg-kingdom-purple/40 text-kingdom-lavender font-bold text-[13px] flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-soft"
          onClick={() => {
            vibrateLight();
            navigate('/werewolf-moderator');
          }}
        >
          <ShieldAlert size={16} />
          โหมดผู้บรรยายหมาป่าออฟไลน์ (ไพ่จริง)
        </button>

        <button
          type="button"
          className="btn btn-primary w-full min-h-[54px] py-4 text-[16px] shadow-gold relative overflow-hidden group"
          onClick={handleStartGame}
          disabled={notEnough}
        >
          <div className="absolute inset-0 bg-white/15 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
          <span className="relative z-10 flex items-center justify-center gap-2 font-black">
            <Play size={18} fill="currentColor" />
            เริ่มเกม {selectedGameObj?.name || ''}
          </span>
        </button>

        {notEnough && (
          <motion.p
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            role="status"
            className="text-center text-[12px] font-bold text-rose-300 bg-rose-500/15 border border-rose-400/35 p-2.5 rounded-xl"
          >
            เกมนี้ต้องการผู้เล่นที่ออนไลน์อย่างน้อย {minP} คน (ตอนนี้ {playersCount} คน)
          </motion.p>
        )}
      </div>
    </section>
  );
};

export default GameSelector;
