# Game Rules, Conditions & Mobile UX Audit (All 18 Games)

> Primary-source audit of all 18 selectable games in `src/games/` + `src/utils/cards.ts`.
> Generated via `/research` as input for `/grill-with-docs` (House Rules alignment) and `/tdd` implementation slices.

---

## Executive Summary — Highest-Impact Rule Bugs (P0 / P1)

| Category | Game | Critical Rule / Logic Bug | Primary Source |
| :--- | :--- | :--- | :--- |
| **Casino & Cards** | **Pok Deng** | Pok 8/9 (`weight 18-19`) loses to 3-card hands (`20-24`); UI prints `stats.weight` (`"POK 19!"`, `"23 แต้ม"`); Deng breaks ties instead of push | `src/utils/cards.ts:142,165-179`, `PokDengPlayerCard.tsx:65,69`, `pokDeng/index.tsx:129-135` |
| **Casino & Cards** | **Slaves** | Stale `playersData` in `getNextTurn` prevents table from clearing when everyone passes (soft-lock); `K-A-2` allowed as straight | `slaves/index.tsx:100-103,165,217`, `src/utils/cards.ts:44-47,201-217` |
| **Casino & Cards** | **Poker** | Quads kicker picks pair over higher kicker; no blinds/button/side-pots; fold-win shows `"Invalid"`; no showdown card reveal | `pokerEvaluator.ts:44,65`, `poker/index.tsx:54-73,99-137,184`, `PokerPlayerBadge.tsx:10-40` |
| **Casino & Cards** | **Blackjack** | Natural 21 not prioritized over 3-card 21; Host excluded as spectator while dealer is 100% AI; dealer hits when all players bust | `BlackjackResultModal.tsx:50-61`, `blackjack/index.tsx:36,168-195` |
| **Board & Bluff** | **Spyfall** | `startGame` picks a different random place than `generateInitialState` (category mismatch); Accomplice win attribution inverted; vote rule inverted | `spyfall/index.tsx:165-178,270-289`, `spyfallLogic.ts:43,140-144` |
| **Board & Bluff** | **Werewolf** | Villagers win while `serial_killer`/`vampire` alive; 25+ selectable roles are no-ops; `resolveNightToDay` skips deaths unless GM clicks confirm first | `werewolfLogic.ts:22-39,83-134`, `useWerewolfActions.ts:58-65` |
| **Board & Bluff** | **Insider** | Tie-vote picks arbitrary player by key order; allows 3 total players (trivial 1-target vote); Host stuck as Master forever at 0 score | `twentyQuestions/index.tsx:74-76,163,179`, `WaitingPhase.tsx:147` |
| **Board & Bluff** | **Fake Artist** | Tie-vote arbitrary; random `startIndex` breaks `currentRound` (`รอบ 3/2`); Host can be picked as Fake Artist in custom word mode; `fake_guess` has no timer | `fakeArtist/index.tsx:120-121,263-267,291,409-423` |
| **Board & Bluff** | **Taboo** | Missing buzzer/taboo-violation mechanic; `handleSkip` can redraw the exact same card; `roundEnd` 3.5s auto-advance cuts off reading | `taboo/PlayingPhase.tsx:54-154`, `taboo/index.tsx:140-144,203-215` |
| **Board & Bluff** | **Drawing** | Single-tap dots dropped; `handleNextRound` writes dead `drawing: []` key; Thai combining marks inflate `＿` hint length; ties drop co-winners | `drawing/index.tsx:184-194,317,393`, `DrawingPlayingPhase.tsx:64` |
| **Party & Drinking** | **Drinking** | Deck exhaustion is a dead-end (no reshuffle button); live-sorted `playerNames` shifts turns on join/leave | `drinkingGame/index.tsx:47-49,62,280-287` |
| **Party & Drinking** | **Truth or Dare** | No question dedup; disconnect causes double-turn; no AFK escape or Back-to-Lobby in `WaitingPhase` | `truthOrDare/index.tsx:44-50,66,79-80`, `WaitingPhase.tsx:56-90` |
| **Party & Drinking** | **Word Bomb** | Disconnected players burn 3 lives (30–75s dead air); exact countdown visible instead of mystery fuse; `usedCategories` never resets | `wordBomb/index.tsx:29-37,146-150,206`, `PlayingPhase.tsx:144-150` |
| **Party & Drinking** | **Never Have I Ever** | `getRandomStatement` ignores `exclude` (repeats); departed voters push progress >100%; typos in data | `neverHaveIEver/index.tsx:47,67`, `neverData.ts:13,41,76-80` |
| **Party & Drinking** | **Would You Rather** | No Leave/Lobby button during 15 rounds; `"ดูผลลัพธ์"` leads to empty `FinishedPhase` with zero stats | `wouldYouRather/PlayingPhase.tsx:55,158`, `FinishedPhase.tsx:32-49` |
| **Brain & Quiz** | **Target Number** | Hint `[target-5, target+5]` leaks exact target `(min+max)/2`; `target = 1` is instant turn-1 loss; chooser plays while knowing target; infinite loop if room empties | `targetNumber/index.tsx:39,51-54,114-128,171-194` |
| **Brain & Quiz** | **Quiz** | `"ถูกทุกข้อ"` gets shuffled into random A–D slots; audio spoils answer before reveal; ties drop co-winners; 3 duplicate questions | `quiz/quizData.ts:62,149,189,254,295-298`, `quiz/index.tsx:96-97,111-113` |
| **Brain & Quiz** | **Math Race** | Early reveal when disconnected submitter inflates count vs `onlineCount`; `parseInt` truncates decimals; wrong i18n keys (`taboo.secretWordWas`); ties drop co-winners | `mathRace/index.tsx:64-68,164,173,215-223`, `ResultsPhase.tsx:38` |

