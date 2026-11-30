import React, { useState, useEffect, useRef } from 'react';
import { gameAudio, isAndroidDevice, useCompactViewport } from './utils';
import { ASSET_MANIFEST } from './assetManifest';
import { CachedImage } from './CachedImage';
import {
  MenuScreenShell,
  MenuHeader,
  MenuIconRail,
  MenuFooterInfoPanel,
  useEscapeLayer,
} from './MenuShell';
import {
  refreshRepoSprites,
  setCharacterRenderMode,
  useCharacterRenderMode,
  useRepoSpriteIndexStatus,
} from './spriteCharacterRenderer';
import { setFloorRenderMode, useFloorRenderMode } from './floorSpriteRenderer';
import {
  CommandWheelStyle,
  hasCustomCombatHudPrefs,
  requestOpenCombatHudEditor,
  resetCombatHudPrefs,
  updateCombatHudPrefs,
  useCombatHudPrefs,
} from './combatHudPrefsStore';

export interface GameMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentScreen: string;
  isSfxMuted: boolean;
  setIsSfxMuted: React.Dispatch<React.SetStateAction<boolean>>;
  isMusicMuted: boolean;
  setIsMusicMuted: React.Dispatch<React.SetStateAction<boolean>>;
  musicVolume: number;
  setMusicVolume: React.Dispatch<React.SetStateAction<number>>;
  descFontSize: number;
  setDescFontSize: (size: number) => void;
  isFullscreen: boolean;
  toggleAppFullscreen: () => void;
  onOpenMasterPiece: () => void;
  onOpenStats: () => void;
  onOpenTrophies?: () => void;
  onOpenTieredAchievements?: () => void;
  onOpenSaveMenu?: () => void;
  isSaveLockedInTournament?: boolean;
  onReturnToHub: () => void;
  FullscreenMenuBackground: React.FC<{ className?: string }>;
}

type MenuSectionId = 'audio' | 'ficha' | 'logros' | 'avanzados' | 'stats' | 'pantalla' | 'guardar' | 'salir';

