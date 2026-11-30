import React, { useEffect, useRef, useState } from 'react';
import { gameAudio, isAndroidDevice, useCompactViewport } from './utils';
import { CachedImage } from './CachedImage';
import { MenuScreenShell, MenuHeader, SHARED_EXIT_ICON_CANDIDATES } from './MenuShell';
import { MAIN_CDN as MAIN_CDN_BASE, MAIN_RAW as MAIN_RAW_BASE } from './assetSources';

const SAVE_ICON_CANDIDATES = [
  `${MAIN_CDN_BASE}/icono_guardar.webp`,
  `${MAIN_RAW_BASE}/icono_guardar.webp`,
];

const CAMP_BG_CANDIDATES = [
  `${MAIN_CDN_BASE}/campamento.webp`,
  `${MAIN_RAW_BASE}/campamento.webp`,
];

export interface CampaignHubViewProps {
  onReturnToTitle: () => void;
  onEnterCity: () => void;
  onOpenCampaigns: () => void;
  onOpenColiseum: () => void;
  onOpenWorkshop: () => void;
  onOpenShop: () => void;
  onOpenCodex: () => void;
  onOpenSpellbook: () => void;
  onOpenGameMenu?: () => void;
  onSaveGame?: () => void;
  hasStartedAnyCampaign?: boolean;
  hasEnteredCampaignSession?: boolean;
  isForgeUnlocked?: boolean;
  isKeyboardNavigationBlocked?: boolean;
  onOpenForge?: () => void;
}

