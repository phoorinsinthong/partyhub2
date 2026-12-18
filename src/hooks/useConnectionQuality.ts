import { useState, useEffect, useRef } from 'react';
import { roomStore } from '@/store';

export function useConnectionQuality() {
  const [quality, setQuality] = useState<'good' | 'slow' | 'disconnected'>('good');
  const [latency, setLatency] = useState<number | null>(null);
  const lastConnectedRef = useRef(0);
  const goodTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // A pending "back to good" must never outlive the disconnection it was
    // scheduled from — an uncleared timer flipped the badge back to 'good'
    // even while the socket was down again.
    const scheduleGood = () => {
      if (goodTimerRef.current) clearTimeout(goodTimerRef.current);
      goodTimerRef.current = setTimeout(() => { goodTimerRef.current = null; setQuality('good'); }, 5000);
    };
    const cancelGood = () => {
      if (goodTimerRef.current) { clearTimeout(goodTimerRef.current); goodTimerRef.current = null; }
    };

    lastConnectedRef.current = Date.now();

    const unsubConnected = roomStore.adapter.subscribe<boolean>('.info/connected', (_exists, connected) => {
      if (!connected) {
        cancelGood();
        setQuality('disconnected');
      } else {
        const reconnectTime = Date.now() - lastConnectedRef.current;
        if (reconnectTime > 5000) {
          setQuality('slow');
          scheduleGood();
        } else {
          cancelGood();
          setQuality('good');
        }
        lastConnectedRef.current = Date.now();
      }
    });

    const unsubOffset = roomStore.adapter.subscribe<number | null>('.info/serverTimeOffset', (_exists, offset) => {
      if (offset !== null) {
        const estimatedRtt = Math.abs(offset) < 50 ? Math.abs(offset) + 50 : Math.abs(offset);
        setLatency(Math.round(estimatedRtt));

        if (estimatedRtt > 800) setQuality('slow');
      }
    });

    return () => {
      cancelGood();
      unsubConnected();
      unsubOffset();
    };
  }, []);

  return { quality, latency };
}
