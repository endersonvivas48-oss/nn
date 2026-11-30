import React, { useState, useEffect } from 'react';
import { gameAudio, isAndroidDevice, useCompactViewport } from './utils';
import { getCampaignImageCandidateUrls } from './campaignImageMap';
import { CachedImage } from './CachedImage';
import { MenuScreenShell, MenuHeader, MenuIconRail } from './MenuShell';

export interface CampaignProgressEntry {
  status: 'INACTIVA' | 'EN_PROGRESO' | 'PAUSADA' | 'FINALIZADA';
  phase: 'ALLEY' | 'TOURNAMENT';
  fight: number;
  defeated: string[];
  round: 1 | 2 | 3;
  completed: boolean;
  completionsCount: number;
  claimedReward: boolean;
  campaignLosses: number;
  lastSavedTimestamp?: number;
}

export interface CampaignSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCampaignIndex: number;
  setSelectedCampaignIndex: (idx: number) => void;
  unlockedCampaigns: number[];
  activeCampaignIndex: number;
  campaignsProgress: Record<number, CampaignProgressEntry>;
  isTournamentInProgress?: boolean;
  onLaunchCampaign: (indexToLaunch?: number, restartForce?: boolean) => void;
  onShowLockedAlert: (modalData: {
    campaignTitle: string;
    description: string;
    requirement: string;
    accentColor: string;
  }) => void;
}

