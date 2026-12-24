/**
 * Shared pure domain logic for the "จับฉลาก & เกมสุ่ม" (Randomizer) category:
 *   - Lucky Wheel (วงล้อวัดดวง)
 *   - Duck Race (แข่งเป็ดวัดดวง)
 *   - Gift Draw (จับฉลากของขวัญ — โหมดปกติ & โหมดปั่น)
 */

export const SAMPLE_NAMES = ['บีม', 'พลอย', 'ต้น', 'ฟ้า', 'เจมส์'];

export const WHEEL_COLORS = [
  '#f59e0b', // amber
  '#ec4899', // pink
  '#6366f1', // indigo
  '#10b981', // emerald
  '#8b5cf6', // violet
  '#ef4444', // red
  '#06b6d4', // cyan
  '#f97316', // orange
];

export const RACER_AVATARS = ['🦆', '🐎', '🐢', '🐸', '🦄', '🐧', '🦖', '🐙', '🦊', '🐼', '🐝', '🦀'];

export const PARTY_CHARACTERS = ['🎅', '🧝', '🦌', '⛄', '🧸', '🦊', '🐱', '🐰', '🐼', '🐧', '🦄', '🐸', '🦁', '🐨', '🐯', '🐙'];

export interface PartyDrawWinner {
  id: number;
  winner: string;
  prize: string;
  chaosCard?: GiftChaosCard | null;
  spotlightPath: string[];
  drawnAt: number;
}

/**
 * Generates a deterministic spotlight sweep path ending on the chosen winner
 * so every screen in the room watches the exact same suspenseful jump sequence.
 */
export function buildSpotlightPath(
  pool: string[],
  winner: string,
  steps = 18,
  rng: () => number = Math.random
): string[] {
  if (pool.length === 0) return [];
  if (pool.length === 1) return [winner];
  const path: string[] = [];
  let prev = '';
  for (let i = 0; i < steps - 1; i++) {
    const candidates = pool.filter((n) => n !== prev);
    const pick = candidates[Math.floor(rng() * candidates.length)] ?? pool[0];
    path.push(pick);
    prev = pick;
  }
  path.push(winner);
  return path;
}

export const PARTY_DARES: string[] = [
  'เลี้ยงน้ำหรือขนมเพื่อน 1 คนในวง!',
  'ลุกขึ้นเต้นท่าปั่นๆ 10 วินาที ห้ามเขิน!',
  'พูดชมคนทางขวา 3 ข้อแบบจริงใจสุดๆ!',
  'ทำหน้าตลกค้างไว้ 5 วิ ให้เพื่อนถ่ายรูป!',
  'ร้องเพลงท่อนฮุค 1 เพลงดังๆ กลางวง!',
  'บอกความลับเล็กๆ ที่ยังไม่เคยเล่าให้วงนี้ฟัง!',
  'ทำเสียงสัตว์ที่เพื่อนในวงเลือก 1 ชนิด!',
  'พูดห้ามใช้คำว่า "ครับ/ค่ะ" 1 รอบเกมถัดไป!',
  'สควอท 5 ครั้งพร้อมตะโกนชื่อตัวเอง!',
  'ยกแก้วชนกับทุกคนในวงแล้วกล่าวคำอวยพรปั่นๆ!',
  'เลียนแบบท่าประจำตัวของเพื่อน 1 คนให้คนอื่นทาย!',
  'เปิดรูปถ่ายล่าสุดในมือถือให้เพื่อนดู (เลือกรูปที่เปิดเผยได้)!',
];

export interface GiftChaosCard {
  id: string;
  icon: string;
  title: string;
  desc: string;
  tone: 'chaos' | 'safe' | 'lucky';
}

