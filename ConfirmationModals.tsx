import React from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import { CachedImage } from './CachedImage';

import { MAIN_CDN, MAIN_RAW } from './assetSources';

export interface ConfirmationModalsProps {
  // 1. Reset / New Campaign Confirm
  showResetConfirmModal: boolean;
  setShowResetConfirmModal: (open: boolean) => void;
  onConfirmReset: () => void;

  // 2. Save Game Confirm Modal
  showSaveConfirmModal: boolean;
  setShowSaveConfirmModal: (open: boolean) => void;
  onExecuteSaveGame: () => void;

  // 4. Return to Title Confirm
  showReturnTitleConfirmModal: boolean;
  setShowReturnTitleConfirmModal: (open: boolean) => void;
  onConfirmReturnToTitle: () => void;

  // 5. Exit Game Confirm Modal
  showExitConfirmModal: boolean;
  setShowExitConfirmModal: (open: boolean) => void;
  onConfirmExitGame: () => void;
}

function ConfirmDialogShell({
  zIndexClass = 'z-[160]',
  eyebrow,
  title,
  accentColor,
  maxWidthClass = 'max-w-xs sm:max-w-sm',
  onBackdropClick,
  background,
  children,
}: {
  zIndexClass?: string;
  eyebrow: string;
  title: string;
  accentColor: string;
  maxWidthClass?: string;
  onBackdropClick: () => void;
  background?: React.ReactNode;
  children: React.ReactNode;
}) {
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} overflow-y-auto touch-auto p-4 flex items-center justify-center animate-fadeIn [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
        background ? 'bg-[#020617]' : isAndroid ? 'bg-[#020617]/92' : `bg-[#020617]/82 ${blurMd}`
      }`}
      onClick={onBackdropClick}
    >
      {background}

      <div
        className={`relative z-10 m-auto ${maxWidthClass} w-full bg-[#040b1a]/95 border rounded-2xl p-5 sm:p-6 shadow-2xl text-center flex flex-col items-center pointer-events-auto overflow-hidden ${blurMd}`}
        style={{
          borderColor: `${accentColor}65`,
          boxShadow: `0 0 55px rgba(2, 6, 23, 0.95), 0 0 26px ${accentColor}24`,
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-75"
          style={{
            background: `radial-gradient(circle at 50% 0%, ${accentColor}1e 0%, transparent 62%)`,
          }}
        />

        <div className="relative z-10 w-full flex flex-col items-center border-b border-cyan-500/20 pb-2.5 mb-3.5">
          <span
            className="text-[9.5px] font-mono font-bold tracking-[0.2em] uppercase"
            style={{ color: accentColor }}
          >
            {eyebrow}
          </span>
          <h3 className="text-base sm:text-lg font-black font-serif tracking-wider uppercase mt-0.5 leading-snug drop-shadow-[0_2px_8px_rgba(0,0,0,1)] text-white">
            {title}
          </h3>
        </div>

        <div className="relative z-10 w-full flex flex-col items-center">{children}</div>
      </div>
    </div>
  );
}

export const ConfirmationModals: React.FC<ConfirmationModalsProps> = ({
  showResetConfirmModal,
  setShowResetConfirmModal,
  onConfirmReset,
  showSaveConfirmModal,
  setShowSaveConfirmModal,
  onExecuteSaveGame,
  showReturnTitleConfirmModal,
  setShowReturnTitleConfirmModal,
  onConfirmReturnToTitle,
  showExitConfirmModal,
  setShowExitConfirmModal,
  onConfirmExitGame,
}) => {
  const stoneBgCandidates = [
    `${MAIN_CDN}/fondo_guardar_piedra.webp`,
    `${MAIN_RAW}/fondo_guardar_piedra.webp`,
    `${MAIN_CDN}/guardar.webp`,
    `${MAIN_RAW}/guardar.webp`,
  ];

  return (
    <>
      {/* 1. MODAL DE CONFIRMACIÓN DE REINICIO DE CAMPAÑA */}
      {showResetConfirmModal && (
        <ConfirmDialogShell
          eyebrow="ADVERTENCIA DE REGISTRO"
          title="¿INICIAR NUEVA CAMPAÑA?"
          accentColor="#fbbf24"
          onBackdropClick={() => setShowResetConfirmModal(false)}
        >
          <div className="w-full bg-slate-950/90 border border-amber-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 leading-relaxed font-sans">
            Tienes una partida guardada. No existe autoguardado automático: al iniciar una nueva campaña,{' '}
            <strong className="text-amber-300">tu partida anterior se conservará intacta</strong> hasta que pulses expresamente{' '}
            <strong className="text-emerald-300">GUARDAR</strong> (desde el Campamento de Guerra o la barra superior de la Ciudad) y confirmes el guardado.
          </div>
          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setShowResetConfirmModal(false)}
              className="py-2.5 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white font-serif font-bold text-xs tracking-wider border border-slate-700 hover:border-slate-500 transition active:scale-95 cursor-pointer uppercase"
            >
              Volver
            </button>
            <button
              type="button"
              onClick={() => {
                setShowResetConfirmModal(false);
                gameAudio.playConfirmSelect();
                onConfirmReset();
              }}
              className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 text-white font-serif font-black text-xs tracking-wider transition transform active:scale-95 border border-cyan-300/75 shadow-[0_0_22px_rgba(37,99,235,0.5)] cursor-pointer uppercase"
            >
              Continuar
            </button>
          </div>
        </ConfirmDialogShell>
      )}

      {/* 2. MODAL DE CONFIRMACIÓN DE GUARDADO */}
      {showSaveConfirmModal && (
        <ConfirmDialogShell
          eyebrow="GRABADO EN PIEDRA"
          title="¿GUARDAR PARTIDA?"
          accentColor="#34d399"
          onBackdropClick={() => setShowSaveConfirmModal(false)}
          background={
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-black">
              <CachedImage
                cacheKey="bg_save_stone"
                candidateUrls={stoneBgCandidates}
                alt="Fondo Piedra Grabada"
                loading="eager"
                className="w-full h-full object-cover filter brightness-65 contrast-115 scale-100 transition-all duration-700"
              />
              <div className="absolute inset-0 bg-radial-vignette from-transparent via-black/40 to-black/85" />
            </div>
          }
        >
          <div className="w-full bg-slate-950/90 border border-emerald-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 leading-relaxed font-sans">
            Se grabará en piedra tu avance actual, dados forjados, orbes y oro en este dispositivo.
          </div>
          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setShowSaveConfirmModal(false)}
              className="py-2.5 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white font-serif font-bold text-xs tracking-wider border border-slate-700 hover:border-slate-500 transition active:scale-95 cursor-pointer uppercase"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onExecuteSaveGame}
              className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-serif font-black text-xs tracking-wider transition transform active:scale-95 border border-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.5)] cursor-pointer uppercase"
            >
              Sí, Guardar
            </button>
          </div>
        </ConfirmDialogShell>
      )}

      {/* 4. MODAL DE CONFIRMACIÓN DE REGRESAR A LA PORTADA */}
      {showReturnTitleConfirmModal && (
        <ConfirmDialogShell
          eyebrow="ABANDONAR SESIÓN ACTIVA"
          title="¿VOLVER A LA PORTADA?"
          accentColor="#fbbf24"
          maxWidthClass="max-w-xs sm:max-w-sm"
          onBackdropClick={() => setShowReturnTitleConfirmModal(false)}
        >
          <div className="w-full bg-slate-950/90 border border-amber-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 leading-relaxed font-sans">
            Cualquier cambio o avance que <strong className="text-amber-300">no hayas guardado</strong> con el botón{' '}
            <strong className="text-emerald-300">GUARDAR</strong> se perderá al regresar al título principal.
          </div>
          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setShowReturnTitleConfirmModal(false)}
              className="py-2.5 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white font-serif font-bold text-xs tracking-wider border border-slate-700 hover:border-slate-500 transition active:scale-95 cursor-pointer uppercase"
            >
              Permanecer
            </button>
            <button
              type="button"
              onClick={onConfirmReturnToTitle}
              className="py-2.5 px-3 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white font-serif font-black text-xs tracking-wider transition transform active:scale-95 border border-rose-300/75 shadow-[0_0_20px_rgba(244,63,94,0.45)] cursor-pointer uppercase"
            >
              Sí, Salir
            </button>
          </div>
        </ConfirmDialogShell>
      )}

      {/* 5. MODAL DE SALIR DEL JUEGO / CERRAR APP */}
      {showExitConfirmModal && (
        <ConfirmDialogShell
          zIndexClass="z-[170]"
          eyebrow="CIERRE DE APLICACIÓN"
          title="SALIR DEL JUEGO"
          accentColor="#fb7185"
          onBackdropClick={() => setShowExitConfirmModal(false)}
        >
          <div className="w-full bg-slate-950/90 border border-rose-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 leading-relaxed font-sans">
            En dispositivos móviles o APK, la aplicación se cerrará por completo. En navegador web o iframe puedes cerrar esta pestaña o volver al menú.
          </div>
          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setShowExitConfirmModal(false)}
              className="py-2.5 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white font-serif font-bold text-xs tracking-wider border border-slate-700 hover:border-slate-500 transition active:scale-95 cursor-pointer uppercase"
            >
              Volver
            </button>
            <button
              type="button"
              onClick={onConfirmExitGame}
              className="py-2.5 px-3 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white font-serif font-black text-xs tracking-wider transition transform active:scale-95 border border-rose-300/75 shadow-[0_0_20px_rgba(244,63,94,0.45)] cursor-pointer uppercase"
            >
              Cerrar App
            </button>
          </div>
        </ConfirmDialogShell>
      )}
    </>
  );
};

export default ConfirmationModals;