export const CampaignSelectorModal: React.FC<CampaignSelectorModalProps> = ({
  isOpen,
  onClose,
  selectedCampaignIndex,
  setSelectedCampaignIndex,
  unlockedCampaigns,
  activeCampaignIndex,
  campaignsProgress,
  isTournamentInProgress = false,
  onLaunchCampaign,
  onShowLockedAlert,
}) => {
  const [confirmRestartIdx, setConfirmRestartIdx] = useState<number | null>(null);
  const isCompact = useCompactViewport(500, 640);

  useEffect(() => {
    setConfirmRestartIdx(null);
  }, [isOpen, selectedCampaignIndex]);

  const handleClose = () => {
    setConfirmRestartIdx(null);
    onClose();
  };
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  if (!isOpen) return null;

  const campaignMetaList = [
    {
      idx: 0,
      num: 1,
      title: 'El Camino al Torneo',
      badge: 'OFICIAL',
      accent: '#f59e0b',
      sub: 'El torneo del legado por la corona suprema',
      desc: 'Supera 12 duelos en las callejuelas para clasificar y conquistar el Torneo de 8 Gladiadores.',
      reward: 'Corona del Alba, +6 HP y Dados Épicos',
      phaseInfo: '12 Callejuela • 3 Torneo',
    },
    {
      idx: 1,
      num: 2,
      title: 'Señores del Calabozo',
      badge: 'NIVEL MEDIO',
      accent: '#c084fc',
      sub: 'Profundidades abisales y trampas',
      desc: 'Enfrenta 12 guardianes con muros tácticos, veneno y el Torneo Élite de los 8 Señores.',
      reward: '+8 HP Máx, Orbe de Adamantio y Ranura Extra',
      phaseInfo: '12 Guardianes • 3 Torneo Élite',
    },
    {
      idx: 2,
      num: 3,
      title: 'Torneíllo del Recluta',
      badge: 'DIDÁCTICO',
      accent: '#34d399',
      sub: 'Camino didáctico de perfeccionamiento',
      desc: '12 combates accesibles de práctica y Torneo de Aficionados del Gran Maestro de la Arena.',
      reward: '+5 HP Máx, 500 Oro y Dado Raro Santificado',
      phaseInfo: '12 Práctica • 3 Aficionados',
    },
    {
      idx: 3,
      num: 4,
      title: 'Trono de las Sombras',
      badge: 'MODO MAESTRO',
      accent: '#f43f5e',
      sub: 'Máxima dificultad y acceso a la Gran Forja',
      desc: 'La Purga de los Caídos (12 estrategas oscuros) y el Torneo Supremo de los 8 Emperadores.',
      reward: '+12 HP Máx, Corona del Abismo y Fragua',
      phaseInfo: '12 Purga • 3 Emperadores',
    },
  ];

  const selectedMeta = campaignMetaList[selectedCampaignIndex] || campaignMetaList[0];
  const selectedProg = campaignsProgress[selectedCampaignIndex];
  const isSelectedUnlocked = unlockedCampaigns.includes(selectedCampaignIndex);
  const isSelectedCompleted = Boolean(selectedProg?.completed);

  // URLs dinámicas de la campaña seleccionada
  const selectedCampCandidates = getCampaignImageCandidateUrls(selectedCampaignIndex);

  const getCampaignProgressSummary = (prog?: CampaignProgressEntry) => {
    if (!prog) return { label: 'Sin Iniciar', detail: 'Combate 1', status: 'INACTIVA' };
    if (prog.completed) {
      return {
        label: `¡Conquistada! (${prog.completionsCount || 1}★)`,
        detail: 'Torneo Finalizado con Éxito',
        status: 'FINALIZADA',
      };
    }
    if (prog.phase === 'TOURNAMENT') {
      const roundName = prog.round === 3 ? 'Final' : prog.round === 2 ? 'Semifinales' : 'Cuartos de final';
      return {
        label: `Gran Torneo (${roundName})`,
        detail: `Ronda ${prog.round}/3 en la Arena`,
        status: 'EN_PROGRESO',
      };
    }
    const fight = prog.fight || 1;
    const defeatedCount = prog.defeated?.length || 0;
    return {
      label: `Callejuela (${fight}/12)`,
      detail: `${defeatedCount} rivales derrotados`,
      status: fight > 1 || defeatedCount > 0 ? 'EN_PROGRESO' : 'INACTIVA',
    };
  };

  const handleLaunchOrAlert = (idx: number, restart = false) => {
    const isUnlocked = unlockedCampaigns.includes(idx);
    const meta = campaignMetaList[idx] || campaignMetaList[0];
    if (isTournamentInProgress && (idx !== activeCampaignIndex || restart)) {
      gameAudio.playErrorBuzz();
      onLaunchCampaign(idx, restart);
      return;
    }
    if (isUnlocked) {
      gameAudio.playConfirmSelect();
      onLaunchCampaign(idx, restart);
    } else {
      gameAudio.playErrorBuzz();
      onShowLockedAlert({
        campaignTitle: `Campaña ${meta.num}: ${meta.title}`,
        description: meta.sub,
        requirement:
          idx === 3
            ? 'Debes coronarte Campeón Supremo en las Campañas 1, 2 y 3 para romper el sello del Trono.'
            : idx === 2
            ? 'Debes conquistar la Campaña 1 o resistir 20 combates en las Callejuelas.'
            : 'Debes conquistar la Campaña 1 (El Camino al Torneo) para desbloquear este desafío.',
        accentColor: meta.accent,
      });
    }
  };

  const handleIconClick = (idx: number) => {
    if (selectedCampaignIndex === idx) {
      handleLaunchOrAlert(idx);
    } else {
      setConfirmRestartIdx(null);
      setSelectedCampaignIndex(idx);
      gameAudio.playCrispClick();
    }
  };

  const currentSummary = getCampaignProgressSummary(selectedProg);
  const hasExistingProgress = Boolean(
    selectedProg &&
      (selectedProg.fight > 1 ||
        (selectedProg.defeated && selectedProg.defeated.length > 0) ||
        selectedProg.phase === 'TOURNAMENT' ||
        selectedProg.completed)
  );
  const isSwitchBlockedByTournament =
    isTournamentInProgress && selectedCampaignIndex !== activeCampaignIndex;
  const isRestartBlockedByTournament = isTournamentInProgress;

  return (
    <MenuScreenShell
      positioning="fixed"
      zIndexClass="z-[150]"
      onBackdropClick={handleClose}
      vignetteClassName="from-transparent via-black/35 to-black/80"
      background={
        <CachedImage
          key={`camp_bg_full_${selectedCampaignIndex}`}
          cacheKey={`camp_bg_${selectedCampaignIndex}`}
          candidateUrls={selectedCampCandidates}
          alt={`Fondo Campaña ${selectedMeta.num}`}
          className="w-full h-full object-cover filter brightness-70 contrast-120 scale-100 transition-all duration-500 animate-fadeIn pointer-events-none select-none"
        />
      }
    >
      <MenuHeader
        eyebrow="GUARDADO INDIVIDUAL DE CAMPAÑAS"
        eyebrowExtra={
          <span className="text-[9px] px-2 py-0.2 rounded-lg font-mono bg-cyan-950 text-cyan-300 border border-cyan-400/45">
            Slot {selectedMeta.num} Aislado
          </span>
        }
        title={`CAMPAÑA ${selectedMeta.num}: ${selectedMeta.title}`}
        titleColor="#ffffff"
        onBack={handleClose}
        stopPropagation
      />

      <MenuIconRail
        items={campaignMetaList.map((item) => {
          const isUnlocked = unlockedCampaigns.includes(item.idx);
          const prog = campaignsProgress[item.idx];
          return {
            id: item.idx,
            title: item.title,
            color: item.accent,
            cacheKey: `camp_icon_banner_${item.idx}`,
            candidateUrls: getCampaignImageCandidateUrls(item.idx),
            locked: !isUnlocked,
            badgeText: isUnlocked && prog?.completed ? `★ ${prog.completionsCount || 1}` : undefined,
          };
        })}
        activeId={selectedCampaignIndex}
        isCompact={isCompact}
        variant="cover"
        showActiveRing
        desktopSizeStyle={{ width: 'clamp(46px, 13vh, 80px)', height: 'clamp(46px, 13vh, 80px)' }}
        onSelect={(id) => handleIconClick(Number(id))}
        onHoverSelect={(id) => {
          const idx = Number(id);
          setConfirmRestartIdx(null);
          setSelectedCampaignIndex(idx);
          gameAudio.playCrispClick();
        }}
      />

      {/* PIE DE PANTALLA: PANEL DE PROGRESO INDIVIDUAL Y CONTROLES DE CONTINUAR / REINICIAR */}
      <div
        className="relative z-10 w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between gap-3 pb-3 pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Tarjeta de estado de avance individual */}
        <div className={`flex-1 w-full max-w-lg px-4 sm:px-5 py-2.5 rounded-2xl bg-[#040b1a]/92 border border-cyan-400/40 ${blurMd} text-left shadow-[0_0_32px_rgba(2,6,23,0.9)] animate-fadeIn flex flex-col`}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 pb-1.5 mb-1.5">
            <span className="text-xs sm:text-sm font-serif font-black" style={{ color: selectedMeta.accent }}>
              {selectedMeta.title}
            </span>
            <span
              className="text-[9px] font-mono px-2 py-0.5 rounded-lg font-bold border"
              style={{
                backgroundColor: isSelectedCompleted ? '#064e3b' : isSelectedUnlocked ? '#0f172a' : '#450a0a',
                borderColor: selectedMeta.accent,
                color: isSelectedCompleted ? '#4ade80' : isSelectedUnlocked ? '#67e8f9' : '#fca5a5',
              }}
            >
              {isSelectedUnlocked ? currentSummary.label : 'Bloqueada 🔒'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
            <span>Avance Guardado:</span>
            <strong className="text-cyan-300">{isSelectedUnlocked ? currentSummary.detail : 'Requiere desbloqueo'}</strong>
          </div>

          <div className="text-[10px] text-slate-400 font-sans mt-0.5 truncate">
            Recompensa: <span style={{ color: selectedMeta.accent }}>{selectedMeta.reward}</span>
          </div>

          {isSelectedCompleted && (
            <div className="text-[10px] text-cyan-300 font-sans mt-1 leading-tight">
              Repetición de Torneo: Cuartos y Semifinales otorgan EXP (0 Oro) hasta ganar la Gran Final (+1000 Oro).
            </div>
          )}

          {isTournamentInProgress && (
            <div className="text-[10px] text-rose-300 font-sans font-bold mt-1 leading-tight">
              🔒 Torneo en curso en Campaña {activeCampaignIndex + 1}: concluye la Gran Final o resuelve el torneo antes de cambiar o reiniciar campaña.
            </div>
          )}
        </div>

        {/* BOTONES DE ACCIÓN: CONTINUAR / REANUDAR Y REINICIAR INDIVIDUAL */}
        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
          {/* Botón de Reiniciar Campaña individual (si ya tiene avance o fue completada) */}
          {isSelectedUnlocked && hasExistingProgress && (
            <button
              type="button"
              disabled={isRestartBlockedByTournament}
              onClick={() => {
                if (isRestartBlockedByTournament) {
                  gameAudio.playErrorBuzz();
                  return;
                }
                if (confirmRestartIdx === selectedCampaignIndex) {
                  setConfirmRestartIdx(null);
                  handleLaunchOrAlert(selectedCampaignIndex, true);
                } else {
                  setConfirmRestartIdx(selectedCampaignIndex);
                  gameAudio.playCrispClick();
                }
              }}
              className={`flex items-center gap-1.5 py-2.5 px-3.5 rounded-xl border transition-all duration-300 transform ${blurMd} shadow-lg text-xs font-serif font-bold ${
                isRestartBlockedByTournament
                  ? 'bg-slate-950/70 border-slate-800 text-slate-500 cursor-not-allowed opacity-60'
                  : 'bg-[#040b1a]/90 border-cyan-400/35 hover:border-cyan-300 text-slate-200 hover:text-cyan-200 active:scale-95 cursor-pointer'
              }`}
            >
              <span>{isRestartBlockedByTournament ? '🔒' : '↺'}</span>
              <span>{confirmRestartIdx === selectedCampaignIndex ? '¿Confirmar Reinicio?' : 'Reiniciar'}</span>
            </button>
          )}

          {/* Botón Principal: Continuar o Entrar */}
          <button
            type="button"
            disabled={isSwitchBlockedByTournament}
            onClick={() => handleLaunchOrAlert(selectedCampaignIndex, false)}
            className={`flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl border transition-all duration-300 transform ${
              isSwitchBlockedByTournament
                ? 'cursor-not-allowed opacity-60 bg-slate-900/90 border-slate-700'
                : isSelectedUnlocked
                ? 'active:scale-95 cursor-pointer bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border-cyan-300/80 shadow-[0_0_26px_rgba(37,99,235,0.55)]'
                : 'active:scale-95 cursor-pointer bg-[#040b1a]/90 border-slate-600 hover:border-slate-500'
            } ${blurMd}`}
          >
            <span
              className={`text-xs sm:text-sm font-black font-serif tracking-widest uppercase ${
                isSelectedUnlocked && !isSwitchBlockedByTournament ? 'text-white' : 'text-slate-400'
              }`}
            >
              {isSwitchBlockedByTournament
                ? 'TORNEO EN CURSO 🔒'
                : isSelectedUnlocked
                ? hasExistingProgress
                  ? `CONTINUAR CAMPAÑA ${selectedMeta.num}`
                  : `INICIAR CAMPAÑA ${selectedMeta.num}`
                : 'CAMPAÑA BLOQUEADA 🔒'}
            </span>
          </button>
        </div>
      </div>
    </MenuScreenShell>
  );
};

export default CampaignSelectorModal;
