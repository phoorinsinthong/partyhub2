import React from 'react';
import { WerewolfProvider, useWerewolf } from './WerewolfContext';
import { WerewolfSetupPhase } from './WerewolfSetupPhase';
import { WerewolfDigitalMode } from './WerewolfDigitalMode';
import { WerewolfResultPhase } from './WerewolfResultPhase';

const WerewolfContent: React.FC = () => {
  const { phase, wwData } = useWerewolf();

  // If waiting or no players, we are in setup phase
  if (phase === 'waiting' || !wwData.players) {
    return <WerewolfSetupPhase />;
  }

  // Result phase
  if (phase === 'result') {
    return <WerewolfResultPhase />;
  }

  return <WerewolfDigitalMode />;
};

const Werewolf: React.FC = () => {
  return (
    <WerewolfProvider>
      <WerewolfContent />
    </WerewolfProvider>
  );
};

export default Werewolf;
