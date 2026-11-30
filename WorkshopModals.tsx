import React from 'react';
import { gameAudio } from './utils';
import { DieData, Orb } from './types';
import { getDieImageCandidateUrls, getDieImageCacheKey } from './diceImageMap';
import { CachedImage } from './CachedImage';

export const WorkshopFusionSelectorModal: React.FC<{
  fusionTargetRarity: 'RARO' | 'EPICO' | 'LEGENDARIO';
  playerDeck: DieData[];
  selectedFusionDieIds: string[];
  setSelectedFusionDieIds: React.Dispatch<React.SetStateAction<string[]>>;
  selectedDieId: string | null;
  setSelectedDieId: React.Dispatch<React.SetStateAction<string | null>>;
  fusionSubmittingRef: React.MutableRefObject<boolean>;
  blurMd: string;
  getPresetNumbersForDie: (dieId: string) => number[];
  toggleFusionDieSelection: (dieId: string) => void;
  closeFusionSelector: () => void;
  fuseDice: (diceIds: string[], targetRarity: 'RARO' | 'EPICO' | 'LEGENDARIO') => void;
}> = ({
  fusionTargetRarity,
  playerDeck,
  selectedFusionDieIds,
  setSelectedFusionDieIds,
  selectedDieId,
  setSelectedDieId,
  fusionSubmittingRef,
  blurMd,
  getPresetNumbersForDie,
  toggleFusionDieSelection,
  closeFusionSelector,
  fuseDice,
}) => {
  const sourceRarityName =
    fusionTargetRarity === 'RARO'
      ? 'Normal'
      : fusionTargetRarity === 'EPICO'
      ? 'Raro'
      : 'Épico';
  const targetLabel =
    fusionTargetRarity === 'RARO'
      ? 'Dado Raro (1 Ranura)'
      : fusionTargetRarity === 'EPICO'
      ? 'Dado Épico (2 Ranuras)'
      : 'Dado Legendario (3 Ranuras)';
  const accentHex =
    fusionTargetRarity === 'LEGENDARIO'
      ? '#f59e0b'
      : fusionTargetRarity === 'EPICO'
      ? '#c084fc'
      : '#38bdf8';

  const eligibleDice = playerDeck
    .filter((d) => !d.enMazo && (d.rarity?.name || 'Normal') === sourceRarityName)
    .sort((a, b) => {
      const aOrbs = a.attachedOrbs?.length || 0;
      const bOrbs = b.attachedOrbs?.length || 0;
      const aPresets = getPresetNumbersForDie(a.id).length;
      const bPresets = getPresetNumbersForDie(b.id).length;
      const aRisk =
        (aOrbs > 0 ? 4 : 0) +
        (aPresets > 0 ? 2 : 0) +
        ((a.bonusHp || 0) > 0 || (a.bonusAtk || 0) > 0 ? 1 : 0);
      const bRisk =
        (bOrbs > 0 ? 4 : 0) +
        (bPresets > 0 ? 2 : 0) +
        ((b.bonusHp || 0) > 0 || (b.bonusAtk || 0) > 0 ? 1 : 0);
      if (aRisk !== bRisk) return aRisk - bRisk;
      return a.name.localeCompare(b.name);
    });

  const eligibleIdSet = new Set(eligibleDice.map((d) => d.id));
  const validSelectedIds = selectedFusionDieIds.filter((id) => eligibleIdSet.has(id));
  const selectedDiceObjs = eligibleDice.filter((d) => validSelectedIds.includes(d.id));

  const selectedOrbs = selectedDiceObjs.flatMap((d) => d.attachedOrbs || []);
  const diceWithOrbsCount = selectedDiceObjs.filter(
    (d) => (d.attachedOrbs?.length || 0) > 0
  ).length;
  const affectedPresetSet = new Set<number>();
  const diceInPresetsCount = selectedDiceObjs.filter((d) => {
    const pNums = getPresetNumbersForDie(d.id);
    pNums.forEach((n) => affectedPresetSet.add(n));
    return pNums.length > 0;
  }).length;
  const affectedPresetsSorted = Array.from(affectedPresetSet).sort((a, b) => a - b);
  const hasCatalystDice = selectedDiceObjs.some(
    (d) => (d.bonusHp || 0) > 0 || (d.bonusAtk || 0) > 0
  );
  const canConfirmFusion = validSelectedIds.length === 3;

  const safeDiceOnly = eligibleDice.filter(
    (d) =>
      (d.attachedOrbs?.length || 0) === 0 &&
      getPresetNumbersForDie(d.id).length === 0 &&
      (d.bonusHp || 0) === 0 &&
      (d.bonusAtk || 0) === 0
  );

  return (
    <div
      className={`fixed inset-0 bg-black/90 z-[75] overflow-hidden p-2 sm:p-4 md:p-6 flex items-center justify-center ${blurMd} animate-fadeIn`}
      onClick={closeFusionSelector}
    >
      <div
        className={`w-full max-w-2xl bg-black/95 border-2 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-2xl text-slate-200 ${blurMd} max-h-[92dvh] flex flex-col pointer-events-auto relative z-10`}
        style={{
          borderColor: `${accentHex}99`,
          boxShadow: `0 0 45px ${accentHex}40`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5 mb-2.5 shrink-0">
          <div className="min-w-0">
            <span
              className="text-[10px] font-mono font-bold uppercase tracking-widest block"
              style={{ color: accentHex }}
            >
              SELECCIÓN DE SACRIFICIO PARA TRANSMUTACIÓN
            </span>
            <h3 className="text-sm sm:text-base font-black font-serif text-white truncate">
              Elige 3 Dados {sourceRarityName} {'->'} {targetLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              closeFusionSelector();
            }}
            className="px-3 py-1 rounded-full bg-black/80 hover:bg-rose-950 text-rose-300 font-serif font-bold text-[10px] sm:text-xs border border-rose-500/70 transition shrink-0 active:scale-95 cursor-pointer"
          >
            ✕ Cancelar
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-2.5 py-2 rounded-xl bg-slate-950/90 border border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                canConfirmFusion
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/60'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
              }`}
            >
              Seleccionados: {validSelectedIds.length} / 3
            </span>
            <span className="text-[10px] text-slate-400 font-sans hidden sm:inline">
              Toca los dados que deseas sacrificar en el caldero.
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {safeDiceOnly.length >= 3 && (
              <button
                type="button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  setSelectedFusionDieIds(safeDiceOnly.slice(0, 3).map((d) => d.id));
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/50 text-[10px] font-serif font-bold transition cursor-pointer active:scale-95"
              >
                ✓ Elegir 3 sin orbes/preajuste
              </button>
            )}
            {validSelectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setSelectedFusionDieIds([]);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-serif font-bold transition cursor-pointer active:scale-95"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y pr-1 space-y-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {eligibleDice.length < 3 ? (
            <div className="p-6 text-center rounded-xl bg-slate-950/80 border border-slate-800 text-slate-300 text-xs font-serif">
              Ya no tienes suficientes dados de rareza {sourceRarityName} en reserva para realizar
              esta fusión.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {eligibleDice.map((die) => {
                const selIdx = validSelectedIds.indexOf(die.id);
                const isPicked = selIdx !== -1;
                const presetNums = getPresetNumbersForDie(die.id);
                const hasOrbs = (die.attachedOrbs?.length || 0) > 0;
                const hasCatalyst = (die.bonusHp || 0) > 0 || (die.bonusAtk || 0) > 0;
                const candidateUrls = getDieImageCandidateUrls(die.name, die.id, die.rarity?.name);

                return (
                  <button
                    key={die.id}
                    type="button"
                    onClick={() => toggleFusionDieSelection(die.id)}
                    className={`w-full text-left p-2.5 rounded-xl border-2 transition flex items-center gap-2.5 cursor-pointer active:scale-[0.99] ${
                      isPicked
                        ? 'bg-amber-950/45 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.35)]'
                        : 'bg-slate-950/85 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-lg bg-black/90 border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                      <CachedImage
                        cacheKey={getDieImageCacheKey(die.name, die.id, die.rarity?.name)}
                        candidateUrls={candidateUrls}
                        alt={die.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-serif font-black text-xs text-white truncate">
                          {die.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold border shrink-0 ${
                            isPicked
                              ? 'bg-amber-400 text-black border-amber-200'
                              : 'bg-black/70 text-slate-400 border-slate-700'
                          }`}
                        >
                          {isPicked ? `✓ #${selIdx + 1}` : 'Elegir'}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap gap-1">
                        {hasOrbs && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-sans font-bold bg-purple-950/90 text-purple-200 border border-purple-500/60">
                            💎 {die.attachedOrbs.length} Orbe
                            {die.attachedOrbs.length > 1 ? 's' : ''}:{' '}
                            {die.attachedOrbs.map((o) => o.name.replace('Orbe de ', '')).join(', ')}
                          </span>
                        )}
                        {presetNums.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-cyan-950/90 text-cyan-200 border border-cyan-500/60">
                            🗂️ Preajuste {presetNums.map((n) => `#${n}`).join(', ')}
                          </span>
                        )}
                        {hasCatalyst && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-orange-950/90 text-orange-200 border border-orange-500/60">
                            ⚒️ +{die.bonusHp || 0}HP/+{die.bonusAtk || 0}ATK
                          </span>
                        )}
                        {!hasOrbs && presetNums.length === 0 && !hasCatalyst && (
                          <span className="text-[9.5px] text-emerald-400/90 font-sans">
                            ✓ Sin orbes ni preajustes asociados
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {(selectedOrbs.length > 0 || affectedPresetsSorted.length > 0 || hasCatalystDice) && (
          <div className="mt-2.5 p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/60 space-y-1 text-[10.5px] font-sans shrink-0">
            {selectedOrbs.length > 0 && (
              <p className="text-purple-200 leading-snug">
                <strong>
                  💎 Aviso de Orbes ({diceWithOrbsCount} {diceWithOrbsCount === 1 ? 'dado' : 'dados'}):
                </strong>{' '}
                Se desengarzarán <strong>{selectedOrbs.length}</strong> orbe(s) (
                {selectedOrbs.map((o) => o.name).join(', ')}) y volverán automáticamente a tu Cofre
                de Orbes.
              </p>
            )}
            {affectedPresetsSorted.length > 0 && (
              <p className="text-cyan-200 leading-snug">
                <strong>
                  🗂️ Aviso de Preajustes ({diceInPresetsCount}{' '}
                  {diceInPresetsCount === 1 ? 'dado' : 'dados'}):
                </strong>{' '}
                Pertenecen al{' '}
                {affectedPresetsSorted.length === 1
                  ? 'Preajuste guardado'
                  : 'los Preajustes guardados'}{' '}
                <strong>{affectedPresetsSorted.map((n) => `#${n}`).join(', ')}</strong>. Al
                sacrificarlos, ese mazo guardado quedará incompleto y deberá autocompletarse con
                otros dados al cargarlo.
              </p>
            )}
            {hasCatalystDice && (
              <p className="text-orange-200 leading-snug">
                <strong>⚒️ Aviso de Forja:</strong> Uno o más dados elegidos tienen bonos
                permanentes de catalizador (+HP/+ATK) que se perderán al transmutarlos.
              </p>
            )}
          </div>
        )}

        <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              closeFusionSelector();
            }}
            className="px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 font-serif font-bold text-xs transition cursor-pointer active:scale-95"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!canConfirmFusion}
            onClick={() => {
              if (!canConfirmFusion || !fusionTargetRarity || fusionSubmittingRef.current) return;
              fusionSubmittingRef.current = true;
              if (selectedDieId && validSelectedIds.includes(selectedDieId)) {
                setSelectedDieId(null);
              }
              fuseDice(validSelectedIds, fusionTargetRarity);
              closeFusionSelector();
            }}
            className={`px-5 py-2 rounded-full font-serif font-black text-xs tracking-wider border transition transform active:scale-95 ${
              canConfirmFusion
                ? 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black border-amber-200 cursor-pointer shadow-[0_0_20px_rgba(245,158,11,0.65)]'
                : 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
            }`}
          >
            {canConfirmFusion
              ? `CONFIRMAR FUSIÓN (${validSelectedIds.length}/3)`
              : `ELIGE 3 DADOS (${validSelectedIds.length}/3)`}
          </button>
        </div>
      </div>
    </div>
  );
};

