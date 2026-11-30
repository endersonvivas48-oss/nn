import React, { useRef } from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import { GoldCoinIcon } from './GoldCoinIcon';
import { BattleCombatStats, BattleRewardModalData, ColiseumDifficulty, DieData, Orb } from './types';
import { CAMPAIGN_EXCLUSIVES } from './campaignThemeExclusives';
import { getDieImageCandidateUrls } from './diceImageMap';
import { getOrbAllCandidateUrls } from './irvbeOrbImages';
import { getColiseumImageCandidateUrls } from './coliseumImageMap';
import { COLISEUM_BACKGROUNDS } from './gladiatorImageMap';
import { getCampaignImageCandidateUrls } from './campaignImageMap';
import { getTrophyBackgroundCandidateUrls } from './trophyImageMap';
import {
  TournamentContender,
  AlleyOpponent,
  GladiatorDuelHandicap,
  calculateGladiatorDuelRewards,
  calculateTournamentContenderExpReward,
} from './campaignData';
import { CachedImage } from './CachedImage';

export interface VictoryAchievementData {
  campaignIndex: number;
  title: string;
  badge: string;
  goldReward: number;
  specialBonus: string;
}

export interface BattleEndOverlaysProps {
  // Completed battle combat statistics
  battleStats?: BattleCombatStats;

  // Pending Reward Modal (Roguelite choices)
  pendingRewardModal: BattleRewardModalData | null;
  setPendingRewardModal: (m: BattleRewardModalData | null) => void;
  activeCampaignIndex: number;
  playerLevel: number;
  setPlayerDeck: React.Dispatch<React.SetStateAction<DieData[]>>;
  setOrbBank: React.Dispatch<React.SetStateAction<Orb[]>>;
  setLevelUpChoiceModal: (m: { newLevel: number } | null) => void;
  onTriggerLevelUps?: (levels: number[]) => void;
  isLevelUpChoiceModalOpen?: boolean;
  triggerNotification?: (text: string, color?: string) => void;

  // Victory Achievement Modal
  victoryAchievementModal: VictoryAchievementData | null;
  onContinueFromVictoryAchievement: () => void;

  // Tutorial Completion Modal
  tutorialCompletionModal: {
    lessonTitle: string;
    residentName: string;
    residentTopic: string;
    residentColor: string;
    residentIcon: string;
    totalCompleted: number;
    exitPos: [number, number, number] | null;
  } | null;
  onCloseTutorialCompletion: () => void;

  // Coliseum Unlocked Hub
  showColiseumUnlockedHub: boolean;
  onContinueFromColiseumUnlocked: () => void;

  // Defeat & Draw Result Modals
  showDefeatResultModal: boolean;
  onCloseDefeatResult: () => void;
  showDrawResultModal?: boolean;
  onCloseDrawResult?: () => void;
  isGladiatorDuelMode: boolean;
  gladiatorDuelRival: TournamentContender | AlleyOpponent | null;
  gladiatorDuelHandicap?: GladiatorDuelHandicap;
  isSurvivalMode: boolean;
  survivalWave: number;
  survivalDifficulty?: ColiseumDifficulty;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  isAlleyBattle?: boolean;
  isTutorialBattle?: boolean;
  survivalOriginScreen: 'CAMPAIGN_HUB' | 'COLISEUM_INTERIOR';

  // GameState status Victory
  isVictoryOverlayOpen: boolean;
  survivalHighScore: number;
  tournamentRound: number;
  completedTournamentRound?: number;
  activeTournamentContender: TournamentContender | null;
  nextTournamentContender?: TournamentContender | null;
  defeatedAlleyOpponentsCount: number;
  isCampaignAlreadyCompleted?: boolean;
  tournamentCompletionsCount?: number;
  victoryRewardGold?: number | null;
  victoryRewardExp?: number | null;
  isChampionOfCampaign?: boolean;
  onFinishAlleyReward?: (willOpenLevelUp: boolean) => void;
  onVictoryContinue: () => void;
  onVictoryReturnToColiseumDuel?: () => void;
  onVictoryReturnFromSurvival?: () => void;
}

function resolveBattleBgProps(
  mode: 'ARENA' | 'CAMPAIGN' | 'TROPHY',
  activeCampaignIndex: number,
  survivalDifficulty: ColiseumDifficulty = 'NORMAL'
): { cacheKey: string; candidateUrls: string[] } {
  if (mode === 'TROPHY') {
    return {
      cacheKey: 'bg_trophy',
      candidateUrls: [
        ...getTrophyBackgroundCandidateUrls(),
        ...getCampaignImageCandidateUrls(activeCampaignIndex),
      ],
    };
  }
  if (mode === 'ARENA') {
    const diffKey =
      survivalDifficulty === 'PESADILLA'
        ? 'NIGHTMARE'
        : survivalDifficulty === 'HEROICO'
        ? 'HEROIC'
        : 'NORMAL';
    return {
      cacheKey: `coli_bg_${diffKey}`,
      candidateUrls: [
        ...getColiseumImageCandidateUrls(diffKey),
        ...COLISEUM_BACKGROUNDS,
      ],
    };
  }
  return {
    cacheKey: `camp_bg_${activeCampaignIndex}`,
    candidateUrls: getCampaignImageCandidateUrls(activeCampaignIndex),
  };
}

