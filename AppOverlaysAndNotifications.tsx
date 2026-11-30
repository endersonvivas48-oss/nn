import React from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import { CATALOG_ASCENDED_TITANS } from './gameCatalogData';
import { useBattleToast } from './BattleFeedbackContext';

export function PortraitOrientationOverlay({
  onContinueCompact,
}: {
  onContinueCompact?: () => void;
}) {
  return (
    <div
      onClick={async () => {
        try {
          const screenAny = window.screen as any;
          if (screenAny?.orientation?.lock) {
            await screenAny.orientation.lock('landscape');
          }
        } catch (e) {
          // Ignore
        }
      }}
      className={`fixed inset-0 z-[200] bg-black/95 flex flex-col items-center justify-center p-6 text-center select-none ${
        isAndroidDevice() ? '' : 'backdrop-blur-md'
      }`}
    >
      <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-4xl mb-4 shadow-[0_0_40px_rgba(245,158,11,0.6)] animate-pulse">
        🔄
      </div>
      <h2 className="text-xl sm:text-2xl font-black font-serif tracking-widest text-amber-300 mb-2">
        GIRA TU DISPOSITIVO
      </h2>
      <p className="text-xs sm:text-sm text-slate-300 max-w-xs font-sans leading-relaxed mb-6">
        Para disfrutar de la mejor experiencia táctica en el tablero 3D y los dados, te{' '}
        <strong>recomendamos colocar tu dispositivo en posición horizontal</strong>.
      </p>
      <div className="px-5 py-2.5 rounded-full bg-black/90 border border-amber-500/60 text-xs font-serif font-bold text-amber-300 shadow mb-4">
        📱 Modo Horizontal (Landscape) Recomendado
      </div>
      {onContinueCompact && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            gameAudio.playCrispClick();
            onContinueCompact();
          }}
          className="px-5 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 text-xs sm:text-sm font-serif font-black tracking-wide shadow-lg transition cursor-pointer"
        >
          Continuar en modo compacto / vertical
        </button>
      )}
    </div>
  );
}

export function SplashScreenOverlay({ onContinue }: { onContinue: () => void }) {
  const isAndroid = isAndroidDevice();
  const blurSm = isAndroid ? '' : 'backdrop-blur-sm';
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  return (
    <div
      onClick={() => {
        gameAudio.playConfirmSelect();
        onContinue();
      }}
      className="relative w-full h-full bg-[#020617] overflow-hidden flex items-center justify-center cursor-pointer select-none z-30 animate-fadeIn"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 48%, #0d2b4e 0%, #051124 52%, #020617 100%)',
      }}
    >
      {/* Paneles prismáticos diagonales de fondo */}
      <div className="absolute inset-0 opacity-35 pointer-events-none transform -rotate-12 scale-125 flex gap-4 justify-center">
        <div
          className={`w-40 sm:w-48 h-full bg-gradient-to-b from-cyan-400/20 via-blue-500/10 to-transparent border-r border-cyan-300/30 ${blurSm}`}
        />
        <div
          className={`w-56 sm:w-64 h-full bg-gradient-to-b from-amber-300/15 via-cyan-500/15 to-transparent border-r border-amber-300/30 ${blurMd}`}
        />
        <div
          className={`w-28 sm:w-32 h-full bg-gradient-to-b from-cyan-200/20 via-indigo-600/15 to-transparent border-r border-cyan-400/25 ${blurSm}`}
        />
      </div>

      {/* Halo hexagonal sutil central */}
      <div
        className="absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full pointer-events-none opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.35) 0%, rgba(245,158,11,0.12) 45%, transparent 72%)',
        }}
      />

      {/* Franja superior: indicación de acceso */}
      <div className="absolute top-6 left-6 sm:top-10 sm:left-12 text-cyan-200 font-mono tracking-widest text-xs sm:text-base md:text-lg animate-pulse">
        <span className="text-amber-400 font-bold">▸</span> PRESIONA CUALQUIER BOTÓN O TOCA
      </div>

      {/* Contenido central: Logotipo estilizado */}
      <div className="relative z-10 text-center flex flex-col items-center px-4 sm:px-6 max-w-full">
        <div className="relative inline-block max-w-full">
          <h1
            aria-hidden="true"
            className="text-3xl sm:text-5xl md:text-7xl lg:text-8xl font-serif font-black tracking-tighter text-cyan-400 opacity-35 blur-sm absolute -top-1 -left-1 select-none leading-none"
          >
            DUNGEON DICE BATTLE
          </h1>
          <h1 className="text-3xl sm:text-5xl md:text-7xl lg:text-8xl font-serif font-black tracking-tighter text-white drop-shadow-[0_0_20px_rgba(56,189,248,0.65)] leading-none">
            DUNGEON DICE BATTLE
          </h1>
        </div>
        <div className="mt-3 tracking-[0.28em] sm:tracking-[0.42em] text-amber-300 text-xs sm:text-sm md:text-base uppercase font-serif font-semibold border-t border-b border-cyan-400/40 py-1.5 px-6 sm:px-10 bg-slate-950/35">
          EL LEGADO
        </div>
        <p className="mt-4 text-[11px] sm:text-xs font-sans tracking-wider text-cyan-200/75 uppercase">
          Toca o pulsa cualquier tecla para entrar
        </p>
      </div>

      {/* Pie inferior */}
      <div className="absolute bottom-5 right-6 sm:bottom-6 sm:right-8 text-cyan-300/60 font-mono text-[10px] sm:text-xs tracking-wider">
        © 2026 DUNGEON DICE TEAM
      </div>
    </div>
  );
}

