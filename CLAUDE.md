# Party Hub

Real-time multiplayer party game web app (Thai UI, frontend-only React + Vite + Firebase Realtime Database).

## Navigation Pointers

- **Domain language & constraints**: `CONTEXT.md` (read before renaming concepts or changing room/player lifecycle).
- **Room subscription & state**: `src/contexts/GameContext.tsx` (owns `roomData`, `roomMissing`, `isHost` — pages must guard bounces on `!roomData && roomMissing`).
- **Presence, host takeover & cleanup**: `src/hooks/usePresence.ts` (`usePresence`, `usePlayerCleanup`).
- **Firebase security rules contract**: `firebase-rules.json` — **must stay in sync with every client write** (`hostDisconnectedAt`, `joinedAt`, `createdAt`, `players/$name/uid`). Changing a client write shape without updating `firebase-rules.json` (and deploying via `firebase deploy --only database`) causes silent `PERMISSION_DENIED` failures in production.
- **Room entry & pages**: `src/pages/home/index.tsx`, `src/pages/lobby/index.tsx`, `src/pages/GameRoom.tsx`.
- **Game registry**: `src/utils/gameRegistry.tsx` and `src/utils/gameData.ts` (verified against Lobby selector by `npm run check:games`).
- **Firebase init & auth**: `src/firebase.ts` (`authReady` promise; anonymous auth required by rules).

## Gotchas & Conventions

- Use `serverTimestamp()` for `createdAt` and `joinedAt` writes so client clock skew never trips `firebase-rules.json` validation.
- `recordWin(roomId, winnerName, gameId)` expects an English `gameId` (e.g. `'drawing'`, `'quiz'`, `'spyfall'`).
- Guard async Firebase actions against double-tap with a ref (e.g. `advancingRef` / `startingRef`), and guard `useEffect` win-recording on `phase === 'finished'` with `personalRecordedRef`.
- Core room/hook/page files enforce `react-hooks/exhaustive-deps` as an ESLint error (`eslint.config.js`).

## Verification Commands

See `package.json` for all scripts; before shipping changes run:

```bash
npm run lint && npm run check:smoke && npm run check:games && npm test -- --run && npm run build
```

Deploy to GitHub Pages runs automatically on push to `main` (`.github/workflows/deploy.yml`). Firebase RTDB rules (`firebase-rules.json`) must be deployed separately with `firebase deploy --only database`.
