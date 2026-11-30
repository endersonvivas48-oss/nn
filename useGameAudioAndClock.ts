import { useEffect, useRef, useState } from 'react';
import { gameAudio, GameState } from './utils';
import { AVAILABLE_MUSIC_TRACKS } from './constants';
import { ColiseumDifficulty } from './types';
import { AppScreen } from './classicAchievementsData';

export function getRealTimeOfDay(): 0 | 1 | 2 {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 18) return 0;
  if (hour >= 18 && hour < 21) return 1;
  return 2;
}

export interface UseGameAudioAndClockParams {
  currentScreen: AppScreen;
  gameStatus: GameState['status'];
  isCampaignLoadingActive: boolean;
  isCombatLoadingActive: boolean;
  activeCampaignIndex: number;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  tournamentRound: 1 | 2 | 3;
  isSurvivalMode: boolean;
  survivalWave: number;
  isGladiatorDuelMode: boolean;
  gladiatorDuelHandicap: 'NORMAL' | 'HARD' | 'TITAN';
  isMusicMuted: boolean;
  setIsMusicMuted: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSfxMuted: React.Dispatch<React.SetStateAction<boolean>>;
  syncDailyContractsForToday: () => void;
}

export function useGameAudioAndClock({
  currentScreen,
  gameStatus,
  isCampaignLoadingActive,
  isCombatLoadingActive,
  activeCampaignIndex,
  campaignPhase,
  tournamentRound,
  isSurvivalMode,
  survivalWave,
  isGladiatorDuelMode,
  gladiatorDuelHandicap,
  isMusicMuted,
  setIsMusicMuted,
  setIsSfxMuted,
  syncDailyContractsForToday,
}: UseGameAudioAndClockParams) {
  const [cityTimeOfDay, setCityTimeOfDay] = useState<0 | 1 | 2>(() => getRealTimeOfDay());
  const lastActiveBgmUrlRef = useRef<string>('');

  const isMusicPlaying = Boolean(
    !isCampaignLoadingActive &&
      !isCombatLoadingActive &&
      ((currentScreen === 'COMBAT' && gameStatus === 'PLAYING') ||
        currentScreen === 'TITLE' ||
        currentScreen === 'CITY_EXPLORATION' ||
        currentScreen === 'TAVERN_INTERIOR' ||
        currentScreen === 'SHOP_INTERIOR' ||
        currentScreen === 'WORKSHOP_INTERIOR' ||
        currentScreen === 'HOUSE_INTERIOR' ||
        currentScreen === 'COLISEUM_INTERIOR' ||
        currentScreen === 'CAMPAIGN_HUB' ||
        currentScreen === 'SHOP' ||
        currentScreen === 'WORKSHOP' ||
        currentScreen === 'FORGE' ||
        currentScreen === 'CODEX_BOOK' ||
        currentScreen === 'SPELLBOOK')
  );

  useEffect(() => {
    gameAudio.setAmbienceMuted(isMusicMuted);
  }, [isMusicMuted]);

  useEffect(() => {
    const handlePlatformMuteSync = (e: Event) => {
      const customEvent = e as CustomEvent<{ muted?: boolean }>;
      if (typeof customEvent.detail?.muted === 'boolean') {
        setIsSfxMuted(customEvent.detail.muted);
        setIsMusicMuted(customEvent.detail.muted);
      }
    };
    window.addEventListener('playground-mute', handlePlatformMuteSync);
    return () => {
      window.removeEventListener('playground-mute', handlePlatformMuteSync);
    };
  }, [setIsMusicMuted, setIsSfxMuted]);

  useEffect(() => {
    if (isMusicMuted || !isMusicPlaying) {
      gameAudio.stopAmbience();
      return;
    }

    if (currentScreen === 'COMBAT') {
      if (activeCampaignIndex === 1) {
        gameAudio.playCampaignAmbience('CALABOZO');
      } else if (activeCampaignIndex === 3) {
        gameAudio.playCampaignAmbience('SOMBRAS');
      } else {
        gameAudio.playCampaignAmbience('TORNEO');
      }
    } else {
      gameAudio.stopAmbience();
    }

    return () => {
      gameAudio.stopAmbience();
    };
  }, [currentScreen, activeCampaignIndex, isMusicMuted, isMusicPlaying]);

  useEffect(() => {
    const updateRealTimeAndDailyContracts = () => {
      setCityTimeOfDay(getRealTimeOfDay());
      syncDailyContractsForToday();
    };
    const onVisibilityChange = () => {
      if (!document.hidden) {
        updateRealTimeAndDailyContracts();
      }
    };
    updateRealTimeAndDailyContracts();
    const interval = setInterval(updateRealTimeAndDailyContracts, 30000);
    window.addEventListener('focus', updateRealTimeAndDailyContracts);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', updateRealTimeAndDailyContracts);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [syncDailyContractsForToday]);

  const getDynamicBgmUrl = (): string => {
    const trackUrl = (name: string) =>
      AVAILABLE_MUSIC_TRACKS.find((t) => t.name === name)?.url || '';

    if (currentScreen === 'SPLASH') {
      lastActiveBgmUrlRef.current = '';
      return '';
    }

    let resolved = '';
    if (currentScreen === 'COMBAT') {
      if (
        (campaignPhase === 'TOURNAMENT' && tournamentRound === 3) ||
        activeCampaignIndex === 3 ||
        (isSurvivalMode && survivalWave >= 5) ||
        (isGladiatorDuelMode && gladiatorDuelHandicap === 'TITAN')
      ) {
        resolved = trackUrl('melancholic_abyss_requiem');
      } else {
        resolved = trackUrl('melancholic_lament_arena');
      }
    } else if (currentScreen === 'COLISEUM_INTERIOR') {
      resolved = trackUrl('melancholic_lament_arena');
    } else if (
      currentScreen === 'TITLE' ||
      currentScreen === 'CITY_EXPLORATION' ||
      currentScreen === 'TAVERN_INTERIOR' ||
      currentScreen === 'SHOP_INTERIOR' ||
      currentScreen === 'WORKSHOP_INTERIOR' ||
      currentScreen === 'HOUSE_INTERIOR' ||
      currentScreen === 'CAMPAIGN_HUB' ||
      currentScreen === 'SHOP' ||
      currentScreen === 'WORKSHOP' ||
      currentScreen === 'FORGE' ||
      currentScreen === 'CODEX_BOOK' ||
      currentScreen === 'SPELLBOOK'
    ) {
      resolved = trackUrl('melancholic_nocturne');
    } else {
      resolved = lastActiveBgmUrlRef.current || trackUrl('melancholic_nocturne');
    }

    if (resolved) {
      lastActiveBgmUrlRef.current = resolved;
    }
    return resolved;
  };

  const resolvedBgmUrl = getDynamicBgmUrl();

  return {
    cityTimeOfDay,
    isMusicPlaying,
    resolvedBgmUrl,
  };
}