export const GIFT_CHAOS_CARDS: GiftChaosCard[] = [
  {
    id: 'steal',
    icon: '🦹',
    title: 'โจรสลัดของขวัญ!',
    desc: 'สามารถขโมยของขวัญจากคนที่เปิดไปแล้ว 1 คน (หรือเลือกเปิดกล่องใหม่แทนก็ได้)',
    tone: 'chaos',
  },
  {
    id: 'swap_left',
    icon: '🔄',
    title: 'สลับด่วนทางซ้าย!',
    desc: 'เปิดรับของขวัญแล้วต้องสลับกับคนที่นั่งทางซ้ายทันที (ถ้ายังไม่มีของ ให้เก็บสิทธิ์สลับไว้!)',
    tone: 'chaos',
  },
  {
    id: 'double_pick',
    icon: '✨',
    title: 'สิทธิ์จับ 2 เลือก 1!',
    desc: 'หยิบกล่องของขวัญขึ้นมาเขย่าดูได้ 2 ชิ้น แล้วเลือกเก็บชิ้นที่ถูกใจที่สุด 1 ชิ้น',
    tone: 'lucky',
  },
  {
    id: 'shield',
    icon: '🛡️',
    title: 'โล่กันขโมย!',
    desc: 'รับของขวัญชิ้นนี้แบบปลอดภัย 100% ห้ามใครมาขโมยหรือขอสลับตลอดงาน!',
    tone: 'lucky',
  },
  {
    id: 'gift_for_friend',
    icon: '💘',
    title: 'สายเปย์ใจดี!',
    desc: 'เลือกคนรับของขวัญแทนตัวเอง 1 คน แล้วตัวเองไปจับกล่องใหม่แทน!',
    tone: 'chaos',
  },
  {
    id: 'pose_before_open',
    icon: '📸',
    title: 'โพสท่าก่อนแกะ!',
    desc: 'ต้องโพสท่าพรีเซนเตอร์ถ่ายรูปคู่กล่องของขวัญก่อนแกะ ไม่งั้นโดนปรับ!',
    tone: 'chaos',
  },
  {
    id: 'safe_normal',
    icon: '🎁',
    title: 'รอดตัว! เปิดรับปกติ',
    desc: 'ไม่มีคำสาปปั่นๆ เปิดรับของขวัญไปแบบสบายใจได้เลย!',
    tone: 'safe',
  },
  {
    id: 'mystery_swap',
    icon: '🎲',
    title: 'สุ่มสลับดวง!',
    desc: 'ให้คนก่อนหน้าช่วยชี้เลือกกล่องของขวัญให้คุณ 1 ชิ้น ห้ามเปลี่ยนใจ!',
    tone: 'chaos',
  },
];

export const GIFT_THEMES: string[] = [
  'ของขวัญต้องเป็นสีชมพูหรือสีพาสเทล',
  'ของขวัญที่ชื่อขึ้นต้นด้วยตัว "ก" หรือ "ส"',
  'ของกินหรือขนมที่กินได้จริง',
  'ของที่ใช้ได้ในห้องนอนหรือโต๊ะทำงาน',
  'ของที่มีรูปทรงกลมหรือน่ารักสุดๆ',
  'ของขวัญราคาไม่เกิน 100 บาทแต่ต้องดูแพง!',
  'ของที่ทำให้คนรับต้องหัวเราะตอนแกะ',
  'ของใช้จำเป็นในชีวิตประจำวันที่ขาดไม่ได้',
];

/**
 * Splits a newline- or comma-separated name list into unique trimmed non-empty names.
 */
