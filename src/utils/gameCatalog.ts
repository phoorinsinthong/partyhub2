export interface GameDescriptor {
  id: string;
  name: string;
  shortName?: string;
  icon: string;
  minPlayers: number;
  isGmGame?: boolean;
}

export interface GameCategory {
  label: string;
  games: GameDescriptor[];
}

/**
 * Game Catalog — single authoritative registry of playable Games.
 * Consumed by Lobby GameSelector, gameData, roomStore/presenceController,
 * and verified against gameRegistry.tsx by scripts/check-game-registry.mjs.
 */
export const GAME_CATEGORIES: GameCategory[] = [
  {
    label: 'บอร์ดเกม & บลัฟ',
    games: [
      { id: 'spyfall', name: 'สปายฟอล', icon: '🕵️‍♂️', minPlayers: 3 },
      { id: 'werewolf', name: 'หมาป่า', icon: '🐺', minPlayers: 5, isGmGame: true },
      { id: 'twentyquestions', name: 'Insider', icon: '🕵️', minPlayers: 4, isGmGame: true },
      { id: 'drawing', name: 'วาดรูปทายคำ', icon: '🎨', minPlayers: 2 },
      { id: 'fakeartist', name: 'ศิลปินปลอม', icon: '🎭', minPlayers: 4 },
      { id: 'taboo', name: 'ใบ้คำ (Taboo)', shortName: 'ใบ้คำ', icon: '🤫', minPlayers: 2 },
    ],
  },
  {
    label: 'ปาร์ตี้ & วงเหล้า',
    games: [
      { id: 'drinking', name: 'วงเหล้า', icon: '🍺', minPlayers: 1 },
      { id: 'truthordare', name: 'จริงหรือกล้า', icon: '🎭', minPlayers: 2 },
      { id: 'wordbomb', name: 'บอมบ์คำ', icon: '💣', minPlayers: 3 },
      { id: 'neverhaveiever', name: 'ไม่เคย...', icon: '🙋', minPlayers: 2 },
      { id: 'wouldyourather', name: 'เลือกข้าง', icon: '⚖️', minPlayers: 2 },
    ],
  },
  {
    label: 'คาสิโน & การ์ด',
    games: [
      { id: 'pokdeng', name: 'ป๊อกเด้ง', icon: '💰', minPlayers: 2 },
      { id: 'poker', name: 'โป๊กเกอร์', icon: '💵', minPlayers: 2 },
      { id: 'slaves', name: 'สลาฟ', icon: '👑', minPlayers: 3 },
      { id: 'blackjack', name: 'แบล็คแจ็ค', icon: '🃏', minPlayers: 2 },
    ],
  },
  {
    label: 'ลับสมอง & ประลองปัญญา',
    games: [
      { id: 'quiz', name: 'ควิซ', icon: '🧠', minPlayers: 2 },
      { id: 'mathrace', name: 'คำนวณเร็ว', icon: '🔢', minPlayers: 2 },
      { id: 'target', name: 'เลขเป้า', icon: '🎯', minPlayers: 2 },
    ],
  },
  {
    label: 'จับฉลาก & เกมสุ่ม',
    games: [
      { id: 'partydraw', name: 'จับสลากทั้งงาน', shortName: 'จับสลากงาน', icon: '🎄', minPlayers: 1 },
      { id: 'luckywheel', name: 'วงล้อวัดดวง', icon: '🎡', minPlayers: 1 },
      { id: 'duckrace', name: 'แข่งเป็ดวัดดวง', icon: '🦆', minPlayers: 1 },
      { id: 'giftdraw', name: 'จับฉลากของขวัญ', icon: '🎁', minPlayers: 1 },
    ],
  },
];

export const ALL_GAMES: GameDescriptor[] = GAME_CATEGORIES.flatMap((cat) => cat.games);

export const GAME_NAMES: Record<string, string> = Object.fromEntries(
  ALL_GAMES.map((g) => [g.id, g.shortName ?? g.name])
);

export const GAME_ICONS: Record<string, string> = Object.fromEntries(
  ALL_GAMES.map((g) => [g.id, g.icon])
);

export const GM_GAMES: string[] = ALL_GAMES.filter((g) => g.isGmGame).map((g) => g.id);
