import React, { useMemo } from 'react';
import { gameAudio } from './utils';
import { DieData, Orb } from './types';
import { IsometricDieCard } from './IsometricDieCard';
import { getOrbAllCandidateUrls, getOrbImageCacheKey } from './irvbeOrbImages';
import { getDieImageCandidateUrls } from './diceImageMap';
import { CachedImage } from './CachedImage';
import type { DeckPreset } from './WorkshopView';
import type { WorkshopRarityFilter } from './useWorkshopActions';

const RARITY_FILTER_OPTIONS: WorkshopRarityFilter[] = [
  'TODOS',
  'CON_RANURAS',
  'LEGENDARIO',
  'EPICO',
  'RARO',
  'NORMAL',
];

const RARITY_FILTER_LABELS: Record<WorkshopRarityFilter, string> = {
  TODOS: 'Todos',
  CON_RANURAS: 'Con Ranuras',
  LEGENDARIO: 'Legendario',
  EPICO: 'Épico',
  RARO: 'Raro',
  NORMAL: 'Normal',
};

export const WorkshopEquippedPanel: React.FC<{
  activeDice: DieData[];
  sortedActiveDice: DieData[];
  deckPresets: DeckPreset[];
  activeDeckPresetIndex: number | null;
  workshopRarityFilter: WorkshopRarityFilter;
  setWorkshopRarityFilter: (r: WorkshopRarityFilter) => void;
  selectedDieId: string | null;
  onSelectDie: (dieId: string) => void;
  onToggleDieInDeck: (dieId: string, addToDeck: boolean) => void;
  loadDeckFromPreset: (presetIdx: number) => void;
  saveCurrentDeckToPreset: (presetIdx: number) => void;
  blurMd: string;
}> = React.memo(
  ({
    activeDice,
    sortedActiveDice,
    deckPresets,
    activeDeckPresetIndex,
    workshopRarityFilter,
    setWorkshopRarityFilter,
    selectedDieId,
    onSelectDie,
    onToggleDieInDeck,
    loadDeckFromPreset,
    saveCurrentDeckToPreset,
    blurMd,
  }) => {
    const activeDieIdSet = useMemo(() => new Set(activeDice.map((d) => d.id)), [activeDice]);

    return (
      <>
        <div
          className={`mb-4 p-3 bg-black/80 border border-amber-500/40 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-inner ${blurMd}`}
        >
          <div className="flex items-center gap-2">
            <span className="text-base">🗂️</span>
            <div>
              <span className="text-xs font-serif font-bold text-amber-300 block">
                PREAJUSTES DE MAZO (DECK PRESETS)
              </span>
              <span className="text-[10px] text-slate-400 font-sans">
                Guarda hasta 3 configuraciones de 24 dados y altérnalas al instante.
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-end">
            {deckPresets.map((preset, pIdx) => {
              const hasSavedData = Boolean(preset.dieIds && preset.dieIds.length > 0);
              const presetSet = new Set(preset.dieIds || []);
              const matchesCurrentDeck =
                hasSavedData &&
                presetSet.size === activeDieIdSet.size &&
                (preset.dieIds || []).every((id) => activeDieIdSet.has(id));
              const isLoaded = activeDeckPresetIndex === pIdx && matchesCurrentDeck;
              return (
                <div
                  key={pIdx}
                  className="flex items-center gap-1 bg-black/80 p-1 rounded-xl border border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => loadDeckFromPreset(pIdx)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-serif font-black transition ${
                      isLoaded
                        ? 'bg-amber-500 text-black shadow-[0_0_10px_rgba(245,158,11,0.7)]'
                        : hasSavedData
                        ? 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                        : 'bg-slate-900 text-slate-500'
                    }`}
                  >
                    #{pIdx + 1} {hasSavedData ? '✓' : '(Vacío)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => saveCurrentDeckToPreset(pIdx)}
                    className="px-1.5 py-1 rounded-lg bg-black hover:bg-slate-800 text-cyan-300 text-[9px] font-mono border border-cyan-500/40"
                  >
                    GUARDAR
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div
            className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3 p-3 rounded-2xl bg-black/80 border border-amber-500/40 ${blurMd}`}
          >
            <div>
              <h4 className="text-xs sm:text-sm font-bold font-serif text-amber-300">
                DADOS EN MAZO DE BATALLA ACTIVO (ORGANIZADOS POR RAREZA)
              </h4>
              <p className="text-[11px] text-slate-300 font-sans">
                Ordenados por jerarquía: Legendarios, Épicos, Raros y Normales. Toca un dado para
                engarzar orbes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 bg-black/80 p-1 rounded-xl border border-slate-800 text-[10px] font-serif">
                {RARITY_FILTER_OPTIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setWorkshopRarityFilter(r);
                    }}
                    className={`px-2 py-0.5 rounded-lg font-bold transition ${
                      workshopRarityFilter === r
                        ? 'bg-amber-500 text-black shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {RARITY_FILTER_LABELS[r]}
                  </button>
                ))}
              </div>
              <span className="text-xs font-mono font-bold text-amber-400 bg-amber-950/60 px-3 py-1 rounded-full border border-amber-500/40 shrink-0">
                {activeDice.length} / 24 DADOS
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mb-4">
            {sortedActiveDice.map((die) => (
              <IsometricDieCard
                key={die.id}
                die={die}
                isSelected={selectedDieId === die.id}
                onSelectById={onSelectDie}
                onActionById={onToggleDieInDeck}
                addToDeckFlag={false}
                actionLabel="✕ Retirar del Mazo"
                actionClass="bg-rose-950/80 hover:bg-rose-900 text-rose-300 border-rose-600/50"
              />
            ))}
          </div>

          {sortedActiveDice.length === 0 && (
            <div
              className={`p-8 text-center bg-black/75 rounded-2xl border border-slate-800 text-slate-300 font-serif ${blurMd}`}
            >
              {activeDice.length === 0
                ? 'No tienes dados equipados en tu mazo. Pasa a la pestaña "Inventario" para equipar.'
                : 'Ningún dado equipado coincide con el filtro seleccionado. Elige "Todos" para ver la lista completa.'}
            </div>
          )}
        </div>
      </>
    );
  }
);

WorkshopEquippedPanel.displayName = 'WorkshopEquippedPanel';

export const WorkshopReservePanel: React.FC<{
  reserveDiceList: DieData[];
  sortedReserveDice: DieData[];
  workshopRarityFilter: WorkshopRarityFilter;
  setWorkshopRarityFilter: (r: WorkshopRarityFilter) => void;
  selectedDieId: string | null;
  onSelectDie: (dieId: string) => void;
  onToggleDieInDeck: (dieId: string, addToDeck: boolean) => void;
  blurMd: string;
}> = React.memo(
  ({
    reserveDiceList,
    sortedReserveDice,
    workshopRarityFilter,
    setWorkshopRarityFilter,
    selectedDieId,
    onSelectDie,
    onToggleDieInDeck,
    blurMd,
  }) => (
    <div>
      <div
        className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3 p-3 rounded-2xl bg-black/80 border border-cyan-500/40 ${blurMd}`}
      >
        <div>
          <h4 className="text-xs sm:text-sm font-bold font-serif text-cyan-300">
            DADOS GUARDADOS EN TU INVENTARIO DE RESERVA
          </h4>
          <p className="text-[11px] text-slate-300 font-sans">
            Ordenados por jerarquía: Legendarios, Épicos, Raros y Normales. Toca "+ Añadir al
            Mazo" para equipar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 bg-black/80 p-1 rounded-xl border border-slate-800 text-[10px] font-serif">
            {RARITY_FILTER_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setWorkshopRarityFilter(r);
                }}
                className={`px-2 py-0.5 rounded-lg font-bold transition ${
                  workshopRarityFilter === r
                    ? 'bg-cyan-500 text-black shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {RARITY_FILTER_LABELS[r]}
              </button>
            ))}
          </div>
          <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/60 px-2.5 py-1 rounded-full border border-cyan-500/40 shrink-0">
            {reserveDiceList.length} Dados
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mb-4">
        {sortedReserveDice.map((die) => (
          <IsometricDieCard
            key={die.id}
            die={die}
            isSelected={selectedDieId === die.id}
            onSelectById={onSelectDie}
            onActionById={onToggleDieInDeck}
            addToDeckFlag={true}
            actionLabel="+ Añadir al Mazo"
            actionClass="bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border-emerald-600/50"
          />
        ))}
      </div>

      {sortedReserveDice.length === 0 && (
        <div
          className={`p-8 text-center bg-black/75 rounded-2xl border border-slate-800 text-slate-300 font-serif ${blurMd}`}
        >
          {reserveDiceList.length === 0
            ? 'Tu inventario de reserva está vacío. Forja nuevos dados en la Fragua o cómpralos en el Bazar de Solomon.'
            : 'Ningún dado en reserva coincide con el filtro seleccionado. Elige "Todos" para ver la lista completa.'}
        </div>
      )}
    </div>
  )
);

WorkshopReservePanel.displayName = 'WorkshopReservePanel';

export const WorkshopOrbsPanel: React.FC<{
  orbBank: Orb[];
  descFontSize: number;
  blurMd: string;
}> = React.memo(({ orbBank, descFontSize, blurMd }) => (
  <div>
    <div
      className={`flex items-center justify-between mb-3 p-3 rounded-2xl bg-black/80 border border-purple-500/40 ${blurMd}`}
    >
      <div>
        <h4 className="text-xs sm:text-sm font-bold font-serif text-purple-300">
          COFRE DE ORBES ELEMENTALES DISPONIBLES
        </h4>
        <p className="text-[11px] text-slate-300 font-sans">
          Orbes que tienes en tu poder listos para ser engarzados en las ranuras de tus dados.
        </p>
      </div>
      <span className="text-xs font-mono font-bold text-purple-400 bg-purple-950/60 px-2.5 py-1 rounded-full border border-purple-500/40 shrink-0">
        {orbBank.length} Orbes
      </span>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mb-4">
      {orbBank.map((orb, orbIdx) => {
        const candidateUrls = getOrbAllCandidateUrls(
          orb.name,
          orb.element,
          orb.templateId || orb.id
        );
        return (
          <div
            key={orb.id || orbIdx}
            className={`p-3.5 rounded-2xl bg-black/85 border border-purple-500/40 flex flex-col justify-between shadow-lg hover:border-amber-400 transition ${blurMd}`}
          >
            <div>
              <div className="w-full h-28 rounded-xl bg-slate-950/80 border border-slate-800/80 overflow-hidden relative mb-2 flex items-center justify-center">
                <CachedImage
                  cacheKey={getOrbImageCacheKey(orb.name, orb.element, orb.templateId || orb.id)}
                  candidateUrls={candidateUrls}
                  alt={orb.name}
                  className="w-full h-full object-contain filter drop-shadow-[0_0_15px_rgba(168,85,247,0.4)]"
                />
                <span className="text-[9.5px] px-2 py-0.5 rounded-full font-serif font-bold bg-purple-950/80 text-purple-300 border border-purple-500/50 absolute top-2 right-2">
                  {orb.element}
                </span>
              </div>
              <span className="font-serif font-bold text-xs sm:text-sm text-slate-100 truncate block mb-1">
                {orb.name}
              </span>
              <p
                style={{ fontSize: `${descFontSize}px` }}
                className="text-[11px] text-cyan-300 font-sans leading-snug mb-2"
              >
                {orb.effect}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
              <span className="text-emerald-400">+{orb.bonusHp || 0} HP Máx</span>
              <span className="text-rose-400">+{orb.bonusAtk || 0} ATK</span>
              <span className="text-[10px] text-purple-300 font-mono">Disponible</span>
            </div>
          </div>
        );
      })}
    </div>

    {orbBank.length === 0 && (
      <div
        className={`p-8 text-center bg-black/75 rounded-2xl border border-slate-800 text-slate-300 font-serif ${blurMd}`}
      >
        No tienes orbes en tu inventario. Cristalízalos en la Fragua o cómpralos en el Bazar.
      </div>
    )}
  </div>
));

WorkshopOrbsPanel.displayName = 'WorkshopOrbsPanel';

export const WorkshopFusionPanel: React.FC<{
  playerDeck: DieData[];
  reserveDiceCount: number;
  blurMd: string;
  onOpenFusionSelector: (rarity: 'RARO' | 'EPICO' | 'LEGENDARIO') => void;
}> = React.memo(({ playerDeck, reserveDiceCount, blurMd, onOpenFusionSelector }) => {
  const { normalCount, rareCount, epicCount } = useMemo(() => {
    let normal = 0;
    let rare = 0;
    let epic = 0;
    for (let i = 0; i < playerDeck.length; i++) {
      const d = playerDeck[i];
      if (d.enMazo) continue;
      if (d.rarity.name === 'Normal') normal++;
      else if (d.rarity.name === 'Raro') rare++;
      else if (d.rarity.name === 'Épico') epic++;
    }
    return { normalCount: normal, rareCount: rare, epicCount: epic };
  }, [playerDeck]);

  const canFuseNormal = normalCount >= 3;
  const canFuseRare = rareCount >= 3;
  const canFuseEpic = epicCount >= 3;

  const resultUrlsRare = useMemo(
    () => getDieImageCandidateUrls('Dado Raro', 'dado_raro', 'Raro'),
    []
  );
  const resultUrlsEpic = useMemo(
    () => getDieImageCandidateUrls('Dado Épico', 'dado_epico', 'Épico'),
    []
  );
  const resultUrlsLegendary = useMemo(
    () => getDieImageCandidateUrls('Dado Legendario', 'dado_legendario', 'Legendario'),
    []
  );

  return (
    <div>
      <div
        className={`flex items-center justify-between mb-3 p-3 rounded-2xl bg-black/80 border border-fuchsia-500/40 ${blurMd}`}
      >
        <div>
          <h4 className="text-xs sm:text-sm font-bold font-serif text-fuchsia-300">
            CALDERO DE TRANSMUTACIÓN Y AUMENTO DE RAREZA
          </h4>
          <p className="text-[11px] text-slate-300 font-sans">
            Los dados no tienen nivel: cualquier dado puede invocar criaturas del 1 al 6 según tu
            tirada. Al transmutar <strong>3 dados de igual categoría</strong> aumentas su rareza
            para <strong>desbloquear más ranuras de orbes elementales</strong>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-4">
        <div
          className={`p-3.5 rounded-2xl border flex flex-col justify-between transition ${blurMd} ${
            canFuseNormal
              ? 'bg-fuchsia-950/60 border-fuchsia-500/80 shadow-[0_0_20px_rgba(236,72,153,0.3)]'
              : 'bg-black/75 border-slate-800 opacity-70'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif font-black text-xs sm:text-sm text-slate-100">
                Dados Normales
              </span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                  canFuseNormal
                    ? 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/50'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                {normalCount} / 3 dados
              </span>
            </div>

            <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-cyan-500/40 overflow-hidden relative mb-2.5 flex items-center justify-center p-1.5 shadow-inner">
              <CachedImage
                cacheKey="workshop_fuse_rare"
                candidateUrls={resultUrlsRare}
                alt="Dado Raro"
                className="w-full h-full object-cover filter drop-shadow-[0_0_12px_rgba(56,189,248,0.5)] transition transform hover:scale-105"
              />
              <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded text-[9px] font-bold font-serif bg-black/85 text-cyan-300 border border-cyan-500/50">
                RARO
              </span>
              <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded text-[8.5px] font-mono bg-black/85 text-fuchsia-300 border border-fuchsia-500/40">
                💎 1 Ranura de Orbe
              </span>
            </div>

            <p className="text-[10px] text-slate-300 font-sans leading-tight mb-3">
              Transmuta 3 Dados Normales para forjar un{' '}
              <strong className="text-cyan-300">Dado Raro</strong> y desbloquear{' '}
              <strong className="text-amber-300">1 ranura de orbe</strong>.
            </p>
          </div>

          <button
            type="button"
            disabled={!canFuseNormal}
            onClick={() => canFuseNormal && onOpenFusionSelector('RARO')}
            className={`w-full py-2 px-3 rounded-full font-serif font-black text-xs tracking-wider border shadow transition transform active:scale-95 ${
              canFuseNormal
                ? 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white border-cyan-300 cursor-pointer shadow-[0_0_15px_rgba(56,189,248,0.7)]'
                : 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
            }`}
          >
            {canFuseNormal ? 'ELEGIR 3 Y FORJAR RARO' : 'Faltan dados normales'}
          </button>
        </div>

        <div
          className={`p-3.5 rounded-2xl border flex flex-col justify-between transition ${blurMd} ${
            canFuseRare
              ? 'bg-purple-950/60 border-purple-500/80 shadow-[0_0_20px_rgba(168,85,247,0.3)]'
              : 'bg-black/75 border-slate-800 opacity-70'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif font-black text-xs sm:text-sm text-slate-100">
                Dados Raros
              </span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                  canFuseRare
                    ? 'bg-purple-500/20 text-purple-300 border-purple-400/50'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                {rareCount} / 3 dados
              </span>
            </div>

            <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-purple-500/40 overflow-hidden relative mb-2.5 flex items-center justify-center p-1.5 shadow-inner">
              <CachedImage
                cacheKey="workshop_fuse_epic"
                candidateUrls={resultUrlsEpic}
                alt="Dado Épico"
                className="w-full h-full object-cover filter drop-shadow-[0_0_12px_rgba(192,132,252,0.5)] transition transform hover:scale-105"
              />
              <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded text-[9px] font-bold font-serif bg-black/85 text-purple-300 border border-purple-500/50">
                ÉPICO
              </span>
              <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded text-[8.5px] font-mono bg-black/85 text-purple-300 border border-purple-500/40">
                💎 2 Ranuras de Orbes
              </span>
            </div>

            <p className="text-[10px] text-slate-300 font-sans leading-tight mb-3">
              Transmuta 3 Dados Raros para forjar un{' '}
              <strong className="text-purple-300">Dado Épico</strong> y desbloquear{' '}
              <strong className="text-amber-300">2 ranuras de orbes</strong>.
            </p>
          </div>

          <button
            type="button"
            disabled={!canFuseRare}
            onClick={() => canFuseRare && onOpenFusionSelector('EPICO')}
            className={`w-full py-2 px-3 rounded-full font-serif font-black text-xs tracking-wider border shadow transition transform active:scale-95 ${
              canFuseRare
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white border-purple-300 cursor-pointer shadow-[0_0_15px_rgba(168,85,247,0.7)]'
                : 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
            }`}
          >
            {canFuseRare ? 'ELEGIR 3 Y FORJAR ÉPICO' : 'Faltan dados raros'}
          </button>
        </div>

        <div
          className={`p-3.5 rounded-2xl border flex flex-col justify-between transition ${blurMd} ${
            canFuseEpic
              ? 'bg-amber-950/60 border-amber-500/80 shadow-[0_0_20px_rgba(245,158,11,0.3)]'
              : 'bg-black/75 border-slate-800 opacity-70'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif font-black text-xs sm:text-sm text-slate-100">
                Dados Épicos
              </span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                  canFuseEpic
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                {epicCount} / 3 dados
              </span>
            </div>

            <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-amber-500/40 overflow-hidden relative mb-2.5 flex items-center justify-center p-1.5 shadow-inner">
              <CachedImage
                cacheKey="workshop_fuse_legendary"
                candidateUrls={resultUrlsLegendary}
                alt="Dado Legendario"
                className="w-full h-full object-cover filter drop-shadow-[0_0_12px_rgba(245,158,11,0.5)] transition transform hover:scale-105"
              />
              <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded text-[9px] font-bold font-serif bg-black/85 text-amber-300 border border-amber-500/50">
                LEGENDARIO
              </span>
              <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded text-[8.5px] font-mono bg-black/85 text-amber-300 border border-amber-500/40">
                💎 3 Ranuras de Orbes
              </span>
            </div>

            <p className="text-[10px] text-slate-300 font-sans leading-tight mb-3">
              Transmuta 3 Dados Épicos para forjar un{' '}
              <strong className="text-amber-300">Dado Legendario</strong> con{' '}
              <strong className="text-amber-300">3 ranuras de orbes</strong>.
            </p>
          </div>

          <button
            type="button"
            disabled={!canFuseEpic}
            onClick={() => canFuseEpic && onOpenFusionSelector('LEGENDARIO')}
            className={`w-full py-2 px-3 rounded-full font-serif font-black text-xs tracking-wider border shadow transition transform active:scale-95 ${
              canFuseEpic
                ? 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black border-amber-200 cursor-pointer shadow-[0_0_15px_rgba(245,158,11,0.7)]'
                : 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
            }`}
          >
            {canFuseEpic ? 'ELEGIR 3 Y FORJAR LEGENDARIO' : 'Faltan dados épicos'}
          </button>
        </div>
      </div>

      {reserveDiceCount === 0 && (
        <div
          className={`p-8 text-center bg-black/75 rounded-2xl border border-slate-800 text-slate-300 font-serif ${blurMd}`}
        >
          No tienes dados en tu reserva para transmutar. Retira dados del mazo activo o adquiere
          dados en la tienda.
        </div>
      )}
    </div>
  );
});

WorkshopFusionPanel.displayName = 'WorkshopFusionPanel';
