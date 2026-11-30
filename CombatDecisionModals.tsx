import React, { useEffect, useRef } from 'react';
import { isAndroidDevice } from './utils';
import { BankedCrestItem, RolledDieResult } from './types';

export interface CombatSpellItem {
  id: string;
  name: string;
  category: 'Básico' | 'Avanzado';
  cost: number;
  desc: string;
  icon: string;
  color: string;
  price?: number;
}

export interface BankedCrestModalData {
  level: number;
  crests: BankedCrestItem[];
}

export interface LimitModalData {
  lvl: number;
  maestria: number;
  esAscendido: boolean;
  reason?: 'MAX_MINIONS' | 'NO_FREE_CELLS';
}

export interface DoubleModalData {
  lvl: number;
  level?: number;
  maestria?: number;
  crestDie?: RolledDieResult;
  faceValue?: number;
}

export interface LadderModalData {
  d1: number;
  d2: number;
  d3: number;
  sorted?: number[];
  count?: number;
}

export interface SpellConfirmModalData extends CombatSpellItem {}

export interface CombatDecisionModalsProps {
  // Modal para elegir qué ficha específica desplegar si hay varias del mismo nivel
  selectBankedCrestModal: BankedCrestModalData | null;
  onCloseBankedCrestModal: () => void;
  onExecuteSummonFromBank: (lvl: number, crest?: BankedCrestItem) => void;

  // Modal de advertencia de Límite de Criaturas (máx 6 tropas no maestras)
  modalLimiteCriaturas: LimitModalData | null;
  onCloseModalLimiteCriaturas: () => void;
  onBankCrestFromLimit: (lvl: number) => void;
  onConvertCrestToMana: () => void;

  // Modal de Confirmación de Rendición
  showRetireConfirm: boolean;
  onCloseRetireConfirm: () => void;
  onExecuteRetire: () => void;

  // Modal de Elección Táctica para Pareja / Doble
  modalEleccionDoble: DoubleModalData | null;
  onCloseModalEleccionDoble: () => void;
  onSummonDouble: () => void;
  onBankDouble: () => void;
  maxMinionsReached: boolean;
  noFreeInvocationCells?: boolean;

  // Modal de Elección Táctica para Escalera Consecutiva
  modalEscalera: LadderModalData | null;
  onCloseModalEscalera: () => void;
  onChooseLadderBuff: (choice: 'HP' | 'MANA' | 'ATK') => void;

  // Modal de Confirmación de Hechizo Seleccionado
  spellToConfirm: SpellConfirmModalData | null;
  onCloseSpellToConfirm: () => void;
  onConfirmCastSpell: (spell: CombatSpellItem) => void;
  playerMana: number;
}

