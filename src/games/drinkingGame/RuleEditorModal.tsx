import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { GiantButton } from '@/components/ui';

interface Props {
  showRuleEditor: boolean;
  setShowRuleEditor: (show: boolean) => void;
  defaultRules: Record<string, string>;
  editingRules: Record<string, string>;
  setEditingRules: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  saveCustomRules: () => void;
}

export const RuleEditorModal: React.FC<Props> = ({
  showRuleEditor,
  setShowRuleEditor,
  defaultRules,
  editingRules,
  setEditingRules,
  saveCustomRules,
}) => {
  return (
    <AnimatePresence>
      {showRuleEditor && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex-center p-6 bg-slate-950/80 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            className="glass-panel w-full max-w-md p-6 max-h-[80vh] flex flex-col border-neon-blue shadow-neon-blue"
          >
            <div className="flex-between mb-4 border-b border-slate-700 pb-2">
              <h3 className="font-display font-black text-lg text-white uppercase tracking-widest">
                แก้ไขกฎกติกา
              </h3>
              <button
                onClick={() => setShowRuleEditor(false)}
                className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white border border-slate-700"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {Object.keys(defaultRules).map((k) => (
                <div key={k} className="space-y-1">
                  <label className="text-[12px] font-black text-neon-blue ml-1 uppercase">ไพ่ {k}</label>
                  <input
                    className="w-full bg-slate-900 border-2 border-slate-700 rounded-xl px-4 py-3 text-white font-bold focus:border-neon-blue focus:shadow-neon-blue outline-none transition-all"
                    value={editingRules[k] || ''}
                    onChange={(e) => setEditingRules({ ...editingRules, [k]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <GiantButton color="blue" className="mt-6" onClick={saveCustomRules}>
              บันทึกการเปลี่ยนแปลง
            </GiantButton>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
