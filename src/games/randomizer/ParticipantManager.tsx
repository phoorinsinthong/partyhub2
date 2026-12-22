import React, { useState } from 'react';
import { Plus, X, Users, HelpCircle, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { SAMPLE_NAMES, parseNamesInput } from './randomizerLogic';

export interface GuideStep {
  title: string;
  desc: string;
}

interface ParticipantManagerProps {
  names: string[];
  onChangeNames: (next: string[]) => void;
  canEdit: boolean;
  roomPlayers: string[];
  ttsEnabled: boolean;
  onToggleTts: () => void;
  guideTitle: string;
  guideSteps: GuideStep[];
}

export const ParticipantManager: React.FC<ParticipantManagerProps> = ({
  names,
  onChangeNames,
  canEdit,
  roomPlayers,
  ttsEnabled,
  onToggleTts,
  guideTitle,
  guideSteps,
}) => {
  const [inputText, setInputText] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  const handleAdd = () => {
    const parsed = parseNamesInput(inputText);
    if (parsed.length === 0) return;
    const merged = Array.from(new Set([...names, ...parsed]));
    onChangeNames(merged);
    setInputText('');
  };

  const handleRemove = (target: string) => {
    onChangeNames(names.filter((n) => n !== target));
  };

  const handleImportRoom = () => {
    if (roomPlayers.length === 0) return;
    onChangeNames(Array.from(new Set([...names, ...roomPlayers])));
  };

  const handleUseSamples = () => {
    onChangeNames(SAMPLE_NAMES);
  };

  return (
    <div className="space-y-3">
      {/* Top utility bar: TTS toggle + Guide button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-kingdom-lavender">
          <Users size={14} className="text-kingdom-gold" />
          <span>รายชื่อทั้งหมด ({names.length} คน)</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTts}
            aria-label={ttsEnabled ? 'ปิดเสียงพากย์ประกาศชื่อ' : 'เปิดเสียงพากย์ประกาศชื่อ'}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition-all ${
              ttsEnabled
                ? 'bg-kingdom-gold/15 border-kingdom-gold/50 text-kingdom-gold'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {ttsEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            {ttsEnabled ? 'เสียงพากย์เปิด' : 'เสียงพากย์ปิด'}
          </button>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-kingdom-purple/25 border border-kingdom-lavender/35 text-kingdom-cream text-[11px] font-bold inline-flex items-center gap-1.5 hover:bg-kingdom-purple/40 transition-all"
          >
            <HelpCircle size={13} className="text-kingdom-gold" />
            วิธีเล่น
          </button>
        </div>
      </div>

      {/* Add Names Input (Host or Solo) */}
      {canEdit && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder="พิมพ์ชื่อเพิ่ม (ใส่หลายชื่อคั่นด้วย , ได้)..."
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-kingdom-gold/70"
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={!inputText.trim()}
              className="min-h-[42px] px-3.5 rounded-xl bg-kingdom-gold text-kingdom-deep font-extrabold text-xs inline-flex items-center gap-1 disabled:opacity-40 active:scale-95 transition-all"
            >
              <Plus size={15} strokeWidth={2.5} /> เพิ่ม
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {roomPlayers.length > 0 && (
              <button
                type="button"
                onClick={handleImportRoom}
                className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25"
              >
                + ดึงรายชื่อคนในห้อง ({roomPlayers.length})
              </button>
            )}
            {names.length < 2 && (
              <button
                type="button"
                onClick={handleUseSamples}
                className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-kingdom-gold/15 border border-kingdom-gold/35 text-kingdom-gold hover:bg-kingdom-gold/25 inline-flex items-center gap-1"
              >
                <Sparkles size={12} /> ใส่ชื่อตัวอย่าง 5 คน
              </button>
            )}
            {names.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeNames([])}
                className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20"
              >
                ล้างรายชื่อ
              </button>
            )}
          </div>
        </div>
      )}

      {/* Participant Chips */}
      {names.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
          {names.map((n) => (
            <span
              key={n}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-bold text-slate-100"
            >
              {n}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => handleRemove(n)}
                  aria-label={`ลบ ${n}`}
                  className="text-slate-400 hover:text-red-400"
                >
                  <X size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-400 text-center py-2 bg-slate-900/50 rounded-xl border border-slate-800">
          ยังไม่มีรายชื่อ — พิมพ์ชื่อด้านบนหรือกด "ใส่ชื่อตัวอย่าง 5 คน" เพื่อเริ่มได้เลย
        </p>
      )}

      {/* Built-in How-To-Play Modal */}
      {showGuide && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-kingdom-midnight border border-kingdom-gold/40 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-black text-base text-kingdom-gold">{guideTitle}</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="ปิดคู่มือ"
                className="w-8 h-8 rounded-xl bg-slate-800 flex-center text-slate-300 hover:text-white"
              >
                <X size={15} />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs text-slate-200 leading-relaxed">
              {guideSteps.map((s, idx) => (
                <li key={idx} className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800">
                  <p className="font-extrabold text-kingdom-cream mb-0.5">
                    {idx + 1}. {s.title}
                  </p>
                  <p className="text-slate-300">{s.desc}</p>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-3 rounded-2xl bg-kingdom-gold text-kingdom-deep font-extrabold text-sm"
            >
              เข้าใจแล้ว ลุยเลย!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
