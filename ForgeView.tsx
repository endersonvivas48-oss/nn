import React, { useState, useRef, useEffect } from 'react';
import { gameAudio, isAndroidDevice, useCompactViewport } from './utils';
import { FORGE_MATERIALS, FORGE_RECIPES, ForgeMaterial, ForgeRecipe } from './forgeSystemData';
import { DieData, Orb, DieRarity } from './types';
import { getDieImageCandidateUrls, getDieImageCacheKey } from './diceImageMap';
import { getOrbAllCandidateUrls } from './irvbeOrbImages';
import { getForgeMaterialImageUrls, getForgeFailImageUrls } from './forgeImageMap';
import { CachedImage } from './CachedImage';
import {
  MenuScreenShell,
  MenuHeader,
  MenuIconRail,
  MenuFooterInfoPanel,
  MenuSectionOverlay,
  useEscapeLayer,
} from './MenuShell';

import { MAIN_RAW as MAIN_RAW_BASE, MAIN_CDN as MAIN_CDN_BASE } from './assetSources';
const MAX_FORGE_MASTERY_LEVEL = 12;

function resolveOrbRecipeElement(recipe: ForgeRecipe): Orb['element'] {
  if (recipe.orbStats?.element) {
    return recipe.orbStats.element;
  }
  const searchText = `${recipe.id} ${recipe.name} ${recipe.resultPreview.name} ${recipe.description}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (searchText.includes('fuego') || searchText.includes('ignea') || searchText.includes('fenix') || searchText.includes('llama')) return 'Fuego';
  if (searchText.includes('hielo') || searchText.includes('glacial') || searchText.includes('escarcha')) return 'Hielo';
  if (searchText.includes('rayo') || searchText.includes('relampago') || searchText.includes('trueno') || searchText.includes('electric')) return 'Rayo';
  if (searchText.includes('vampir') || searchText.includes('oscur') || searchText.includes('sangre') || searchText.includes('abisal')) return 'Oscuro';
  if (searchText.includes('viento') || searchText.includes('cefiro') || searchText.includes('aire')) return 'Viento';
  if (searchText.includes('sombra') || searchText.includes('umbri')) return 'Sombra';
  if (searchText.includes('luz') || searchText.includes('solar') || searchText.includes('alba') || searchText.includes('sagrad')) return 'Luz';
  if (searchText.includes('venen') || searchText.includes('toxic')) return 'Veneno';
  if (searchText.includes('metal') || searchText.includes('acero') || searchText.includes('adamantio')) return 'Metal';
  if (searchText.includes('cosm') || searchText.includes('astral') || searchText.includes('singularidad')) return 'Cosmico';
  return 'Tierra';
}

export interface ForgeResultData {
  success: boolean;
  title: string;
  itemName: string;
  itemDetails: string;
  color: string;
  icon: string;
  expGained: number;
  message: string;
  itemType?: 'DIE' | 'ORB';
  itemId?: string;
  itemTemplateId?: string;
  itemRarity?: string;
  itemElement?: Orb['element'];
}

export interface ForgeViewProps {
  setPlayerDeck: React.Dispatch<React.SetStateAction<DieData[]>>;
  setOrbBank: React.Dispatch<React.SetStateAction<Orb[]>>;
  forgeInventory: Record<string, number>;
  setForgeInventory: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  forgeMasteryLevel: number;
  setForgeMasteryLevel: React.Dispatch<React.SetStateAction<number>>;
  forgeMasteryExp: number;
  setForgeMasteryExp: React.Dispatch<React.SetStateAction<number>>;
  forgeTotalAttempts: number;
  setForgeTotalAttempts: React.Dispatch<React.SetStateAction<number>>;
  forgeTotalSuccesses: number;
  setForgeTotalSuccesses: React.Dispatch<React.SetStateAction<number>>;
  onClose: () => void;
  activeCampaignIndex: number;
  nextCampaignRandom?: (campIdx?: number) => number;
  triggerNotification?: (text: string, color?: string) => void;
  RARIDADES: Record<string, DieRarity>;
  descFontSize?: number;
  FullscreenForgeBackground: React.FC<{ className?: string }>;
}

export const ForgeView: React.FC<ForgeViewProps> = ({
  setPlayerDeck,
  setOrbBank,
  forgeInventory,
  setForgeInventory,
  forgeMasteryLevel,
  setForgeMasteryLevel,
  forgeMasteryExp,
  setForgeMasteryExp,
  forgeTotalAttempts,
  setForgeTotalAttempts,
  forgeTotalSuccesses,
  setForgeTotalSuccesses,
  onClose,
  activeCampaignIndex,
  nextCampaignRandom,
  triggerNotification,
  RARIDADES,
  descFontSize = 12,
  FullscreenForgeBackground,
}) => {
  const [forgeTab, setForgeTab] = useState<'RECETAS_DADOS' | 'RECETAS_ORBES' | 'INVENTARIO'>('RECETAS_DADOS');
  const [isSectionModalOpen, setIsSectionModalOpen] = useState<boolean>(false);
  const isSectionModalOpenRef = useRef<boolean>(false);
  isSectionModalOpenRef.current = isSectionModalOpen;
  const isCompact = useCompactViewport(460, 640);
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';
  const [selectedForgeCatalyst, setSelectedForgeCatalyst] = useState<string | null>(null);
  const selectedForgeCatalystRef = useRef<string | null>(selectedForgeCatalyst);
  selectedForgeCatalystRef.current = selectedForgeCatalyst;
  const [forgeResultModal, setForgeResultModal] = useState<ForgeResultData | null>(null);
  const forgeResultModalRef = useRef<ForgeResultData | null>(forgeResultModal);
  forgeResultModalRef.current = forgeResultModal;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEscapeLayer({
    onEscape: (e) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      gameAudio.playCrispClick();
      if (forgeResultModalRef.current) {
        forgeResultModalRef.current = null;
        setForgeResultModal(null);
      } else if (isSectionModalOpenRef.current) {
        isSectionModalOpenRef.current = false;
        setIsSectionModalOpen(false);
      } else {
        onCloseRef.current();
      }
    },
  });

  const forgeInventoryRef = useRef<Record<string, number>>(forgeInventory);
  forgeInventoryRef.current = forgeInventory;
  const forgeMasteryLevelRef = useRef<number>(forgeMasteryLevel);
  forgeMasteryLevelRef.current = forgeMasteryLevel;
  const forgeMasteryExpRef = useRef<number>(forgeMasteryExp);
  forgeMasteryExpRef.current = forgeMasteryExp;

  const openForgeResultModal = (data: ForgeResultData) => {
    forgeResultModalRef.current = data;
    setForgeResultModal(data);
  };

  const closeForgeResultModal = () => {
    forgeResultModalRef.current = null;
    setForgeResultModal(null);
  };

  const activeCatalyst = selectedForgeCatalyst ? FORGE_MATERIALS[selectedForgeCatalyst] : null;
  const isAtMaxMastery = forgeMasteryLevel >= MAX_FORGE_MASTERY_LEVEL;
  const currentLevelExpCap = Math.min(MAX_FORGE_MASTERY_LEVEL, forgeMasteryLevel) * 100;
  const displayedMasteryExp = isAtMaxMastery
    ? currentLevelExpCap
    : Math.min(forgeMasteryExp, currentLevelExpCap);

  const resolveForgeAttempt = (
    recipe: ForgeRecipe
  ): {
    aborted: boolean;
    isSuccess: boolean;
    expGained: number;
    didLevelUpMastery: boolean;
    newMasteryLevel: number;
    catalystConsumed: boolean;
    catalystSnapshot: ForgeMaterial | null;
    isGuaranteed: boolean;
  } => {
    // Bloqueo síncrono si ya hay un resultado de forja desplegado o en curso en este frame
    if (forgeResultModalRef.current) {
      return {
        aborted: true,
        isSuccess: false,
        expGained: 0,
        didLevelUpMastery: false,
        newMasteryLevel: forgeMasteryLevelRef.current,
        catalystConsumed: false,
        catalystSnapshot: null,
        isGuaranteed: false,
      };
    }

    const liveInventory = forgeInventoryRef.current;
    const hasEnoughMaterials = recipe.requiredMaterials.every(
      (req) => (liveInventory[req.materialId] || 0) >= req.amount
    );
    if (!hasEnoughMaterials) {
      gameAudio.playErrorBuzz();
      return {
        aborted: true,
        isSuccess: false,
        expGained: 0,
        didLevelUpMastery: false,
        newMasteryLevel: forgeMasteryLevelRef.current,
        catalystConsumed: false,
        catalystSnapshot: null,
        isGuaranteed: false,
      };
    }

    const activeCatId = selectedForgeCatalystRef.current;
    const rawCatalystSnapshot =
      activeCatId && (liveInventory[activeCatId] || 0) > 0
        ? FORGE_MATERIALS[activeCatId] || null
        : null;
    // Salvaguarda: los catalizadores exclusivos de ranuras (+1 Ranura) no aplican en cristalización de Orbes
    const catalystSnapshot =
      recipe.type === 'ORB' && rawCatalystSnapshot?.bonusSlots
        ? null
        : rawCatalystSnapshot;

    const liveLevel = forgeMasteryLevelRef.current;
    const liveExp = forgeMasteryExpRef.current;
    const masteryBonus = (liveLevel - 1) * 5;
    const isGuaranteed = Boolean(catalystSnapshot?.guaranteesSuccess);
    const effectiveRate = isGuaranteed ? 100 : Math.min(100, recipe.baseSuccessRate + masteryBonus);

    const roll = (nextCampaignRandom ? nextCampaignRandom(activeCampaignIndex) : Math.random()) * 100;
    const isSuccess = roll < effectiveRate;

    const consumeCatalyst = Boolean(
      catalystSnapshot &&
        (isSuccess || catalystSnapshot.guaranteesSuccess) &&
        (liveInventory[catalystSnapshot.id] || 0) > 0
    );

    const applyInventoryDeduction = (inv: Record<string, number>) => {
      const next = { ...inv };
      recipe.requiredMaterials.forEach((req) => {
        next[req.materialId] = Math.max(0, (next[req.materialId] || 0) - req.amount);
      });
      if (consumeCatalyst && catalystSnapshot && (next[catalystSnapshot.id] || 0) > 0) {
        next[catalystSnapshot.id] -= 1;
        if (next[catalystSnapshot.id] <= 0) {
          delete next[catalystSnapshot.id];
        }
      }
      return next;
    };

    const nextLiveInventory = applyInventoryDeduction(liveInventory);
    forgeInventoryRef.current = nextLiveInventory;
    if (consumeCatalyst && catalystSnapshot && (nextLiveInventory[catalystSnapshot.id] || 0) <= 0) {
      selectedForgeCatalystRef.current = null;
      setSelectedForgeCatalyst((curr) => (curr === catalystSnapshot.id ? null : curr));
    }

    setForgeInventory((prev) => applyInventoryDeduction(prev));
    setForgeTotalAttempts((prev) => prev + 1);

    const rawExpGain = isSuccess ? 15 : 5;
    const liveCap = Math.min(MAX_FORGE_MASTERY_LEVEL, liveLevel) * 100;
    const clampedCurrentExp = Math.min(liveExp, liveCap);
    let expGained = 0;
    let didLevelUpMastery = false;
    let newMasteryLevel = liveLevel;

    if (liveLevel >= MAX_FORGE_MASTERY_LEVEL) {
      expGained = 0;
      forgeMasteryExpRef.current = liveCap;
      setForgeMasteryExp(liveCap);
    } else {
      expGained = rawExpGain;
      const nextExpTotal = clampedCurrentExp + rawExpGain;
      didLevelUpMastery = nextExpTotal >= liveCap;

      if (didLevelUpMastery) {
        const nextLevel = Math.min(MAX_FORGE_MASTERY_LEVEL, liveLevel + 1);
        newMasteryLevel = nextLevel;
        const overflowExp = nextExpTotal - liveCap;
        const nextCap = nextLevel * 100;
        const clampedOverflow =
          nextLevel >= MAX_FORGE_MASTERY_LEVEL ? nextCap : Math.min(nextCap, overflowExp);

        forgeMasteryLevelRef.current = nextLevel;
        forgeMasteryExpRef.current = clampedOverflow;

        setForgeMasteryLevel((prevLvl) => Math.min(MAX_FORGE_MASTERY_LEVEL, prevLvl + 1));
        setForgeMasteryExp(() => clampedOverflow);
        gameAudio.playLevelUpStinger();
      } else {
        forgeMasteryExpRef.current = nextExpTotal;
        setForgeMasteryExp((prevExp) => {
          const currentCap = Math.min(MAX_FORGE_MASTERY_LEVEL, forgeMasteryLevelRef.current) * 100;
          return Math.min(currentCap, Math.min(prevExp, currentCap) + rawExpGain);
        });
      }
    }

    return {
      aborted: false,
      isSuccess,
      expGained,
      didLevelUpMastery,
      newMasteryLevel,
      catalystConsumed: consumeCatalyst,
      catalystSnapshot,
      isGuaranteed,
    };
  };

  const getForgeIconCandidates = (primaryNames: string[]) => {
    const urls: string[] = [];
    primaryNames.forEach((fileBase) => {
      urls.push(
        `${MAIN_CDN_BASE}/${fileBase}.webp`,
        `${MAIN_RAW_BASE}/${fileBase}.webp`,
        `${MAIN_CDN_BASE}/iconos/${fileBase}.webp`,
        `${MAIN_RAW_BASE}/iconos/${fileBase}.webp`
      );
    });
    return urls;
  };

  const dieRecipesCount = FORGE_RECIPES.filter((r) => r.type === 'DIE').length;
  const orbRecipesCount = FORGE_RECIPES.filter((r) => r.type === 'ORB').length;
  const totalMaterialsCount = Object.values(forgeInventory).reduce<number>(
    (acc, qty) => acc + (Number(qty) || 0),
    0
  );

  const forgeSections = [
    {
      id: 'RECETAS_DADOS' as const,
      title: 'FORJAR DADOS',
      sub: 'Yunque de Aleaciones Élite',
      color: '#c084fc',
      badge: `${dieRecipesCount} Recetas de Dados`,
      desc: 'Forja dados Raros, Épicos y Legendarios combinando minerales rúnicos y catalizadores astrales.',
      iconCandidates: getForgeIconCandidates(['icono_forja_dados']),
    },
    {
      id: 'RECETAS_ORBES' as const,
      title: 'CRISTALIZAR ORBES',
      sub: 'Alquimia Elemental',
      color: '#38bdf8',
      badge: `${orbRecipesCount} Recetas de Orbes`,
      desc: 'Sintetiza orbes mágicos de alta potencia canalizando esencias puras y catalizadores en la fragua.',
      iconCandidates: getForgeIconCandidates(['icono_forja_orbes']),
    },
    {
      id: 'INVENTARIO' as const,
      title: 'MATERIALES',
      sub: 'Alforja y Maestría del Herrero',
      color: '#f59e0b',
      badge: `${totalMaterialsCount} Materiales • Nv. ${forgeMasteryLevel}${isAtMaxMastery ? ' (MÁX)' : ''}`,
      desc: 'Consulta tu alforja de minerales, catalizadores astrales y tu progreso de Maestría en la Gran Fragua.',
      iconCandidates: getForgeIconCandidates(['icono_forja_materiales']),
    },
  ];

  const selectedSec = forgeSections.find((s) => s.id === forgeTab) || forgeSections[0];

  const openSectionModal = (tabId: typeof forgeTab) => {
    if (isSectionModalOpenRef.current) return;
    isSectionModalOpenRef.current = true;
    gameAudio.playConfirmSelect();
    if (
      tabId === 'RECETAS_ORBES' &&
      selectedForgeCatalystRef.current &&
      FORGE_MATERIALS[selectedForgeCatalystRef.current]?.bonusSlots
    ) {
      selectedForgeCatalystRef.current = null;
      setSelectedForgeCatalyst(null);
    }
    setForgeTab(tabId);
    setIsSectionModalOpen(true);
  };

  const closeSectionModal = () => {
    isSectionModalOpenRef.current = false;
    setIsSectionModalOpen(false);
  };

  const forgeBackProps = {
    glowRgba: 'rgba(168, 85, 247, 0.55)',
    insetGlowRgba: 'rgba(168, 85, 247, 0.35)',
    hoverTextClass: 'group-hover:text-purple-300',
  };

  return (
    <MenuScreenShell
      positioning="absolute"
      zIndexClass="z-20"
      background={<FullscreenForgeBackground />}
    >
      {!isSectionModalOpen && (
        <>
          <MenuHeader
            eyebrow="GRAN FRAGUA DE DADOS Y ORBES"
            eyebrowColorClass="text-purple-300"
            eyebrowExtra={
              activeCampaignIndex === 3 ? (
                <span className="text-[8.5px] px-1.5 py-0.2 rounded-full bg-rose-500 text-white font-mono font-bold animate-pulse">
                  CAMPAÑA 4
                </span>
              ) : undefined
            }
            boxBorderClass="border-purple-500/50"
            title={selectedSec.title}
            titleColor={selectedSec.color}
            onBack={onClose}
            backButtonProps={forgeBackProps}
          />

          <MenuIconRail
            items={forgeSections.map((sec) => ({
              id: sec.id,
              title: sec.title,
              color: sec.color,
              cacheKey: `forge_sec_icon_${sec.id}`,
              candidateUrls: sec.iconCandidates,
            }))}
            activeId={forgeTab}
            isCompact={isCompact}
            variant="luminous"
            desktopSizeStyle={{ width: 'clamp(50px, 13vh, 78px)', height: 'clamp(50px, 13vh, 78px)' }}
            gapClassName="gap-3.5 sm:gap-5"
            onSelect={(id, e) => {
              const secId = id as typeof forgeTab;
              if (forgeTab === secId || e.detail >= 2) {
                openSectionModal(secId);
              } else {
                setForgeTab(secId);
                gameAudio.playCrispClick();
              }
            }}
            onHoverSelect={(id) => {
              setForgeTab(id as typeof forgeTab);
              gameAudio.playCrispClick();
            }}
          />

          <MenuFooterInfoPanel
            description={selectedSec.desc}
            badge={selectedSec.badge}
            color={selectedSec.color}
            borderClass="border-purple-500/40 hover:border-purple-400"
            onEnter={() => openSectionModal(selectedSec.id)}
          />
        </>
      )}

      {/* MODAL DETALLADO DE LA PANTALLA SELECCIONADA DE LA FORJA (reutiliza el único fondo de la Forja) */}
      <MenuSectionOverlay
        isOpen={isSectionModalOpen}
        onClose={closeSectionModal}
        contentClassName=""
        header={
          <MenuHeader
            eyebrow="GRAN FRAGUA DE DADOS Y ORBES"
            eyebrowColorClass="text-purple-300"
            boxBorderClass="border-purple-500/50"
            extraClassName="mb-2"
            title={selectedSec.title}
            titleColor={selectedSec.color}
            onBack={closeSectionModal}
            backButtonProps={forgeBackProps}
            stopPropagation
          />
        }
      >

            {/* SELECTOR DE CATALIZADOR OPCIONAL (EN RECETAS DE DADOS Y ORBES) */}
            {(forgeTab === 'RECETAS_DADOS' || forgeTab === 'RECETAS_ORBES') && (
              <div className={`mb-4 p-3 rounded-2xl bg-black/80 border border-purple-500/40 shadow-lg ${blurMd}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">🌟</span>
                    <div>
                      <h4 className="font-serif font-black text-xs text-amber-300">
                        CATALIZADOR DE IMBUICIÓN ASTRAL (OPCIONAL)
                      </h4>
                      <p className="text-[10px] text-slate-400 font-sans">
                        {forgeTab === 'RECETAS_ORBES'
                          ? 'Garantiza 100% éxito o añade bonificaciones de salud y ataque al orbe (los de estadísticas se preservan si falla).'
                          : 'Garantiza 100% éxito o añade bonificaciones de salud, ataque y ranuras (los de estadísticas se preservan si falla).'}
                      </p>
                    </div>
                  </div>
                  {selectedForgeCatalyst && (
                    <button
                      type="button"
                      onClick={() => setSelectedForgeCatalyst(null)}
                      className="text-[10px] font-mono text-rose-400 hover:text-rose-300 underline cursor-pointer"
                    >
                      Quitar Catalizador
                    </button>
                  )}
                </div>

                <div className={`grid gap-2 ${forgeTab === 'RECETAS_ORBES' ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                  {Object.values(FORGE_MATERIALS)
                    .filter((m) => m.isCatalyst && (forgeTab !== 'RECETAS_ORBES' || !m.bonusSlots))
                    .map((cat) => {
                      const owned = forgeInventory[cat.id] || 0;
                      const isSelected = selectedForgeCatalyst === cat.id;
                      const catImgUrls = getForgeMaterialImageUrls(cat.id, cat.name);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          disabled={owned <= 0}
                          onClick={() => {
                            if (owned <= 0) return;
                            setSelectedForgeCatalyst(isSelected ? null : cat.id);
                            gameAudio.playCrispClick();
                          }}
                          className={`p-2 rounded-xl border text-left transition relative flex flex-col justify-between ${
                            isSelected
                              ? 'bg-amber-950/70 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                              : owned > 0
                              ? 'bg-slate-950/80 border-slate-800 hover:border-slate-600 cursor-pointer'
                              : 'bg-black/40 border-slate-900 opacity-40 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div className="w-7 h-7 rounded-lg bg-black/80 border border-slate-700/80 overflow-hidden shrink-0 flex items-center justify-center relative">
                              <CachedImage
                                cacheKey={`forge_cat_${cat.id}`}
                                candidateUrls={catImgUrls}
                                alt={cat.name}
                                className="w-full h-full object-cover"
                              />
                              <span className="text-sm absolute inset-0 flex items-center justify-center -z-10">{cat.icon}</span>
                            </div>
                            <span className="text-[10px] font-mono font-bold text-amber-300">
                              x{owned}
                            </span>
                          </div>
                          <span
                            className="font-serif font-bold text-[11px] truncate block"
                            style={{ color: cat.rarityColor }}
                          >
                            {cat.name.split(' ')[0]} {cat.name.split(' ')[1] || ''}
                          </span>
                          <span className="text-[9px] text-cyan-300 font-mono mt-0.5 block">
                            {cat.guaranteesSuccess && '100% Éxito'}
                            {cat.bonusHp ? `+${cat.bonusHp} HP` : ''}
                            {cat.bonusAtk ? `+${cat.bonusAtk} ATK` : ''}
                            {cat.bonusSlots ? `+${cat.bonusSlots} Ranura` : ''}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 1. RECETAS DE DADOS */}
            {forgeTab === 'RECETAS_DADOS' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pb-4">
                {FORGE_RECIPES.filter((r) => r.type === 'DIE').map((recipe) => {
                  const missingMats = recipe.requiredMaterials.filter(
                    (m) => (forgeInventory[m.materialId] || 0) < m.amount
                  );
                  const canCraft = missingMats.length === 0;

                  const masteryBonus = (forgeMasteryLevel - 1) * 5;
                  const isGuaranteed = Boolean(activeCatalyst?.guaranteesSuccess);
                  const effectiveRate = isGuaranteed
                    ? 100
                    : Math.min(100, recipe.baseSuccessRate + masteryBonus);
                  const recipeRarityName =
                    recipe.id === 'recipe_die_legendary'
                      ? RARIDADES.LEGENDARIO.name
                      : recipe.id === 'recipe_die_epic'
                      ? RARIDADES.EPICO.name
                      : RARIDADES.RARO.name;
                  const candidateUrls = getDieImageCandidateUrls(
                    recipe.resultPreview.name,
                    recipe.id,
                    recipeRarityName
                  );

                  return (
                    <div
                      key={recipe.id}
                      className={`p-3.5 rounded-2xl bg-black/85 border flex flex-col justify-between shadow-lg hover:border-purple-400 transition group ${blurMd}`}
                      style={{ borderColor: `${recipe.resultPreview.color}60` }}
                    >
                      <div>
                        <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-slate-800/80 overflow-hidden relative mb-2.5 flex items-center justify-center">
                          <CachedImage
                            cacheKey={`forge_die_recipe_${recipe.id}`}
                            candidateUrls={candidateUrls}
                            alt={recipe.resultPreview.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <span
                            className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-serif font-bold border bg-black/80"
                            style={{ borderColor: recipe.resultPreview.color, color: recipe.resultPreview.color }}
                          >
                            {recipe.resultPreview.details}
                          </span>
                        </div>

                        <h5 className="font-serif font-bold text-xs sm:text-sm text-slate-100 group-hover:text-amber-300 transition truncate mb-1">
                          {recipe.resultPreview.name}
                        </h5>
                        <p
                          style={{ fontSize: `${descFontSize}px` }}
                          className="text-[11px] text-slate-300 font-sans leading-snug mb-2"
                        >
                          {recipe.description}
                        </p>

                        <div className="flex items-center justify-between bg-black/70 px-2.5 py-1 rounded-xl border border-slate-800 mb-2 text-[10.5px]">
                          <span className="text-slate-400 font-serif">Tasa de Éxito:</span>
                          <span
                            className={`font-mono font-bold ${
                              effectiveRate >= 100
                                ? 'text-yellow-400'
                                : effectiveRate >= 80
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }`}
                          >
                            {isGuaranteed ? '100% GARANTIZADO' : `${effectiveRate}%`}
                          </span>
                        </div>

                        <div className="bg-black/80 rounded-xl p-2 border border-slate-800 space-y-1 mb-2">
                          <span className="text-[9.5px] font-serif font-bold text-slate-400 block mb-0.5">
                            Requisitos:
                          </span>
                          {recipe.requiredMaterials.map((req) => {
                            const matInfo = FORGE_MATERIALS[req.materialId];
                            const currentOwned = forgeInventory[req.materialId] || 0;
                            const hasEnough = currentOwned >= req.amount;
                            return (
                              <div
                                key={req.materialId}
                                className={`flex items-center justify-between text-[10px] ${
                                  hasEnough ? 'text-slate-300' : 'text-rose-400 font-bold'
                                }`}
                              >
                                <span>
                                  {matInfo?.icon} {matInfo?.name.split(' ')[0]}
                                </span>
                                <span className="font-mono">
                                  {currentOwned} / {req.amount}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                        <span className="text-[10px] font-serif text-slate-400">
                          {canCraft ? 'Listo para forjar' : 'Faltan materiales'}
                        </span>
                        <button
                          type="button"
                          disabled={!canCraft}
                          onClick={() => {
                            if (!canCraft) return;

                            const {
                              aborted,
                              isSuccess,
                              expGained,
                              didLevelUpMastery,
                              newMasteryLevel,
                              catalystSnapshot,
                              isGuaranteed: resolvedGuaranteed,
                            } = resolveForgeAttempt(recipe);
                            if (aborted) return;

                            const masteryLevelUpSuffix = didLevelUpMastery
                              ? newMasteryLevel >= MAX_FORGE_MASTERY_LEVEL
                                ? ` ¡MAESTRÍA MÁXIMA Nv.${newMasteryLevel}/${MAX_FORGE_MASTERY_LEVEL}!`
                                : ` ¡Subiste a Maestría Nv.${newMasteryLevel} (+5% éxito)!`
                              : '';

                            if (isSuccess) {
                              setForgeTotalSuccesses((prev) => prev + 1);
                              const bonusHpFromCat = catalystSnapshot?.bonusHp || 0;
                              const bonusAtkFromCat = catalystSnapshot?.bonusAtk || 0;
                              const bonusSlotsFromCat = catalystSnapshot?.bonusSlots || 0;

                              const forgedRarity =
                                recipe.id === 'recipe_die_legendary'
                                  ? RARIDADES.LEGENDARIO
                                  : recipe.id === 'recipe_die_epic'
                                  ? RARIDADES.EPICO
                                  : RARIDADES.RARO;
                              const forgedLevel =
                                recipe.id === 'recipe_die_legendary'
                                  ? 4
                                  : recipe.id === 'recipe_die_epic'
                                  ? 3
                                  : 2;
                              const forgedBaseSlots = forgedRarity.slots + 1;
                              const newDie: DieData = {
                                id: `d_forge_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                                name:
                                  recipe.resultPreview.name +
                                  (catalystSnapshot ? ` [${catalystSnapshot.name.split(' ')[0]}]` : ''),
                                rarity: {
                                  ...forgedRarity,
                                  slots: forgedBaseSlots + bonusSlotsFromCat,
                                },
                                level: forgedLevel,
                                attachedOrbs: [],
                                enMazo: false,
                                bonusHp: bonusHpFromCat,
                                bonusAtk: bonusAtkFromCat,
                              };
                              setPlayerDeck((prev) => [...prev, newDie]);
                              gameAudio.playVictoryFanfare();
                              openForgeResultModal({
                                success: true,
                                title: resolvedGuaranteed ? '¡FORJA ASTRAL GARANTIZADA!' : '¡FORJA EXITOSA!',
                                itemName: newDie.name,
                                itemDetails: `${recipe.resultPreview.details}${bonusSlotsFromCat ? ' • +1 Ranura Extra' : ''}${bonusHpFromCat ? ` • +${bonusHpFromCat} HP` : ''}${bonusAtkFromCat ? ` • +${bonusAtkFromCat} ATK` : ''}`,
                                color: recipe.resultPreview.color,
                                icon: '🎲',
                                expGained,
                                message: catalystSnapshot
                                  ? catalystSnapshot.guaranteesSuccess
                                    ? `¡El catalizador ${catalystSnapshot.name} garantizó la forja a la perfección!`
                                    : `¡El catalizador ${catalystSnapshot.name} imbuyó el dado con poder adicional!`
                                  : '¡La aleación mágica se ha consolidado a la perfección en el yunque!',
                                itemType: 'DIE',
                                itemId: newDie.id,
                                itemRarity: forgedRarity.name,
                              });
                              if (triggerNotification) {
                                triggerNotification(
                                  `¡ÉXITO EN LA FORJA! Has creado: ${newDie.name}.${masteryLevelUpSuffix}`,
                                  didLevelUpMastery ? '#fbbf24' : recipe.resultPreview.color
                                );
                              }
                            } else {
                              gameAudio.playErrorBuzz();
                              const preservedCatalystNote = catalystSnapshot
                                ? ` Tu catalizador ${catalystSnapshot.name} fue preservado.`
                                : '';
                              openForgeResultModal({
                                success: false,
                                title: '¡FALLO EN LA FORJA!',
                                itemName: recipe.resultPreview.name,
                                itemDetails: 'Los materiales base se disiparon durante el proceso',
                                color: '#ef4444',
                                icon: '💥',
                                expGained,
                                message: `La aleación se desestabilizó y colapsó.${preservedCatalystNote}${expGained > 0 ? ' Has ganado Experiencia de Maestría.' : ''}${masteryLevelUpSuffix}`,
                                itemType: 'DIE',
                                itemId: recipe.id,
                              });
                              if (triggerNotification) {
                                triggerNotification(
                                  expGained > 0
                                    ? `¡FALLO EN LA FORJA! La aleación se desestabilizó.${preservedCatalystNote} Ganaste +${expGained} EXP de Maestría.${masteryLevelUpSuffix}`
                                    : `¡FALLO EN LA FORJA! La aleación se desestabilizó.${preservedCatalystNote}`,
                                  didLevelUpMastery ? '#fbbf24' : '#ef4444'
                                );
                              }
                            }
                          }}
                          className={`py-1.5 px-4 rounded-full font-serif font-bold text-xs tracking-wider border shadow transition transform active:scale-95 ${
                            canCraft
                              ? 'bg-slate-900 hover:bg-slate-800 text-purple-200 border-purple-500/50 cursor-pointer'
                              : 'bg-black/50 text-slate-600 border-slate-800 cursor-not-allowed'
                          }`}
                        >
                          Forjar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 2. RECETAS DE ORBES */}
            {forgeTab === 'RECETAS_ORBES' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pb-4">
                {FORGE_RECIPES.filter((r) => r.type === 'ORB').map((recipe) => {
                  const missingMats = recipe.requiredMaterials.filter(
                    (m) => (forgeInventory[m.materialId] || 0) < m.amount
                  );
                  const canCraft = missingMats.length === 0;

                  const masteryBonus = (forgeMasteryLevel - 1) * 5;
                  const isGuaranteed = Boolean(activeCatalyst?.guaranteesSuccess);
                  const effectiveRate = isGuaranteed
                    ? 100
                    : Math.min(100, recipe.baseSuccessRate + masteryBonus);
                  const orbElement = resolveOrbRecipeElement(recipe);
                  const candidateUrls = getOrbAllCandidateUrls(recipe.resultPreview.name, orbElement, recipe.id);

                  return (
                    <div
                      key={recipe.id}
                      className={`p-3.5 rounded-2xl bg-black/85 border flex flex-col justify-between shadow-lg hover:border-cyan-400 transition group ${blurMd}`}
                      style={{ borderColor: `${recipe.resultPreview.color}60` }}
                    >
                      <div>
                        <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-slate-800/80 overflow-hidden relative mb-2.5 flex items-center justify-center">
                          <CachedImage
                            cacheKey={`forge_orb_recipe_${recipe.id}`}
                            candidateUrls={candidateUrls}
                            alt={recipe.resultPreview.name}
                            className="w-full h-full object-contain filter drop-shadow-[0_0_15px_rgba(56,189,248,0.4)] group-hover:scale-105 transition-transform duration-300"
                          />
                          <span
                            className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-serif font-bold border bg-black/80"
                            style={{ borderColor: recipe.resultPreview.color, color: recipe.resultPreview.color }}
                          >
                            {recipe.resultPreview.details}
                          </span>
                        </div>

                        <h5 className="font-serif font-bold text-xs sm:text-sm text-slate-100 group-hover:text-cyan-300 transition truncate mb-1">
                          {recipe.resultPreview.name}
                        </h5>
                        <p
                          style={{ fontSize: `${descFontSize}px` }}
                          className="text-[11px] text-cyan-300 font-sans leading-snug mb-2"
                        >
                          {recipe.description}
                        </p>

                        <div className="flex items-center justify-between bg-black/70 px-2.5 py-1 rounded-xl border border-slate-800 mb-2 text-[10.5px]">
                          <span className="text-slate-400 font-serif">Tasa de Éxito:</span>
                          <span
                            className={`font-mono font-bold ${
                              effectiveRate >= 100
                                ? 'text-yellow-400'
                                : effectiveRate >= 80
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }`}
                          >
                            {isGuaranteed ? '100% GARANTIZADO' : `${effectiveRate}%`}
                          </span>
                        </div>

                        <div className="bg-black/80 rounded-xl p-2 border border-slate-800 space-y-1 mb-2">
                          <span className="text-[9.5px] font-serif font-bold text-slate-400 block mb-0.5">
                            Requisitos:
                          </span>
                          {recipe.requiredMaterials.map((req) => {
                            const matInfo = FORGE_MATERIALS[req.materialId];
                            const currentOwned = forgeInventory[req.materialId] || 0;
                            const hasEnough = currentOwned >= req.amount;
                            return (
                              <div
                                key={req.materialId}
                                className={`flex items-center justify-between text-[10px] ${
                                  hasEnough ? 'text-slate-300' : 'text-rose-400 font-bold'
                                }`}
                              >
                                <span>
                                  {matInfo?.icon} {matInfo?.name.split(' ')[0]}
                                </span>
                                <span className="font-mono">
                                  {currentOwned} / {req.amount}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                        <span className="text-[10px] font-serif text-slate-400">
                          {canCraft ? 'Listo para cristalizar' : 'Faltan materiales'}
                        </span>
                        <button
                          type="button"
                          disabled={!canCraft}
                          onClick={() => {
                            if (!canCraft) return;

                            const {
                              aborted,
                              isSuccess,
                              expGained,
                              didLevelUpMastery,
                              newMasteryLevel,
                              catalystSnapshot,
                              isGuaranteed: resolvedGuaranteed,
                            } = resolveForgeAttempt(recipe);
                            if (aborted) return;

                            const masteryLevelUpSuffix = didLevelUpMastery
                              ? newMasteryLevel >= MAX_FORGE_MASTERY_LEVEL
                                ? ` ¡MAESTRÍA MÁXIMA Nv.${newMasteryLevel}/${MAX_FORGE_MASTERY_LEVEL}!`
                                : ` ¡Subiste a Maestría Nv.${newMasteryLevel} (+5% éxito)!`
                              : '';

                            if (isSuccess) {
                              setForgeTotalSuccesses((prev) => prev + 1);
                              const bonusHpFromCat = catalystSnapshot?.bonusHp || 0;
                              const bonusAtkFromCat = catalystSnapshot?.bonusAtk || 0;
                              const baseHp = recipe.orbStats?.bonusHp ?? (recipe.id === 'recipe_orb_escudo_titan' ? 6 : 3);
                              const baseAtk = recipe.orbStats?.bonusAtk ?? (recipe.id === 'recipe_orb_vampirico' ? 2 : 1);
                              const catalystEffectParts = [
                                bonusHpFromCat > 0 ? `+${bonusHpFromCat} HP` : '',
                                bonusAtkFromCat > 0 ? `+${bonusAtkFromCat} ATK` : '',
                              ].filter(Boolean);
                              const updatedEffect =
                                catalystEffectParts.length > 0
                                  ? `${recipe.resultPreview.details} (${catalystEffectParts.join(' / ')} Catalizador)`
                                  : recipe.resultPreview.details;

                              const newOrb: Orb = {
                                id: `o_forge_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                                templateId: recipe.id,
                                name:
                                  recipe.resultPreview.name +
                                  (catalystSnapshot ? ` [${catalystSnapshot.name.split(' ')[0]}]` : ''),
                                element: orbElement,
                                effect: updatedEffect,
                                price: recipe.orbStats?.price ?? 250,
                                bonusHp: baseHp + bonusHpFromCat,
                                bonusAtk: baseAtk + bonusAtkFromCat,
                              };
                              setOrbBank((prev) => [...prev, newOrb]);
                              gameAudio.playVictoryFanfare();
                              openForgeResultModal({
                                success: true,
                                title: resolvedGuaranteed ? '¡CRISTALIZACIÓN ASTRAL GARANTIZADA!' : '¡CRISTALIZACIÓN EXITOSA!',
                                itemName: newOrb.name,
                                itemDetails: newOrb.effect,
                                color: recipe.resultPreview.color,
                                icon: '🔮',
                                expGained,
                                message: catalystSnapshot
                                  ? catalystSnapshot.guaranteesSuccess
                                    ? `¡El catalizador ${catalystSnapshot.name} garantizó la cristalización a la perfección!`
                                    : bonusHpFromCat > 0 || bonusAtkFromCat > 0
                                    ? `¡El catalizador ${catalystSnapshot.name} potenció las estadísticas del orbe!`
                                    : '¡La energía elemental ha sido canalizada y cristalizada en la esfera!'
                                  : '¡La energía elemental ha sido canalizada y cristalizada en la esfera!',
                                itemType: 'ORB',
                                itemId: newOrb.id,
                                itemTemplateId: newOrb.templateId,
                                itemElement: newOrb.element,
                              });
                              if (triggerNotification) {
                                triggerNotification(
                                  `¡CRISTALIZACIÓN EXITOSA! Has creado: ${newOrb.name}.${masteryLevelUpSuffix}`,
                                  didLevelUpMastery ? '#fbbf24' : recipe.resultPreview.color
                                );
                              }
                            } else {
                              gameAudio.playErrorBuzz();
                              const preservedCatalystNote = catalystSnapshot
                                ? ` Tu catalizador ${catalystSnapshot.name} fue preservado.`
                                : '';
                              openForgeResultModal({
                                success: false,
                                title: '¡FALLO AL CRISTALIZAR!',
                                itemName: recipe.resultPreview.name,
                                itemDetails: 'Los materiales base no pudieron contener la resonancia astral',
                                color: '#ef4444',
                                icon: '💥',
                                expGained,
                                message: `La energía cósmica colapsó antes de solidificar.${preservedCatalystNote}${expGained > 0 ? ' Has ganado Experiencia de Maestría.' : ''}${masteryLevelUpSuffix}`,
                                itemType: 'ORB',
                                itemId: recipe.id,
                                itemTemplateId: recipe.id,
                                itemElement: orbElement,
                              });
                              if (triggerNotification) {
                                triggerNotification(
                                  expGained > 0
                                    ? `¡FALLO AL CRISTALIZAR! La energía astral colapsó.${preservedCatalystNote} Ganaste +${expGained} EXP de Maestría.${masteryLevelUpSuffix}`
                                    : `¡FALLO AL CRISTALIZAR! La energía astral colapsó.${preservedCatalystNote}`,
                                  didLevelUpMastery ? '#fbbf24' : '#ef4444'
                                );
                              }
                            }
                          }}
                          className={`py-1.5 px-4 rounded-full font-serif font-bold text-xs tracking-wider border shadow transition transform active:scale-95 ${
                            canCraft
                              ? 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/50 cursor-pointer'
                              : 'bg-black/50 text-slate-600 border-slate-800 cursor-not-allowed'
                          }`}
                        >
                          Cristalizar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 3. MATERIALES */}
            {forgeTab === 'INVENTARIO' && (
              <div className="space-y-4 pb-4">
                <div className={`p-3.5 bg-purple-950/60 border border-purple-500/50 rounded-2xl text-xs text-slate-200 leading-relaxed font-sans ${blurMd}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-500/30 pb-2.5 mb-2.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-serif font-black text-amber-300">
                          Maestría del Herrero: Nivel {forgeMasteryLevel}/{MAX_FORGE_MASTERY_LEVEL}
                        </span>
                        {isAtMaxMastery && (
                          <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-300 font-mono font-bold border border-amber-400/60">
                            NIVEL MÁXIMO
                          </span>
                        )}
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold border border-emerald-500/40">
                          +{(forgeMasteryLevel - 1) * 5}% Éxito Base
                        </span>
                      </div>
                      <span className="text-[9.5px] text-slate-300 font-sans block mt-0.5">
                        {isAtMaxMastery
                          ? `EXP de Forja: ${currentLevelExpCap} / ${currentLevelExpCap} (NIVEL MÁXIMO ${MAX_FORGE_MASTERY_LEVEL}/${MAX_FORGE_MASTERY_LEVEL})`
                          : `EXP de Forja: ${displayedMasteryExp} / ${currentLevelExpCap}`} • Forjas: {forgeTotalSuccesses}/{forgeTotalAttempts} exitosas
                        {forgeTotalAttempts > 0 ? ` (${Math.round((forgeTotalSuccesses / forgeTotalAttempts) * 100)}%)` : ''}
                      </span>
                    </div>
                    <div className="w-full sm:w-48 h-2 bg-slate-900/90 rounded-full border border-purple-400/40 overflow-hidden shadow-inner">
                      <div
                        className="h-full bg-gradient-to-r from-purple-500 to-indigo-400 transition-all duration-300 shadow-[0_0_8px_rgba(168,85,247,0.8)]"
                        style={{
                          width: `${isAtMaxMastery ? 100 : Math.min(100, (displayedMasteryExp / Math.max(1, currentLevelExpCap)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <strong>Sistema de Probabilidades y Maestría de la Forja:</strong>
                  <p className="mt-1 text-slate-300 text-[11px]">
                    La forja de artefactos de alta rareza no siempre está garantizada: las recetas poseen porcentajes base de éxito y fallo. Sin embargo, <strong>cada intento en el yunque otorga Experiencia de Maestría</strong> (+15 en acierto, +5 en fallo).
                  </p>
                  <p className="mt-1 text-amber-300 text-[11px] font-bold">
                    Al subir de Nivel de Maestría aumentas permanentemente un +5% la probabilidad de éxito en todas tus recetas hasta garantizar el 100% de efectividad en el taller.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {Object.values(FORGE_MATERIALS).map((mat) => {
                    const matImgUrls = getForgeMaterialImageUrls(mat.id, mat.name);
                    return (
                      <div
                        key={mat.id}
                        className={`p-3.5 rounded-2xl bg-black/85 border flex flex-col justify-between shadow-lg ${blurMd}`}
                        style={{ borderColor: `${mat.rarityColor}50` }}
                      >
                        <div>
                          <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-slate-800/80 overflow-hidden relative mb-2.5 flex items-center justify-center">
                            <CachedImage
                              cacheKey={`forge_mat_card_${mat.id}`}
                              candidateUrls={matImgUrls}
                              alt={mat.name}
                              className="w-full h-full object-cover"
                            />
                            <span className="text-3xl absolute inset-0 flex items-center justify-center -z-10">{mat.icon}</span>
                            <span
                              className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-serif font-bold border bg-black/80"
                              style={{ borderColor: mat.rarityColor, color: mat.rarityColor }}
                            >
                              {mat.category === 'CATALYST' ? 'CATALIZADOR' : mat.category}
                            </span>
                          </div>

                          <h5
                            className="font-serif font-bold text-xs sm:text-sm truncate mb-1"
                            style={{ color: mat.rarityColor }}
                          >
                            {mat.name}
                          </h5>
                          <p
                            style={{ fontSize: `${descFontSize}px` }}
                            className="text-[11px] text-slate-300 font-sans leading-snug mb-2"
                          >
                            {mat.description}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
                          <span className="text-slate-400">En inventario:</span>
                          <span className="text-amber-300 font-mono">{forgeInventory[mat.id] || 0} unidades</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
      </MenuSectionOverlay>

      {/* MODAL INFORMATIVO DE RESULTADO DE FORJA (ÉXITO O FALLO) */}
      {forgeResultModal && (
        <div
          className={`fixed inset-0 bg-black/90 z-[195] overflow-y-auto touch-pan-y p-4 flex flex-col items-center justify-center ${blurMd} animate-fadeIn [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
          onClick={closeForgeResultModal}
        >
          <div
            className="m-auto max-w-sm w-full bg-black/95 border-2 rounded-3xl p-5 sm:p-6 shadow-[0_0_60px_rgba(0,0,0,0.95)] text-center flex flex-col items-center max-h-[92dvh] overflow-y-auto touch-pan-y pointer-events-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            style={{
              borderColor: forgeResultModal.color,
              boxShadow: `0 0 50px ${forgeResultModal.color}50`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="w-full h-40 sm:h-44 rounded-2xl border-2 overflow-hidden relative mb-3 shadow-[0_0_35px_rgba(0,0,0,0.9)] flex items-center justify-center bg-black/90"
              style={{
                borderColor: forgeResultModal.color,
                boxShadow: `0 0 30px ${forgeResultModal.color}60`,
              }}
            >
              {forgeResultModal.success ? (
                forgeResultModal.itemType === 'DIE' ? (
                  (() => {
                    const dieUrls = getDieImageCandidateUrls(
                      forgeResultModal.itemName,
                      forgeResultModal.itemId,
                      forgeResultModal.itemRarity
                    );
                    return (
                      <CachedImage
                        cacheKey={getDieImageCacheKey(
                          forgeResultModal.itemName,
                          forgeResultModal.itemId,
                          forgeResultModal.itemRarity
                        )}
                        candidateUrls={dieUrls}
                        alt={forgeResultModal.itemName}
                        className="w-full h-full object-contain filter drop-shadow-[0_0_20px_rgba(255,255,255,0.3)] transform scale-105"
                      />
                    );
                  })()
                ) : (
                  (() => {
                    const orbUrls = getOrbAllCandidateUrls(
                      forgeResultModal.itemName,
                      forgeResultModal.itemElement || 'Oscuro',
                      forgeResultModal.itemTemplateId || forgeResultModal.itemId
                    );
                    return (
                      <CachedImage
                        cacheKey={`forge_res_orb_${forgeResultModal.itemId || forgeResultModal.itemName}`}
                        candidateUrls={orbUrls}
                        alt={forgeResultModal.itemName}
                        className="w-full h-full object-contain filter drop-shadow-[0_0_20px_rgba(168,85,247,0.4)] transform scale-105"
                      />
                    );
                  })()
                )
              ) : (
                (() => {
                  const failUrls = getForgeFailImageUrls(forgeResultModal.itemType === 'ORB' ? 'ORB' : 'DIE');
                  return (
                    <div className="relative w-full h-full flex items-center justify-center">
                      <CachedImage
                        cacheKey={`forge_fail_${forgeResultModal.itemType}`}
                        candidateUrls={failUrls}
                        alt={forgeResultModal.title}
                        className="w-full h-full object-contain filter drop-shadow-[0_0_25px_rgba(239,68,68,0.7)]"
                      />
                      <span className="text-5xl absolute -z-10 animate-bounce">{forgeResultModal.icon}</span>
                    </div>
                  );
                })()
              )}
            </div>

            <span
              className="text-[10px] font-mono uppercase tracking-widest font-bold px-3 py-0.5 rounded-full mb-1 border"
              style={{
                color: forgeResultModal.color,
                backgroundColor: `${forgeResultModal.color}15`,
                borderColor: `${forgeResultModal.color}40`,
              }}
            >
              {forgeResultModal.success ? 'RANGO DE ARTÍFICE' : 'INESTABILIDAD MATERIAL'}
            </span>

            <h3
              className="text-lg sm:text-xl font-black font-serif tracking-widest mb-1 leading-tight"
              style={{ color: forgeResultModal.color }}
            >
              {forgeResultModal.title}
            </h3>

            <div className="w-full bg-slate-950/90 p-3.5 rounded-2xl border border-slate-800 mb-3 text-center flex flex-col gap-1 shadow-inner">
              <span className="font-serif font-black text-sm text-slate-100">
                {forgeResultModal.itemName}
              </span>
              <span className="text-[11px] text-slate-400 font-sans leading-tight">
                {forgeResultModal.itemDetails}
              </span>
              <p className="text-[10px] text-slate-300 font-serif italic mt-1 border-t border-slate-800/80 pt-1.5">
                «{forgeResultModal.message}»
              </p>
            </div>

            <div className="w-full bg-purple-950/40 border border-purple-500/40 rounded-xl p-2 mb-4 flex items-center justify-between text-xs font-serif font-bold text-purple-200">
              <span>Experiencia de Maestría:</span>
              <span className="text-amber-300 font-mono">
                {forgeResultModal.expGained <= 0
                  ? `NIVEL MÁXIMO (${MAX_FORGE_MASTERY_LEVEL}/${MAX_FORGE_MASTERY_LEVEL})`
                  : isAtMaxMastery
                  ? `+${forgeResultModal.expGained} EXP • ¡NIVEL MÁXIMO!`
                  : `+${forgeResultModal.expGained} EXP`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                closeForgeResultModal();
                gameAudio.playCrispClick();
              }}
              className="w-full py-2.5 px-6 rounded-full font-serif font-black text-xs sm:text-sm tracking-wider uppercase transition transform active:scale-95 shadow-xl border cursor-pointer text-black"
              style={{
                backgroundColor: forgeResultModal.color,
                borderColor: '#ffffff',
                boxShadow: `0 0 20px ${forgeResultModal.color}80`,
              }}
            >
              {forgeResultModal.success ? 'RECOGER ARTÍCULO' : 'CONTINUAR'}
            </button>
          </div>
        </div>
      )}
    </MenuScreenShell>
  );
};

export default ForgeView;