---

## 1. Casino & Cards (`src/utils/cards.ts` + 4 games)

### 1.1 Pok Deng (`src/games/pokDeng/`)
- **Rule / Condition Bugs:**
  - **Pok loses to 3-card hands**: `src/utils/cards.ts:142,165-179` gives `Pok 8/9` weight `18/19`, below 3-card Flush/Straight/Sam Lueng/Tong (`20–24`). Mainstream Thai rule: Pok 8/9 beats all 3-card hands.
  - **Broken UI score**: `PokDengPlayerCard.tsx:65,69` renders `stats.weight` instead of `stats.score`/`stats.type` (shows `"POK 19!"`, `"23 แต้ม"`).
  - **Deng breaks ties**: `pokDeng/index.tsx:129-135` awards win on higher `deng`; equal points should push (เจ๊า).
  - **No dealer-Pok instant end**: `pokDeng/index.tsx:70,227` lets players draw vs dealer Pok; dealer draw button stays enabled on Pok (silently no-ops).
  - **Fixed 50 bet / negative chips**: `pokDeng/index.tsx:58,137` forces 50-chip bet even at `0` chips. Same-tier specials (e.g. `AAA` vs `222`) always push (`cards.ts:165,174`).
- **House-Rule Ambiguities:** Pok 8/9 beats all 3-card specials? 3-card same-suit = `3 เด้ง` normal points vs `5x` Flush? Does `deng` break ties? Rotating dealer?
- **Mobile UX:** Show player's own live `score + deng/type` during `playing` (`PokDengPlayerCard.tsx:61`); auto-advance to `dealer_action` once all players stand; quick bet chips (`50/100/200`).

