---
status: accepted
---

# Host-Authoritative Disconnect Watchdog

In Party Hub, the currently connected Host client runs a Disconnect Watchdog (15-second grace window for offline Seats, immediate when a Seat leaves) to advance stalled turns and voting phases instead of using Firebase Cloud Functions or a custom server.

## Considered Options

- **Firebase Cloud Functions / backend timer**: Would keep running even if the Host also disconnects, but requires the Firebase Blaze billing plan, server deployment, and breaks our frontend-only zero-server architecture on GitHub Pages.
- **Manual Host skip only**: Simple, but adds extra UI clutter on mobile screens during fast in-person play and still stalls if the Host doesn't notice who disconnected.
- **Host-authoritative client watchdog (chosen)**: Preserves zero-server deployment, pairs with automatic Host Transfer if the Host itself drops, and keeps in-person party pacing smooth without manual intervention.

## Consequences

- Every turn- or vote-blocking game must check Seat presence (`online !== false` and Seat existence) from the Host client and resolve stalled states idempotently.
- A 15-second grace window prevents false skips when a player briefly locks their phone or switches apps during in-person play.
