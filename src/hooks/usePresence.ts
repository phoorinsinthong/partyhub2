import { useEffect, useState } from 'react';
import { roomStore } from '@/store';
import {
  createPresenceController,
  createPlayerCleanupController,
  browserVisibilitySource,
} from '@/store/presenceController';

export function useHostPromotedToast(): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const handler = () => {
      setShow(true);
      setTimeout(() => setShow(false), 4000);
    };
    window.addEventListener('partyhub:hostPromoted', handler);
    return () => window.removeEventListener('partyhub:hostPromoted', handler);
  }, []);
  return show;
}

export function usePresence(roomId: string, nickname: string, isHost: boolean): void {
  useEffect(() => {
    if (!roomId || !nickname) return;

    const controller = createPresenceController({
      adapter: roomStore.adapter,
      roomId,
      nickname,
      isHost,
      visibility: browserVisibilitySource,
      onHostPromoted: () => {
        window.dispatchEvent(new CustomEvent('partyhub:hostPromoted'));
      },
    });

    controller.start();
    return () => controller.stop();
  }, [roomId, nickname, isHost]);
}

export function usePlayerCleanup(roomId: string): void {
  useEffect(() => {
    if (!roomId) return;

    const controller = createPlayerCleanupController({
      adapter: roomStore.adapter,
      roomId,
    });

    controller.start();
    return () => controller.stop();
  }, [roomId]);
}