### 1.2 Poker — Texas Hold'em (`src/games/poker/`)
- **Rule / Condition Bugs:**
  - **Quads kicker bug**: `pokerEvaluator.ts:44,65` uses `counts[1].value`; with `AAAA + 22 + K`, `counts[1]` is `2` instead of `K`.
  - **No blinds, antes, or rotating button**: `poker/index.tsx:99-137` starts every hand at `pot: 0` with the same first actor (`index.tsx:136`). Post-street turn starts after last actor (`index.tsx:280`), not left of button.
  - **No side pots**: `poker/index.tsx:54-73` pays full pot to short-stack all-in winners in 3+ player pots.
  - **Fold-win displays `"Invalid"`**: `poker/index.tsx:184` skips board deal on fold-win, so `PokerActionPanel.tsx:41` renders `"Invalid"`.
  - **No showdown reveal**: `PokerPlayerBadge.tsx:10-40` never shows opponent cards or winner banner.
  - **Raise slider breaks <10 chips**: `PokerActionPanel.tsx:73,85-93` has `min="10"`, disabling RAISE with no ALL-IN button or min-raise enforcement.
- **House-Rule Ambiguities:** Fixed blinds/antes vs casual no-blind? Full side pots vs cap-at-min-stack? Allow rebuy when bust (`poker/index.tsx:112`)?
- **Mobile UX:** Live hand-rank badge on Flop/Turn/River (`PokerActionPanel.tsx:39`); one-tap bet presets (`Min / ½ Pot / Pot / ALL-IN`); showdown winner/cards banner.

### 1.3 Slaves / สลาฟ (`src/games/slaves/`)
- **Rule / Condition Bugs:**
  - **Critical turn/clear soft-lock**: `slaves/index.tsx:165,217` passes stale `playersData` to `getNextTurn` (`index.tsx:100-103`). If everyone else passed, `getNextTurn` returns the current player again — **table never clears**, forcing you to beat your own cards or soft-locking if your hand emptied.
  - **Invalid straight with `2`**: `cards.ts:44-47,201-217` uses `VALUE_RANKS` (`K=11, A=12, 2=13`), allowing `K-A-2` straights.
  - **Non-standard bombs**: `cards.ts:238-246` lets Quad beat *any* combo (even a 5-card straight).
  - **Missing Round 2+ card swap**: `slaves/index.tsx:73-80` lets King lead but skips King↔Slave card exchange.
  - **No Leave button** in playing UI (`slaves/index.tsx:271-407` never calls `requestLeave`).
- **House-Rule Ambiguities:** Classic Thai cuts (**ตอง** beats single, **โฟร์** beats pair, no straights) vs international bomb/straight rules? King↔Slave 2-card swap? Pass lockout (`ผ่านแล้วผ่านเลย`)?
- **Mobile UX:** Disable `ลงไพ่` when `!validatePlay(...)` (`index.tsx:356`) + live combo badge (`คู่ K`); disable `ผ่าน` on empty table (`index.tsx:350`); add "ล้างที่เลือก" & Leave button.

### 1.4 Blackjack (`src/games/blackjack/`)
- **Rule / Condition Bugs:**
  - **Natural Blackjack not prioritized**: `BlackjackResultModal.tsx:50-61` compares raw score only (2-card Natural 21 pushes vs 3+ card 21); dealer never peeks for Blackjack (`blackjack/index.tsx:34-63`).
  - **Host sidelined as spectator**: `blackjack/index.tsx:36` excludes host from players while dealer is 100% AI (`index.tsx:168-195`).
  - **Dealer hits vs all-bust table**: `blackjack/index.tsx:178` still hits to 17 when every player busted.
  - **Silent deck exhaustion**: `blackjack/index.tsx:98` silently returns when deck hits 0.
  - **Missing features**: No `completeGameRound` stats recording, no Leave button during play (`index.tsx:229-287`).
- **House-Rule Ambiguities:** Host plays vs AI Dealer (instead of sitting out)? Stand on Soft 17 vs Hit Soft 17? Add 5-Card Charlie, Double Down, or chips/3:2 Blackjack?
- **Mobile UX:** Sticky bottom `HIT / STAND` bar (currently buried inside `BlackjackPlayerCard.tsx:81-93`); show soft-Ace totals (`7 / 17`); show dealer upcard value (`10 + ?`) during `playing`.

---

## 2. Board & Bluff (6 games)