function BattleEndScreenShell({
  zIndexClass,
  eyebrow,
  title,
  accentColor,
  statusBadge,
  bgCacheKey,
  bgCandidates,
  onBackdropClick,
  footer,
  children,
}: {
  zIndexClass: string;
  eyebrow: string;
  title: string;
  accentColor: string;
  statusBadge?: string;
  bgCacheKey: string;
  bgCandidates: string[];
  onBackdropClick?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} overflow-hidden select-none bg-[#020617] flex flex-col items-center justify-between p-2.5 sm:p-5 animate-fadeIn`}
      onClick={onBackdropClick}
    >
      {/* Fondo panorámico unificado en tono azul zafiro y cian */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#020617]">
        <CachedImage
          cacheKey={bgCacheKey}
          candidateUrls={bgCandidates}
          alt={title}
          loading="eager"
          className="w-full h-full object-cover object-center filter brightness-55 contrast-115 scale-100 pointer-events-none select-none"
          fallbackPlaceholder={
            <div
              className="w-full h-full"
              style={{
                background: `radial-gradient(circle at 50% 35%, ${accentColor}30 0%, #090d16 65%, #020617 100%)`,
              }}
            />
          }
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#020617]/86 via-blue-950/46 to-cyan-900/20 pointer-events-none" />
        <div className="absolute inset-0 bg-radial-vignette from-transparent via-[#020617]/35 to-[#020617]/90 pointer-events-none" />
        <div
          className="absolute inset-0 pointer-events-none opacity-65"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${accentColor}20 0%, transparent 72%)`,
          }}
        />
      </div>

      {/* Cabecera superior unificada */}
      <div
        className="relative z-10 w-full max-w-4xl flex items-center justify-between pt-1 gap-2 shrink-0 pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex flex-col text-left px-3.5 py-2 sm:px-4 rounded-2xl bg-[#040b1a]/92 border border-cyan-400/45 shadow-[0_0_26px_rgba(2,6,23,0.88)] ${blurMd}`}
        >
          <span
            className="text-[9.5px] sm:text-[10px] font-mono font-bold tracking-[0.2em] uppercase drop-shadow"
            style={{ color: accentColor }}
          >
            {eyebrow}
          </span>
          <h2 className="text-base sm:text-2xl font-black font-serif tracking-wider drop-shadow-[0_2px_12px_rgba(0,0,0,1)] uppercase leading-tight text-white">
            {title}
          </h2>
        </div>

        {statusBadge && (
          <div
            className={`hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#040b1a]/92 border border-cyan-400/45 shrink-0 ${blurMd}`}
            style={{
              boxShadow: `0 0 22px rgba(6, 182, 212, 0.24), inset 0 0 12px ${accentColor}20`,
            }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{
                backgroundColor: accentColor,
                boxShadow: `0 0 10px ${accentColor}`,
              }}
            />
            <span
              className="font-mono font-black text-[11px] tracking-wider uppercase"
              style={{ color: accentColor }}
            >
              {statusBadge}
            </span>
          </div>
        )}
      </div>

      {/* Zona central desplazable con tarjeta translúcida oscura */}
      <div
        className="relative z-10 w-full max-w-2xl flex-1 min-h-0 flex flex-col items-center justify-start sm:justify-center overflow-y-auto touch-pan-y py-2 px-1 pointer-events-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>

      {/* Barra inferior de acciones estilo CampaignSelector / ColiseumDifficulty / NewCampaign */}
      {footer ? (
        <div
          className="relative z-10 w-full max-w-2xl flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 pb-1 pointer-events-auto shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {footer}
        </div>
      ) : (
        <div className="w-full h-2 shrink-0" />
      )}
    </div>
  );
}

function CombatSummarySection({
  stats,
  tone = 'amber',
  compact = false,
}: {
  stats?: BattleCombatStats;
  tone?: 'amber' | 'rose' | 'cyan';
  compact?: boolean;
}) {
  if (!stats) return null;

  const borderClass =
    tone === 'rose'
      ? 'border-rose-500/35'
      : tone === 'cyan'
      ? 'border-cyan-500/35'
      : 'border-amber-500/35';
  const headingClass =
    tone === 'rose'
      ? 'text-rose-300'
      : tone === 'cyan'
      ? 'text-cyan-300'
      : 'text-amber-300';

  return (
    <div
      className={`w-full bg-slate-950/90 border ${borderClass} rounded-2xl ${
        compact ? 'p-2.5' : 'p-3'
      } shadow-inner shrink-0`}
    >
      <div className="flex items-center justify-between px-1 mb-2">
        <span className={`text-[9.5px] sm:text-[10px] font-serif font-black uppercase tracking-wider ${headingClass}`}>
          📊 Resumen del Combate
        </span>
        <span className="text-[9.5px] sm:text-[10px] font-mono text-slate-400">
          {stats.turnsPlayed} {stats.turnsPlayed === 1 ? 'turno' : 'turnos'}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2 text-center">
        <div className="bg-black/80 border border-slate-800/90 rounded-xl py-1.5 px-1 flex flex-col items-center justify-center">
          <span className="text-[8.5px] sm:text-[9px] text-slate-400 font-sans leading-tight">
            ⚔️ Daño
          </span>
          <span className="text-xs sm:text-sm font-black font-mono text-rose-400 leading-tight mt-0.5">
            {stats.damageDealt}
          </span>
        </div>
        <div className="bg-black/80 border border-slate-800/90 rounded-xl py-1.5 px-1 flex flex-col items-center justify-center">
          <span className="text-[8.5px] sm:text-[9px] text-slate-400 font-sans leading-tight">
            🐉 Invoc.
          </span>
          <span className="text-xs sm:text-sm font-black font-mono text-cyan-300 leading-tight mt-0.5">
            {stats.minionsSummoned}
          </span>
        </div>
        <div className="bg-black/80 border border-slate-800/90 rounded-xl py-1.5 px-1 flex flex-col items-center justify-center">
          <span className="text-[8.5px] sm:text-[9px] text-slate-400 font-sans leading-tight">
            ✨ Hechizos
          </span>
          <span className="text-xs sm:text-sm font-black font-mono text-purple-300 leading-tight mt-0.5">
            {stats.spellsCast}
          </span>
        </div>
        <div className="bg-black/80 border border-slate-800/90 rounded-xl py-1.5 px-1 flex flex-col items-center justify-center">
          <span className="text-[8.5px] sm:text-[9px] text-slate-400 font-sans leading-tight">
            💀 Bajas
          </span>
          <span className="text-xs sm:text-sm font-black font-mono text-amber-300 leading-tight mt-0.5">
            {stats.enemiesDefeated}
          </span>
        </div>
      </div>
    </div>
  );
}

