import React from 'react';
import { gameAudio, isAndroidDevice, useCompactViewport } from './utils';
import { ColiseumDifficulty } from './types';
import { getColiseumImageCandidateUrls } from './coliseumImageMap';
import { CachedImage } from './CachedImage';
import { MenuScreenShell, MenuHeader, MenuIconRail } from './MenuShell';

export interface ColiseumDifficultyModalProps {
  isOpen: boolean;
  onClose: () => void;
  survivalDifficulty: ColiseumDifficulty;
  setSurvivalDifficulty: (diff: ColiseumDifficulty) => void;
  onStartSurvival: (diff: ColiseumDifficulty) => void;
  MAIN_RAW_BASE: string;
  MAIN_CDN_BASE: string;
}

export const ColiseumDifficultyModal: React.FC<ColiseumDifficultyModalProps> = ({
  isOpen,
  onClose,
  survivalDifficulty,
  setSurvivalDifficulty,
  onStartSurvival,
  MAIN_RAW_BASE,
  MAIN_CDN_BASE,
}) => {
  const isCompact = useCompactViewport(460, 640);
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';
  if (!isOpen) return null;

  const diffKey =
    survivalDifficulty === 'PESADILLA'
      ? 'NIGHTMARE'
      : survivalDifficulty === 'HEROICO'
      ? 'HEROIC'
      : 'NORMAL';

  const bgCandidates = [
    ...getColiseumImageCandidateUrls(diffKey),
    ...getColiseumImageCandidateUrls('GENERAL'),
  ];

  const coliseumDifficultiesList = [
    {
      id: 'NORMAL' as ColiseumDifficulty,
      mapKey: 'NORMAL' as const,
      title: 'NORMAL',
      badge: 'x1.0 Oro',
      color: '#38bdf8',
      desc: 'Reglas estándar de supervivencia. Los rivales escalan progresivamente en cada oleada.',
      bonus: 'Oro estándar',
      iconFile: 'normal',
      handicapKey: 'NORMAL' as const,
    },
    {
      id: 'HEROICO' as ColiseumDifficulty,
      mapKey: 'HEROIC' as const,
      title: 'HEROICO',
      badge: 'x1.8 Oro',
      color: '#f59e0b',
      desc: 'Los rivales inician con +2 HP extra y lanzan más hechizos agresivos en cada turno.',
      bonus: '+80% de Oro por oleada',
      iconFile: 'heroico',
      handicapKey: 'HARD' as const,
    },
    {
      id: 'PESADILLA' as ColiseumDifficulty,
      mapKey: 'NIGHTMARE' as const,
      title: 'PESADILLA',
      badge: 'x3.0 Oro + Minerales',
      color: '#f43f5e',
      desc: 'El Rey Carmesí ataca de inmediato. ¡Runas de terreno activas desde Oleada 3 y botín de forja garantizado!',
      bonus: 'x3 Oro + Botín de Fragua',
      iconFile: 'mitico',
      handicapKey: 'TITAN' as const,
    },
  ];

  const selectedDiffMeta =
    coliseumDifficultiesList.find((d) => d.id === survivalDifficulty) ||
    coliseumDifficultiesList[0];

  const getColiseumDifficultyIconCandidates = (diffItem: (typeof coliseumDifficultiesList)[0]) => {
    if (diffItem.id === 'NORMAL') {
      return [
        `${MAIN_CDN_BASE}/normal.webp`,
        `${MAIN_RAW_BASE}/normal.webp`,
        `${MAIN_CDN_BASE}/gladiador/normal.webp`,
        `${MAIN_RAW_BASE}/gladiador/normal.webp`,
      ];
    }
    if (diffItem.id === 'HEROICO') {
      return [
        `${MAIN_CDN_BASE}/heroico.webp`,
        `${MAIN_RAW_BASE}/heroico.webp`,
        `${MAIN_CDN_BASE}/gladiador/heroico.webp`,
        `${MAIN_RAW_BASE}/gladiador/heroico.webp`,
      ];
    }
    // PESADILLA
    return [
      `${MAIN_CDN_BASE}/mitico.webp`,
      `${MAIN_RAW_BASE}/mitico.webp`,
      `${MAIN_CDN_BASE}/gladiador/mitico.webp`,
      `${MAIN_RAW_BASE}/gladiador/mitico.webp`,
    ];
  };

  return (
    <MenuScreenShell
      positioning="fixed"
      zIndexClass="z-[150]"
      onBackdropClick={onClose}
      vignetteClassName="from-transparent via-black/35 to-black/80"
      background={
        <CachedImage
          key={`coli_full_bg_${diffKey}`}
          cacheKey={`coli_bg_${diffKey}`}
          candidateUrls={bgCandidates}
          alt={`Fondo Coliseo ${selectedDiffMeta.title}`}
          className="w-full h-full object-cover object-center filter brightness-65 contrast-120 scale-100 transition-all duration-500 animate-fadeIn pointer-events-none select-none"
        />
      }
    >
      <MenuHeader
        eyebrow="COLISEO DE CAMPEONES"
        eyebrowColorClass="text-cyan-400"
        title={`DIFICULTAD ${selectedDiffMeta.title}`}
        titleColor="#ffffff"
        boxed
        maxWidthClass="max-w-4xl"
        onBack={onClose}
        stopPropagation
      />

      <MenuIconRail
        items={coliseumDifficultiesList.map((diff) => ({
          id: diff.id,
          title: diff.title,
          color: diff.color,
          cacheKey: `coliseum_diff_icon_${diff.id}`,
          candidateUrls: getColiseumDifficultyIconCandidates(diff),
          ariaLabel: `Dificultad ${diff.title}`,
        }))}
        activeId={survivalDifficulty}
        isCompact={isCompact}
        variant="cover"
        showActiveRing
        blendScreen={false}
        imageClassName="w-full h-full object-contain p-1 sm:p-1.5 filter brightness-105 contrast-110 pointer-events-none select-none transition-transform duration-300"
        desktopSizeStyle={{ width: 'clamp(46px, 13vh, 80px)', height: 'clamp(46px, 13vh, 80px)' }}
        onSelect={(id) => {
          setSurvivalDifficulty(id as ColiseumDifficulty);
          gameAudio.playCrispClick();
        }}
        onHoverSelect={(id) => {
          setSurvivalDifficulty(id as ColiseumDifficulty);
          gameAudio.playCrispClick();
        }}
      />

      {/* PIE DE PANTALLA: PANEL INFORMATIVO CON BOTÓN DE ENTRADA EXPLÍCITO */}
      <div
        className="relative z-10 w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between gap-3 pb-3 pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`flex-1 w-full max-w-lg px-4 sm:px-6 py-2.5 rounded-2xl bg-[#040b1a]/92 border border-cyan-400/40 ${blurMd} text-left sm:text-center shadow-[0_0_32px_rgba(2,6,23,0.9)] animate-fadeIn`}>
          <span className="text-xs sm:text-sm font-sans font-semibold text-slate-100 block">
            {selectedDiffMeta.desc}
          </span>
          <div className="text-[10.5px] sm:text-xs font-mono font-bold mt-1" style={{ color: selectedDiffMeta.color }}>
            Bonificación: {selectedDiffMeta.bonus}
          </div>
        </div>

        {/* BOTÓN EXPLÍCITO DE INGRESAR AL COLISEO (ACCESIBILIDAD MÓVIL Y RATÓN) */}
        <button
          type="button"
          onClick={() => {
            gameAudio.playConfirmSelect();
            onStartSurvival(survivalDifficulty);
          }}
          className={`w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border border-cyan-300/80 shadow-[0_0_26px_rgba(37,99,235,0.55)] transition-all duration-300 transform active:scale-95 cursor-pointer ${blurMd} shrink-0`}
        >
          <span className="text-xs sm:text-sm font-black font-serif tracking-widest uppercase text-white">
            INGRESAR A LA ARENA ({selectedDiffMeta.title})
          </span>
        </button>
      </div>
    </MenuScreenShell>
  );
};

export default ColiseumDifficultyModal;
