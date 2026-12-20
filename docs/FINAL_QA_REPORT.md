# Party Hub — Final QA, Architecture & Redesign Report

> Consolidated factual report covering Project Audit, Design System, Game Logic Verification, Automated QA, Performance, and Known Limitations.

---

## 1. Platform Summary
- **Stack**: React 19 + TypeScript + Vite 8 (`rolldown`) + Tailwind CSS + Framer Motion + Firebase RTDB + Anonymous Auth + PWA (`vite-plugin-pwa`).
- **Deployment**: GitHub Pages (`https://phoorinsinthong.github.io/partyhub2/`) via `.github/workflows/main.yml`.
- **Total Games**: **18 selectable games** in `src/utils/gameCatalog.ts` (duplicate `werewolf_physical` removed; standalone `/werewolf-moderator` preserved).

---

## 2. Design System & UX Improvements
- **Visual Identity**: Magical Kingdom responsive theme (`#10172F` Deep Background, `#172554` Midnight, `#263B80` Royal Blue, `#663399` Purple, `#F5C451` Royal Gold, `#F9A8D4` Pink, `#FFFDF7` Cloud White).
- **Unified Components**:
  - `src/utils/kingdomIcons.tsx` (`GameIcon` — Lucide icon mapping for all 18 games)
  - `src/components/ui/PlayerAvatar.tsx` (fairytale vector portraits via DiceBear `adventurer`, 8 original presets, zero pixel art)
  - `src/components/ui/HoldToRevealCard.tsx` (anti-shoulder-surf role reveal in Werewolf, Insider, Fake Artist)
  - `src/components/features/Scoreboard.tsx` (Magical Kingdom Party Podium 1-2-3 + Host Reset)
  - `src/pages/lobby/GameSelector.tsx` (instant Thai/English Search, Category Filter tabs, Empty State, min-player gate, dynamic Thai CTA)
- **Mobile-First Controls**: `min-h-[44px]` touch targets, sticky `HIT / STAND` bar in Blackjack, in-app mobile numeric keypad in Math Race, notched iOS safe-area header in Drawing, native `{ passive: false }` touch + `touchcancel` on drawing canvases.

---

## 3. Architecture & Rules Hardening
- **ADRs & Domain Model**:
  - `GLOSSARY.md` (Room, Seat, Player, Host, Host Transfer, Invite Link, Session, Game, Game Catalog, Disconnect Watchdog, Phase, Score, Personal Stats)
  - `docs/adr/0001-host-authoritative-disconnect-watchdog.md` (15s offline grace / immediate on Seat leave)
  - `docs/adr/0002-thai-card-house-rules.md` (Thai Pok Deng & Slaves house rules)
- **Deepened Core Seams**: `RoomStore` + `InMemoryRoomAdapter` / `FirebaseRoomAdapter`, `SessionStore`, `RoomPresenceController`, `useDisconnectWatchdog`, `useGameTimer`, `useActionGuard`, `useGameUpdate` (auto-clearing toasts), `scoring.ts` (Shared Winners).
- **Critical Production Bugs Caught & Fixed via Code Review + Integration Tests**:
  1. `mathRace/index.tsx`: `ReferenceError: currentAnswers is not defined` (P0 crash on mount).
  2. `pokDeng/index.tsx`: `SyntheticEvent` passed into `startGame(overrideBet)` causing circular Firebase serialization crash (P0).
  3. `poker/index.tsx`: Showdown object spread `name` collision overwriting player name with hand rank, plus side-pot double-refund when `lonePlayer.totalBet` wasn't decremented.
  4. `spyfall/index.tsx`: `checkVoteResult` rejecting partial votes when an offline seat hadn't voted; inverted official vote rule; category/location mismatch.
  5. `slaves/index.tsx`: Stale `playersData` in `getNextTurn` preventing table from clearing when everyone passed.
  6. `werewolf/WerewolfSetupPhase.tsx`: Preset deck buttons merging instead of replacing `deckCounts`.

---

## 4. Automated Verification Results
- **Linter (`npm run lint`)**: 0 errors, 0 warnings.
- **Static Checks**: `npm run check:smoke` OK; `npm run check:games` OK (`18 selectable games`, `gameCatalog=gameRegistry`).
- **Unit & Integration Tests (`npm test -- --run`)**: **19 test files / 112 tests passed**, including:
  - Live component mount of all 18 games (`src/games/allGames.integration.test.tsx`)
  - Interactive end-to-end flows (`pokdeng`, `blackjack`, `poker`, `slaves`, `target`, `wordbomb`, `werewolf`, `mathrace`, `quiz`, `spyfall`, `neverhaveiever`)
  - Lobby Game Library search, category filtering, empty state, and min-player gating (`src/pages/lobby/GameSelector.test.tsx`)
  - Card engine, Poker evaluator + side pots, Spyfall/Werewolf/Drawing/FakeArtist logic, `useDisconnectWatchdog`, `useGameTimer`, `useActionGuard`, `RoomPresenceController`, `scoring.ts`.
- **Production Build (`npm run build`)**: Succeeds in `< 1s` with code-split per-game chunks (10–62 kB each) and PWA precache manifest.

---

## 5. Known Limitations (Documented Honestly)
1. **Live Chrome DevTools Automation Blocked by macOS TCC**: Attempting to connect `chrome_devtools` MCP returned `EPERM: operation not permitted, open '/Users/superman/Library/Application Support/Google/Chrome/DevToolsActivePort'`. Live visual/viewport verification in Chrome was therefore **not** executed by the agent; functional and UI rendering coverage was verified via Vitest + `happy-dom` + `InMemoryRoomAdapter` instead.
2. **Firebase Security Rules Deployment**: `firebase-rules.json` was updated locally to match `hostDisconnectedAt` claim strings and `joinedAt` clock-skew tolerance; deploy manually via `firebase deploy --only database` if not yet applied in Firebase Console.