### 2.1 Spyfall (`src/games/spyfall/`)
- **Rule / Condition Bugs:**
  - `index.tsx:270-289` vs `spyfallLogic.ts:43`: `startGame` picks one random place for `placeCategory`, then `generateInitialState` picks a *different* random place — category mismatches actual location.
  - `index.tsx:178,218,317-319`: Accomplice win-attribution inverted (Spy win drops Accomplice; Civilian win credits Accomplice). `index.tsx:90-94` timer expiry skips `completeGameRound`.
  - `spyfallLogic.ts:140-144` & `index.tsx:165-175`: Inverted vote rule — catching Spy ends immediately without last-chance guess, while failed/tied vote forces Spy to guess or lose.
  - `index.tsx:372-378`: `handlePlayAgain` doesn't reset local `voteTarget`/`selectedGuess`. `index.tsx:118` counts offline players in `wantsToVote` threshold.
- **House-Rule Ambiguities:** Official rules: wrong/tied vote = Spy wins outright; caught Spy = 1 last-chance guess. Timer expiry = final vote vs instant Spy win?
- **Mobile UX:** Hide/normalize Spy's giant pink guess button (`PlayingPhase.tsx:104-108`, shoulder-surfing tell); show 30s countdown during `spyForced` + searchable location picker (`VotingPhase.tsx:101-125`).

### 2.2 Werewolf (`src/games/werewolf/`)
- **Rule / Condition Bugs:**
  - `werewolfLogic.ts:22-39`: `wolves.length === 0` returns `'villager'` even while `serial_killer`/`vampire` are alive; `tanner`/`cult_leader`/`hoodlum`/`lone_wolf` win conditions unimplemented despite being selectable (`werewolfData.ts:55,66-69`).
  - `werewolfLogic.ts:83-134`: Only resolves `werewolf`/`bodyguard`/`witch`/`spellcaster`/`old_hag`; 25+ selectable roles are no-ops. `bodyguard` no-repeat-target rule (`werewolfData.ts:27`) unenforced.
  - `useWerewolfActions.ts:58-65`: `resolveNightToDay` skips night deaths unless GM first clicks "ยืนยันการตาย" (`WerewolfDigitalMode.tsx:281`).
  - `WerewolfDigitalMode.tsx:97`: `lastElimination.playerName` guard hides `'tie'`/`'skipped'` banners. `WerewolfDigitalMode.tsx:411` excludes `minion` from seeing wolves.
- **House-Rule Ambiguities:** Tag/filter unimplemented roles as "GM คุมมือ (Manual)" or restrict default deck to fully automated core roles? Tie-vote = no-lynch?
- **Mobile UX:** Use `HoldToRevealCard` for player roles (`WerewolfDigitalMode.tsx:394-408`); add preset decks (5/7/9 players); one-tap "Apply Night & Dawn" button.

### 2.3 Insider / Twenty Questions (`src/games/twentyQuestions/`)
- **Rule / Condition Bugs:**
  - `index.tsx:74-76`: Tie-vote picks arbitrary player by object-key order.
  - `WaitingPhase.tsx:147`: Allows `nonHostPlayers.length === 2` (3 total), leaving 1 Commoner with only 1 vote target (trivial catch). Official minimum is 4 total.
  - `index.tsx:179`: Host is permanently Master (`index.tsx:163`), never rotates, sits in `scores` at 0 forever (`ResultPhase.tsx:71`).
  - `index.tsx:278,132-137`: Tied 1st-place scores only credit `sortedScores[0][0]`.
- **House-Rule Ambiguities:** Flipped hourglass timer (discussion time = time spent guessing word) vs fixed 180s? Tie-vote = Insider escapes? Rotate Master automatically?
- **Mobile UX:** Wrap Insider's secret word in `HoldToRevealCard` (`RevealPhase.tsx:59-83`, `DiscussionPhase.tsx:59-65`) to stop shoulder-surfing; add vote confirmation button (`VotingPhase.tsx:66`).

