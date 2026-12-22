# Party Hub — Final QA, Architecture & Redesign Report

> Consolidated factual report covering Project Audit, Design System, Game Logic Verification, Automated QA, Performance, and Known Limitations.

---

## 1. Platform Summary
- **Stack**: React 19 + TypeScript + Vite 8 (`rolldown`) + Tailwind CSS + Framer Motion + Firebase RTDB + Anonymous Auth + PWA (`vite-plugin-pwa`).
- **Deployment**: GitHub Pages (`https://phoorinsinthong.github.io/partyhub2/`) via `.github/workflows/deploy.yml` (verified green on CI + Pages deploy).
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
  6. `werewolf/WerewolfSetupPhase.tsx`: Preset deck buttons merging instead of replacing `deckCounts`, and `gameCatalog.ts` `werewolf.minPlayers` corrected from `4` to `5` (1 GM + 4 Players).
  7. `drinkingGame/index.tsx`: Missing `resetGame` handler (`ReferenceError: resetGame is not defined`) caught by deterministic `waitFor` mount tests and fixed with shared `buildShuffledDeck()`.
  8. `roomStore.ts` (`leaveSeat`): Host leaving a non-empty room now hands Host authority to the earliest-joined online Player instead of deleting the room; last Player leaving from either Lobby or mid-game deletes the empty room cleanly.
  9. `firebase-rules.json`: Expanded `avatar` seed length from `<= 10` to `<= 64` (required by fairytale DiceBear seeds), removed root `rooms/.read` so rooms are only readable by known `$roomId`, and prevented overwriting an existing Seat's `uid`.

---

## 4. Automated Verification Results
- **Linter (`npm run lint`)**: 0 errors, 0 warnings.
- **Static Checks**: `npm run check:smoke` OK; `npm run check:games` OK (`18 selectable games`, `gameCatalog=gameRegistry`).
- **Unit & Integration Tests (`npm test -- --run`)**: **20 test files / 122 tests passed**, including:
  - Live component mount of all 18 games (`src/games/allGames.integration.test.tsx`)
  - Interactive end-to-end flows (`pokdeng`, `blackjack`, `poker`, `slaves`, `target`, `wordbomb`, `werewolf`, `mathrace`, `quiz`, `spyfall`, `neverhaveiever`)
  - Lobby Game Library search, category filtering, empty state, and min-player gating (`src/pages/lobby/GameSelector.test.tsx`)
  - Card engine, Poker evaluator + side pots, Spyfall/Werewolf/Drawing/FakeArtist logic, `useDisconnectWatchdog`, `useGameTimer`, `useActionGuard`, `RoomPresenceController`, `scoring.ts`.
- **Production Build (`npm run build`)**: Succeeds in `< 1s` with code-split per-game chunks (10–62 kB each) and PWA precache manifest.

---

## 5. Live Browser QA Verification (Google Chrome — 18/18 Games Verified)
Executed live against `https://phoorinsinthong.github.io/partyhub2/` across real multi-player Firebase RTDB rooms (3–5 isolated browser contexts) with **0 console errors** and **0 page errors**:
- **Desktop (`1280×800`) & Mobile (`390×844`)**: **PASS** — Homepage badge `18 เกมปาร์ตี้พร้อมเล่น`, zero broken images, zero horizontal overflow (`390 <= 390`), Lobby Search + 5 Category Filter tabs + Empty State, Kick/Host Transfer touch targets `32×32px`.
- **บอร์ดเกม & บลัฟ (6/6 PASS)**: `spyfall` (anti-peek location drawer CTA + caught-spy copy), `werewolf` (night-kill resolution, sealed `HoldToRevealCard` secrecy, GM Thai TTS narrator, end-screen lobby return), `twentyquestions` (Insider reveal category + scoring), `drawing` (live stroke + Thai hint + in-person quick-award), `fakeartist` (category + syllable hints + stroke-by-stroke Replay), `taboo` (skip + Taboo foul button).
- **คาสิโน & การ์ด (4/4 PASS)**: `pokdeng` (Pok 9/Deng zero-sum chips), `poker` (10/20 blinds, rotating dealer, Showdown straight comparison), `slaves` (52-card deal, 3♣ lead, Thai no-straight rule, table clear), `blackjack` (Host vs AI Dealer, Soft/Hard Ace, sticky controls) — plus redundant double headers removed.
- **ปาร์ตี้ & วงเหล้า (5/5 PASS)**: `drinking`, `truthordare`, `wordbomb` (Mystery Fuse + Host Plays), `neverhaveiever`, `wouldyourather`.
- **ลับสมอง & ประลองปัญญา (3/3 PASS)**: `quiz`, `mathrace` (in-app mobile keypad + early reveal), `target` (auto-picked fair target `[15..85]`).

---

## 6. Manual Action Required: Deploy `firebase-rules.json`
`firebase-rules.json` has been hardened (`avatar <= 64`, no root `rooms/.read`, immutable Seat `uid`, `hostDisconnectedAt` claims). Apply it to Firebase project `spyfall-6bd7a` using **either**:
1. **Firebase CLI**: `firebase deploy --only database`
2. **Firebase Console**: Realtime Database → **Rules** → paste contents of `firebase-rules.json` → **Publish**.