export const GameMenuModal: React.FC<GameMenuModalProps> = ({
  isOpen,
  onClose,
  currentScreen,
  isSfxMuted,
  setIsSfxMuted,
  isMusicMuted,
  setIsMusicMuted,
  musicVolume,
  setMusicVolume,
  descFontSize,
  setDescFontSize,
  isFullscreen,
  toggleAppFullscreen,
  onOpenMasterPiece,
  onOpenStats,
  onOpenTrophies,
  onOpenTieredAchievements,
  onOpenSaveMenu,
  isSaveLockedInTournament = false,
  onReturnToHub,
  FullscreenMenuBackground,
}) => {
  const [activeSection, setActiveSection] = useState<MenuSectionId>('audio');
  const [activeSubModal, setActiveSubModal] = useState<'audio' | 'pantalla' | null>(null);
  const activeSubModalRef = useRef<'audio' | 'pantalla' | null>(activeSubModal);
  activeSubModalRef.current = activeSubModal;
  const [blockedNotice, setBlockedNotice] = useState<{ title: string; text: string } | null>(null);

  useEscapeLayer({
    enabled: isOpen,
    capture: true,
    onEscape: (e) => {
      if (activeSubModalRef.current !== null) {
        e.preventDefault();
        e.stopPropagation();
        gameAudio.playCrispClick();
        setActiveSubModal(null);
      }
    },
  });
  const isCompact = useCompactViewport(640, 640);
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';
  const characterRenderMode = useCharacterRenderMode();
  const floorRenderMode = useFloorRenderMode();
  const repoSpriteStatus = useRepoSpriteIndexStatus();
  const combatHudPrefs = useCombatHudPrefs();
  const hasCustomHud = hasCustomCombatHudPrefs(combatHudPrefs);
  const blurSm = isAndroid ? '' : 'backdrop-blur-sm';

  useEffect(() => {
    if (!isOpen || currentScreen !== 'COMBAT') {
      setBlockedNotice(null);
    }
    if (!isOpen) {
      setActiveSubModal(null);
    }
  }, [isOpen, currentScreen]);

  if (!isOpen) return null;

  const isExitLockedInCombat = currentScreen === 'COMBAT';

  const menuSections = [
    {
      id: 'audio' as const,
      title: 'AUDIO Y VOLUMEN',
      sub: 'Efectos sonoros y música ambiental',
      badge: 'SFX y Música',
      color: '#f59e0b',
      manifestKey: 'icon_audio',
      desc: 'Configuración acústica de la partida: ajusta el volumen de música ambiental y los efectos de sonido.',
    },
    {
      id: 'ficha' as const,
      title: 'FICHA MAESTRA',
      sub: 'Títulos reales y orbes engarzados',
      badge: 'Soberano',
      color: '#38bdf8',
      manifestKey: 'icon_ficha_maestra',
      desc: 'Personalización de tu Rey Soberano: equipa títulos desbloqueados, aureolas y orbes en la sala del trono.',
    },
    {
      id: 'logros' as const,
      title: 'SALA DE LOGROS',
      sub: 'Trofeos de campaña y hazañas',
      badge: 'Trofeos',
      color: '#f59e0b',
      manifestKey: 'icon_trophies',
      desc: 'Salón de trofeos y hazañas del reino: consulta tus logros clásicos y reclama recompensas desbloqueadas.',
    },
    {
      id: 'avanzados' as const,
      title: 'LOGROS AVANZADOS',
      sub: 'Desafíos de maestría (Bronce, Plata, Oro, Leyenda)',
      badge: 'Maestría',
      color: '#c084fc',
      manifestKey: 'icon_advanced_achievements',
      desc: 'Desafíos escalonados de maestría: revisa tu progreso por rangos y reclama materiales de forja y oro.',
    },
    {
      id: 'stats' as const,
      title: 'ESTADÍSTICAS',
      sub: 'Registro histórico de tiradas y victorias',
      badge: 'Historial',
      color: '#34d399',
      manifestKey: 'icon_stats',
      desc: 'Historial detallado de combates, victorias, invocaciones, titanes despertados y tiradas de dados.',
    },
    {
      id: 'pantalla' as const,
      title: 'PANTALLA Y TEXTO',
      sub: 'Tamaño tipográfico, gráficos y HUD móvil',
      badge: 'Interfaz',
      color: '#fbbf24',
      manifestKey: 'icon_display',
      desc: 'Ajusta el tamaño de texto, modo de personajes y piso, posición de comandos en combate y pantalla completa.',
    },
    {
      id: 'guardar' as const,
      title: 'GUARDAR PARTIDA',
      sub: 'Grabar avance actual en piedra',
      badge: isSaveLockedInTournament ? '🔒 En Torneo' : 'Progreso',
      color: '#10b981',
      manifestKey: 'icon_save',
      desc: isSaveLockedInTournament
        ? 'No puedes guardar mientras disputas el Gran Torneo. Concluye la Gran Final para habilitar el guardado.'
        : 'Abre el menú de guardado para conservar tu progreso, dados forjados, orbes, hechizos y oro.',
    },
    {
      id: 'salir' as const,
      title: 'SALIR AL CAMPAMENTO',
      sub: 'Regresar al cuartel del campamento',
      badge: isExitLockedInCombat ? '🔒 En Combate' : 'Campamento',
      color: '#f43f5e',
      manifestKey: 'icon_camp_exit',
      desc: currentScreen === 'COMBAT'
        ? 'No puedes abandonar durante combate directo. Concluye la batalla o usa Rendirse en la arena.'
        : 'Regresa a la plaza del Campamento de Guerra (recuerda guardar manualmente tu progreso con GUARDAR).',
    },
  ];

  const selectedMeta = menuSections.find((s) => s.id === activeSection) || menuSections[0];

  const getMenuIconCandidateUrls = (manifestKey: string) => {
    const entry = ASSET_MANIFEST[manifestKey];
    if (entry) {
      return [entry.primary, entry.fallback];
    }
    return [];
  };

  const handleOpenSubScreen = (secId: MenuSectionId) => {
    if (secId === 'salir' && isExitLockedInCombat) {
      gameAudio.playErrorBuzz();
      setBlockedNotice({
        title: 'Salida bloqueada en combate',
        text: 'No puedes salir al campamento durante un combate activo. Concluye la batalla o usa el botón Rendirse en la arena.',
      });
      return;
    }

    if (secId === 'guardar' && isSaveLockedInTournament) {
      gameAudio.playErrorBuzz();
      setBlockedNotice({
        title: 'Guardado bloqueado en Torneo',
        text: '¡Torneo en curso! No puedes guardar hasta finalizar la Gran Final en la Gran Arena.',
      });
      return;
    }

    setBlockedNotice(null);
    gameAudio.playConfirmSelect();

    if (secId === 'audio') {
      setActiveSubModal('audio');
    } else if (secId === 'pantalla') {
      setActiveSubModal('pantalla');
    } else if (secId === 'ficha') {
      onClose();
      onOpenMasterPiece();
    } else if (secId === 'stats') {
      onClose();
      onOpenStats();
    } else if (secId === 'logros') {
      onClose();
      if (onOpenTrophies) onOpenTrophies();
    } else if (secId === 'avanzados') {
      onClose();
      if (onOpenTieredAchievements) onOpenTieredAchievements();
    } else if (secId === 'guardar') {
      onClose();
      if (onOpenSaveMenu) onOpenSaveMenu();
    } else if (secId === 'salir') {
      onClose();
      onReturnToHub();
    }
  };

  return (
    <MenuScreenShell
      positioning="fixed"
      zIndexClass="z-[150]"
      background={<FullscreenMenuBackground />}
      onBackdropClick={activeSubModal ? undefined : onClose}
    >
      <MenuHeader
        eyebrow="AJUSTES DEL REINO"
        title={selectedMeta.title}
        titleColor={selectedMeta.color}
        titleExtra={
          <>
            {selectedMeta.id === 'salir' && isExitLockedInCombat && (
              <span className="px-2 py-0.5 rounded-full bg-rose-950/90 border border-rose-500/70 text-[10px] font-mono font-bold text-rose-300 uppercase">
                🔒 Bloqueado en combate
              </span>
            )}
            {selectedMeta.id === 'guardar' && isSaveLockedInTournament && (
              <span className="px-2 py-0.5 rounded-full bg-rose-950/90 border border-rose-500/70 text-[10px] font-mono font-bold text-rose-300 uppercase">
                🔒 Bloqueado en Torneo
              </span>
            )}
          </>
        }
        onBack={onClose}
        stopPropagation
      />

      <MenuIconRail
        items={menuSections.map((sec) => {
          const isLocked =
            (sec.id === 'salir' && isExitLockedInCombat) ||
            (sec.id === 'guardar' && isSaveLockedInTournament);
          return {
            id: sec.id,
            title: sec.title,
            color: sec.color,
            cacheKey: `menu_icon_${sec.manifestKey}`,
            candidateUrls: getMenuIconCandidateUrls(sec.manifestKey),
            locked: isLocked,
            ariaLabel: isLocked ? `${sec.title} (Bloqueado en combate)` : sec.title,
          };
        })}
        activeId={activeSection}
        isCompact={isCompact}
        variant="menu"
        compactWrapClassName="max-w-[270px] sm:max-w-[320px]"
        gapClassName="gap-2.5"
        onSelect={(id, e) => {
          const secId = id as MenuSectionId;
          if (activeSection === secId || e.detail >= 2) {
            handleOpenSubScreen(secId);
          } else {
            setActiveSection(secId);
            setBlockedNotice(null);
            gameAudio.playCrispClick();
          }
        }}
        onHoverSelect={(id) => {
          setActiveSection(id as MenuSectionId);
          setBlockedNotice(null);
          gameAudio.playCrispClick();
        }}
        sideContent={
          blockedNotice && (
            <div className={`flex-1 max-w-md bg-black/90 border-2 border-rose-500/75 rounded-2xl p-4 shadow-[0_0_35px_rgba(244,63,94,0.45)] ${blurMd} animate-fadeIn`}>
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 text-rose-300 font-serif font-black text-xs sm:text-sm uppercase tracking-wider">
                  <span>🔒</span>
                  <span>{blockedNotice.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBlockedNotice(null)}
                  className="text-slate-400 hover:text-white text-xs font-mono px-1.5 py-0.5 rounded border border-slate-700 cursor-pointer"
                  aria-label="Cerrar aviso"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-slate-200 font-sans leading-relaxed">
                {blockedNotice.text}
              </p>
            </div>
          )
        }
      />

      <MenuFooterInfoPanel
        description={selectedMeta.desc}
        badge={selectedMeta.badge}
        color={selectedMeta.color}
        onEnter={() => handleOpenSubScreen(selectedMeta.id)}
      />

      {/* SUB-MODAL DE AUDIO Y VOLUMEN */}
      {activeSubModal === 'audio' && (
        <div
          className={`fixed inset-0 z-[160] overflow-y-auto touch-pan-y ${isAndroid ? 'bg-[#020617]/90' : `bg-[#020617]/82 ${blurSm}`} flex items-center justify-center p-4 animate-fadeIn [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
          onClick={(e) => {
            e.stopPropagation();
            gameAudio.playCrispClick();
            setActiveSubModal(null);
          }}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto touch-pan-y p-6 rounded-2xl bg-[#040b1a]/95 border border-cyan-400/50 shadow-[0_0_55px_rgba(2,6,23,0.95),0_0_28px_rgba(6,182,212,0.24)] flex flex-col items-center space-y-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between w-full border-b border-cyan-500/25 pb-2.5">
              <div>
                <span className="text-[9.5px] font-mono font-bold tracking-[0.2em] text-cyan-400 uppercase block">
                  CONFIGURACIÓN SONORA
                </span>
                <h3 className="font-serif font-black text-lg text-white uppercase tracking-wider">
                  AJUSTES DE AUDIO
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubModal(null)}
                className="text-slate-300 hover:text-white font-mono text-xs px-2.5 py-1 rounded-xl border border-slate-700 hover:border-cyan-400/60 cursor-pointer"
              >
                CERRAR
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full">
              <button
                type="button"
                onClick={() => {
                  const newMuted = gameAudio.toggleMute();
                  setIsSfxMuted(newMuted);
                }}
                className="py-3 px-3 rounded-xl bg-slate-900/85 hover:bg-slate-800 text-slate-200 font-serif font-bold text-xs tracking-wider border border-cyan-400/35 hover:border-cyan-300 transition cursor-pointer text-center"
              >
                SFX: <span className={isSfxMuted ? 'text-rose-400' : 'text-emerald-400'}>{isSfxMuted ? 'Silenciado' : 'Activado'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsMusicMuted((prev) => !prev)}
                className="py-3 px-3 rounded-xl bg-slate-900/85 hover:bg-slate-800 text-slate-200 font-serif font-bold text-xs tracking-wider border border-cyan-400/35 hover:border-cyan-300 transition cursor-pointer text-center"
              >
                Música: <span className={isMusicMuted ? 'text-rose-400' : 'text-emerald-400'}>{isMusicMuted ? 'Silenciada' : 'Activada'}</span>
              </button>
            </div>

            <div className="w-full bg-slate-950/90 border border-cyan-400/30 rounded-xl p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-serif font-bold text-cyan-200">
                <span>🎵 Volumen de Música:</span>
                <span className="font-mono text-cyan-300">{Math.round(musicVolume * 100)}%</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setMusicVolume((v) => Math.max(0, Math.round((v - 0.05) * 100) / 100));
                  }}
                  className="w-8 h-8 rounded-xl bg-slate-900 border border-cyan-400/35 text-cyan-300 font-bold flex items-center justify-center hover:bg-slate-800 active:scale-95 transition text-sm"
                >
                  -
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={musicVolume}
                  onChange={(e) => setMusicVolume(parseFloat(e.target.value))}
                  className="flex-1 accent-cyan-400 cursor-pointer h-2 bg-slate-800 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setMusicVolume((v) => Math.min(1, Math.round((v + 0.05) * 100) / 100));
                  }}
                  className="w-8 h-8 rounded-xl bg-slate-900 border border-cyan-400/35 text-cyan-300 font-bold flex items-center justify-center hover:bg-slate-800 active:scale-95 transition text-sm"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODAL DE PANTALLA Y TEXTO */}
      {activeSubModal === 'pantalla' && (
        <div
          className={`fixed inset-0 z-[160] overflow-y-auto touch-pan-y ${isAndroid ? 'bg-[#020617]/90' : `bg-[#020617]/82 ${blurSm}`} flex items-center justify-center p-4 animate-fadeIn [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
          onClick={(e) => {
            e.stopPropagation();
            gameAudio.playCrispClick();
            setActiveSubModal(null);
          }}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto touch-pan-y p-6 rounded-2xl bg-[#040b1a]/95 border border-cyan-400/50 shadow-[0_0_55px_rgba(2,6,23,0.95),0_0_28px_rgba(6,182,212,0.24)] flex flex-col items-center space-y-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between w-full border-b border-cyan-500/25 pb-2.5">
              <div>
                <span className="text-[9.5px] font-mono font-bold tracking-[0.2em] text-cyan-400 uppercase block">
                  INTERFAZ Y LECTURA
                </span>
                <h3 className="font-serif font-black text-lg text-white uppercase tracking-wider">
                  PANTALLA Y TEXTO
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubModal(null)}
                className="text-slate-300 hover:text-white font-mono text-xs px-2.5 py-1 rounded-xl border border-slate-700 hover:border-cyan-400/60 cursor-pointer"
              >
                CERRAR
              </button>
            </div>

            <div className="w-full p-4 rounded-xl bg-slate-950/85 border border-cyan-400/30 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-serif font-bold text-cyan-200">
                <span>Tamaño de Texto:</span>
                <span className="text-cyan-300 font-mono font-black">{descFontSize}px</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[11, 12, 14].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setDescFontSize(size);
                      gameAudio.playCrispClick();
                    }}
                    className={`py-2 px-2 rounded-xl font-serif font-bold text-xs tracking-wider border transition ${
                      descFontSize === size
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white border-cyan-300 shadow-[0_0_14px_rgba(37,99,235,0.55)]'
                        : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-cyan-200'
                    }`}
                  >
                    {size}px
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full p-4 rounded-xl bg-slate-950/85 border border-cyan-400/30 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs font-serif font-bold text-cyan-200">
                <span>Personajes (Tablero y Ciudad):</span>
                <span className="text-cyan-300 font-mono font-black">
                  {characterRenderMode === 'SPRITES' ? 'Sprites (Repo)' : 'Modelos 3D'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'SPRITES' as const, label: 'Sprites (Repo)' },
                    { id: '3D' as const, label: 'Modelos 3D' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setCharacterRenderMode(opt.id);
                    }}
                    className={`py-2 px-2 rounded-xl font-serif font-bold text-xs tracking-wider border transition cursor-pointer ${
                      characterRenderMode === opt.id
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white border-cyan-300 shadow-[0_0_14px_rgba(37,99,235,0.55)]'
                        : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-cyan-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {characterRenderMode === 'SPRITES' && (
                <div className="pt-2 border-t border-cyan-500/20 flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="font-mono text-slate-300 truncate">
                    {repoSpriteStatus.loading
                      ? 'Sincronizando sprites del repositorio...'
                      : repoSpriteStatus.detectedSpriteCount > 0
                      ? `Sprites activos: ${repoSpriteStatus.detectedSpriteCount} archivos en repo`
                      : 'Sprites sincronizados desde repositorio main'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      refreshRepoSprites();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-400/40 font-mono text-[9.5px] font-bold cursor-pointer shrink-0 active:scale-95 transition"
                  >
                    ↻ Actualizar
                  </button>
                </div>
              )}
            </div>

            <div className="w-full p-4 rounded-xl bg-slate-950/85 border border-cyan-400/30 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs font-serif font-bold text-cyan-200">
                <span>Piso y Baldosas (Ciudad y Arenas):</span>
                <span className="text-cyan-300 font-mono font-black">
                  {floorRenderMode === 'SPRITES' ? 'Sprites HD-2D' : 'Modelo 3D'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'SPRITES' as const, label: 'Sprites HD-2D' },
                    { id: '3D' as const, label: 'Modelo 3D' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setFloorRenderMode(opt.id);
                    }}
                    className={`py-2 px-2 rounded-xl font-serif font-bold text-xs tracking-wider border transition cursor-pointer ${
                      floorRenderMode === opt.id
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white border-cyan-300 shadow-[0_0_14px_rgba(37,99,235,0.55)]'
                        : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-cyan-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full p-4 rounded-xl bg-slate-950/85 border border-amber-400/35 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs font-serif font-bold text-amber-200">
                <span>✥ Comandos de Combate (Móvil / HUD):</span>
                <span className="text-amber-300 font-mono font-black">
                  {combatHudPrefs.wheelStyle === 'LIST' ? 'Lista' : 'Radial'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'RADIAL' as CommandWheelStyle, label: 'Rueda Radial' },
                    { id: 'LIST' as CommandWheelStyle, label: 'Lista Limpia' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      updateCombatHudPrefs({ wheelStyle: opt.id });
                    }}
                    className={`py-2 px-2 rounded-xl font-serif font-bold text-xs tracking-wider border transition cursor-pointer ${
                      combatHudPrefs.wheelStyle === opt.id
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 border-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                        : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-amber-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10.5px] font-mono">
                {(
                  [
                    { lvl: 0 as const, label: 'Compacto' },
                    { lvl: 1 as const, label: 'Normal' },
                    { lvl: 2 as const, label: 'Amplio' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.lvl}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      updateCombatHudPrefs({ buttonGapLevel: opt.lvl });
                    }}
                    className={`py-1.5 px-2 rounded-lg border transition cursor-pointer ${
                      combatHudPrefs.buttonGapLevel === opt.lvl
                        ? 'bg-cyan-500/25 text-cyan-200 border-cyan-300 font-bold'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {currentScreen === 'COMBAT' && (
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      setActiveSubModal(null);
                      onClose();
                      requestOpenCombatHudEditor();
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/70 font-serif font-black text-xs cursor-pointer transition"
                  >
                    ✥ Mover en Pantalla
                  </button>
                )}
                <button
                  type="button"
                  disabled={!hasCustomHud}
                  onClick={() => {
                    gameAudio.playCrispClick();
                    resetCombatHudPrefs();
                  }}
                  className={`py-2 px-3 rounded-xl border font-mono text-[10.5px] font-bold transition ${
                    currentScreen === 'COMBAT' ? '' : 'w-full'
                  } ${
                    hasCustomHud
                      ? 'bg-rose-950/90 hover:bg-rose-900 text-rose-200 border-rose-400/60 cursor-pointer'
                      : 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
                  }`}
                >
                  ↺ Restablecer HUD
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                gameAudio.playCrispClick();
                toggleAppFullscreen();
              }}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 text-white font-serif font-black text-xs tracking-wider uppercase border border-cyan-300/75 shadow-[0_0_20px_rgba(37,99,235,0.45)] transition cursor-pointer text-center flex items-center justify-center gap-2 active:scale-95 select-none"
            >
              {isFullscreen ? '🗗 Salir de Pantalla Completa' : '⛶ Pantalla Completa'}
            </button>
          </div>
        </div>
      )}
    </MenuScreenShell>
  );
};

export default GameMenuModal;