### 2.4 Drawing (`src/games/drawing/`)
- **Rule / Condition Bugs:**
  - `index.tsx:184-186,94-99`: Tied 1st-place players dropped (`winners = [sortedScores[0][0]]`).
  - `index.tsx:317,393`: `path.points.length < 2` drops single-tap dots.
  - `index.tsx:194`: `handleNextRound` writes dead key `drawing: []` instead of clearing `rooms/${roomId}/drawingStrokes`.
  - `DrawingPlayingPhase.tsx:64`: `currentWord.length` counts UTF-16 code units, inflating Thai `＿` hint blanks with combining vowels/tone marks.
- **House-Rule Ambiguities:** Space/case tolerance on guess matching (`index.tsx:151-152`)? Progressive letter hint? Speed points (`10 + timeLeft`) vs fixed rank?
- **Mobile UX:** Add Undo button (currently `Eraser` icon at `DrawingPlayingPhase.tsx:156` clears entire canvas without confirmation); expand clipped guess feed (`max-h-[40px]` at `DrawingPlayingPhase.tsx:115`).

### 2.5 Fake Artist (`src/games/fakeArtist/`)
- **Rule / Condition Bugs:**
  - `index.tsx:263-267`: Tie-vote picks arbitrary player by key order.
  - `index.tsx:120-121,383-384,423`: Random `startIndex` breaks `currentRound` (increments on wrap-around, showing `รอบ 3/2`).
  - `index.tsx:409-421`: In `custom` word mode, Host types the secret word yet can still be picked as `fakeArtist`.
  - `index.tsx:291,460-476`: `fake_guess` has no timer; watchdog ignores `online === false`. `handlePlayAgain` (`index.tsx:478`) doesn't reset local `voteTarget`/`guessInput`.
- **House-Rule Ambiguities:** Give Fake Artist the **category** (official rule) in addition to syllable count? Tie-vote = Fake Artist escapes vs caught? Host-judged vs exact-match guess?
- **Mobile UX:** Use `HoldToRevealCard` in `RevealPhase`/`DrawingPhase` (prevent red/green shoulder-surf tell); show the finished canvas inside `FakeGuessPhase` so Fake Artist can see what was drawn!

### 2.6 Taboo (`src/games/taboo/`)
- **Rule / Condition Bugs:**
  - `PlayingPhase.tsx:54-154`: Missing core Taboo buzzer / taboo-violation flow (non-describers only see `???`).
  - `index.tsx:203-215`: `handleSkip` doesn't exclude current `previewCard.word` (can redraw same card).
  - `index.tsx:110-112,83-89`: Tied 1st-place scores only credit `sortedScores[0][0]`.
  - `index.tsx:140-144`: `roundEnd` 3.5s auto-advance cuts off reading despite Host "Next Round" button. Watchdog (`index.tsx:149`) only covers `choosing`, not `playing`.
- **House-Rule Ambiguities:** Keep 1-card-per-turn party mode or classic multi-card-per-60s + mid-turn skip + buzzer penalty?
- **Mobile UX:** Replace 2-tap guesser modal (`PlayingPhase.tsx:79-128`) with inline player chips + red "ผิดคำต้องห้าม!" button + optional "เป็นผู้จับผิด" toggle for opponents.

---

## 3. Party & Drinking (5 games)

### 3.1 Drinking Game / วงเหล้า (`src/games/drinkingGame/`)
- **Rule / Condition Bugs:**
  - Deck exhaustion dead-end (`index.tsx:280-287`): no reshuffle/play-again button; host must exit to Lobby (`index.tsx:62` only auto-deals when `drawnCards.length === 0`).
  - Live-sorted `playerNames` (`index.tsx:47-49`): join/leave shifts turn slots (steals/duplicates turns); 0 players yields `NaN`.
  - 600ms popup delay (`index.tsx:137-150`): `turnIndex` advances immediately so next player can draw before drawer sees card.