export const BattleEndOverlays: React.FC<BattleEndOverlaysProps> = ({
  battleStats,
  pendingRewardModal,
  setPendingRewardModal,
  activeCampaignIndex,
  playerLevel,
  setPlayerDeck,
  setOrbBank,
  setLevelUpChoiceModal,
  onTriggerLevelUps,
  isLevelUpChoiceModalOpen = false,
  triggerNotification,
  victoryAchievementModal,
  onContinueFromVictoryAchievement,
  tutorialCompletionModal,
  onCloseTutorialCompletion,
  showColiseumUnlockedHub,
  onContinueFromColiseumUnlocked,
  showDefeatResultModal,
  onCloseDefeatResult,
  showDrawResultModal = false,
  onCloseDrawResult,
  isGladiatorDuelMode,
  gladiatorDuelRival,
  gladiatorDuelHandicap = 'NORMAL' as GladiatorDuelHandicap,
  isSurvivalMode,
  survivalWave,
  survivalDifficulty = 'NORMAL' as ColiseumDifficulty,
  campaignPhase,
  isAlleyBattle = false,
  isTutorialBattle = false,
  survivalOriginScreen,
  isVictoryOverlayOpen,
  survivalHighScore,
  tournamentRound,
  completedTournamentRound,
  activeTournamentContender,
  nextTournamentContender,
  defeatedAlleyOpponentsCount,
  isCampaignAlreadyCompleted = false,
  tournamentCompletionsCount = 0,
  victoryRewardGold = null,
  victoryRewardExp = null,
  isChampionOfCampaign = false,
  onFinishAlleyReward,
  onVictoryContinue,
  onVictoryReturnToColiseumDuel,
  onVictoryReturnFromSurvival,
}) => {
  const rewardClaimedRef = useRef<boolean>(false);
  const lastRewardModalRef = useRef<BattleRewardModalData | null>(null);
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  if (pendingRewardModal && pendingRewardModal !== lastRewardModalRef.current) {
    lastRewardModalRef.current = pendingRewardModal;
    rewardClaimedRef.current = false;
  } else if (!pendingRewardModal) {
    lastRewardModalRef.current = null;
  }

  const isArenaContext =
    isSurvivalMode ||
    isGladiatorDuelMode ||
    (!isAlleyBattle && campaignPhase === 'TOURNAMENT');

  const arenaBg = resolveBattleBgProps('ARENA', activeCampaignIndex, survivalDifficulty);
  const campaignBg = resolveBattleBgProps('CAMPAIGN', activeCampaignIndex, survivalDifficulty);
  const trophyBg = resolveBattleBgProps('TROPHY', activeCampaignIndex, survivalDifficulty);

  const returnLabel = isGladiatorDuelMode
    ? 'REGRESAR AL COLISEO'
    : isSurvivalMode
    ? survivalOriginScreen === 'CAMPAIGN_HUB'
      ? 'REGRESAR AL CAMPAMENTO'
      : 'REGRESAR AL COLISEO'
    : !isAlleyBattle && campaignPhase === 'TOURNAMENT'
    ? 'REGRESAR AL COLISEO'
    : 'REGRESAR A LA CIUDAD';

  return (
    <>
      {/* 1. MODAL DE RECOMPENSAS ROGUELITE POST-VICTORIA EN LA CAMPAÑA */}
      {pendingRewardModal && (() => {
        const profile = CAMPAIGN_EXCLUSIVES[activeCampaignIndex] || CAMPAIGN_EXCLUSIVES[0];
        return (
          <BattleEndScreenShell
            zIndexClass="z-[140]"
            eyebrow={`CAMPAÑA ${activeCampaignIndex + 1} • ${profile.name.toUpperCase()}`}
            title="¡VICTORIA EN LA CAMPAÑA!"
            accentColor="#fbbf24"
            statusBadge="BOTÍN DE VICTORIA"
            bgCacheKey={campaignBg.cacheKey}
            bgCandidates={campaignBg.candidateUrls}
            footer={
              <div className={`w-full px-4 py-2 rounded-2xl bg-black/85 border border-amber-500/40 ${blurMd} text-center shadow-lg`}>
                <span className="text-[11px] sm:text-xs font-sans text-slate-300">
                  Elige una recompensa táctica para añadirla a tu arsenal y continuar hacia la ciudad.
                </span>
              </div>
            }
          >
            <div className={`w-full bg-[#040b1a]/94 border border-cyan-400/40 rounded-2xl p-4 sm:p-5 shadow-[0_0_45px_rgba(2,6,23,0.95)] text-center flex flex-col gap-3 ${blurMd}`}>
              <div className="w-full bg-slate-950/90 border border-amber-500/35 rounded-2xl p-2.5 flex items-center justify-around shadow-inner">
                <div className="flex items-center gap-1.5 font-serif font-black text-amber-400 text-sm sm:text-base">
                  <GoldCoinIcon size={18} />
                  <span>+{pendingRewardModal.gold} ORO</span>
                </div>
                <div className="h-6 w-px bg-slate-800" />
                <div className="flex items-center gap-1.5 font-serif font-black text-cyan-300 text-sm sm:text-base">
                  <span>⭐ +{pendingRewardModal.exp} EXP</span>
                </div>
              </div>

              {pendingRewardModal.leveledUp && (() => {
                const lvlCount = pendingRewardModal.gainedLevels?.length || 1;
                return (
                  <div className="w-full bg-emerald-950/60 border border-emerald-400/70 rounded-2xl p-3 text-left shadow-[0_0_20px_rgba(16,185,129,0.25)]">
                    <div className="flex items-center gap-2 text-emerald-300 font-serif font-black text-xs sm:text-sm">
                      <span>🎉</span>
                      <span>
                        ¡SUBIDA DE NIVEL: RANGO {pendingRewardModal.newLevel}!
                        {lvlCount > 1 ? ` (+${lvlCount} MEJORAS)` : ''}
                      </span>
                    </div>
                    <p className="text-[10.5px] sm:text-[11px] text-slate-200 mt-1 font-sans leading-snug">
                      Tras elegir tu botín táctico podrás{' '}
                      <strong>
                        asignar {lvlCount > 1 ? `${lvlCount} mejoras de características permanentes` : 'una mejora de característica permanente'} a tu Ficha Maestra
                      </strong>.
                    </p>
                  </div>
                );
              })()}

              <div
                className="w-full rounded-2xl p-2.5 border text-left flex items-center justify-between"
                style={{
                  backgroundColor: `${profile.themeColor}15`,
                  borderColor: `${profile.themeColor}55`,
                }}
              >
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider block" style={{ color: profile.themeColor }}>
                    ARQUETIPO: {profile.diceArchetype}
                  </span>
                  <span className="text-[11px] font-sans text-slate-300 block">
                    Botín temático exclusivo de la campaña actual
                  </span>
                </div>
              </div>

              <CombatSummarySection stats={battleStats} tone="amber" compact />

              <div className="flex flex-col gap-2.5 w-full">
                {(() => {
                  const die = pendingRewardModal.randomDie;
                  const dieCandidateUrls = getDieImageCandidateUrls(die.name, undefined, die.rarity?.name);

                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (rewardClaimedRef.current) return;
                        rewardClaimedRef.current = true;
                        setPlayerDeck((prev) => [
                          ...prev,
                          {
                            id: `d_rew_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                            name: die.name,
                            rarity: die.rarity,
                            level: die.level || 1,
                            attachedOrbs: [],
                            enMazo: false,
                          },
                        ]);
                        gameAudio.playPowerupChime();
                        const wasLevelUp = pendingRewardModal.leveledUp;
                        const nextLvl = pendingRewardModal.newLevel || (playerLevel + 1);
                        const levelsToGrant =
                          pendingRewardModal.gainedLevels && pendingRewardModal.gainedLevels.length > 0
                            ? pendingRewardModal.gainedLevels
                            : wasLevelUp
                            ? [nextLvl]
                            : [];
                        setPendingRewardModal(null);
                        if (triggerNotification) {
                          triggerNotification(`¡Has elegido el ${die.name} (${die.rarity.name})! Guardado en reserva.`, '#38bdf8');
                        }
                        if (wasLevelUp && levelsToGrant.length > 0) {
                          if (onTriggerLevelUps) {
                            onTriggerLevelUps(levelsToGrant);
                          } else {
                            setLevelUpChoiceModal({ newLevel: levelsToGrant[0] });
                          }
                          gameAudio.playLevelUpStinger();
                          onFinishAlleyReward?.(true);
                        } else {
                          onFinishAlleyReward?.(false);
                        }
                      }}
                      className="p-3 rounded-2xl bg-slate-950/90 border border-cyan-500/60 hover:border-cyan-300 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer hover:bg-slate-900"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-black border border-cyan-500/50 overflow-hidden relative flex items-center justify-center shrink-0 shadow-md">
                          <CachedImage
                            cacheKey={`reward_die_${die.name}`}
                            candidateUrls={dieCandidateUrls}
                            alt={die.name}
                            loading="eager"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <div className="min-w-0">
                          <span className="font-serif font-black text-xs sm:text-sm text-cyan-300 group-hover:text-cyan-200 truncate block">
                            {die.name}
                          </span>
                          <span className="text-[10px] sm:text-[11px] text-slate-300 block mt-0.5">
                            Rareza: <strong className={die.rarity.class}>{die.rarity.name}</strong> • {die.rarity.slots} {die.rarity.slots === 1 ? 'ranura de orbe' : 'ranuras de orbe'}
                          </span>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 text-[11px] font-serif font-black group-hover:bg-cyan-400 group-hover:text-black transition shrink-0">
                        Elegir Dado
                      </span>
                    </button>
                  );
                })()}

                {(() => {
                  const orb = pendingRewardModal.randomOrb;
                  const orbCandidateUrls = getOrbAllCandidateUrls(orb.name, orb.element, orb.templateId || orb.id);

                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (rewardClaimedRef.current) return;
                        rewardClaimedRef.current = true;
                        setOrbBank((prev) => [...prev, orb]);
                        gameAudio.playPowerupChime();
                        const wasLevelUp = pendingRewardModal.leveledUp;
                        const nextLvl = pendingRewardModal.newLevel || (playerLevel + 1);
                        const levelsToGrant =
                          pendingRewardModal.gainedLevels && pendingRewardModal.gainedLevels.length > 0
                            ? pendingRewardModal.gainedLevels
                            : wasLevelUp
                            ? [nextLvl]
                            : [];
                        setPendingRewardModal(null);
                        if (triggerNotification) {
                          triggerNotification(`¡Has elegido el ${orb.name} (${orb.element})! Guardado en tu banco.`, '#c084fc');
                        }
                        if (wasLevelUp && levelsToGrant.length > 0) {
                          if (onTriggerLevelUps) {
                            onTriggerLevelUps(levelsToGrant);
                          } else {
                            setLevelUpChoiceModal({ newLevel: levelsToGrant[0] });
                          }
                          gameAudio.playLevelUpStinger();
                          onFinishAlleyReward?.(true);
                        } else {
                          onFinishAlleyReward?.(false);
                        }
                      }}
                      className="p-3 rounded-2xl bg-slate-950/90 border border-purple-500/60 hover:border-purple-300 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer hover:bg-slate-900"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-black border border-purple-500/50 overflow-hidden relative flex items-center justify-center shrink-0 shadow-md">
                          <CachedImage
                            cacheKey={`reward_orb_${orb.templateId || orb.id || orb.name}`}
                            candidateUrls={orbCandidateUrls}
                            alt={orb.name}
                            loading="eager"
                            className="w-full h-full object-contain filter drop-shadow group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-serif font-black text-xs sm:text-sm text-purple-300 group-hover:text-purple-200 truncate">
                              {orb.name}
                            </span>
                            <span className="text-[10px] text-purple-400 font-mono">({orb.element})</span>
                          </div>
                          <span className="text-[10px] sm:text-[11px] text-slate-300 block mt-0.5">
                            Efecto: <strong className="text-purple-200">{orb.effect}</strong>
                          </span>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-400/50 text-[11px] font-serif font-black group-hover:bg-purple-400 group-hover:text-black transition shrink-0">
                        Elegir Orbe
                      </span>
                    </button>
                  );
                })()}
              </div>
            </div>
          </BattleEndScreenShell>
        );
      })()}

      {/* 2. MODAL ESPECIAL DE LOGRO Y RECOMPENSA DE CAMPAÑA FINALIZADA */}
      {victoryAchievementModal && !isLevelUpChoiceModalOpen && (
        <BattleEndScreenShell
          zIndexClass="z-[160]"
          eyebrow={`CAMPAÑA ${victoryAchievementModal.campaignIndex + 1} • CONQUISTA SUPREMA`}
          title={`LOGRO: ${victoryAchievementModal.title.toUpperCase()}`}
          accentColor="#fbbf24"
          statusBadge="¡CAMPAÑA CONQUISTADA!"
          bgCacheKey={trophyBg.cacheKey}
          bgCandidates={trophyBg.candidateUrls}
          footer={
            <>
              <div className={`flex-1 w-full px-4 py-2.5 rounded-2xl bg-black/85 border border-amber-500/40 ${blurMd} text-left shadow-lg`}>
                <span className="text-[11px] text-slate-300 font-sans block leading-snug">
                  Tu victoria quedó grabada en los anales del reino. Puedes repetir esta campaña cuando desees.
                </span>
              </div>
              <button
                type="button"
                onClick={onContinueFromVictoryAchievement}
                className={`w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border border-cyan-300/80 text-white shadow-[0_0_26px_rgba(37,99,235,0.55)] transition-all duration-300 transform active:scale-95 cursor-pointer ${blurMd} shrink-0 font-serif font-black text-xs sm:text-sm tracking-widest uppercase`}
              >
                CONTINUAR Y CELEBRAR
              </button>
            </>
          }
        >
          <div className={`w-full bg-[#040b1a]/94 border border-cyan-400/40 rounded-2xl p-4 sm:p-6 shadow-[0_0_45px_rgba(2,6,23,0.95)] text-center flex flex-col items-center gap-3.5 ${blurMd}`}>
            <div className="px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/50 text-xs sm:text-sm font-serif text-amber-200 font-bold">
              {victoryAchievementModal.badge}
            </div>

            <div className="w-full bg-slate-950/90 p-3.5 rounded-2xl border border-amber-500/35 flex flex-col gap-1.5 shadow-inner">
              <span className="text-xs font-serif text-slate-300">Recompensas Reclamadas de la Campaña:</span>
              <div className="flex items-center justify-center gap-2 text-base font-black text-amber-300">
                <GoldCoinIcon size={20} />
                <span>+{victoryAchievementModal.goldReward} ORO DE GLORIA</span>
              </div>
              <div className="text-xs text-emerald-300 font-serif font-bold mt-0.5">
                ⭐ {victoryAchievementModal.specialBonus}
              </div>
            </div>

            <CombatSummarySection stats={battleStats} tone="amber" />
          </div>
        </BattleEndScreenShell>
      )}

      {/* 3. MODAL DE SUPERACIÓN DEL TUTORIAL */}
      {tutorialCompletionModal && (
        <BattleEndScreenShell
          zIndexClass="z-[190]"
          eyebrow={`LECCIÓN TÁCTICA SUPERADA • CÓDICE ${tutorialCompletionModal.totalCompleted}/12`}
          title="¡EXCELENTE MAESTRÍA!"
          accentColor={tutorialCompletionModal.residentColor}
          statusBadge="ENTRENAMIENTO COMPLETADO"
          bgCacheKey={campaignBg.cacheKey}
          bgCandidates={campaignBg.candidateUrls}
          footer={
            <>
              <div className={`flex-1 w-full px-4 py-2.5 rounded-2xl bg-black/85 border border-slate-700/80 ${blurMd} text-left shadow-lg`}>
                <span className="text-[11px] text-slate-300 font-sans block leading-snug">
                  Regresarás a la calle frente a la casa para proseguir tu recorrido por la Ciudadela.
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseTutorialCompletion}
                className={`w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border border-cyan-300/80 text-white shadow-[0_0_26px_rgba(37,99,235,0.55)] transition-all duration-300 transform active:scale-95 cursor-pointer ${blurMd} shrink-0 font-serif font-black text-xs sm:text-sm tracking-widest uppercase`}
              >
                REGRESAR A LA CIUDAD EN PAZ
              </button>
            </>
          }
        >
          <div
            className={`w-full bg-[#040b1a]/94 border border-cyan-400/40 rounded-2xl p-4 sm:p-6 shadow-[0_0_45px_rgba(2,6,23,0.95)] text-center flex flex-col items-center gap-3.5 ${blurMd}`}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">{tutorialCompletionModal.residentIcon}</span>
              <span className="text-xs sm:text-sm font-serif text-slate-200 font-bold">
                {tutorialCompletionModal.lessonTitle}
              </span>
            </div>

            <div className="w-full bg-slate-950/90 p-4 rounded-2xl border border-slate-800 text-left text-xs font-serif text-slate-200 shadow-inner flex flex-col gap-2 leading-relaxed">
              <p className="italic text-amber-200/90">
                «Has ejecutado los fundamentos con pulcritud y temple, Soberano. El conocimiento de esta casa vive ahora en tus tácticas de combate.»
              </p>
              <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-[11px] font-sans text-slate-400">
                <span>— {tutorialCompletionModal.residentName}</span>
                <span className="text-emerald-400 font-bold font-mono">
                  Progreso del Códice: {tutorialCompletionModal.totalCompleted}/12
                </span>
              </div>
            </div>

            <CombatSummarySection stats={battleStats} tone="cyan" compact />
          </div>
        </BattleEndScreenShell>
      )}

      {/* 4. MODAL / HUB INFORMATIVO: DESBLOQUEO DEL COLISEO Y GRAN ARENA */}
      {showColiseumUnlockedHub && !pendingRewardModal && !isLevelUpChoiceModalOpen && (
        <BattleEndScreenShell
          zIndexClass="z-[150]"
          eyebrow="FASE CLASIFICATORIA COMPLETADA (12 / 12)"
          title="¡EL COLISEO ESTÁ DISPONIBLE!"
          accentColor="#fbbf24"
          statusBadge="GRAN ARENA ABIERTA"
          bgCacheKey={arenaBg.cacheKey}
          bgCandidates={arenaBg.candidateUrls}
          onBackdropClick={onContinueFromColiseumUnlocked}
          footer={
            <>
              <div className={`flex-1 w-full px-4 py-2.5 rounded-2xl bg-black/85 border border-amber-500/40 ${blurMd} text-left shadow-lg`}>
                <span className="text-[11px] text-slate-300 font-sans block leading-snug">
                  Camina hacia la entrada norte de la plaza en la Ciudad para disputar el Gran Torneo.
                </span>
              </div>
              <button
                type="button"
                onClick={onContinueFromColiseumUnlocked}
                className={`w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border border-cyan-300/80 text-white shadow-[0_0_26px_rgba(37,99,235,0.55)] transition-all duration-300 transform active:scale-95 cursor-pointer ${blurMd} shrink-0 font-serif font-black text-xs sm:text-sm tracking-widest uppercase`}
              >
                ENTENDIDO, CONTINUAR A LA CIUDAD
              </button>
            </>
          }
        >
          <div className={`w-full bg-[#040b1a]/94 border border-cyan-400/40 rounded-2xl p-4 sm:p-6 shadow-[0_0_45px_rgba(2,6,23,0.95)] text-center flex flex-col items-center gap-3 ${blurMd}`}>
            <div className="text-sm sm:text-base font-serif text-slate-100 font-bold">
              {activeCampaignIndex === 3
                ? '«El Torneo Supremo de los 8 Emperadores»'
                : activeCampaignIndex === 2
                ? '«El Torneíllo de Aficionados del Gran Maestro»'
                : activeCampaignIndex === 1
                ? '«El Torneo Élite de los 8 Señores del Calabozo»'
                : '«El Gran Torneo Oficial de Campeones»'}
            </div>

            <div className="w-full bg-slate-950/90 p-4 rounded-2xl border border-amber-500/35 text-left text-xs font-sans text-slate-300 shadow-inner leading-relaxed">
              <p className="mb-2">
                ¡Felicidades, Soberano! Has derrotado con honor a los <strong>12 contrincantes</strong> de las calles y callejuelas.
              </p>
              <p className="text-amber-300 font-serif font-bold text-[11.5px] mb-1">
                ⭐ Las puertas de la Gran Arena y el Coliseo han sido abiertas formalmente.
              </p>
              <p className="text-[11px] text-slate-400">
                El Coliseo ha quedado formalmente habilitado en la Ciudad. Puedes visitarlo cuando desees caminando hacia su entrada al norte de la plaza.
              </p>
            </div>
          </div>
        </BattleEndScreenShell>
      )}

      {/* 5b. MODAL DE RESULTADO DE EMPATE TÁCTICO (DOBLE CAÍDA DE SOBERANOS) */}
      {showDrawResultModal && onCloseDrawResult && (
        <BattleEndScreenShell
          zIndexClass="z-[125]"
          eyebrow={
            isSurvivalMode
              ? `COLISEO INFINITO • OLEADA ${survivalWave} [${survivalDifficulty}]`
              : isGladiatorDuelMode
              ? 'COLISEO • DESAFÍO DE GLADIADORES'
              : !isAlleyBattle && campaignPhase === 'TOURNAMENT'
              ? `GRAN TORNEO • RONDA ${tournamentRound}/3`
              : `CAMPAÑA ${activeCampaignIndex + 1} • RESULTADO`
          }
          title="EMPATE EN BATALLA"
          accentColor="#fbbf24"
          statusBadge="DOBLE CAÍDA"
          bgCacheKey={isArenaContext ? arenaBg.cacheKey : campaignBg.cacheKey}
          bgCandidates={isArenaContext ? arenaBg.candidateUrls : campaignBg.candidateUrls}
          footer={
            <>
              <div className={`hidden sm:flex flex-1 px-4 py-2.5 rounded-2xl bg-black/85 border border-amber-500/35 ${blurMd} text-left shadow-lg`}>
                <span className="text-[11px] text-slate-300 font-sans">
                  No se declara vencedor ni se computa derrota en tu historial militar.
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseDrawResult}
                className={`w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border border-cyan-300/80 text-white shadow-[0_0_26px_rgba(37,99,235,0.55)] transition-all duration-300 transform active:scale-95 cursor-pointer ${blurMd} shrink-0 font-serif font-black text-xs sm:text-sm tracking-widest uppercase`}
              >
                {returnLabel}
              </button>
            </>
          }
        >
          <div className={`w-full bg-[#040b1a]/94 border border-cyan-400/40 rounded-2xl p-4 sm:p-6 shadow-[0_0_45px_rgba(2,6,23,0.95)] text-center flex flex-col items-center gap-3.5 ${blurMd}`}>
            <div className="w-full bg-slate-950/90 border border-amber-500/30 rounded-2xl p-3.5 flex items-center gap-3 text-left">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-xl shrink-0">
                ⚖️
              </div>
              <p className="text-xs sm:text-sm text-slate-200 font-sans leading-relaxed">
                Ambos Soberanos cayeron simultáneamente bajo la Ira de Ra. No se declara vencedor ni se computa derrota.
              </p>
            </div>
            <CombatSummarySection stats={battleStats} tone="amber" compact />
          </div>
        </BattleEndScreenShell>
      )}

      {/* 5. MODAL DE RESULTADO DE DERROTA MILITAR */}
      {showDefeatResultModal && (
        <BattleEndScreenShell
          zIndexClass="z-[125]"
          eyebrow={
            isTutorialBattle
              ? 'ACADEMIA DE LA CIUDADELA • LECCIÓN PRÁCTICA'
              : isSurvivalMode
              ? `COLISEO INFINITO • OLEADA ${survivalWave} [${survivalDifficulty}]`
              : isGladiatorDuelMode
              ? 'COLISEO • DESAFÍO DE GLADIADORES'
              : !isAlleyBattle && campaignPhase === 'TOURNAMENT'
              ? `GRAN TORNEO • RONDA ${tournamentRound}/3`
              : `CAMPAÑA ${activeCampaignIndex + 1} • DUELO TÁCTICO`
          }
          title={isTutorialBattle ? 'LECCIÓN INTERRUMPIDA' : 'DERROTA EN BATALLA'}
          accentColor={isTutorialBattle ? '#38bdf8' : '#fb7185'}
          statusBadge={isTutorialBattle ? 'PRÁCTICA ABANDONADA' : 'COMBATE CONCLUIDO'}
          bgCacheKey={isArenaContext ? arenaBg.cacheKey : campaignBg.cacheKey}
          bgCandidates={isArenaContext ? arenaBg.candidateUrls : campaignBg.candidateUrls}
          footer={
            <>
              <div className={`hidden sm:flex flex-1 px-4 py-2.5 rounded-2xl bg-black/85 border border-rose-500/35 ${blurMd} text-left shadow-lg`}>
                <span className="text-[11px] text-slate-300 font-sans">
                  {isSurvivalMode
                    ? `Récord guardado en el Coliseo: ${survivalHighScore} ${survivalHighScore === 1 ? 'oleada superada' : 'oleadas superadas'}.`
                    : 'Reorganiza tus dados, engarza orbes o ajusta tu grimorio antes del próximo reto.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseDefeatResult}
                className={`w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-rose-600/90 hover:bg-rose-500 border border-rose-300/80 text-white shadow-[0_0_24px_rgba(244,63,94,0.45)] transition-all duration-300 transform active:scale-95 cursor-pointer ${blurMd} shrink-0 font-serif font-black text-xs sm:text-sm tracking-widest uppercase`}
              >
                {returnLabel}
              </button>
            </>
          }
        >
          <div className={`w-full bg-[#040b1a]/94 border border-rose-400/45 rounded-2xl p-4 sm:p-6 shadow-[0_0_45px_rgba(2,6,23,0.95)] text-center flex flex-col items-center gap-3.5 ${blurMd}`}>
            <div className="w-full bg-slate-950/90 border border-rose-500/30 rounded-2xl p-3.5 flex items-center gap-3 text-left">
              <div className={`w-11 h-11 rounded-2xl ${isTutorialBattle ? 'bg-cyan-500/15 border-cyan-400/50' : 'bg-rose-500/15 border-rose-400/50'} border flex items-center justify-center text-xl shrink-0`}>
                {isTutorialBattle ? '🎓' : '💀'}
              </div>
              <p className="text-xs sm:text-sm text-slate-200 font-sans leading-relaxed">
                {isTutorialBattle
                  ? 'Has abandonado la sesión de práctica. Puedes volver a intentarlo en cualquier momento hablando con el residente de la casa.'
                  : isGladiatorDuelMode && gladiatorDuelRival
                  ? `Has caído frente a ${gladiatorDuelRival.name} en el Desafío de Gladiadores. Tu honor permanece intacto.`
                  : isSurvivalMode
                  ? `Tu resistencia en el Coliseo ha concluido en la Oleada ${survivalWave}. Tu récord de ${survivalHighScore} ${survivalHighScore === 1 ? 'oleada superada' : 'oleadas superadas'} ha quedado guardado.`
                  : !isAlleyBattle && campaignPhase === 'TOURNAMENT'
                  ? 'Has caído en la Arena del Gran Torneo. Regresas a la Ciudad para rearmar tu estrategia e intentarlo de nuevo.'
                  : 'Tu Soberano ha caído en este duelo.'}
              </p>
            </div>

            {isSurvivalMode && (
              <div className="grid grid-cols-2 gap-2.5 w-full">
                <div className="bg-slate-950/90 border border-rose-500/30 rounded-2xl px-3 py-2 flex flex-col items-center">
                  <span className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">
                    Oleada Alcanzada
                  </span>
                  <strong className="text-sm font-serif font-black text-rose-300 mt-0.5">
                    Oleada {survivalWave}
                  </strong>
                </div>
                <div className="bg-slate-950/90 border border-amber-500/30 rounded-2xl px-3 py-2 flex flex-col items-center">
                  <span className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">
                    Mejor Récord
                  </span>
                  <strong className="text-sm font-serif font-black text-amber-300 mt-0.5">
                    {survivalHighScore} {survivalHighScore === 1 ? 'Oleada' : 'Oleadas'}
                  </strong>
                </div>
              </div>
            )}

            <CombatSummarySection stats={battleStats} tone="rose" compact />
          </div>
        </BattleEndScreenShell>
      )}

      {/* 6. OVERLAY OFICIAL DE VICTORIA (Unificado al estilo panorámico oscuro sin velo verde sólido) */}
      {isVictoryOverlayOpen && !pendingRewardModal && !showColiseumUnlockedHub && !isLevelUpChoiceModalOpen && !victoryAchievementModal && (() => {
        const isFirstTimeColiseumUnlock =
          !isSurvivalMode &&
          !isGladiatorDuelMode &&
          !isCampaignAlreadyCompleted &&
          (showColiseumUnlockedHub ||
            (defeatedAlleyOpponentsCount >= 12 && tournamentRound === 1 && !activeTournamentContender));

        const disputedTournamentRound =
          completedTournamentRound ??
          (isChampionOfCampaign
            ? 3
            : activeTournamentContender?.phaseRound ?? Math.max(1, tournamentRound - 1));
        const upcomingTournamentOpponentName = nextTournamentContender?.name;
        const isRepeatedTournament = isCampaignAlreadyCompleted && tournamentCompletionsCount >= 1;
        const survivalDiffMultiplier =
          survivalDifficulty === 'PESADILLA' ? 3.0 : survivalDifficulty === 'HEROICO' ? 1.8 : 1.0;
        const clearedSurvivalWave = Math.max(1, survivalWave - 1);
        const effectiveSurvivalHighScore = Math.max(survivalHighScore, clearedSurvivalWave);
        const survivalFallbackGold = Math.round((150 + clearedSurvivalWave * 60) * survivalDiffMultiplier);

        const displayedVictoryGold =
          victoryRewardGold !== null && victoryRewardGold !== undefined
            ? victoryRewardGold
            : isGladiatorDuelMode
            ? calculateGladiatorDuelRewards(gladiatorDuelHandicap).gold
            : isSurvivalMode
            ? survivalFallbackGold
            : campaignPhase === 'TOURNAMENT' && activeTournamentContender
            ? isRepeatedTournament && !isChampionOfCampaign
              ? 0
              : 400
            : 300;

        const displayedVictoryExp =
          victoryRewardExp !== null && victoryRewardExp !== undefined
            ? victoryRewardExp
            : campaignPhase === 'TOURNAMENT' && activeTournamentContender
            ? calculateTournamentContenderExpReward(
                activeTournamentContender,
                activeCampaignIndex,
                isRepeatedTournament,
                disputedTournamentRound as 1 | 2 | 3
              )
            : null;

        const victoryTitle = isSurvivalMode
          ? `¡OLEADA ${clearedSurvivalWave} SUPERADA!`
          : isFirstTimeColiseumUnlock
          ? '¡FASE CLASIFICATORIA CUMPLIDA!'
          : campaignPhase === 'TOURNAMENT' && activeTournamentContender && isChampionOfCampaign
          ? '¡CAMPEÓN SUPREMO!'
          : campaignPhase === 'TOURNAMENT' && activeTournamentContender
          ? tournamentRound === 3
            ? '¡CLASIFICADO A LA GRAN FINAL!'
            : disputedTournamentRound === 1
            ? '¡VICTORIA EN CUARTOS DE FINAL!'
            : '¡VICTORIA EN EL TORNEO!'
          : '¡VICTORIA ÉPICA!';

        const victoryEyebrow = isSurvivalMode
          ? `COLISEO INFINITO • ${survivalDifficulty}`
          : isGladiatorDuelMode
          ? 'COLISEO • DESAFÍO DE GLADIADORES'
          : campaignPhase === 'TOURNAMENT' && activeTournamentContender
          ? `GRAN TORNEO • RONDA ${disputedTournamentRound}/3`
          : `CAMPAÑA ${activeCampaignIndex + 1} • RESULTADO`;

        return (
          <BattleEndScreenShell
            zIndexClass="z-[65]"
            eyebrow={victoryEyebrow}
            title={victoryTitle}
            accentColor="#fbbf24"
            statusBadge="VICTORIA"
            bgCacheKey={isArenaContext ? arenaBg.cacheKey : campaignBg.cacheKey}
            bgCandidates={isArenaContext ? arenaBg.candidateUrls : campaignBg.candidateUrls}
            footer={
              <div className="w-full flex flex-col sm:flex-row items-center justify-end gap-2.5">
                {isSurvivalMode && onVictoryReturnFromSurvival && (
                  <button
                    type="button"
                    onClick={onVictoryReturnFromSurvival}
                    className={`w-full sm:w-auto py-2.5 px-5 rounded-2xl bg-black/85 hover:bg-slate-900 text-slate-200 font-serif font-bold text-xs tracking-wider border border-slate-700 hover:border-slate-500 active:scale-95 transition cursor-pointer ${blurMd}`}
                  >
                    {survivalOriginScreen === 'CAMPAIGN_HUB'
                      ? 'Regresar al Campamento con el Botín'
                      : 'Regresar al Coliseo con el Botín'}
                  </button>
                )}

                {isGladiatorDuelMode && onVictoryReturnToColiseumDuel && (
                  <button
                    type="button"
                    onClick={onVictoryReturnToColiseumDuel}
                    className={`w-full sm:w-auto py-2.5 px-5 rounded-2xl bg-black/85 hover:bg-slate-900 text-amber-200 font-serif font-bold text-xs tracking-wider border border-amber-500/50 hover:border-amber-400 active:scale-95 transition cursor-pointer ${blurMd}`}
                  >
                    Regresar al Coliseo con la Victoria
                  </button>
                )}

                <button
                  type="button"
                  onClick={onVictoryContinue}
                  className={`w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border border-cyan-300/80 text-white shadow-[0_0_26px_rgba(37,99,235,0.55)] transition-all duration-300 transform active:scale-95 cursor-pointer ${blurMd} shrink-0 font-serif font-black text-xs sm:text-sm tracking-widest uppercase`}
                >
                  {isSurvivalMode
                    ? `LUCHAR EN OLEADA ${survivalWave}`
                    : isFirstTimeColiseumUnlock
                    ? 'CONTINUAR A LA CIUDAD'
                    : !isGladiatorDuelMode && campaignPhase === 'TOURNAMENT' && activeTournamentContender && !isChampionOfCampaign
                    ? tournamentRound === 3
                      ? 'DISPUTAR LA GRAN FINAL ⚔️'
                      : 'SIGUIENTE RONDA DEL TORNEO ⚔️'
                    : 'CONTINUAR A LA CIUDAD'}
                </button>
              </div>
            }
          >
            <div className={`w-full bg-[#040b1a]/94 border border-cyan-400/40 rounded-2xl p-4 sm:p-6 shadow-[0_0_45px_rgba(2,6,23,0.95)] text-center flex flex-col items-center gap-3.5 ${blurMd}`}>
              <p className="text-xs sm:text-sm text-slate-200 font-sans leading-relaxed">
                {isSurvivalMode
                  ? `Has vencido a las fuerzas del Coliseo. Tu récord actual es de ${effectiveSurvivalHighScore} ${effectiveSurvivalHighScore === 1 ? 'oleada superada' : 'oleadas superadas'}. ¿Listo para la Oleada ${survivalWave}?`
                  : isGladiatorDuelMode && gladiatorDuelRival
                  ? `Has vencido a ${gladiatorDuelRival.name} en el Desafío de Gladiadores del Coliseo.`
                  : isFirstTimeColiseumUnlock
                  ? '¡Has derrotado a los 12 rivales de la callejuela! El Coliseo de la Gran Arena ha quedado oficialmente desbloqueado.'
                  : campaignPhase === 'TOURNAMENT' && activeTournamentContender
                  ? isChampionOfCampaign
                    ? `¡Has derrotado a ${activeTournamentContender.name} y te has coronado Campeón Supremo del Legado!`
                    : tournamentRound === 3
                    ? `¡Has superado las Semifinales (Ronda ${disputedTournamentRound}/3) ante ${activeTournamentContender.name}!${isRepeatedTournament ? ' (En repetición, Cuartos y Semis otorgan EXP sin oro hasta ganar la Gran Final).' : ''} Te espera la Gran Final del Torneo contra ${upcomingTournamentOpponentName || 'el Campeón Final'}.`
                    : `¡Has superado los Cuartos de Final (Ronda ${disputedTournamentRound}/3) ante ${activeTournamentContender.name}!${isRepeatedTournament ? ' (En repetición, Cuartos y Semis otorgan EXP sin oro hasta ganar la Gran Final).' : ''} Avanzas a las Semifinales${upcomingTournamentOpponentName ? ` contra ${upcomingTournamentOpponentName}` : ''} (Ronda ${tournamentRound}/3).`
                  : 'Has derrotado al rival en la callejuela y ganado recompensas.'}
              </p>

              <div className="px-4 py-2 rounded-2xl bg-slate-950/90 border border-amber-500/45 text-xs sm:text-sm font-serif font-bold text-amber-300 shadow-inner flex flex-wrap items-center justify-center gap-1.5 w-full">
                <span>{`+${displayedVictoryGold}`}</span>
                <GoldCoinIcon size={15} />
                <span>
                  {isGladiatorDuelMode
                    ? `Oro (+${calculateGladiatorDuelRewards(gladiatorDuelHandicap).exp} EXP)`
                    : isSurvivalMode
                    ? `Oro de Supervivencia [${survivalDifficulty}]`
                    : campaignPhase === 'TOURNAMENT' && activeTournamentContender
                    ? displayedVictoryGold === 0
                      ? `Oro (Premio en la Gran Final) • ⭐ +${displayedVictoryExp ?? 0} EXP`
                      : `Gloria del Torneo • ⭐ +${displayedVictoryExp ?? 0} EXP`
                    : 'Monedas Obtenidas'}
                </span>
              </div>

              <CombatSummarySection stats={battleStats} tone="amber" compact />
            </div>
          </BattleEndScreenShell>
        );
      })()}
    </>
  );
};

export default BattleEndOverlays;
