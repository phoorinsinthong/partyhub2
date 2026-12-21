import React from 'react';
import { GiantButton, HoldToRevealCard } from '@/components/ui';

export const RevealPhase = ({
  iAmFakeArtist, secretCategory, secretSyllables, secretWord, colorMap, userNickname,
  isHost, handleStartDrawing
}) => (
  <div className="flex-1 flex flex-col items-center justify-center p-4 bg-slate-950 text-slate-200 animate-fade-in">
    <h2 className="font-black text-[22px] uppercase tracking-widest text-slate-300 mb-6 drop-shadow-md">บทบาทของคุณ</h2>
    <div className="w-full max-w-sm">
      <HoldToRevealCard placeholderText="กดค้างไว้เพื่อดูบทบาทและคำวาด">
        {iAmFakeArtist ? (
          <div className="text-center">
            <div className="text-5xl mb-3 drop-shadow-[0_0_15px_rgba(239,68,68,0.6)]">🎭</div>
            <p className="font-black text-red-400 text-[22px] drop-shadow-md">คุณคือศิลปินปลอม!</p>
            <p className="text-red-300 text-xs font-bold mt-2 leading-relaxed">คุณไม่รู้คำ — วาดตามคนอื่นไป อย่าให้ใครจับได้!</p>
            <p className="text-[12px] font-black text-amber-400 bg-amber-500/10 border border-amber-500/30 inline-block px-4 py-1.5 rounded-xl mt-4">
              💡 ใบ้: {secretCategory ? `หมวด ${secretCategory} · ` : ''}{secretSyllables} พยางค์
            </p>
          </div>
        ) : (
          <div className="text-center">
            <div className="text-5xl mb-3 drop-shadow-[0_0_15px_rgba(16,185,129,0.6)]">🎨</div>
            <p className="font-black text-emerald-400 text-[18px] drop-shadow-md">คุณคือศิลปินตัวจริง</p>
            {secretCategory && (
              <p className="text-slate-400 text-[11px] font-bold mt-2">หมวด: {secretCategory}</p>
            )}
            <p className="text-emerald-400/80 text-[11px] font-black mt-3">คำที่ต้องวาด:</p>
            <p className="font-black text-[34px] text-white mt-1 drop-shadow-[0_0_15px_rgba(16,185,129,0.5)]">{secretWord}</p>
          </div>
        )}
      </HoldToRevealCard>
    </div>
    <div className="flex items-center gap-3 justify-center mt-6 p-3 bg-slate-900 rounded-2xl border border-slate-800">
      <div className="w-6 h-6 rounded-full border-2 border-slate-300 shadow-[0_0_10px_rgba(255,255,255,0.2)]" style={{ backgroundColor: colorMap[userNickname || ''] }} />
      <span className="text-[12px] font-black text-slate-400 uppercase tracking-widest">สีของคุณ</span>
    </div>
    {isHost ? (
      <GiantButton color="amber" onClick={handleStartDrawing} className="w-full max-w-xs mt-6">
        เริ่มวาด!
      </GiantButton>
    ) : (
      <p className="text-slate-500 font-black uppercase tracking-widest text-xs mt-6 animate-pulse">รอ Host กดเริ่มวาด...</p>
    )}
  </div>
);
