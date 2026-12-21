# Glossary: Party Hub

- **Room**: An ephemeral multiplayer game space identified by a 4-character uppercase code.
- **Seat**: A Player's claimed slot inside a Room, bound to their anonymous device identity so another device cannot hijack the same nickname.
- **Player**: A participant holding a Seat in a Room.
- **Host**: The single Player authorized to start a Game, switch Games, return the Room to the lobby, kick another Player, or perform a Host Transfer. Transfers automatically if the Host leaves while other Players remain, or disconnects past the grace period (except mid-Game during moderator-led Games).
- **Host Transfer**: Handing Host authority to another online Player in the same Room, either manually by the current Host, automatically when the Host leaves a non-empty Room, or automatically after grace-period expiry; manual/disconnect transfers are blocked mid-Game during moderator-led Games (`werewolf`, `twentyquestions`).
- **Invite Link**: A Room-scoped URL (`#/?join=<CODE>`) or QR code shared from the Lobby that pre-fills the Room code on Home so a Player can claim a Seat in one tap without typing the code.
- **Session**: A Player's persisted reference to their most recent Room and Seat on a device, valid for a bounded TTL and verified against their device identity before rejoining.
- **Game**: One selectable party activity played inside a Room.
- **Game Catalog**: The single authoritative registry of playable Games, defining each Game's identity, category, minimum Player count, and whether it is moderator-led.
- **Disconnect Watchdog**: A Host-enforced safeguard that automatically advances a stalled turn or voting Phase after a grace window when the responsible Player goes offline or leaves the Room.
- **Phase**: The lifecycle stage of a Room or Game (`waiting`, `playing`, `finished`, or game-specific sub-phases).
- **Score**: Per-Room win counts earned by Players across Games in that Room.
- **Personal Stats**: Long-lived win and play counts stored per device across Rooms.
