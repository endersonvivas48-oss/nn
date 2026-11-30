import React from 'react';
import { gameAudio, isAndroidDevice } from './utils';

export interface TitleViewProps {
  hasSavedGame: boolean;
  checkHasActualSavedGame: () => boolean;
  titleSelectedIndex: number;
  setTitleSelectedIndex: (idx: number) => void;
  onContinue: () => void;
  onNewCampaign: () => void;
  onExit: () => void;
  onOpenAssetDownloader: () => void;
  FullscreenGameLogo: React.FC<{ className?: string }>;
}

interface TitleMenuOption {
  id: 'continue' | 'new' | 'exit';
  label: string;
  onClick: () => void;
}

export const TitleView: React.FC<TitleViewProps> = ({
  hasSavedGame,
  checkHasActualSavedGame,
  titleSelectedIndex,
  setTitleSelectedIndex,
  onContinue,
  onNewCampaign,
  onExit,
  onOpenAssetDownloader,
  FullscreenGameLogo,
}) => {
  const hasActualSave = hasSavedGame && checkHasActualSavedGame();
  const isAndroid = isAndroidDevice();
  const blurSm = isAndroid ? '' : 'backdrop-blur-[2px]';
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  const menuOptions: TitleMenuOption[] = [
    ...(hasActualSave
      ? [
          {
            id: 'continue' as const,
            label: 'CONTINUAR CAMPAÑA',
            onClick: onContinue,
          },
        ]
      : []),
    {
      id: 'new',
      label: 'NUEVA CAMPAÑA',
      onClick: onNewCampaign,
    },
    {
      id: 'exit',
      label: 'SALIR DEL JUEGO',
      onClick: onExit,
    },
  ];

  const safeSelectedIndex = Math.min(titleSelectedIndex, menuOptions.length - 1);

  return (
    <div className="relative w-full h-full bg-[#020617] overflow-hidden flex flex-col justify-end select-none z-20 pointer-events-auto animate-fadeIn">
      <style>{`
        @keyframes ddbTitleLogoFloat {
          0%, 100% {
            transform: translate3d(0px, -10px, 0) scale(1.06) rotate(-0.4deg);
            filter: brightness(0.95) drop-shadow(0 0 18px rgba(56, 189, 248, 0.25));
          }
          50% {
            transform: translate3d(0px, 10px, 0) scale(1.09) rotate(0.4deg);
            filter: brightness(1.08) drop-shadow(0 0 32px rgba(56, 189, 248, 0.48));
          }
        }
        .ddb-title-logo-float {
          animation: ddbTitleLogoFloat 5.5s ease-in-out infinite;
          will-change: transform, filter;
        }
      `}</style>

      {/* Fondo artístico del juego con atmósfera fría azulada y animación flotante */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 ddb-title-logo-float">
          <FullscreenGameLogo className="opacity-90 contrast-110" />
        </div>
        <div
          className={`absolute inset-0 bg-gradient-to-tr from-slate-950/85 via-blue-950/45 to-cyan-900/20 ${blurSm}`}
        />
        <div className="absolute inset-0 bg-gradient-to-l from-slate-950/80 via-slate-950/30 to-transparent" />
      </div>

      {/* Botón superior izquierdo: descarga / caché offline */}
      <button
        type="button"
        onClick={() => {
          gameAudio.playCrispClick();
          onOpenAssetDownloader();
        }}
        className={`absolute top-4 left-4 sm:top-6 sm:left-6 z-40 px-3.5 h-10 sm:h-11 rounded-xl bg-slate-950/85 hover:bg-blue-950/80 text-cyan-200 border border-cyan-400/50 hover:border-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.3)] flex items-center gap-2 text-xs font-mono font-bold tracking-wider transition transform active:scale-95 hover:scale-105 cursor-pointer ${blurMd} select-none group`}
        aria-label="Descargar Assets a Disco"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 text-cyan-300 group-hover:translate-y-0.5 transition-transform"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        <span className="hidden sm:inline">CACHÉ OFFLINE</span>
      </button>

      {/* --- SECCIÓN INFERIOR: MENÚ DE OPCIONES DIAGONAL (Derecha) --- */}
      <div className="relative z-20 flex justify-end px-5 pb-5 sm:px-8 sm:pb-8 md:px-14 md:pb-12">
        <div className="flex flex-col items-end space-y-2 sm:space-y-2.5">
          {menuOptions.map((opt, index) => {
            const isSelected = safeSelectedIndex === index;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTitleSelectedIndex(index);
                  opt.onClick();
                }}
                onMouseEnter={() => {
                  if (safeSelectedIndex !== index) {
                    setTitleSelectedIndex(index);
                  }
                }}
                onFocus={() => setTitleSelectedIndex(index)}
                className={`cursor-pointer transition-all duration-150 text-right pl-9 pr-5 sm:pl-12 sm:pr-7 py-2 sm:py-2.5 uppercase font-black tracking-wider outline-none ${
                  isSelected
                    ? 'bg-blue-600 text-white -translate-x-2 shadow-[0_0_24px_rgba(37,99,235,0.75)] border-r-4 border-white'
                    : 'bg-slate-950/85 text-slate-300 hover:text-white border-r-4 border-cyan-400'
                }`}
                style={{
                  clipPath: 'polygon(14% 0, 100% 0, 100% 100%, 0% 100%)',
                  minWidth: 'min(82vw, 300px)',
                }}
              >
                <span className="text-base sm:text-xl md:text-2xl font-serif">{opt.label}</span>
              </button>
            );
          })}

          {/* Indicador de controles / versión */}
          <div className="mt-2 sm:mt-3 flex items-center space-x-2 text-cyan-200/75 font-mono text-[10px] sm:text-xs tracking-wider bg-slate-950/70 px-3 py-1 border-r-2 border-cyan-500/60">
            <span className="bg-slate-800 text-white px-1.5 py-0.5 rounded text-[10px] font-bold">
              ENTER
            </span>
            <span>Seleccionar</span>
            <span className="text-cyan-500/60">•</span>
            <span>© 2026 DUNGEON DICE TEAM</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TitleView;