export const CampaignHubView: React.FC<CampaignHubViewProps> = ({
  onReturnToTitle,
  onEnterCity,
  onOpenCampaigns,
  onOpenColiseum,
  onOpenWorkshop,
  onOpenShop,
  onOpenCodex,
  onOpenSpellbook,
  onOpenGameMenu,
  onSaveGame,
  hasStartedAnyCampaign = false,
  hasEnteredCampaignSession = false,
  isForgeUnlocked = false,
  isKeyboardNavigationBlocked = false,
  onOpenForge,
}) => {
  // Estado del elemento activo/posado para el cambio de fondo dinámico en tiempo real
  const [activeItemKey, setActiveItemKey] = useState<string>('campamento');
  const isCompact = useCompactViewport(500, 640);
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  const getCampIconCandidates = (fileBase: string) => [
    `${MAIN_CDN_BASE}/${fileBase}.webp`,
    `${MAIN_RAW_BASE}/${fileBase}.webp`,
    `${MAIN_CDN_BASE}/iconos/${fileBase}.webp`,
    `${MAIN_RAW_BASE}/iconos/${fileBase}.webp`,
  ];

  // El icono de CIUDAD solo debe aparecer cuando ya se ha iniciado la campaña en curso
  const canShowCity = Boolean(hasStartedAnyCampaign && hasEnteredCampaignSession);

  const hubItems = [
    ...(canShowCity
      ? [
          {
            id: 'city',
            title: 'CIUDAD',
            sub: 'Exploración Urbana 3D',
            iconFile: 'icono_reanudar',
            color: '#10b981',
            bgCandidates: [
              `${MAIN_CDN_BASE}/fondo_cyty.webp`,
              `${MAIN_RAW_BASE}/fondo_cyty.webp`,
              `${MAIN_CDN_BASE}/menu.webp`,
              `${MAIN_RAW_BASE}/menu.webp`,
            ],
            action: onEnterCity,
          },
        ]
      : []),
    {
      id: 'campaign',
      title: 'CAMPAÑAS',
      sub: 'Selector de Desafíos',
      iconFile: 'icono_campana',
      color: '#f59e0b',
      bgCandidates: [
        `${MAIN_CDN_BASE}/campana_1.webp`,
        `${MAIN_RAW_BASE}/campana_1.webp`,
      ],
      action: onOpenCampaigns,
    },
    {
      id: 'coliseum',
      title: 'COLISEO',
      sub: 'Gran Arena y Supervivencia',
      iconFile: 'icono_coliseo',
      color: '#f43f5e',
      bgCandidates: [
        `${MAIN_CDN_BASE}/coliseo_fondo.webp`,
        `${MAIN_RAW_BASE}/coliseo_fondo.webp`,
        `${MAIN_CDN_BASE}/coliseo.webp`,
        `${MAIN_RAW_BASE}/coliseo.webp`,
      ],
      action: onOpenColiseum,
    },
    {
      id: 'workshop',
      title: 'TALLER',
      sub: 'Gestión de Dados y Orbes',
      iconFile: 'icono_taller',
      color: '#38bdf8',
      bgCandidates: [
        `${MAIN_CDN_BASE}/fondo_taller.webp`,
        `${MAIN_RAW_BASE}/fondo_taller.webp`,
        `${MAIN_CDN_BASE}/taller.webp`,
        `${MAIN_RAW_BASE}/taller.webp`,
      ],
      action: onOpenWorkshop,
    },
    ...(isForgeUnlocked && onOpenForge
      ? [
          {
            id: 'forge',
            title: 'FORJA',
            sub: 'Gran Fragua Alquímica',
            iconFile: 'icono_forja',
            color: '#c084fc',
            bgCandidates: [
              `${MAIN_CDN_BASE}/forja_fondo.webp`,
              `${MAIN_RAW_BASE}/forja_fondo.webp`,
              `${MAIN_CDN_BASE}/forja.webp`,
              `${MAIN_RAW_BASE}/forja.webp`,
            ],
            action: onOpenForge,
          },
        ]
      : []),
    {
      id: 'shop',
      title: 'TIENDA',
      sub: 'Bazar Místico de Salomón',
      iconFile: 'icono_tienda',
      color: '#e879f9',
      bgCandidates: [
        `${MAIN_CDN_BASE}/tienda.webp`,
        `${MAIN_RAW_BASE}/tienda.webp`,
        `${MAIN_CDN_BASE}/solomon.webp`,
        `${MAIN_RAW_BASE}/solomon.webp`,
      ],
      action: onOpenShop,
    },
    {
      id: 'codex',
      title: 'CÓDICE',
      sub: 'Compendio y Bestiario',
      iconFile: 'icono_codice',
      color: '#fbbf24',
      bgCandidates: [
        `${MAIN_CDN_BASE}/codice.webp`,
        `${MAIN_RAW_BASE}/codice.webp`,
      ],
      action: onOpenCodex,
    },
    {
      id: 'spellbook',
      title: 'GRIMORIO',
      sub: 'Libro de Hechizos',
      iconFile: 'icono_grimorio',
      color: '#34d399',
      bgCandidates: [
        `${MAIN_CDN_BASE}/libro.webp`,
        `${MAIN_RAW_BASE}/libro.webp`,
      ],
      action: onOpenSpellbook,
    },
  ];

  // Determinar los candidatos de fondo según el elemento activo/posado
  const activeHubItem = hubItems.find((item) => item.id === activeItemKey);
  const bgCacheKey = activeHubItem ? `hub_bg_${activeHubItem.id}` : 'bg_camp';
  const currentBgCandidates = activeHubItem
    ? Array.from(new Set([...activeHubItem.bgCandidates, ...CAMP_BG_CANDIDATES]))
    : CAMP_BG_CANDIDATES;

  // Título y categoría dinámica de la pantalla actual en la cabecera superior
  const currentScreenTitle = activeHubItem ? activeHubItem.title : 'CAMPAMENTO';
  const currentScreenCategory = activeHubItem ? activeHubItem.sub : 'CAMPAMENTO DE GUERRA';
  const currentScreenColor = activeHubItem ? activeHubItem.color : '#f59e0b';

  const hubNavStateRef = useRef({
    hubItems,
    activeItemKey,
    isKeyboardNavigationBlocked,
  });
  hubNavStateRef.current = {
    hubItems,
    activeItemKey,
    isKeyboardNavigationBlocked,
  };

  useEffect(() => {
    const handleHubKeyDown = (e: KeyboardEvent) => {
      const { hubItems: items, activeItemKey: currentKey, isKeyboardNavigationBlocked: blocked } =
        hubNavStateRef.current;
      if (blocked || items.length === 0) return;

      const currentIdx = items.findIndex((item) => item.id === currentKey);
      if (e.key === 'ArrowRight' || e.key === 'Right' || e.key === 'ArrowDown' || e.key === 'Down') {
        e.preventDefault();
        gameAudio.playCrispClick();
        const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % items.length;
        setActiveItemKey(items[nextIdx].id);
      } else if (e.key === 'ArrowLeft' || e.key === 'Left' || e.key === 'ArrowUp' || e.key === 'Up') {
        e.preventDefault();
        gameAudio.playCrispClick();
        const prevIdx =
          currentIdx === -1 ? items.length - 1 : (currentIdx - 1 + items.length) % items.length;
        setActiveItemKey(items[prevIdx].id);
      } else if (e.key === 'Enter' || e.key === ' ') {
        const targetEl = (e.target as HTMLElement | null) || (document.activeElement as HTMLElement | null);
        const isInteractiveTarget = Boolean(
          targetEl &&
            targetEl.closest(
              'button, a, input, textarea, select, [role="button"], [contenteditable="true"]'
            )
        );
        if (isInteractiveTarget || currentIdx === -1) return;
        e.preventDefault();
        gameAudio.playConfirmSelect();
        items[currentIdx].action();
      }
    };

    window.addEventListener('keydown', handleHubKeyDown);
    return () => window.removeEventListener('keydown', handleHubKeyDown);
  }, []);

  return (
    <MenuScreenShell
      positioning="absolute"
      zIndexClass="z-20"
      vignetteClassName="from-transparent via-black/35 to-black/80"
      background={
        <CachedImage
          key={bgCacheKey}
          cacheKey={bgCacheKey}
          candidateUrls={currentBgCandidates}
          alt={currentScreenTitle}
          loading="eager"
          fallbackPlaceholder={
            <div className="w-full h-full bg-gradient-to-br from-slate-950 via-amber-950/30 to-black" />
          }
          className="w-full h-full object-cover object-center filter brightness-65 contrast-115 scale-100 transition-all duration-500 animate-fadeIn pointer-events-none select-none"
        />
      }
    >
      <MenuHeader
        eyebrow={currentScreenCategory}
        eyebrowColorClass="transition-colors duration-300"
        eyebrowColor={currentScreenColor}
        title={currentScreenTitle}
        titleColor="#ffffff"
        boxed
        boxBorderClass="border-cyan-400/45"
        alignItemsClass="items-start"
        rightActions={
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              if (onOpenGameMenu) {
                onOpenGameMenu();
              } else {
                onSaveGame?.();
              }
            }}
            className={`w-13 h-13 sm:w-15 sm:h-15 md:w-16 md:h-16 rounded-2xl border border-cyan-400/45 hover:border-cyan-300/85 flex items-center justify-center p-1 sm:p-1.5 transition-all duration-300 transform active:scale-95 cursor-pointer group relative overflow-hidden ${blurMd}`}
            aria-label="Abrir menú de juego"
            style={{
              backgroundColor: 'rgba(4, 11, 26, 0.88)',
              boxShadow: '0 0 28px rgba(56, 189, 248, 0.35), inset 0 0 14px rgba(34, 211, 238, 0.18)',
            }}
          >
            <div
              className="absolute inset-0 pointer-events-none opacity-65 group-hover:opacity-100 transition-opacity"
              style={{
                background: 'radial-gradient(circle at center, rgba(56, 189, 248, 0.35) 0%, transparent 75%)',
              }}
            />
            <CachedImage
              cacheKey="icono_guardar_main"
              candidateUrls={SAVE_ICON_CANDIDATES}
              alt="Menú de Juego"
              loading="eager"
              fallbackPlaceholder={<></>}
              className="w-10 h-10 sm:w-12 sm:h-12 md:w-13 md:h-13 object-contain filter brightness-115 contrast-110 pointer-events-none group-hover:scale-110 transition-transform relative z-10"
              style={{ mixBlendMode: 'screen' }}
            />
          </button>
        }
      />

      {/* FILA CENTRAL DE ICONOS FLOTANTES */}
      <div className="relative z-10 w-full max-w-4xl flex-1 min-h-0 flex items-center justify-center my-auto pointer-events-auto py-2 overflow-y-auto touch-pan-y [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 md:gap-5 p-3">
          {hubItems.map((item) => {
            const isHovered = activeItemKey === item.id;
            const iconCandidates = getCampIconCandidates(item.iconFile);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (activeItemKey === item.id) {
                    gameAudio.playConfirmSelect();
                    item.action();
                  } else {
                    gameAudio.playCrispClick();
                    setActiveItemKey(item.id);
                  }
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse' && activeItemKey !== item.id) {
                    setActiveItemKey(item.id);
                    gameAudio.playHoverMicroTone();
                  }
                }}
                className={`${
                  isCompact ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-14 h-14 sm:w-18 sm:h-18 md:w-20 md:h-20'
                } shrink-0 rounded-2xl border outline-none focus:outline-none flex items-center justify-center p-1 sm:p-1.5 transition-all duration-300 transform active:scale-95 cursor-pointer relative ${
                  isAndroid ? '' : 'backdrop-blur-md'
                } overflow-hidden ${
                  isHovered
                    ? isCompact
                      ? 'scale-110 z-30'
                      : 'scale-120 sm:scale-125 z-30 -translate-y-2'
                    : 'scale-95 sm:scale-100 opacity-92 hover:opacity-100 hover:scale-105'
                }`}
                style={{
                  borderColor: isHovered ? item.color : 'rgba(56, 189, 248, 0.35)',
                  backgroundColor: isHovered ? 'rgba(8, 25, 58, 0.9)' : 'rgba(4, 11, 26, 0.84)',
                  boxShadow: isHovered
                    ? `0 0 30px ${item.color}95, inset 0 0 18px ${item.color}48`
                    : `0 0 20px rgba(2, 6, 23, 0.8), 0 0 14px ${item.color}28`,
                }}
                aria-label={item.title}
              >
                {/* Resplandor radial de fondo */}
                <div
                  className="absolute inset-0 pointer-events-none transition-opacity duration-300"
                  style={{
                    background: `radial-gradient(circle at center, ${item.color}60 0%, transparent 78%)`,
                    opacity: isHovered ? 1 : 0.55,
                  }}
                />

                {/* Ilustración oficial con Caché Persistente */}
                <CachedImage
                  cacheKey={`hub_icon_${item.iconFile}`}
                  candidateUrls={iconCandidates}
                  alt={item.title}
                  loading="eager"
                  fallbackPlaceholder={<></>}
                  className={`w-12 h-12 sm:w-16 sm:h-16 md:w-17 md:h-17 object-contain filter brightness-115 contrast-110 pointer-events-none select-none transition-transform duration-300 relative z-10 ${
                    isHovered ? 'scale-110' : 'scale-100'
                  }`}
                  style={{
                    mixBlendMode: 'screen',
                  }}
                />

                {/* Pequeño punto indicador luminoso debajo al posarse */}
                {isHovered && (
                  <div
                    className="absolute bottom-1 w-2 h-2 rounded-full shadow-[0_0_12px_currentColor] z-20 animate-pulse"
                    style={{ backgroundColor: item.color, color: item.color }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* PIE DE PANTALLA: ACCIÓN EXPLÍCITA DE ENTRAR (ACCESIBILIDAD MÓVIL) Y BOTÓN SALIR */}
      <div className="relative z-10 w-full max-w-5xl flex items-center justify-between pb-1 pointer-events-auto gap-3">
        {/* BOTÓN EXPLÍCITO DE ENTRAR / ABRIR CON ESTÉTICA AZUL ZAFIRO Y CIAN */}
        {activeHubItem ? (
          <button
            type="button"
            onClick={() => {
              gameAudio.playConfirmSelect();
              activeHubItem.action();
            }}
            className={`flex items-center gap-2.5 py-2.5 px-6 sm:px-8 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border border-cyan-300/80 transition-all duration-200 transform active:scale-95 cursor-pointer ${blurMd} shadow-[0_0_28px_rgba(37,99,235,0.55)] animate-fadeIn`}
          >
            <span className="text-xs sm:text-sm font-black font-serif tracking-widest uppercase text-white drop-shadow">
              ENTRAR A {activeHubItem.title} ▸
            </span>
          </button>
        ) : (
          <div className="w-10" />
        )}

        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick();
            onReturnToTitle();
          }}
          className={`w-13 h-13 sm:w-15 sm:h-15 md:w-16 md:h-16 rounded-2xl border border-cyan-400/45 hover:border-cyan-300/85 flex items-center justify-center p-1 sm:p-1.5 transition-all duration-300 transform active:scale-95 cursor-pointer group relative overflow-hidden ${blurMd}`}
          aria-label="Salir a la Portada Principal"
          style={{
            backgroundColor: 'rgba(4, 11, 26, 0.88)',
            boxShadow: '0 0 28px rgba(56, 189, 248, 0.35), inset 0 0 14px rgba(34, 211, 238, 0.18)',
          }}
        >
          {/* Brillo radial de fondo */}
          <div
            className="absolute inset-0 pointer-events-none opacity-65 group-hover:opacity-100 transition-opacity"
            style={{
              background: 'radial-gradient(circle at center, rgba(56, 189, 248, 0.35) 0%, transparent 75%)',
            }}
          />
          <CachedImage
            cacheKey="icono_salir_main"
            candidateUrls={SHARED_EXIT_ICON_CANDIDATES}
            alt="Salir"
            loading="eager"
            fallbackPlaceholder={<></>}
            className="w-10 h-10 sm:w-12 sm:h-12 md:w-13 md:h-13 object-contain filter brightness-115 contrast-110 pointer-events-none group-hover:scale-110 transition-transform relative z-10"
            style={{ mixBlendMode: 'screen' }}
          />
        </button>
      </div>
    </MenuScreenShell>
  );
};

export default CampaignHubView;