- **House-Rule Ambiguities:** King's Cup (`index.tsx:25`) — 1st–3rd K pour, 4th K drinks whole cup & ends vs every K drinks? Track active roles (Thumb/Mate/Rule Master)?
- **Mobile UX:** Add Host "ข้ามตา" (Skip Turn) & "สับไพ่ใหม่" (Reshuffle); show active card rule inline (not only in modal); tap `drawnCards` to review past rules.

### 3.2 Truth or Dare (`src/games/truthOrDare/`)
- **Rule / Condition Bugs:**
  - No deduplication (`index.tsx:79-80`): picks with replacement (repeats); near-duplicates at `truthData.ts:78,81`.
  - Double-turn bug on disconnect (`index.tsx:44-50,66`): `currentTarget` skips departed slots for display, but `nextTurn` only increments `currentTurnIndex + 1`.
  - No AFK escape in `WaitingPhase.tsx:56-90`; `requestLeave` (`index.tsx:17`) unused; `WaitingPhase.tsx` lacks Back-to-Lobby.
- **House-Rule Ambiguities:** Refusal/skip penalty (drink)? Intensity tiers (`เบา / กลาง / แซ่บ` — already grouped in comments at `truthData.ts:2,21,41`)?
- **Mobile UX:** Allow `isMyTurn` OR `isHost` to tap "ทำแล้ว/คนถัดไป" (`PlayingPhase.tsx:93`); add Host "ข้าม" & 1x "สุ่มคำถามใหม่"; add intensity filter & Leave/Lobby buttons.

### 3.3 Word Bomb (`src/games/wordBomb/`)
- **Rule / Condition Bugs:**
  - Disconnected players stay in `turnOrder` (`index.tsx:29-37`), burning 3 lives (30–75s dead air).
  - Exact countdown is visible (`PlayingPhase.tsx:144,150`) and resets 10–25s per turn (`index.tsx:146-150`) instead of a hidden fuse.
  - `usedCategories` (`index.tsx:206`) never resets after exhausting 51 categories (`wordBombData.ts:68-73`).
  - `useGameLeave` (`index.tsx:60`) has no leave button; typo `"รายุ"` (`wordBombData.ts:62`).
- **House-Rule Ambiguities:** Allow Host to play too (toggle "Host เล่นด้วย" vs "Host เป็นกรรมการ")? Hidden fuse vs visible timer? Auto-rotate category on boom?
- **Mobile UX:** Add Host "ตอบผิด/ระเบิดเลย!" instant-fail button; auto-change category after boom; Mystery Fuse toggle + Leave button.

### 3.4 Never Have I Ever (`src/games/neverHaveIEver/`)
- **Rule / Condition Bugs:**
  - Statements repeat: `getRandomStatement()` (`index.tsx:47,67`) ignores `exclude` (`neverData.ts:76-80`).
  - No round limit / end condition (`index.tsx:63-75` loops infinitely).
  - Departed voters inflate `hasRespondedCount/players.length` (`PlayingPhase.tsx:59`) past 100%.
  - `requestLeave` (`index.tsx:13`) unused; data typos `"ตัวเดียว"` (`neverData.ts:13`), `"สอย"` (`neverData.ts:41`).
- **House-Rule Ambiguities:** Endless drinking mode vs 5-finger elimination? Intensity filter (`เบา / กลาง / แซ่บ` — already commented in `neverData.ts:2,34,58`)?
- **Mobile UX:** Pass `usedStatements` to prevent repeats; count only active `players`; highlight "🍺 คนที่ต้องดื่ม" clearly + add Leave button.

### 3.5 Would You Rather (`src/games/wouldYouRather/`)
- **Rule / Condition Bugs:**
  - No Back-to-Lobby or Leave button in `PlayingPhase.tsx` (host stuck for all 15 questions; `requestLeave` at `index.tsx:14` unused).
  - `PlayingPhase.tsx:158` says `"ดูผลลัพธ์"`, but `FinishedPhase.tsx:32-49` renders zero results/stats.
  - Departed voters push `totalVotes/players.length` (`PlayingPhase.tsx:55`) over 100%.
