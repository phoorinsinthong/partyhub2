---
status: accepted
---

# Thai Card House Rules for Pok Deng and Slaves

Party Hub enforces mainstream Thai house rules for **Pok Deng** and **Slaves** rather than international Big Two / Baccarat hybrids, so in-person Thai friend groups experience familiar, unambiguous rules.

## Rules Locked

- **Pok Deng**: `Pok 9 > Pok 8 > Tong (3 of a kind) > Straight Flush > Straight > Sam Lueng (3 face cards J/Q/K) > Normal points (0–9)`. Three cards of the same suit that are not a straight count as normal points with `3x` multiplier (`3 เด้ง`), never beating Pok. Equal score/tier is a **Push (เจ๊า)** — multiplier (`เด้ง`) affects payout only, never breaks ties. Dealer Pok ends the round immediately.
- **Slaves (สลาฟ)**: Classic Thai rules — `3♣` leads round 1, `2♠` is highest, **no straights**, **Triple (ตอง) cuts Single**, **Quad (โฟร์) cuts Pair**, pass locks out until the table clears, and Round 2+ performs King↔Slave card exchange (Slave gives 2 highest cards, King returns 2 lowest).

## Consequences

- Future rule changes to `src/utils/cards.ts` must preserve these exact hand hierarchies and be covered by unit tests in `src/utils/cards.test.ts`.