export function AscendedCutsceneOverlay({
  cutscene,
  onClose,
}: {
  cutscene: {
    titan: (typeof CATALOG_ASCENDED_TITANS)[0];
    ownerName: string;
    isPlayer: boolean;
  };
  onClose: () => void;
}) {
  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 z-[95] bg-black/80 flex items-center justify-center p-4 animate-fadeIn cursor-pointer ${
        isAndroidDevice() ? '' : 'backdrop-blur-md'
      }`}
    >
      <div
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="max-w-sm w-full bg-slate-950/95 border-2 rounded-3xl p-5 shadow-2xl text-center flex flex-col items-center gap-2"
        style={{
          borderColor: cutscene.titan.color,
          boxShadow: `0 0 45px ${cutscene.titan.color}66`,
        }}
      >
        <span
          className="text-[10px] font-mono font-bold uppercase tracking-widest px-3 py-0.5 rounded-full border"
          style={{
            color: cutscene.titan.color,
            borderColor: `${cutscene.titan.color}66`,
            backgroundColor: `${cutscene.titan.color}1a`,
          }}
        >
          {cutscene.isPlayer ? '¡TRIPLE SAGRADO DEL SOBERANO!' : '¡TRIPLE SAGRADO RIVAL!'}
        </span>
        <h3
          className="text-lg sm:text-xl font-black font-serif tracking-wider uppercase"
          style={{ color: cutscene.titan.color }}
        >
          {cutscene.titan.name}
        </h3>
        <p className="text-xs text-slate-300 font-sans">
          Invocado por <strong>{cutscene.ownerName}</strong> ({cutscene.titan.roll}) •{' '}
          {cutscene.titan.hp} HP / {cutscene.titan.atk} ATK
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-1 px-5 py-1.5 rounded-full font-serif font-black text-xs text-black transition active:scale-95 cursor-pointer"
          style={{ backgroundColor: cutscene.titan.color }}
        >
          CONTINUAR
        </button>
      </div>
    </div>
  );
}

export function DevTestingPanel({
  onClose,
  onAddGold,
  onMaxMana,
  onDamageAiMaster,
  onInvokeTitan,
}: {
  onClose: () => void;
  onAddGold: () => void;
  onMaxMana: () => void;
  onDamageAiMaster: () => void;
  onInvokeTitan: () => void;
}) {
  return (
    <div className="fixed top-16 right-4 w-72 bg-slate-900/95 border border-cyan-500/40 rounded-xl p-3 shadow-2xl z-50 text-xs">
      <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-2 font-bold text-cyan-400">
        <span>MODO DESARROLLADOR</span>
        <button onClick={onClose} className="text-slate-400 hover:text-white">
          ✕
        </button>
      </div>
      <div className="space-y-2">
        <button
          onClick={onAddGold}
          className="w-full py-1 px-2 rounded bg-amber-600/80 hover:bg-amber-500 text-white font-bold"
        >
          +500 Oro
        </button>
        <button
          onClick={onMaxMana}
          className="w-full py-1 px-2 rounded bg-blue-600/80 hover:bg-blue-500 text-white font-bold"
        >
          Max Maná (10)
        </button>
        <button
          onClick={onDamageAiMaster}
          className="w-full py-1 px-2 rounded bg-rose-700 hover:bg-rose-600 text-white font-bold"
        >
          Dañar Maestra IA (-8 HP)
        </button>
        <button
          onClick={onInvokeTitan}
          className="w-full py-1 px-2 rounded bg-purple-700 hover:bg-purple-600 text-white font-bold"
        >
          Invocar Titán Ascendido
        </button>
      </div>
    </div>
  );
}

export function GlobalBattleToast({
  message,
}: {
  message: { text: string; color: string };
}) {
  return (
    <div className="fixed top-2.5 sm:top-3 left-1/2 -translate-x-1/2 pointer-events-none z-[210] w-auto max-w-[min(360px,calc(100vw-11rem))] sm:max-w-md animate-fadeIn">
      <div
        className={`px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl border bg-black/90 shadow-2xl ${
          isAndroidDevice() ? '' : 'backdrop-blur-md'
        } font-serif font-bold tracking-wide text-[11px] sm:text-xs text-left flex items-center gap-2`}
        style={{
          borderColor: `${message.color}90`,
          boxShadow: `0 0 24px ${message.color}38`,
        }}
      >
        <span className="text-sm sm:text-base shrink-0 animate-pulse">⚡</span>
        <div className="flex-1 min-w-0 leading-snug" style={{ color: message.color }}>
          {message.text}
        </div>
      </div>
    </div>
  );
}

export const GlobalBattleToastSlot = React.memo(function GlobalBattleToastSlot({
  visibleOutsideCombat,
}: {
  visibleOutsideCombat: boolean;
}) {
  const battleMessage = useBattleToast();
  if (!visibleOutsideCombat || !battleMessage) return null;
  return <GlobalBattleToast message={battleMessage} />;
});