export function parseNamesInput(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of raw.split(/[\n,]+/)) {
    const clean = token.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function pickRandomItem<T>(items: T[], rng: () => number = Math.random): T | null {
  if (items.length === 0) return null;
  return items[Math.floor(rng() * items.length)];
}

export interface GiftPair {
  giver: string;
  receiver: string;
  theme?: string;
}

/**
 * Creates a guaranteed derangement (no person draws themselves) for >= 2 participants.
 * Uses a shuffled cyclic shift so every participant gives 1 and receives 1 without self-pairs.
 */
export function createDerangement(
  names: string[],
  options: { chaosMode?: boolean; rng?: () => number } = {}
): GiftPair[] {
  const unique = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  if (unique.length < 2) return [];
  const rng = options.rng ?? Math.random;

  const shuffled = [...unique];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.map((giver, idx) => {
    const receiver = shuffled[(idx + 1) % shuffled.length];
    return {
      giver,
      receiver,
      ...(options.chaosMode
        ? { theme: GIFT_THEMES[Math.floor(rng() * GIFT_THEMES.length)] }
        : {}),
    };
  });
}

export interface RaceFrame {
  positions: Record<string, number>;
  eventText?: string;
}

export interface RaceSimulation {
  racers: Array<{ name: string; emoji: string; color: string }>;
  frames: RaceFrame[];
  finishOrder: string[];
  winner: string;
  mode: 'first' | 'last';
}

const CHAOS_EVENTS: Array<{ label: string; delta: number }> = [
  { label: '🚀 ติดเทอร์โบ พุ่งแซง!', delta: 15 },
  { label: '🍌 สะดุดเปลือกกล้วย ลื่นถอยหลัง!', delta: -9 },
  { label: '😴 แอบงีบข้างทาง 1 วิ!', delta: -5 },
  { label: '💨 ลมส่งท้าย พุ่งแรง!', delta: 12 },
  { label: '🌶️ กินพริกเข้าไป วิ่งไฟแลบ!', delta: 14 },
  { label: '🌀 งงทิศ วิ่งวนอยู่กับที่!', delta: -6 },
];

/**
 * Pre-generates a complete chaotic duck race timeline so all multiplayer clients
 * replay the exact same race frames and arrive at the exact same winner.
 */
export function generateRaceSimulation(
  names: string[],
  mode: 'first' | 'last' = 'first',
  rng: () => number = Math.random
): RaceSimulation {
  const unique = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  const racers = unique.map((name, i) => ({
    name,
    emoji: RACER_AVATARS[i % RACER_AVATARS.length],
    color: WHEEL_COLORS[i % WHEEL_COLORS.length],
  }));

  const pos: Record<string, number> = {};
  unique.forEach((n) => {
    pos[n] = 0;
  });

  const frames: RaceFrame[] = [{ positions: { ...pos } }];
  const finished: string[] = [];

  for (let step = 0; step < 36 && finished.length < unique.length; step++) {
    let eventText: string | undefined;
    const unfinished = unique.filter((n) => !finished.includes(n));

    // Trigger a chaotic mid-race event every ~3 steps
    let eventRacer: string | null = null;
    let eventDelta = 0;
    if (step > 1 && step % 3 === 0 && unfinished.length > 0) {
      eventRacer = unfinished[Math.floor(rng() * unfinished.length)];
      const ev = CHAOS_EVENTS[Math.floor(rng() * CHAOS_EVENTS.length)];
      eventDelta = ev.delta;
      eventText = `${eventRacer} ${ev.label}`;
    }

    for (const n of unfinished) {
      const baseMove = 4 + rng() * 9;
      const bonus = n === eventRacer ? eventDelta : 0;
      pos[n] = Math.max(0, Math.min(100, pos[n] + baseMove + bonus));
    }

    // Record newly finished racers in descending position order
    const newlyFinished = unfinished
      .filter((n) => pos[n] >= 100)
      .sort((a, b) => pos[b] - pos[a]);
    finished.push(...newlyFinished);

    frames.push(eventText ? { positions: { ...pos }, eventText } : { positions: { ...pos } });
  }

  // Anyone still under 100 at step limit finishes in current position order
  const remaining = unique
    .filter((n) => !finished.includes(n))
    .sort((a, b) => pos[b] - pos[a]);
  const finishOrder = [...finished, ...remaining];
  if (remaining.length > 0) {
    remaining.forEach((n) => {
      pos[n] = 100;
    });
    frames.push({ positions: { ...pos } });
  }

  const winner =
    finishOrder.length === 0
      ? ''
      : mode === 'last'
      ? finishOrder[finishOrder.length - 1]
      : finishOrder[0];

  return { racers, frames, finishOrder, winner, mode };
}