function CombatDecisionDialogShell({
  eyebrow,
  title,
  accentColor = '#fbbf24',
  maxWidthClass = 'max-w-sm',
  onBackdropClick,
  children,
}: {
  eyebrow: string;
  title: string;
  accentColor?: string;
  maxWidthClass?: string;
  onBackdropClick?: () => void;
  children: React.ReactNode;
}) {
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  return (
    <div
      className={`fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 animate-fadeIn ${
        isAndroid ? 'bg-[#020617]/90' : `bg-[#020617]/78 ${blurMd}`
      }`}
      onClick={onBackdropClick}
    >
      <div
        className={`w-full ${maxWidthClass} bg-[#040b1a]/95 border rounded-2xl p-4 sm:p-5 shadow-2xl text-center flex flex-col items-center pointer-events-auto relative overflow-hidden max-h-[90dvh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${blurMd}`}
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

        <div className="relative z-10 w-full flex flex-col items-center border-b border-cyan-500/20 pb-2.5 mb-3">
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

export const CombatDecisionModals: React.FC<CombatDecisionModalsProps> = React.memo(({
  selectBankedCrestModal,
  onCloseBankedCrestModal,
  onExecuteSummonFromBank,
  modalLimiteCriaturas,
  onCloseModalLimiteCriaturas,
  onBankCrestFromLimit,
  onConvertCrestToMana,
  showRetireConfirm,
  onCloseRetireConfirm,
  onExecuteRetire,
  modalEleccionDoble,
  onCloseModalEleccionDoble,
  onSummonDouble,
  onBankDouble,
  maxMinionsReached,
  noFreeInvocationCells = false,
  modalEscalera,
  onCloseModalEscalera,
  onChooseLadderBuff,
  spellToConfirm,
  onCloseSpellToConfirm,
  onConfirmCastSpell,
  playerMana,
}) => {
  const modalActionsRef = useRef({
    selectBankedCrestModal,
    onCloseBankedCrestModal,
    onExecuteSummonFromBank,
    modalLimiteCriaturas,
    onBankCrestFromLimit,
    onConvertCrestToMana,
    showRetireConfirm,
    onExecuteRetire,
    modalEleccionDoble,
    onSummonDouble,
    onBankDouble,
    maxMinionsReached,
    noFreeInvocationCells,
    modalEscalera,
    onChooseLadderBuff,
    spellToConfirm,
    onConfirmCastSpell,
    playerMana,
  });
  modalActionsRef.current = {
    selectBankedCrestModal,
    onCloseBankedCrestModal,
    onExecuteSummonFromBank,
    modalLimiteCriaturas,
    onBankCrestFromLimit,
    onConvertCrestToMana,
    showRetireConfirm,
    onExecuteRetire,
    modalEleccionDoble,
    onSummonDouble,
    onBankDouble,
    maxMinionsReached,
    noFreeInvocationCells,
    modalEscalera,
    onChooseLadderBuff,
    spellToConfirm,
    onConfirmCastSpell,
    playerMana,
  };

  const hasAnyModal = Boolean(
    selectBankedCrestModal ||
      modalLimiteCriaturas ||
      showRetireConfirm ||
      modalEleccionDoble ||
      modalEscalera ||
      spellToConfirm
  );

  useEffect(() => {
    if (!hasAnyModal) return;

    const handleModalKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const m = modalActionsRef.current;

      if (m.showRetireConfirm) {
        if (e.key === 'Enter') {
          e.preventDefault();
          m.onExecuteRetire();
        }
        return;
      }

      if (m.spellToConfirm) {
        if (e.key === 'Enter' && m.playerMana >= m.spellToConfirm.cost) {
          e.preventDefault();
          m.onConfirmCastSpell(m.spellToConfirm);
        }
        return;
      }

      if (m.modalEleccionDoble) {
        const summonBlocked = m.maxMinionsReached || m.noFreeInvocationCells;
        if ((e.key === '1' || e.key === 'Enter') && !summonBlocked) {
          e.preventDefault();
          m.onSummonDouble();
        } else if (e.key === '2' || (e.key === 'Enter' && summonBlocked)) {
          e.preventDefault();
          m.onBankDouble();
        }
        return;
      }

      if (m.modalEscalera) {
        if (e.key === '1') {
          e.preventDefault();
          m.onChooseLadderBuff('HP');
        } else if (e.key === '2') {
          e.preventDefault();
          m.onChooseLadderBuff('MANA');
        } else if (e.key === '3') {
          e.preventDefault();
          m.onChooseLadderBuff('ATK');
        }
        return;
      }

      if (m.modalLimiteCriaturas) {
        const isAscendedTitan = Boolean(
          m.modalLimiteCriaturas.esAscendido || m.modalLimiteCriaturas.lvl >= 7
        );
        if (e.key === '1' || e.key === 'Enter') {
          e.preventDefault();
          m.onBankCrestFromLimit(m.modalLimiteCriaturas.lvl);
        } else if (e.key === '2' && !isAscendedTitan) {
          e.preventDefault();
          m.onConvertCrestToMana();
        }
        return;
      }

      if (m.selectBankedCrestModal && /^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        const crest = m.selectBankedCrestModal.crests[idx];
        if (crest) {
          e.preventDefault();
          m.onExecuteSummonFromBank(m.selectBankedCrestModal.level, crest);
          m.onCloseBankedCrestModal();
        }
      }
    };

    window.addEventListener('keydown', handleModalKeyDown);
    return () => window.removeEventListener('keydown', handleModalKeyDown);
  }, [hasAnyModal]);

  return (
    <>
      {/* 1. MODAL SELECTOR DE FICHA GUARDADA EN RESERVA */}
      {selectBankedCrestModal && (
        <CombatDecisionDialogShell
          eyebrow={`RESERVA TÁCTICA • NIVEL ${selectBankedCrestModal.level}`}
          title={`FICHAS GUARDADAS (LV.${selectBankedCrestModal.level})`}
          accentColor="#fbbf24"
          maxWidthClass="max-w-md"
          onBackdropClick={onCloseBankedCrestModal}
        >
          <p className="text-xs text-slate-300 mb-3 font-sans leading-relaxed">
            Tienes <strong className="text-amber-300">{selectBankedCrestModal.crests.length} fichas</strong> de Nivel {selectBankedCrestModal.level} en reserva. Elige cuál deseas desplegar en el tablero:
          </p>

          <div className="flex flex-col gap-2 w-full mb-4 max-h-56 overflow-y-auto pr-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {selectBankedCrestModal.crests.map((crest, idx) => {
              const orbs = crest.orbs || [];
              const bonusHp = orbs.reduce((acc, o) => acc + (o.bonusHp || 0), 0);
              const bonusAtk = orbs.reduce((acc, o) => acc + (o.bonusAtk || 0), 0);
              const catHp = crest.catalystHp || 0;
              const catAtk = crest.catalystAtk || 0;
              const totalBonusHp = bonusHp + catHp;
              const totalBonusAtk = bonusAtk + catAtk;

              return (
                <button
                  key={crest.id || idx}
                  type="button"
                  onClick={() => {
                    onExecuteSummonFromBank(selectBankedCrestModal.level, crest);
                    onCloseBankedCrestModal();
                  }}
                  className="p-3 rounded-2xl bg-slate-950/90 border border-amber-500/45 hover:border-amber-300 hover:bg-slate-900 flex items-center justify-between text-left transition transform active:scale-95 group shadow-md cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-serif font-black text-xs text-slate-100 group-hover:text-amber-300 truncate">
                        {crest.name || `Criatura Lv.${crest.level}`} [{crest.rangoNombre || 'Iniciado'}]
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/40 shrink-0">
                        #{idx + 1}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-emerald-400 mt-0.5">
                      {totalBonusHp > 0 || totalBonusAtk > 0
                        ? `+${totalBonusHp} HP / +${totalBonusAtk} ATK${catHp > 0 || catAtk > 0 ? ' (Orbes + Catalizador)' : ' por Orbes'}`
                        : 'Stats Base'}
                    </div>
                    {orbs.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {orbs.map((orb, oIdx) => (
                          <span
                            key={oIdx}
                            className="text-[8.5px] px-1.5 py-0.5 rounded-md bg-purple-950/70 text-purple-300 border border-purple-500/40"
                          >
                            {orb.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/50 font-serif font-black text-[11px] group-hover:bg-amber-400 group-hover:text-black transition shrink-0">
                    Invocar
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onCloseBankedCrestModal}
            className="w-full py-2.5 px-5 rounded-2xl bg-black/85 hover:bg-slate-900 text-slate-300 hover:text-white font-serif font-bold text-xs tracking-wider border border-slate-700 hover:border-slate-500 transition active:scale-95 cursor-pointer"
          >
            Cancelar
          </button>
        </CombatDecisionDialogShell>
      )}

      {/* 2. MODAL DE ADVERTENCIA DE LÍMITE DE CRIATURAS EN CAMPO O SIN CASILLAS LIBRES */}
      {modalLimiteCriaturas && (() => {
        const isAscendedTitan = Boolean(modalLimiteCriaturas.esAscendido || modalLimiteCriaturas.lvl >= 7);
        const isNoFreeCells = modalLimiteCriaturas.reason === 'NO_FREE_CELLS';

        return (
          <CombatDecisionDialogShell
            eyebrow={isAscendedTitan ? 'CANALIZACIÓN DE TITÁN' : 'DESPLIEGUE BLOQUEADO'}
            title={isNoFreeCells ? 'SIN CASILLAS LIBRES' : 'LÍMITE DE TROPAS (6/6)'}
            accentColor={isAscendedTitan ? '#c084fc' : '#fbbf24'}
            maxWidthClass="max-w-sm"
          >
            <div className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl p-3 mb-3.5 text-xs text-slate-200 font-sans leading-relaxed">
              {isNoFreeCells ? (
                isAscendedTitan ? (
                  <>
                    Todas las casillas adyacentes a tu Soberano están ocupadas o bloqueadas. Los <strong className="text-purple-300">Titanes Ascendidos</strong> no pueden guardarse en reserva, pero puedes canalizar su poder en maná cósmico.
                  </>
                ) : (
                  <>
                    Todas las casillas adyacentes a tu Soberano están ocupadas o bloqueadas. ¿Deseas guardar la ficha en tu reserva o convertirla en maná?
                  </>
                )
              ) : isAscendedTitan ? (
                <>
                  Ya tienes el máximo de <strong className="text-amber-300">6 criaturas invocadas</strong> en combate. Los <strong className="text-purple-300">Titanes Ascendidos</strong> no pueden guardarse en reserva, pero puedes canalizar su poder en maná cósmico.
                </>
              ) : (
                <>
                  Ya tienes el máximo de <strong className="text-amber-300">6 criaturas invocadas</strong> en combate. ¿Deseas guardar la ficha en tu reserva o convertirla en maná?
                </>
              )}
            </div>

            {isAscendedTitan ? (
              <button
                type="button"
                onClick={() => onBankCrestFromLimit(modalLimiteCriaturas.lvl)}
                className="w-full p-3 rounded-2xl bg-slate-950/90 border border-purple-500/60 hover:border-purple-300 hover:bg-slate-900 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer"
              >
                <div className="min-w-0 pr-2">
                  <span className="font-serif font-black text-xs text-purple-300 group-hover:text-purple-200 block">
                    Canalizar Energía del Titán
                  </span>
                  <span className="text-[10.5px] text-slate-300 font-sans block mt-0.5">
                    No acumulable en reserva
                  </span>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-purple-500/20 text-purple-200 border border-purple-400/50 text-[11px] font-serif font-black group-hover:bg-purple-400 group-hover:text-black transition shrink-0">
                  +3 Maná
                </span>
              </button>
            ) : (
              <div className="flex flex-col gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => onBankCrestFromLimit(modalLimiteCriaturas.lvl)}
                  className="p-3 rounded-2xl bg-slate-950/90 border border-amber-500/55 hover:border-amber-300 hover:bg-slate-900 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-serif font-black text-xs text-amber-300 group-hover:text-amber-200 block">
                      1. Guardar Ficha en Reserva
                    </span>
                    <span className="text-[10.5px] text-slate-300 font-sans block mt-0.5">
                      Disponible para invocar en otro turno
                    </span>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/50 text-[11px] font-serif font-black group-hover:bg-amber-400 group-hover:text-black transition shrink-0">
                    +3 Maná
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onConvertCrestToMana}
                  className="p-3 rounded-2xl bg-slate-950/90 border border-purple-500/55 hover:border-purple-300 hover:bg-slate-900 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-serif font-black text-xs text-purple-300 group-hover:text-purple-200 block">
                      2. Convertir en Maná Cósmico
                    </span>
                    <span className="text-[10.5px] text-slate-300 font-sans block mt-0.5">
                      Recarga inmediata para conjuros
                    </span>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-400/50 text-[11px] font-serif font-black group-hover:bg-purple-400 group-hover:text-black transition shrink-0">
                    +3 Maná
                  </span>
                </button>
              </div>
            )}
          </CombatDecisionDialogShell>
        );
      })()}

      {/* 3. MODAL DE CONFIRMACIÓN DE RENDICIÓN */}
      {showRetireConfirm && (
        <CombatDecisionDialogShell
          eyebrow="RETIRADA TÁCTICA"
          title="¿RENDIRSE EN COMBATE?"
          accentColor="#fb7185"
          maxWidthClass="max-w-sm"
          onBackdropClick={onCloseRetireConfirm}
        >
          <div className="w-full bg-slate-950/90 border border-rose-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 font-sans leading-relaxed">
            Al abandonar esta batalla se declarará la victoria del rival y regresarás al campamento.
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={onCloseRetireConfirm}
              className="py-2.5 px-4 rounded-2xl bg-black/85 hover:bg-slate-900 text-slate-300 hover:text-white font-serif font-bold text-xs tracking-wider border border-slate-700 hover:border-slate-500 transition active:scale-95 cursor-pointer"
            >
              Seguir Luchando
            </button>
            <button
              type="button"
              onClick={onExecuteRetire}
              className="py-2.5 px-4 rounded-2xl bg-black/90 hover:bg-rose-950/60 text-rose-300 font-serif font-black text-xs tracking-wider border border-rose-500 transition transform active:scale-95 cursor-pointer"
              style={{
                boxShadow: '0 0 20px rgba(244, 63, 94, 0.35), inset 0 0 10px rgba(244, 63, 94, 0.2)',
              }}
            >
              Sí, Rendirse
            </button>
          </div>
        </CombatDecisionDialogShell>
      )}

      {/* 4. MODAL DE ELECCIÓN TÁCTICA PARA PAREJA / DOBLE */}
      {modalEleccionDoble && (() => {
        const doubleLevel = modalEleccionDoble.lvl ?? modalEleccionDoble.level ?? 1;
        const doubleMaestria = modalEleccionDoble.maestria;
        const summonBlocked = maxMinionsReached || noFreeInvocationCells;

        return (
          <CombatDecisionDialogShell
            eyebrow={`RECOMPENSA RÚNICA • NIVEL ${doubleLevel}`}
            title="¡PAREJA DE DADOS OBTENIDA!"
            accentColor="#fbbf24"
            maxWidthClass="max-w-sm"
          >
            <div className="w-full bg-slate-950/90 border border-amber-500/30 rounded-2xl p-3 mb-3.5 text-xs text-slate-200 font-sans leading-relaxed">
              Has sacado una pareja de <strong className="text-amber-300">Nivel {doubleLevel}</strong>
              {doubleMaestria ? ` (Maestría del 3er Dado: ${doubleMaestria})` : ''}. ¿Qué deseas hacer con esta invocación?
            </div>

            <div className="flex flex-col gap-2.5 w-full">
              <button
                type="button"
                disabled={summonBlocked}
                onClick={onSummonDouble}
                className={`p-3 rounded-2xl border flex items-center justify-between text-left transition transform group shadow-lg ${
                  !summonBlocked
                    ? 'bg-slate-950/90 border-emerald-500/55 hover:border-emerald-300 hover:bg-slate-900 active:scale-95 cursor-pointer'
                    : 'bg-black/60 border-slate-800 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <span
                    className={`font-serif font-black text-xs block ${
                      !summonBlocked ? 'text-emerald-300 group-hover:text-emerald-200' : 'text-slate-400'
                    }`}
                  >
                    1. Invocar en Tablero
                  </span>
                  <span className="text-[10.5px] text-slate-300 font-sans block mt-0.5">
                    {maxMinionsReached
                      ? 'Límite de tropas alcanzado (6/6)'
                      : noFreeInvocationCells
                      ? 'Sin casillas libres junto al Rey'
                      : `Desplegar Criatura Nivel ${doubleLevel}`}
                  </span>
                </div>
                <span
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-serif font-black transition shrink-0 ${
                    !summonBlocked
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50 group-hover:bg-emerald-400 group-hover:text-black'
                      : 'bg-slate-900 text-slate-500 border-slate-700'
                  }`}
                >
                  Invocar
                </span>
              </button>

              <button
                type="button"
                onClick={onBankDouble}
                className="p-3 rounded-2xl bg-slate-950/90 border border-amber-500/55 hover:border-amber-300 hover:bg-slate-900 flex items-center justify-between text-left transition transform active:scale-95 group shadow-lg cursor-pointer"
              >
                <div className="min-w-0 pr-2">
                  <span className="font-serif font-black text-xs text-amber-300 group-hover:text-amber-200 block">
                    2. Guardar Ficha en Reserva
                  </span>
                  <span className="text-[10.5px] text-slate-300 font-sans block mt-0.5">
                    Acumula para desplegar en otro turno
                  </span>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/50 text-[11px] font-serif font-black group-hover:bg-amber-400 group-hover:text-black transition shrink-0">
                  +3 Maná
                </span>
              </button>
            </div>
          </CombatDecisionDialogShell>
        );
      })()}

      {/* 5. MODAL DE ELECCIÓN TÁCTICA PARA ESCALERA CONSECUTIVA */}
      {modalEscalera && (() => {
        const sortedDice = modalEscalera.sorted ?? [modalEscalera.d1, modalEscalera.d2, modalEscalera.d3];
        const displaySequence = `${sortedDice[0] ?? 1}-${sortedDice[1] ?? 2}-${sortedDice[2] ?? 3}`;

        return (
          <CombatDecisionDialogShell
            eyebrow={`SECUENCIA ${displaySequence} • BONIFICACIÓN`}
            title="¡ESCALERA TÁCTICA OBTENIDA!"
            accentColor="#fbbf24"
            maxWidthClass="max-w-sm"
          >
            <p className="text-xs text-slate-300 mb-3.5 font-sans leading-relaxed">
              Tirada consecutiva (<strong className="text-amber-300 font-mono">{displaySequence}</strong>). Selecciona tu bonificación rúnica inmediata:
            </p>

            <div className="grid grid-cols-3 gap-2 w-full">
              <button
                type="button"
                onClick={() => onChooseLadderBuff('HP')}
                className="py-3 px-2 rounded-2xl bg-slate-950/90 border border-emerald-500/55 hover:border-emerald-300 hover:bg-slate-900 flex flex-col items-center justify-center shadow-lg transition transform active:scale-95 group cursor-pointer"
              >
                <span className="text-lg mb-0.5">💧</span>
                <span className="text-xs font-black font-serif text-emerald-300 group-hover:text-emerald-200">+3 HP</span>
                <span className="text-[9.5px] text-slate-400 mt-0.5 font-sans">&amp; Escudo</span>
              </button>

              <button
                type="button"
                onClick={() => onChooseLadderBuff('MANA')}
                className="py-3 px-2 rounded-2xl bg-slate-950/90 border border-cyan-500/55 hover:border-cyan-300 hover:bg-slate-900 flex flex-col items-center justify-center shadow-lg transition transform active:scale-95 group cursor-pointer"
              >
                <span className="text-lg mb-0.5">⚡</span>
                <span className="text-xs font-black font-serif text-cyan-300 group-hover:text-cyan-200">+2 MANÁ</span>
                <span className="text-[9.5px] text-slate-400 mt-0.5 font-sans">Inmediato</span>
              </button>

              <button
                type="button"
                onClick={() => onChooseLadderBuff('ATK')}
                className="py-3 px-2 rounded-2xl bg-slate-950/90 border border-rose-500/55 hover:border-rose-300 hover:bg-slate-900 flex flex-col items-center justify-center shadow-lg transition transform active:scale-95 group cursor-pointer"
              >
                <span className="text-lg mb-0.5">⚔️</span>
                <span className="text-xs font-black font-serif text-rose-300 group-hover:text-rose-200">+1 ATK</span>
                <span className="text-[9.5px] text-slate-400 mt-0.5 font-sans">Global</span>
              </button>
            </div>
          </CombatDecisionDialogShell>
        );
      })()}

      {/* 6. MODAL DE CONFIRMACIÓN DE HECHIZO SELECCIONADO */}
      {spellToConfirm && (() => {
        const hasMana = playerMana >= spellToConfirm.cost;
        const accent = spellToConfirm.color || '#c084fc';

        return (
          <CombatDecisionDialogShell
            eyebrow={`CONJURO DEL GRIMORIO • ${spellToConfirm.category.toUpperCase()}`}
            title={spellToConfirm.name.toUpperCase()}
            accentColor={accent}
            maxWidthClass="max-w-sm"
            onBackdropClick={onCloseSpellToConfirm}
          >
            <div className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl p-3 mb-3 flex items-center gap-3 text-left">
              <div
                className="w-12 h-12 rounded-xl border flex items-center justify-center text-2xl shrink-0"
                style={{ backgroundColor: `${accent}18`, borderColor: `${accent}70` }}
              >
                {spellToConfirm.icon}
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-mono font-bold block" style={{ color: hasMana ? '#fbbf24' : '#fb7185' }}>
                  Coste: {spellToConfirm.cost} Maná {!hasMana && '(Insuficiente)'}
                </span>
                <p className="text-xs text-slate-300 font-sans leading-snug mt-0.5">
                  {spellToConfirm.desc}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 w-full">
              <button
                type="button"
                onClick={onCloseSpellToConfirm}
                className="py-2.5 px-4 rounded-2xl bg-black/85 hover:bg-slate-900 text-slate-300 hover:text-white font-serif font-bold text-xs tracking-wider border border-slate-700 hover:border-slate-500 transition active:scale-95 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!hasMana}
                onClick={() => onConfirmCastSpell(spellToConfirm)}
                className={`py-2.5 px-4 rounded-2xl font-serif font-black text-xs tracking-wider transition transform border ${
                  hasMana
                    ? 'bg-black/90 hover:bg-slate-900 active:scale-95 cursor-pointer'
                    : 'bg-black/60 border-slate-800 text-slate-500 cursor-not-allowed opacity-50'
                }`}
                style={
                  hasMana
                    ? {
                        borderColor: accent,
                        color: accent,
                        boxShadow: `0 0 20px ${accent}38, inset 0 0 10px ${accent}20`,
                      }
                    : undefined
                }
              >
                Lanzar Hechizo
              </button>
            </div>
          </CombatDecisionDialogShell>
        );
      })()}
    </>
  );
});

CombatDecisionModals.displayName = 'CombatDecisionModals';
