# Party Hub — Game Inventory (18 Selectable Games)

> Single source of truth: `src/utils/gameCatalog.ts` (verified against `src/utils/gameRegistry.tsx` by `npm run check:games`).
> Standalone offline tool: `/werewolf-moderator` (`src/pages/WerewolfModeratorPage.tsx`).

| Game ID | Display Name | Category | Min Players | Entry Point | Core Rules & Scoring | Status | Automated Test Coverage |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `spyfall` | สปายฟอล | บอร์ดเกม & บลัฟ | 3 | `src/games/spyfall/index.tsx` | Official vote (caught Spy gets 1 last-chance guess; wrong/tie = Spy wins), Accomplice team wins, 15s vote watchdog | Working | Unit (`spyfallLogic.test.ts`, 7 tests) + Integration mount & start |
| `werewolf` | หมาป่า | บอร์ดเกม & บลัฟ | 4 (GM-led) | `src/games/werewolf/index.tsx` | Night/day phases, neutral win checks (`serial_killer`/`vampire`), 5/7/9p presets, Core vs Manual badges, `HoldToRevealCard` | Working | Unit (`werewolfLogic.test.ts`, 12 tests) + Integration mount & preset test |
| `twentyquestions` | Insider | บอร์ดเกม & บลัฟ | 4 (GM-led) | `src/games/twentyQuestions/index.tsx` | Master + Insider + 2+ Commoners, tie-vote = Insider escapes, `HoldToRevealCard`, Shared Winners | Working | Integration mount + Shared Winners unit (`scoring.test.ts`) |
| `drawing` | วาดรูปทายคำ | บอร์ดเกม & บลัฟ | 2 | `src/games/drawing/index.tsx` | Native touch (`touchstart/move/end/cancel`), Thai base-char hints, stroke cleanup per round, Shared Winners | Working | Unit (`drawingLogic.test.ts`, 7 tests) + Integration mount |
| `fakeartist` | ศิลปินปลอม | บอร์ดเกม & บลัฟ | 4 | `src/games/fakeArtist/index.tsx` | `ResizeObserver` canvas, tie-vote = Fake Artist escapes, `HoldToRevealCard`, `fake_guess` disconnect watchdog | Working | Unit (`fakeArtistLogic.test.ts`, 8 tests) + Integration mount |
| `taboo` | ใบ้คำ (Taboo) | บอร์ดเกม & บลัฟ | 2 | `src/games/taboo/index.tsx` | Non-repeating skip, choosing + playing disconnect watchdog, Shared Winners | Working | Integration mount + Shared Winners unit |
| `drinking` | วงเหล้า | ปาร์ตี้ & วงเหล้า | 1 | `src/games/drinkingGame/index.tsx` | 52-card deck, inline latest rule banner, Host reshuffle when deck empties | Working | Integration mount |
| `truthordare` | จริงหรือกล้า | ปาร์ตี้ & วงเหล้า | 2 | `src/games/truthOrDare/index.tsx` | Deduped `usedTruths`/`usedDares`, disconnect-safe turn index | Working | Integration mount |
| `wordbomb` | บอมบ์คำ | ปาร์ตี้ & วงเหล้า | 3 (2 w/ Host Plays) | `src/games/wordBomb/index.tsx` | Mystery Fuse toggle, Host Plays toggle, skips offline seats, auto-rotates categories | Working | Integration mount + toggle/start flow |
| `neverhaveiever` | ไม่เคย... | ปาร์ตี้ & วงเหล้า | 2 | `src/games/neverHaveIEver/index.tsx` | Deduped `usedStatements`, live vote tally | Working | Integration mount + start/dedup flow |
| `wouldyourather` | เลือกข้าง | ปาร์ตี้ & วงเหล้า | 2 | `src/games/wouldYouRather/index.tsx` | 15-question A/B poll, capped vote counter | Working | Integration mount |
| `pokdeng` | ป๊อกเด้ง | คาสิโน & การ์ด | 2 | `src/games/pokDeng/index.tsx` | Thai standard (`ADR-0002`): Pok 9 > Pok 8 > Tong > SF > Straight > Sam Lueng > Points; Push on ties; Dealer Pok instant end; 15s offline auto-advance | Working | Unit (`cards.test.ts`) + Integration start/render flow |
| `poker` | โป๊กเกอร์ | คาสิโน & การ์ด | 2 | `src/games/poker/index.tsx` | Rotating Dealer button, 10/20 Blinds, Side Pots, Showdown card reveal, Rebuy, Thai bet presets | Working | Unit (`pokerEvaluator.test.ts`, 3 tests) + Integration start/blinds flow |
| `slaves` | สลาฟ | คาสิโน & การ์ด | 3 | `src/games/slaves/index.tsx` | Thai classic (`ADR-0002`): 3♣ lead, Triple cuts Single, Quad cuts Pair, no straights, Round 2+ King↔Slave 2-card swap | Working | Unit (`cards.test.ts`) + Integration deal/settings flow |
| `blackjack` | แบล็คแจ็ค | คาสิโน & การ์ด | 2 | `src/games/blackjack/index.tsx` | Host plays vs AI Dealer, Natural 21 > 3-card 21, dealer skips hitting if all bust, sticky HIT/STAND bar, Soft Ace display | Working | Unit (`cards.test.ts`) + Integration start/controls flow |
| `quiz` | ควิซ | ลับสมอง | 2 | `src/games/quiz/index.tsx` | `"ถูกทุกข้อ"` pinned to D, no audio spoiler, Shared Winners, pool auto-reset | Working | Integration start/choices flow + Shared Winners unit |
| `mathrace` | คำนวณเร็ว | ลับสมอง | 2 | `src/games/mathRace/index.tsx` | In-app mobile numeric keypad, online-only early reveal, integer validation, Shared Winners | Working | Integration start + mobile keypad flow |
| `target` | เลขเป้า | ลับสมอง | 2 | `src/games/targetNumber/index.tsx` | System-picked fair target `[15..85]`, randomized hint offset (non-leaking), turn timer | Working | Integration start + range/target invariants |
