import React, { Suspense, lazy } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Disc3, Flag, Gift, PartyPopper } from 'lucide-react';
import { SoundToggle } from '@/components/ui';
import { stopSpeaking } from '@/games/randomizer/randomizerAudio';

const PartyDraw = lazy(() => import('@/games/partyDraw'));
const LuckyWheel = lazy(() => import('@/games/luckyWheel'));
const DuckRace = lazy(() => import('@/games/duckRace'));
const GiftDraw = lazy(() => import('@/games/giftDraw'));

const RANDOMIZER_TABS = [
  { id: 'partydraw', label: 'จับสลากทั้งงาน', Icon: PartyPopper },
  { id: 'luckywheel', label: 'วงล้อวัดดวง', Icon: Disc3 },
  { id: 'duckrace', label: 'แข่งเป็ดวัดดวง', Icon: Flag },
  { id: 'giftdraw', label: 'จับฉลากของขวัญ', Icon: Gift },
] as const;

type RandomizerId = (typeof RANDOMIZER_TABS)[number]['id'];

const SoloRandomizerPage: React.FC = () => {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();

  const activeId: RandomizerId =
    gameId === 'partydraw' || gameId === 'duckrace' || gameId === 'giftdraw'
      ? gameId
      : 'luckywheel';

  const handleBackHome = () => {
    stopSpeaking();
    navigate('/');
  };

  const handleSwitchTab = (id: RandomizerId) => {
    stopSpeaking();
    navigate(`/randomizer/${id}`, { replace: true });
  };

  return (
    <div className="flex flex-col flex-1 relative z-10 p-2 sm:p-4 max-w-4xl mx-auto w-full animate-fade-in">
      {/* Top Bar */}
      <header className="flex-between gap-2 pb-3 mb-3 border-b border-kingdom-gold/20">
        <button
          type="button"
          onClick={handleBackHome}
          className="btn py-2 px-3.5 min-h-[44px] text-[13px] bg-kingdom-midnight/85 border border-kingdom-lavender/25 text-kingdom-cream hover:border-kingdom-gold/50 inline-flex items-center gap-1.5"
        >
          <ArrowLeft size={16} />
          หน้าแรก
        </button>

        <div className="text-center min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-kingdom-gold">
            โหมดเล่นคนเดียว / เครื่องเดียว
          </p>
          <h1 className="font-display font-black text-sm sm:text-base text-kingdom-cream truncate">
            จับฉลาก & เกมสุ่ม
          </h1>
        </div>

        <SoundToggle />
      </header>

      {/* Game Switcher Tabs */}
      <nav
        aria-label="เลือกเกมสุ่ม"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4"
      >
        {RANDOMIZER_TABS.map(({ id, label, Icon }) => {
          const active = activeId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSwitchTab(id)}
              aria-pressed={active}
              className={`min-h-[44px] px-2.5 py-2 rounded-2xl border text-xs sm:text-sm font-bold transition-all active:scale-95 flex items-center justify-center gap-1.5 ${
                active
                  ? 'bg-kingdom-gold text-kingdom-deep border-kingdom-gold shadow-gold'
                  : 'bg-kingdom-deep/75 text-kingdom-lavender border-kingdom-lavender/20 hover:border-kingdom-gold/45 hover:text-kingdom-cream'
              }`}
            >
              <Icon size={16} className="shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Solo Game */}
      <main className="flex-1 flex flex-col">
        <Suspense
          fallback={
            <div className="flex-center flex-1 py-16">
              <div className="w-8 h-8 border-[3px] border-kingdom-gold/30 border-t-kingdom-gold rounded-full animate-spin" />
            </div>
          }
        >
          {activeId === 'partydraw' && <PartyDraw soloMode />}
          {activeId === 'luckywheel' && <LuckyWheel soloMode />}
          {activeId === 'duckrace' && <DuckRace soloMode />}
          {activeId === 'giftdraw' && <GiftDraw soloMode />}
        </Suspense>
      </main>
    </div>
  );
};

export default SoloRandomizerPage;