- **House-Rule Ambiguities:** "เสียงข้างน้อยดื่ม 🍺" party rule (tie = everyone drinks)? Category / round-count picker?
- **Mobile UX:** Show **who voted A vs B** (names/avatars) after voting; populate `FinishedPhase` with fun party awards ("ใจตรงกันสุดๆ" / "สายสวนกระแส"); add Leave/Lobby button in `PlayingPhase`.

---

## 4. Brain & Quiz (3 games)

### 4.1 Quiz (`src/games/quiz/`)
- **Rule / Condition Bugs:**
  - **Tie-breaking**: `index.tsx:111-113` & `FinishedPhase.tsx:32-33,45-51` drop tied top scorers from `completeGameRound` winners.
  - **Shuffled `"ถูกทุกข้อ"` & dupes**: `quizData.ts:254` gets shuffled into random A–D slots (`quizData.ts:295-298`); duplicate questions at `62` vs `201`, `149` vs `243`, `189` vs `233`.
  - **No early reveal & audio spoiler**: `PlayingPhase.tsx:49-53` forces full 15s wait even after everyone answers; `index.tsx:96-97` plays `success`/`error` immediately while UI hides correctness.
  - **Pool reset**: `index.tsx:128` never clears `usedQuestionIds` once exhausted.
- **House-Rule Ambiguities:** Shared winners on tie? Auto-reveal when all online players answer? Category/question-count picker?
- **Mobile UX:** Show `ตอบแล้ว X/Y คน`; fix low-contrast `opacity-50` mini-scoreboard obscured by footer (`PlayingPhase.tsx:191`); add category/count picker in `WaitingPhase.tsx`.

### 4.2 Math Race (`src/games/mathRace/`)
- **Rule / Condition Bugs:**
  - **Tie-breaking**: `index.tsx:64-68,113-114` & `FinishedPhase.tsx:32,43-54` only credit `sortedScores[0]`.
  - **Early reveal on disconnect**: `index.tsx:215-223` compares total `answeredCount` (including disconnected submitters) vs `onlineCount`, potentially ending early on an online player.
  - **Input / audio spoiler / i18n**: `index.tsx:164` (`parseInt`) truncates decimals; `index.tsx:173` plays `correctGuess` before `results`; `ResultsPhase.tsx:38` uses `taboo.secretWordWas`.
- **House-Rule Ambiguities:** Shared winners on tie? Base + speed points vs pure speed? Configurable rounds/timer?
- **Mobile UX:** Add in-app numeric keypad (`0-9`, `⌫`, `✓`) to avoid OS keyboard occlusion; responsive equation font size for long hard expressions; show `onlineCount` in `PlayingPhase.tsx:68`.

### 4.3 Target Number / เลขเป้า (`src/games/targetNumber/`)
- **Rule / Condition Bugs:**
  - **Hint leaks exact target**: `index.tsx:51-54,188-191` sets `[target - 5, target + 5]`, so `target` is always `(min + max) / 2`!
  - **Unfair chooser & instant-loss `1`**: `index.tsx:39,171` allows `target = 1` (unavoidable turn-1 loss); `targetChooser` plays in `playerOrder` while seeing the exact target and earning `+1` when someone else loses!
  - **Infinite loop on empty room**: `index.tsx:114-128` loops `safeUpdate` forever if every player in `playerOrder` leaves.
  - **UI/i18n bugs**: `WaitingPhase.tsx:43` (`spyfall.timerTitle`), `ResultPhase.tsx:67` (`taboo.secretWordWas`); Start button not disabled for `<2` players; Host lacks Back-to-Lobby in `ResultPhase.tsx:113`.
- **House-Rule Ambiguities:** System-picked random target (everyone plays fairly) vs chooser sits out? Min target `≥ 15` with randomized hint offset? First-to-N wins vs endless?
- **Mobile UX:** Add `inputMode="numeric"` + "สุ่มเลข" button in `SetupPhase.tsx`; highlight `+1/+2/+3` danger state when entering hint zone + disable while submitting; add progress bar toward danger zone.
