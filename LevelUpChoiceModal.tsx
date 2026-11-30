import React, { useState, useRef } from 'react';
import { gameAudio, isAndroidDevice } from './utils';

export interface LevelUpChoiceModalProps {
  isOpen: boolean;
  newLevel: number;
  pendingRemainingCount?: number;
  maxPlayerHp: number;
  masterAtkBonus: number;
  masterStartingManaBonus: number;
  masterShieldChargeLevel: number;
  onUpgradeHp: () => void;
  onUpgradeAtk: () => void;
  onUpgradeStartingMana: () => void;
  onUpgradeShield: () => void;
  onClose: () => void;
}

export const LevelUpChoiceModal: React.FC<LevelUpChoiceModalProps> = ({
  isOpen,
  newLevel,
  pendingRemainingCount = 0,
  maxPlayerHp,
  masterAtkBonus,
  masterStartingManaBonus,
  masterShieldChargeLevel,
  onUpgradeHp,
  onUpgradeAtk,
  onUpgradeStartingMana,
  onUpgradeShield,
}) => {
  const [levelUpTab, setLevelUpTab] = useState<'ATRIBUTOS' | 'HABILIDADES'>('ATRIBUTOS');
  const submittedLevelRef = useRef<number | null>(null);
  const lastSeenLevelRef = useRef<number | null>(null);

  if (!isOpen) {
    submittedLevelRef.current = null;
    lastSeenLevelRef.current = null;
    return null;
  }

  if (lastSeenLevelRef.current !== newLevel) {
    lastSeenLevelRef.current = newLevel;
    submittedLevelRef.current = null;
  }

  const handleSelectUpgrade = (upgradeFn: () => void) => {
    if (submittedLevelRef.current === newLevel) return;
    submittedLevelRef.current = newLevel;
    upgradeFn();
  };

  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  return (
    <div
      className={`fixed inset-0 z-[150] overflow-y-auto touch-auto p-3 sm:p-5 flex flex-col items-center justify-center animate-fadeIn [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
        isAndroid ? 'bg-[#020617]/92' : `bg-[#020617]/82 ${blurMd}`
      }`}
    >
      <div
        className={`m-auto max-w-lg w-full bg-[#040b1a]/95 border border-cyan-400/50 rounded-2xl p-4 sm:p-6 shadow-2xl text-center flex flex-col items-center max-h-[92dvh] overflow-y-auto touch-pan-y [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden relative ${blurMd}`}
        style={{
          boxShadow: '0 0 55px rgba(2, 6, 23, 0.95), 0 0 28px rgba(6, 182, 212, 0.24)',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-75 rounded-2xl"
          style={{
            background: 'radial-gradient(circle at 50% 0%, rgba(34, 211, 238, 0.16) 0%, transparent 62%)',
          }}
        />

        <div className="relative z-10 w-full flex flex-col items-center border-b border-cyan-500/20 pb-2.5 mb-3">
          <span className="text-[9.5px] font-mono uppercase tracking-[0.2em] text-cyan-400 font-bold">
            RANGO DEL SOBERANO AUMENTADO
          </span>
          <h2 className="text-lg sm:text-2xl font-black font-serif tracking-wider text-white mt-0.5 leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,1)]">
            ¡SUBIDA DE NIVEL: RANGO {newLevel}!
          </h2>
          {pendingRemainingCount > 0 && (
            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-400/45 mt-1.5">
              +{pendingRemainingCount} {pendingRemainingCount === 1 ? 'mejora adicional pendiente' : 'mejoras adicionales pendientes'}
            </span>
          )}
        </div>

        <p className="relative z-10 text-xs text-slate-300 font-sans mb-3.5">
          Elige qué característica permanente deseas potenciar en tu <strong className="text-emerald-200">Ficha Maestra (Rey Soberano)</strong>:
        </p>

        {/* Pestañas de Características: Atributos Físicos vs Habilidades Arcanas */}
        <div className="relative z-10 flex w-full items-center gap-2 mb-3.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setLevelUpTab('ATRIBUTOS');
            }}
            className={`flex-1 py-2 px-3 rounded-2xl font-serif font-black text-xs tracking-wider transition border cursor-pointer ${
              levelUpTab === 'ATRIBUTOS'
                ? 'bg-emerald-950/75 text-emerald-200 border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            ❤️ ATRIBUTOS FÍSICOS
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setLevelUpTab('HABILIDADES');
            }}
            className={`flex-1 py-2 px-3 rounded-2xl font-serif font-black text-xs tracking-wider transition border cursor-pointer ${
              levelUpTab === 'HABILIDADES'
                ? 'bg-cyan-950/75 text-cyan-200 border-cyan-400 shadow-[0_0_15px_rgba(56,189,248,0.4)]'
                : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            ⚡ HABILIDADES ARCANAS
          </button>
        </div>

        {/* Contenido según la pestaña seleccionada */}
        <div className="relative z-10 flex flex-col gap-2.5 w-full mb-3">
          {levelUpTab === 'ATRIBUTOS' && (
            <>
              <button
                type="button"
                onClick={() => handleSelectUpgrade(onUpgradeHp)}
                className="p-3.5 rounded-2xl bg-slate-950/90 border border-emerald-500/55 hover:border-emerald-300 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer hover:bg-slate-900"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">🛡️</span>
                    <span className="font-serif font-black text-xs sm:text-sm text-emerald-300 group-hover:text-emerald-200">
                      Constitución del Trono
                    </span>
                  </div>
                  <span className="text-[10.5px] sm:text-[11px] text-slate-300 block mt-0.5 font-sans">
                    Aumenta la salud máxima de tu Rey en <strong>+4 HP Máximo permanente</strong> (Actual: {maxPlayerHp} HP).
                  </span>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 text-[11px] font-serif font-black group-hover:bg-emerald-400 group-hover:text-black transition shrink-0">
                  +4 HP
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectUpgrade(onUpgradeAtk)}
                className="p-3.5 rounded-2xl bg-slate-950/90 border border-amber-500/55 hover:border-amber-300 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer hover:bg-slate-900"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">⚔️</span>
                    <span className="font-serif font-black text-xs sm:text-sm text-amber-300 group-hover:text-amber-200">
                      Filo del Soberano
                    </span>
                  </div>
                  <span className="text-[10.5px] sm:text-[11px] text-slate-300 block mt-0.5 font-sans">
                    Otorga <strong>+1 de Ataque (ATK) permanente</strong> al golpe cuerpo a cuerpo de tu Rey (Actual: {6 + masterAtkBonus} ATK).
                  </span>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/50 text-[11px] font-serif font-black group-hover:bg-amber-400 group-hover:text-black transition shrink-0">
                  +1 ATK
                </span>
              </button>
            </>
          )}

          {levelUpTab === 'HABILIDADES' && (
            <>
              <button
                type="button"
                onClick={() => handleSelectUpgrade(onUpgradeStartingMana)}
                className="p-3.5 rounded-2xl bg-slate-950/90 border border-cyan-500/55 hover:border-cyan-300 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer hover:bg-slate-900"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">🔮</span>
                    <span className="font-serif font-black text-xs sm:text-sm text-cyan-300 group-hover:text-cyan-200">
                      Reserva Arcana Inicial
                    </span>
                  </div>
                  <span className="text-[10.5px] sm:text-[11px] text-slate-300 block mt-0.5 font-sans">
                    Empiezas todos tus combates con <strong>+{masterStartingManaBonus + 1} de Maná de reserva</strong> disponible inmediatamente (Actual: +{masterStartingManaBonus} Maná).
                  </span>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 text-[11px] font-serif font-black group-hover:bg-cyan-400 group-hover:text-black transition shrink-0">
                  +1 Maná
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectUpgrade(onUpgradeShield)}
                className="p-3.5 rounded-2xl bg-slate-950/90 border border-purple-500/55 hover:border-purple-300 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer hover:bg-slate-900"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-base">✨</span>
                    <span className="font-serif font-black text-xs sm:text-sm text-purple-300 group-hover:text-purple-200">
                      Manto del Bastión
                    </span>
                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-purple-950/80 text-purple-200 border border-purple-400/40">
                      Nv.{masterShieldChargeLevel} ➔ Nv.{masterShieldChargeLevel + 1}
                    </span>
                  </div>
                  <span className="text-[10.5px] sm:text-[11px] text-slate-300 block mt-0.5 font-sans">
                    {masterShieldChargeLevel === 0 ? (
                      <>
                        Tu Ficha Maestra empieza cada combate protegida con <strong>1 carga de Escudo Arcano</strong> (anula el primer ataque o hechizo rival).
                      </>
                    ) : (
                      <>
                        Acumula <strong>+1 carga adicional de Escudo Arcano inicial</strong> (Actual: {masterShieldChargeLevel} → {masterShieldChargeLevel + 1} cargas; cada carga anula un ataque o hechizo rival).
                      </>
                    )}
                  </span>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-400/50 text-[11px] font-serif font-black group-hover:bg-purple-400 group-hover:text-black transition shrink-0">
                  +1 Carga
                </span>
              </button>
            </>
          )}
        </div>

        <div className="relative z-10 w-full bg-slate-950/85 border border-slate-800 rounded-2xl p-2.5 text-[10.5px] font-serif text-slate-400 text-center">
          Estado actual del Rey: ❤️ {maxPlayerHp} HP Máx • ⚔️ {6 + masterAtkBonus} ATK • ⚡ +{masterStartingManaBonus} Maná inicial{' '}
          {masterShieldChargeLevel > 0
            ? `• 🛡️ Escudo inicial: ${masterShieldChargeLevel} ${masterShieldChargeLevel === 1 ? 'carga' : 'cargas'}`
            : '• 🛡️ Sin escudo inicial'}
        </div>
      </div>
    </div>
  );
};

export default LevelUpChoiceModal;
