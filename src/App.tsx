import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Home, Lobby, GameRoom } from '@/pages';
import { ErrorBoundary, OfflineIndicator, InstallPrompt, MagicalBackdrop, PwaUpdateBanner } from '@/components/core';
import { ThemeProvider, useKeyboardResize } from '@/hooks';
import { GameProvider } from '@/contexts/GameContext';
import WerewolfModerator from '@/games/werewolf/WerewolfModerator';
import SoloRandomizerPage from '@/pages/randomizer/SoloRandomizerPage';
import '@/index.css';

function App() {
  useKeyboardResize();

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <GameProvider>
          <Router>
            <MagicalBackdrop />
            <PwaUpdateBanner />
            <OfflineIndicator />
            <div className="app-container">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/lobby/:roomId" element={<Lobby />} />
                <Route path="/game/:roomId" element={<GameRoom />} />
                <Route path="/werewolf-moderator" element={<WerewolfModerator />} />
                <Route path="/randomizer" element={<Navigate to="/randomizer/luckywheel" replace />} />
                <Route path="/randomizer/:gameId" element={<SoloRandomizerPage />} />
                {/* Unknown hashes (stale lastPath, typos) land home instead of a blank page */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
            <InstallPrompt />
          </Router>
        </GameProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
