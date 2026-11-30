import React from 'react';
import { gameAudio } from './utils';
import { ColiseumView } from './ColiseumView';
import { ColiseumDialogueData } from './ColiseumInterior';
import { ErrorBoundary } from './ErrorBoundary';
import { CampaignProgressData } from './playerPersistenceStore';
import { AppScreen } from './classicAchievementsData';

export interface ColiseumContainerProps {
  playerName: string;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  defeatedAlleyOpponentsCount: number;
  activeCampaignIndex: number;
  campaignsProgress: Record<number, CampaignProgressData>;
  survivalHighScore: number;
  tournamentRound: 1 | 2 | 3;
  isAnyGlobalModalOpen: boolean;
  isColiseumDifficultyModalOpen: boolean;
  isTrophyModalOpen: boolean;
  isUnresolvedTournament: boolean;
  activeDialogue: ColiseumDialogueData | null;
  setActiveDialogue: React.Dispatch<React.SetStateAction<ColiseumDialogueData | null>>;
  startCampaignEncounter: () => void;
  setSurvivalOriginScreen: React.Dispatch<
    React.SetStateAction<'CAMPAIGN_HUB' | 'COLISEUM_INTERIOR'>
  >;
  setIsColiseumDifficultyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsGladiatorDuelModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setCurrentScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  triggerBattleMessage: (text: string, color?: string) => void;
  onExitColiseum: () => void;
  onOpenGameMenu: () => void;
}

export const ColiseumContainer: React.FC<ColiseumContainerProps> = ({
  playerName,
  campaignPhase,
  defeatedAlleyOpponentsCount,
  activeCampaignIndex,
  campaignsProgress,
  survivalHighScore,
  tournamentRound,
  isAnyGlobalModalOpen,
  isColiseumDifficultyModalOpen,
  isTrophyModalOpen,
  isUnresolvedTournament,
  activeDialogue,
  setActiveDialogue,
  startCampaignEncounter,
  setSurvivalOriginScreen,
  setIsColiseumDifficultyModalOpen,
  setIsGladiatorDuelModalOpen,
  setCurrentScreen,
  triggerBattleMessage,
  onExitColiseum,
  onOpenGameMenu,
}) => {
  const isCleared = Boolean(
    campaignsProgress[0]?.completed ||
      campaignsProgress[activeCampaignIndex]?.completed ||
      (campaignsProgress[activeCampaignIndex]?.completionsCount || 0) > 0 ||
      survivalHighScore >= 5
  );

  return (
    <ErrorBoundary
      key="eb_coliseum_interior"
      fallbackTitle="ERROR EN LA ESCENA 3D DEL COLISEO"
      onResetToSafeScreen={() => setCurrentScreen('CAMPAIGN_HUB')}
    >
      <ColiseumView
        playerName={playerName}
        campaignPhase={campaignPhase}
        alleyFightNumber={Math.min(12, defeatedAlleyOpponentsCount)}
        isColiseumCleared={isCleared}
        isRepeatedTournament={Boolean(
          campaignsProgress[activeCampaignIndex]?.completed &&
            (campaignsProgress[activeCampaignIndex]?.completionsCount || 0) >= 1
        )}
        tournamentRound={tournamentRound}
        isModalActive={
          isAnyGlobalModalOpen || isColiseumDifficultyModalOpen || isTrophyModalOpen
        }
        activeDialogue={activeDialogue}
        setActiveDialogue={setActiveDialogue}
        onStartTournamentBattle={() => startCampaignEncounter()}
        onStartSurvivalColiseum={() => {
          if (isUnresolvedTournament) {
            gameAudio.playErrorBuzz();
            triggerBattleMessage(
              '⚠️ ¡Torneo en curso sin resolver! Concluye el Gran Torneo antes de iniciar el Coliseo Infinito.',
              '#ef4444'
            );
            return;
          }
          setSurvivalOriginScreen('COLISEUM_INTERIOR');
          setIsColiseumDifficultyModalOpen(true);
        }}
        onOpenGladiatorDuel={() => {
          if (isUnresolvedTournament) {
            gameAudio.playErrorBuzz();
            triggerBattleMessage(
              '⚠️ ¡Torneo en curso sin resolver! Concluye el Gran Torneo antes de iniciar el Desafío de Gladiadores.',
              '#ef4444'
            );
            return;
          }
          if (!isCleared) {
            gameAudio.playErrorBuzz();
            triggerBattleMessage(
              '🔒 El Desafío de Gladiadores requiere haber superado el Coliseo.',
              '#f43f5e'
            );
            return;
          }
          setIsGladiatorDuelModalOpen(true);
        }}
        onExitColiseum={onExitColiseum}
        onOpenGameMenu={onOpenGameMenu}
      />
    </ErrorBoundary>
  );
};
