import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

/**
 * Listens for a newly activated Service Worker taking control of an already-loaded
 * session and prompts the user to refresh when convenient (never force-reloading
 * mid-game).
 */
const PwaUpdateBanner: React.FC = () => {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    // Ignore the very first SW activation on a fresh visit.
    const hadController = Boolean(navigator.serviceWorker.controller);
    if (!hadController) return;

    const handleControllerChange = () => {
      setUpdateAvailable(true);
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  if (!updateAvailable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-kingdom-midnight/95 border border-kingdom-gold/60 shadow-gold px-4 py-3 flex items-center justify-between gap-3 backdrop-blur-md"
    >
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-kingdom-gold">มีเวอร์ชันใหม่พร้อมใช้งาน</p>
        <p className="text-[11px] text-kingdom-cream/85 truncate">แตะรีเฟรชเพื่ออัปเดตเมื่อจบรอบ</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-kingdom-gold text-kingdom-deep text-xs font-extrabold inline-flex items-center gap-1.5 active:scale-95 transition-transform"
        >
          <RefreshCw size={13} strokeWidth={2.5} />
          รีเฟรช
        </button>
        <button
          type="button"
          onClick={() => setUpdateAvailable(false)}
          aria-label="ปิดการแจ้งเตือนเวอร์ชันใหม่"
          className="w-9 h-9 rounded-xl bg-kingdom-deep/70 border border-kingdom-lavender/25 flex-center text-kingdom-lavender hover:text-kingdom-cream"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};

export default PwaUpdateBanner;
