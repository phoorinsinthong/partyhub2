import confetti from 'canvas-confetti';
import { safeGetItem } from '@/utils/safeStorage';
import { speakThai, stopSpeaking } from '@/utils/speech';

let ctxRef: AudioContext | null = null;

function isSoundEnabled(): boolean {
  return safeGetItem('partyhub_sound_enabled') !== 'false';
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !isSoundEnabled()) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctxRef) ctxRef = new Ctor();
  if (ctxRef.state === 'suspended') {
    ctxRef.resume().catch(() => {});
  }
  return ctxRef;
}

/** Crisp wheel / suspense tick tone (higher pitch near the climax). */
export function playSuspenseTick(pitchHz = 760): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = pitchHz;
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.05);
  } catch {
    /* ignore */
  }
}

/** Hilarious fakeout "boing / nudge" tone for Troll Mode. */
export function playTrollNudge(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(620, ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    /* ignore */
  }
}

/** Celebratory ascending fanfare + confetti burst on winner announcement. */
export function playWinnerFanfare(): void {
  try {
    const ctx = getAudioContext();
    if (ctx) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = ctx.currentTime + idx * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.2, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    }
  } catch {
    /* ignore */
  }

  try {
    confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
  } catch {
    /* ignore in headless/test */
  }
}

export function announceWinnerVoice(
  name: string,
  enabled: boolean,
  prefix = 'ผู้โชคดี ได้แก่'
): void {
  if (!enabled || !name) return;
  speakThai(`${prefix} ${name}`);
}

export { stopSpeaking };