export const WorkshopDieInspectModal: React.FC<{
  selectedDieForOrbs: DieData;
  orbBank: Orb[];
  isAndroid: boolean;
  blurMd: string;
  onClose: () => void;
  onUnequipOrb: (dieId: string, slotIdx: number, orbId?: string) => void;
  onEquipOrb: (dieId: string, orb: Orb, fallbackIdx?: number) => void;
}> = ({
  selectedDieForOrbs,
  orbBank,
  isAndroid,
  blurMd,
  onClose,
  onUnequipOrb,
  onEquipOrb,
}) => {
  const inspectCandidateUrls = getDieImageCandidateUrls(
    selectedDieForOrbs.name,
    selectedDieForOrbs.id,
    selectedDieForOrbs.rarity?.name
  );

  return (
    <div
      className={`fixed inset-0 ${
        isAndroid ? 'bg-black/95' : `bg-black/85 ${blurMd}`
      } z-[75] overflow-y-auto touch-pan-y p-2 sm:p-4 md:p-6 flex flex-col items-center justify-start sm:justify-center animate-fadeIn`}
      onClick={onClose}
    >
      <div
        className={`my-auto w-full max-w-md bg-black/95 border-2 border-amber-500/80 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-[0_0_50px_rgba(245,158,11,0.4)] text-slate-200 ${blurMd} max-h-[92dvh] flex flex-col pointer-events-auto relative z-10`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center border-b border-amber-500/30 pb-2 mb-2.5 shrink-0">
          <div className="min-w-0 pr-2">
            <h3 className="text-sm sm:text-base font-black font-serif text-amber-300 truncate">
              {selectedDieForOrbs.name}
            </h3>
            <span className={`text-[10px] sm:text-xs font-serif font-bold ${selectedDieForOrbs.rarity.class}`}>
              Rareza: {selectedDieForOrbs.rarity.name} ({selectedDieForOrbs.rarity.slots}{' '}
              {selectedDieForOrbs.rarity.slots === 1 ? 'ranura' : 'ranuras'})
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-black/80 hover:bg-rose-950 text-rose-300 font-serif font-bold text-[10px] sm:text-xs border border-rose-500/70 transition shrink-0 active:scale-95"
          >
            ✕ Cerrar
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y pr-1 space-y-3 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex items-center justify-center p-2.5 rounded-2xl bg-black/60 border border-amber-500/30">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-black/90 border-2 border-amber-400 overflow-hidden flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(245,158,11,0.5)]">
                <CachedImage
                  cacheKey={getDieImageCacheKey(
                    selectedDieForOrbs.name,
                    selectedDieForOrbs.id,
                    selectedDieForOrbs.rarity?.name
                  )}
                  candidateUrls={inspectCandidateUrls}
                  alt={selectedDieForOrbs.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <span className="text-[11px] sm:text-xs font-mono font-bold text-amber-300 block">
                  Rareza: {selectedDieForOrbs.rarity.name}
                </span>
                <span className="text-[10px] text-slate-300 font-sans">
                  {selectedDieForOrbs.rarity.slots}{' '}
                  {selectedDieForOrbs.rarity.slots === 1
                    ? 'ranura de engarce disponible'
                    : 'ranuras de engarce disponibles'}
                </span>
              </div>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-[11px] font-serif font-bold text-amber-300">
                Ranuras de Orbes: {selectedDieForOrbs.attachedOrbs.length} /{' '}
                {selectedDieForOrbs.rarity.slots}
              </span>
              {selectedDieForOrbs.rarity.slots === 0 && (
                <span className="text-[9.5px] text-slate-500 font-sans">
                  Los dados Normales no admiten orbes
                </span>
              )}
            </div>

            {selectedDieForOrbs.rarity.slots > 0 ? (
              <div className="space-y-1.5">
                {Array.from({ length: selectedDieForOrbs.rarity.slots }).map((_, slotIdx) => {
                  const equipped = selectedDieForOrbs.attachedOrbs[slotIdx];
                  return (
                    <div
                      key={slotIdx}
                      className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                        equipped
                          ? 'bg-black/90 border-amber-500/70 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                          : 'bg-black/40 border-dashed border-slate-700 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-1">
                        <span className="w-5 h-5 rounded-full bg-black border border-amber-500/40 flex items-center justify-center text-[9px] font-bold text-amber-400 shrink-0">
                          #{slotIdx + 1}
                        </span>
                        {equipped ? (
                          <div className="min-w-0">
                            <div className="truncate">
                              <span className="font-serif font-bold text-amber-300 text-[11px]">
                                {equipped.name}
                              </span>
                              <span className="text-[9px] text-purple-400 ml-1">
                                ({equipped.element})
                              </span>
                            </div>
                            <div className="text-[9.5px] text-cyan-300 font-sans leading-tight">
                              {equipped.effect}
                            </div>
                          </div>
                        ) : (
                          <span className="italic text-slate-500 font-sans text-[10px]">
                            Ranura vacía
                          </span>
                        )}
                      </div>

                      {equipped && (
                        <button
                          onClick={() =>
                            onUnequipOrb(selectedDieForOrbs.id, slotIdx, equipped.id)
                          }
                          className="px-2.5 py-1 rounded-full bg-black/80 hover:bg-rose-950 text-rose-300 font-serif font-bold text-[9.5px] border border-rose-500/70 shadow transition shrink-0 active:scale-95"
                        >
                          Desequipar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-2.5 bg-black/80 rounded-xl border border-amber-500/30 text-[10px] text-slate-400 font-sans text-center">
                Consigue dados Raros, Épicos o Legendarios en la Tienda para desbloquear ranuras de
                orbes.
              </div>
            )}
          </div>

          {selectedDieForOrbs.rarity.slots > selectedDieForOrbs.attachedOrbs.length && (
            <div className="pt-1 border-t border-slate-800">
              <h4 className="text-[11px] font-serif font-bold text-purple-300 mb-1.5">
                Equipar Orbe desde tu Banco ({orbBank.length} disponibles):
              </h4>

              {orbBank.length === 0 ? (
                <p className="text-[10px] text-slate-500 italic bg-black/60 p-2 rounded-xl border border-slate-800 text-center font-sans">
                  No tienes orbes en el banco. Adquiere más en la Tienda Mágica.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto touch-pan-y pr-1">
                  {orbBank.map((orb, oIdx) => (
                    <div
                      key={`${orb.id || 'orb'}_${oIdx}`}
                      className="p-2 rounded-xl bg-black/85 border border-purple-500/40 flex items-center justify-between text-xs hover:border-purple-400 transition"
                    >
                      <div className="min-w-0 pr-1">
                        <strong className="text-slate-200 font-serif text-[11px] truncate block">
                          {orb.name}
                        </strong>
                        <div className="text-[9.5px] text-cyan-300 font-sans leading-tight">
                          {orb.effect}
                        </div>
                      </div>
                      <button
                        onClick={() => onEquipOrb(selectedDieForOrbs.id, orb, oIdx)}
                        className="px-2.5 py-1 rounded-full bg-purple-700 hover:bg-purple-600 text-white font-serif font-bold text-[9.5px] border border-purple-400/50 shadow transition shrink-0 active:scale-95"
                      >
                        + Equipar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
