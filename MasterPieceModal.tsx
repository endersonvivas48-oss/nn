import React, { useState, useRef, useEffect } from 'react';
import { Orb } from './types';
import { gameAudio, isAndroidDevice, useCompactViewport } from './utils';
import { getOrbAllCandidateUrls, getOrbImageCacheKey } from './irvbeOrbImages';
import { getCachedVerifiedUrl } from './imageOptimizer';
import {
  MASTER_BACKGROUND_CANDIDATES,
  MASTER_AVATAR_CANDIDATES,
  getHaloCandidateUrls,
} from './masterImageMap';
import { CachedImage } from './CachedImage';
import {
  MenuScreenShell,
  MenuHeader,
  MenuIconRail,
  MenuFooterInfoPanel,
  MenuSectionOverlay,
  useEscapeLayer,
} from './MenuShell';
import {
  MASTER_HALOS_CATALOG,
  MASTER_TITLES_CATALOG,
  getHaloPassiveAtLevel,
  getSovereignRankTier,
  getTitlePassiveAtLevel,
  resolveSovereignPassiveStats,
} from './sovereignPassives';
import { hasShieldOrb } from './tacticalCombatFormulas';

import { MAIN_RAW as MAIN_RAW_BASE, MAIN_CDN as MAIN_CDN_BASE } from './assetSources';

export interface MasterCustomizationData {
  title: string;
  avatarColor: string;
  attachedOrbs: Orb[];
  orbSlots?: (Orb | null)[];
  unlockedTitles?: string[];
  unlockedHalos?: string[];
}

interface MasterPieceModalProps {
  playerName: string;
  playerLevel: number;
  maxPlayerHp?: number;
  masterAtkBonus?: number;
  masterStartingManaBonus?: number;
  masterShieldChargeLevel?: number;
  masterCustomization: MasterCustomizationData;
  onUpdateMasterCustomization: React.Dispatch<React.SetStateAction<MasterCustomizationData>>;
  orbBank: Orb[];
  onUpdateOrbBank: (updater: (prev: Orb[]) => Orb[]) => void;
  triggerNotification?: (text: string, color?: string) => void;
  onClose: () => void;
}

function getNormalizedOrbSlots(customization: MasterCustomizationData): (Orb | null)[] {
  if (Array.isArray(customization.orbSlots)) {
    return [0, 1, 2].map((idx) => customization.orbSlots![idx] ?? null);
  }
  const attached = customization.attachedOrbs || [];
  return [0, 1, 2].map((idx) => attached[idx] ?? null);
}

const AVATAR_COLORS = MASTER_HALOS_CATALOG;

function FullscreenMasterBackground() {
  const cachedBg = getCachedVerifiedUrl('master_throne');
  const candidateUrls = cachedBg
    ? [cachedBg, ...MASTER_BACKGROUND_CANDIDATES.filter((u) => u !== cachedBg)]
    : MASTER_BACKGROUND_CANDIDATES;

  return (
    <CachedImage
      cacheKey="master_throne"
      candidateUrls={candidateUrls}
      alt="Trono del Rey Soberano"
      loading="eager"
      className="absolute inset-0 w-full h-full object-cover object-center filter brightness-90 contrast-105 transition-opacity duration-300 pointer-events-none select-none"
    />
  );
}

export function MasterPieceModal({
  playerName,
  playerLevel,
  maxPlayerHp = 20,
  masterAtkBonus = 0,
  masterStartingManaBonus = 0,
  masterShieldChargeLevel = 0,
  masterCustomization,
  onUpdateMasterCustomization,
  orbBank,
  onUpdateOrbBank,
  triggerNotification,
  onClose,
}: MasterPieceModalProps) {
  const [activeTab, setActiveTab] = useState<'IDENTIDAD' | 'AUREOLA' | 'ORBES'>('IDENTIDAD');
  const [isSectionModalOpen, setIsSectionModalOpen] = useState<boolean>(false);
  const isSectionModalOpenRef = useRef<boolean>(false);
  isSectionModalOpenRef.current = isSectionModalOpen;

  useEscapeLayer({
    capture: true,
    onEscape: (e) => {
      if (isSectionModalOpenRef.current) {
        e.preventDefault();
        e.stopPropagation();
        gameAudio.playCrispClick();
        isSectionModalOpenRef.current = false;
        setIsSectionModalOpen(false);
      }
    },
  });
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
  const selectedSlotIndexRef = useRef<number | null>(selectedSlotIndex);
  selectedSlotIndexRef.current = selectedSlotIndex;
  const masterCustomizationRef = useRef<MasterCustomizationData>(masterCustomization);
  masterCustomizationRef.current = masterCustomization;
  const orbBankRef = useRef<Orb[]>(orbBank);
  orbBankRef.current = orbBank;
  const isCompact = useCompactViewport(460, 640);
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  const maxSlots = playerLevel >= 7 ? 3 : playerLevel >= 5 ? 2 : playerLevel >= 3 ? 1 : 0;
  const nextSlotUnlockLevel = playerLevel < 3 ? 3 : playerLevel < 5 ? 5 : playerLevel < 7 ? 7 : null;

  const totalStats = masterCustomization.attachedOrbs.reduce(
    (acc, orb) => {
      acc.hp += orb.bonusHp || 0;
      acc.atk += orb.bonusAtk || 0;
      return acc;
    },
    { hp: 0, atk: 0 }
  );

  const unlockedTitlesList = masterCustomization.unlockedTitles || [];
  const unlockedHalosSet = new Set(
    (masterCustomization.unlockedHalos || []).map((h) => h.toLowerCase())
  );
  const isTitleUnlocked = (titleName: string) => unlockedTitlesList.includes(titleName);
  const isHaloUnlocked = (hex: string) => unlockedHalosSet.has(hex.toLowerCase());

  const equippedTitle =
    masterCustomization.title && isTitleUnlocked(masterCustomization.title)
      ? masterCustomization.title
      : '';
  const equippedHaloColor =
    masterCustomization.avatarColor && isHaloUnlocked(masterCustomization.avatarColor)
      ? masterCustomization.avatarColor
      : '';
  const uiAccentColor = equippedHaloColor || '#38bdf8';

  const sovereignPassives = resolveSovereignPassiveStats(
    equippedTitle || undefined,
    equippedHaloColor || undefined,
    playerLevel
  );
  const rankTier = getSovereignRankTier(playerLevel);
  const rankLabel = rankTier === 3 ? 'Rango III (Nv.12+)' : rankTier === 2 ? 'Rango II (Nv.6-11)' : 'Rango I (Nv.1-5)';
  const effectiveRealHp = maxPlayerHp + totalStats.hp + sovereignPassives.bonusHp;
  const effectiveRealAtk = 6 + masterAtkBonus + totalStats.atk + sovereignPassives.bonusAtk;
  const effectiveStartingMana = Math.min(10, masterStartingManaBonus + sovereignPassives.startingManaBonus);
  const effectiveStartingShields =
    masterShieldChargeLevel +
    (hasShieldOrb(masterCustomization.attachedOrbs) ? 1 : 0) +
    sovereignPassives.startingShieldCharges;
  const effectiveMasterMove = 1 + sovereignPassives.masterExtraMove;

  const cachedAvatar = getCachedVerifiedUrl('master_avatar');
  const avatarCandidates = cachedAvatar
    ? [cachedAvatar, ...MASTER_AVATAR_CANDIDATES.filter((u) => u !== cachedAvatar)]
    : MASTER_AVATAR_CANDIDATES;

  const orbSlots = getNormalizedOrbSlots(masterCustomization);
  const currentHaloUrls = equippedHaloColor ? getHaloCandidateUrls(equippedHaloColor) : [];
  const cachedHalo = equippedHaloColor ? getCachedVerifiedUrl(`halo_${equippedHaloColor}`) : '';
  const haloCandidates = cachedHalo
    ? [cachedHalo, ...currentHaloUrls.filter((u) => u !== cachedHalo)]
    : currentHaloUrls;

  const getMasterIconCandidates = (primaryNames: string[]) => {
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

  const masterSections = [
    {
      id: 'IDENTIDAD' as const,
      title: 'REY SOBERANO',
      sub: `Comandante ${playerName} • Nivel ${playerLevel}`,
      color: uiAccentColor,
      badge: `${effectiveRealHp} HP • ${effectiveRealAtk} ATK • ${unlockedTitlesList.length}/${MASTER_TITLES_CATALOG.length} Títulos`,
      desc: 'Equipa los títulos heráldicos desbloqueados en campañas y hazañas para activar pasivas permanentes.',
      iconCandidates: getMasterIconCandidates(['icono_ficha_maestra']),
    },
    {
      id: 'AUREOLA' as const,
      title: 'AUREOLA ELEMENTAL',
      sub:
        AVATAR_COLORS.find((c) => c.hex.toLowerCase() === equippedHaloColor.toLowerCase())?.label ||
        'Sin Aureola Equipada',
      color: '#fbbf24',
      badge: `${unlockedHalosSet.size}/${MASTER_HALOS_CATALOG.length} Aureolas Desbloqueadas`,
      desc: 'Desbloquea aureolas elementales superando retos y actívalas para rodear a tu Soberano en el tablero 3D.',
      iconCandidates: getMasterIconCandidates(['icono_forja_orbes']),
    },
    {
      id: 'ORBES' as const,
      title: 'RANURAS DE ORBES',
      sub: 'Engarce de Poder Permanente',
      color: '#a855f7',
      badge: `${masterCustomization.attachedOrbs.length}/${maxSlots} Ranuras • ${orbBank.length} Orbes`,
      desc: 'Engarza orbes elementales directamente en tu Rey Soberano para potenciar permanentemente su salud y ataque.',
      iconCandidates: getMasterIconCandidates(['icono_taller_orbes']),
    },
  ];

  const selectedSec = masterSections.find((s) => s.id === activeTab) || masterSections[0];

  const openSectionModal = (tabId: typeof activeTab) => {
    if (isSectionModalOpenRef.current) return;
    isSectionModalOpenRef.current = true;
    gameAudio.playConfirmSelect();
    setActiveTab(tabId);
    setIsSectionModalOpen(true);
  };

  const closeSectionModal = () => {
    isSectionModalOpenRef.current = false;
    setIsSectionModalOpen(false);
  };

  const handleEquipOrb = (orbToEquip: Orb) => {
    if (orbToEquip.minHeroLevel && playerLevel < orbToEquip.minHeroLevel) {
      gameAudio.playErrorBuzz();
      if (triggerNotification) {
        triggerNotification(
          `🔒 Requiere que tu héroe alcance el Nivel ${orbToEquip.minHeroLevel} para poder engarzar el ${orbToEquip.name}.`,
          '#f59e0b'
        );
      }
      return;
    }

    const liveBank = orbBankRef.current;
    const liveBankIdx =
      liveBank.indexOf(orbToEquip) !== -1
        ? liveBank.indexOf(orbToEquip)
        : orbToEquip.id
        ? liveBank.findIndex((o) => o.id === orbToEquip.id)
        : -1;
    // Bloqueo síncrono contra doble tap: si el orbe ya salió del banco en este render, ignorar
    if (liveBankIdx === -1) return;

    const liveOrbToEquip = liveBank[liveBankIdx];
    const liveCustom = masterCustomizationRef.current;
    const liveSlots = getNormalizedOrbSlots(liveCustom);
    // Bloqueo síncrono contra doble tap por referencia de objeto exacta
    if (liveSlots.some((slotOrb) => slotOrb === liveOrbToEquip)) {
      return;
    }

    let targetSlot = selectedSlotIndexRef.current;
    if (targetSlot === null || targetSlot >= maxSlots) {
      const firstFree = [0, 1, 2].slice(0, maxSlots).find((idx) => !liveSlots[idx]);
      if (firstFree === undefined) {
        gameAudio.playErrorBuzz();
        if (triggerNotification) {
          triggerNotification(
            '⚠️ Todas las ranuras están ocupadas. Pulsa "Quitar" en una ranura antes de engarzar otro orbe.',
            '#f59e0b'
          );
        }
        return;
      }
      targetSlot = firstFree;
    }

    if (targetSlot >= maxSlots) return;

    const existingOrb = liveSlots[targetSlot];
    const collidesInOtherSlot = Boolean(
      liveOrbToEquip.id &&
        liveSlots.some((slotOrb, idx) => idx !== targetSlot && slotOrb?.id === liveOrbToEquip.id)
    );
    const orbForSlot: Orb =
      !liveOrbToEquip.id || collidesInOtherSlot
        ? {
            ...liveOrbToEquip,
            templateId: liveOrbToEquip.templateId || liveOrbToEquip.id,
            id: `o_meq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          }
        : liveOrbToEquip;

    const nextSlots = [...liveSlots];
    nextSlots[targetSlot] = orbForSlot;

    const nextCustom: MasterCustomizationData = {
      ...liveCustom,
      orbSlots: nextSlots,
      attachedOrbs: nextSlots.filter((o): o is Orb => Boolean(o)),
    };
    masterCustomizationRef.current = nextCustom;

    const filteredLiveBank = liveBank.filter((_, idx) => idx !== liveBankIdx);
    let returnedExistingOrb: Orb | null = null;
    if (existingOrb && !filteredLiveBank.includes(existingOrb)) {
      const hasExistingCollision = Boolean(
        existingOrb.id && filteredLiveBank.some((o) => o.id === existingOrb.id)
      );
      returnedExistingOrb =
        !existingOrb.id || hasExistingCollision
          ? {
              ...existingOrb,
              templateId: existingOrb.templateId || existingOrb.id,
              id: `o_msw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            }
          : existingOrb;
    }
    orbBankRef.current = returnedExistingOrb
      ? [...filteredLiveBank, returnedExistingOrb]
      : filteredLiveBank;

    selectedSlotIndexRef.current = null;
    setSelectedSlotIndex(null);
    onUpdateMasterCustomization((prev) => ({
      ...prev,
      orbSlots: nextSlots,
      attachedOrbs: nextSlots.filter((o): o is Orb => Boolean(o)),
    }));

    onUpdateOrbBank((prev) => {
      const refIdx = prev.indexOf(liveOrbToEquip);
      const targetIdx =
        refIdx !== -1
          ? refIdx
          : liveOrbToEquip.id
          ? prev.findIndex((o) => o.id === liveOrbToEquip.id)
          : -1;
      if (targetIdx === -1) return prev;

      const filtered = prev.filter((_, idx) => idx !== targetIdx);
      if (!returnedExistingOrb || filtered.includes(returnedExistingOrb)) {
        return filtered;
      }
      if (returnedExistingOrb.id && filtered.some((o) => o.id === returnedExistingOrb!.id)) {
        return [
          ...filtered,
          {
            ...returnedExistingOrb,
            templateId: returnedExistingOrb.templateId || returnedExistingOrb.id,
            id: `o_msw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          },
        ];
      }
      return [...filtered, returnedExistingOrb];
    });

    gameAudio.playPowerupChime();
  };

  const handleUnequipOrb = (slotIdx: number) => {
    const liveCustom = masterCustomizationRef.current;
    const liveSlots = getNormalizedOrbSlots(liveCustom);
    const orbToUnequip = liveSlots[slotIdx];
    // Bloqueo síncrono contra doble tap: si la ranura ya fue vaciada en este frame, ignorar
    if (!orbToUnequip) return;

    const nextSlots = [...liveSlots];
    nextSlots[slotIdx] = null;
    const nextCustom: MasterCustomizationData = {
      ...liveCustom,
      orbSlots: nextSlots,
      attachedOrbs: nextSlots.filter((o): o is Orb => Boolean(o)),
    };
    masterCustomizationRef.current = nextCustom;

    const liveBank = orbBankRef.current;
    const hasIdCollision = Boolean(
      orbToUnequip.id && liveBank.some((o) => o.id === orbToUnequip.id)
    );
    const orbToBank: Orb =
      !orbToUnequip.id || hasIdCollision
        ? {
            ...orbToUnequip,
            templateId: orbToUnequip.templateId || orbToUnequip.id,
            id: `o_mun_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          }
        : orbToUnequip;
    if (!liveBank.includes(orbToBank)) {
      orbBankRef.current = [...liveBank, orbToBank];
    }

    onUpdateMasterCustomization((prev) => ({
      ...prev,
      orbSlots: nextSlots,
      attachedOrbs: nextSlots.filter((o): o is Orb => Boolean(o)),
    }));
    onUpdateOrbBank((prev) => {
      if (prev.includes(orbToBank)) return prev;
      if (orbToBank.id && prev.some((o) => o.id === orbToBank.id)) {
        return [
          ...prev,
          {
            ...orbToBank,
            templateId: orbToBank.templateId || orbToBank.id,
            id: `o_mun_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          },
        ];
      }
      return [...prev, orbToBank];
    });

    if (selectedSlotIndexRef.current === slotIdx) {
      selectedSlotIndexRef.current = null;
      setSelectedSlotIndex(null);
    }
    gameAudio.playCrispClick();
  };

  const masterBackProps = {
    glowRgba: 'rgba(56, 189, 248, 0.55)',
    insetGlowRgba: 'rgba(56, 189, 248, 0.35)',
    hoverTextClass: 'group-hover:text-cyan-300',
  };

  const renderSovereignCard = () => (
    <div
      className={`p-4 sm:p-5 rounded-2xl bg-black/85 border-2 flex flex-col items-center text-center shadow-2xl relative overflow-hidden ${blurMd}`}
      style={{
        borderColor: `${uiAccentColor}90`,
        boxShadow: `0 0 35px ${uiAccentColor}30`,
      }}
    >
      <div className="relative w-36 h-36 flex items-center justify-center mb-3">
        {equippedHaloColor && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center scale-125 z-0">
            <CachedImage
              key={`halo_preview_${equippedHaloColor}`}
              cacheKey={`halo_${equippedHaloColor}`}
              candidateUrls={haloCandidates}
              alt="Aureola de Poder"
              loading="eager"
              fallbackPlaceholder={<></>}
              className="w-full h-full object-contain mix-blend-screen animate-pulse"
              style={{
                filter: `drop-shadow(0 0 12px ${equippedHaloColor})`,
              }}
            />
          </div>
        )}

        <div
          className="w-24 h-24 rounded-2xl overflow-hidden relative z-10 border-2 shadow-[0_0_25px_rgba(0,0,0,0.8)] bg-slate-950 flex items-center justify-center"
          style={{ borderColor: equippedHaloColor || '#475569' }}
        >
          <CachedImage
            cacheKey="master_avatar"
            candidateUrls={avatarCandidates}
            alt="Rey Soberano"
            className="w-full h-full object-cover"
          />
          <span className="absolute bottom-1 right-1 px-1.5 py-0.2 rounded-md bg-black/85 text-[10px] font-mono font-bold text-amber-300 border border-amber-400/50">
            Lv.{playerLevel}
          </span>
        </div>
      </div>

      <h3
        className="font-serif font-black text-sm sm:text-base tracking-wide relative z-10"
        style={{ color: equippedTitle ? uiAccentColor : '#cbd5e1' }}
      >
        {equippedTitle || 'Soberano sin Título'}
      </h3>
      <span className="text-xs text-slate-300 font-mono mt-0.5 relative z-10">
        Comandante {playerName}
      </span>

      <div className="grid grid-cols-2 gap-2 w-full mt-4 pt-3 border-t border-slate-800 relative z-10">
        <div className="bg-slate-950/90 rounded-xl p-2 border border-slate-800">
          <span className="text-[10px] text-slate-400 block font-mono">SALUD REAL</span>
          <strong className="text-rose-400 font-serif font-black text-sm">
            {effectiveRealHp} HP
            {totalStats.hp + sovereignPassives.bonusHp > 0 && (
              <span className="text-[11px] text-emerald-400">
                {' '}
                (+{totalStats.hp + sovereignPassives.bonusHp})
              </span>
            )}
          </strong>
        </div>
        <div className="bg-slate-950/90 rounded-xl p-2 border border-slate-800">
          <span className="text-[10px] text-slate-400 block font-mono">ATAQUE REAL</span>
          <strong className="text-amber-400 font-serif font-black text-sm">
            {effectiveRealAtk} ATK
            {totalStats.atk + sovereignPassives.bonusAtk > 0 && (
              <span className="text-[11px] text-emerald-400">
                {' '}
                (+{totalStats.atk + sovereignPassives.bonusAtk})
              </span>
            )}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 w-full mt-2 relative z-10 text-[10px] font-mono">
        <div className="bg-slate-950/80 rounded-lg py-1.5 px-1 border border-slate-800/80">
          <span className="text-slate-400 block text-[9px]">MANÁ INI.</span>
          <strong className="text-cyan-300">{effectiveStartingMana}M</strong>
        </div>
        <div className="bg-slate-950/80 rounded-lg py-1.5 px-1 border border-slate-800/80">
          <span className="text-slate-400 block text-[9px]">ESCUDOS</span>
          <strong className="text-emerald-300">{effectiveStartingShields}</strong>
        </div>
        <div className="bg-slate-950/80 rounded-lg py-1.5 px-1 border border-slate-800/80">
          <span className="text-slate-400 block text-[9px]">MOVILIDAD</span>
          <strong className="text-amber-300">{effectiveMasterMove} cas.</strong>
        </div>
      </div>

      <div className="w-full mt-3 pt-2.5 border-t border-slate-800/80 text-left space-y-1.5 relative z-10">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="text-cyan-300 font-bold">PASIVAS ACTIVAS</span>
          <span className="text-amber-300/90">{rankLabel}</span>
        </div>
        {sovereignPassives.titleSummaryLines.length === 0 &&
        sovereignPassives.haloSummaryLines.length === 0 ? (
          <div className="text-[10.5px] text-slate-400 bg-slate-950/75 border border-slate-800 rounded-lg px-2.5 py-2 leading-snug">
            Sin títulos ni aureolas equipados. Desbloquéalos superando campañas, lecciones y retos del Coliseo.
          </div>
        ) : (
          <>
            {sovereignPassives.titleSummaryLines.length > 0 && (
              <div className="text-[10.5px] text-slate-200 bg-slate-950/80 border border-cyan-500/30 rounded-lg px-2.5 py-1.5">
                <span className="font-serif font-bold text-cyan-300">
                  {sovereignPassives.titleDef?.icon} {sovereignPassives.titleDef?.passiveName}:{' '}
                </span>
                <span className="text-slate-300">{sovereignPassives.titleSummaryLines.join(' • ')}</span>
              </div>
            )}
            {sovereignPassives.haloSummaryLines.length > 0 && (
              <div className="text-[10.5px] text-slate-200 bg-slate-950/80 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                <span className="font-serif font-bold" style={{ color: equippedHaloColor || '#fbbf24' }}>
                  {sovereignPassives.haloDef?.icon} {sovereignPassives.haloDef?.passiveName}:{' '}
                </span>
                <span className="text-slate-300">{sovereignPassives.haloSummaryLines.join(' • ')}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <MenuScreenShell
      positioning="fixed"
      zIndexClass="z-[150]"
      background={<FullscreenMasterBackground />}
    >
      {!isSectionModalOpen && (
        <>
          <MenuHeader
            eyebrow={`FICHA MAESTRA • NIVEL ${playerLevel} (${maxSlots} RANURAS)`}
            eyebrowColorClass="text-cyan-400"
            boxBorderClass="border-cyan-500/50"
            title={selectedSec.title}
            titleColor={selectedSec.color}
            onBack={onClose}
            backButtonProps={masterBackProps}
          />

          <MenuIconRail
            items={masterSections.map((sec) => ({
              id: sec.id,
              title: sec.title,
              color: sec.color,
              cacheKey: `master_sec_icon_${sec.id}`,
              candidateUrls: sec.iconCandidates,
            }))}
            activeId={activeTab}
            isCompact={isCompact}
            variant="luminous"
            desktopSizeStyle={{ width: 'clamp(50px, 13vh, 78px)', height: 'clamp(50px, 13vh, 78px)' }}
            gapClassName="gap-3.5 sm:gap-5"
            onSelect={(id, e) => {
              const secId = id as typeof activeTab;
              if (activeTab === secId || e.detail >= 2) {
                openSectionModal(secId);
              } else {
                setActiveTab(secId);
                gameAudio.playCrispClick();
              }
            }}
            onHoverSelect={(id) => {
              setActiveTab(id as typeof activeTab);
              gameAudio.playCrispClick();
            }}
          />

          <MenuFooterInfoPanel
            description={selectedSec.desc}
            badge={selectedSec.badge}
            color={selectedSec.color}
            borderClass="border-cyan-500/40 hover:border-cyan-400"
            onEnter={() => openSectionModal(selectedSec.id)}
          />
        </>
      )}

      {/* SUB-VISTA DETALLADA DE LA SECCIÓN ACTIVA SIN CAJA MODAL OPACA (reutiliza el único fondo del Trono) */}
      <MenuSectionOverlay
        isOpen={isSectionModalOpen}
        zIndexClass="z-[155]"
        onClose={closeSectionModal}
        header={
          <MenuHeader
            eyebrow="FICHA MAESTRA • PERSONALIZACIÓN"
            eyebrowColorClass="text-cyan-400"
            boxBorderClass="border-cyan-500/50"
            extraClassName="mb-2"
            title={selectedSec.title}
            titleColor={selectedSec.color}
            onBack={closeSectionModal}
            backButtonProps={masterBackProps}
            stopPropagation
          />
        }
      >
            {/* SECCIÓN 1: IDENTIDAD Y TÍTULO HERÁLDICO */}
            {activeTab === 'IDENTIDAD' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pb-4">
                <div className="md:col-span-5">{renderSovereignCard()}</div>

                <div className="md:col-span-7 flex flex-col gap-3.5">
                  <div className={`p-4 rounded-2xl bg-black/85 border border-cyan-500/40 ${blurMd} shadow-xl`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <h4 className="text-xs sm:text-sm font-serif font-black text-cyan-300">
                        TÍTULO HERÁLDICO DEL SOBERANO ({unlockedTitlesList.length}/{MASTER_TITLES_CATALOG.length})
                      </h4>
                      <span className="text-[10px] font-mono text-amber-300 px-2 py-0.5 rounded-full bg-amber-950/50 border border-amber-500/40">
                        {rankLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 font-sans mb-3">
                      Los títulos se obtienen al superar campañas y gestas importantes. Sus efectos pasivos escalan en los niveles 6 y 12.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {MASTER_TITLES_CATALOG.map((titleDef) => {
                        const titleOption = titleDef.name;
                        const isUnlocked = isTitleUnlocked(titleOption);
                        const isSelectedTitle = equippedTitle === titleOption;
                        const passiveInfo = getTitlePassiveAtLevel(titleOption, playerLevel);
                        return (
                          <button
                            key={titleDef.id}
                            type="button"
                            aria-disabled={!isUnlocked}
                            onClick={() => {
                              if (!isUnlocked) {
                                gameAudio.playErrorBuzz();
                                triggerNotification?.(
                                  `🔒 Título bloqueado (${titleOption}): ${titleDef.unlockRequirement}`,
                                  '#f59e0b'
                                );
                                return;
                              }
                              const nextTitle = isSelectedTitle ? '' : titleOption;
                              gameAudio.playConfirmSelect();
                              const nextCustom: MasterCustomizationData = {
                                ...masterCustomizationRef.current,
                                title: nextTitle,
                              };
                              masterCustomizationRef.current = nextCustom;
                              onUpdateMasterCustomization((prev) => ({
                                ...prev,
                                title: nextTitle,
                              }));
                            }}
                            className={`p-3 rounded-xl border text-left transition transform flex flex-col gap-1 ${
                              !isUnlocked
                                ? 'bg-slate-950/60 border-slate-800/80 text-slate-500 opacity-75 cursor-not-allowed'
                                : isSelectedTitle
                                ? 'bg-cyan-950/75 border-cyan-400 text-cyan-100 shadow-[0_0_18px_rgba(56,189,248,0.45)] active:scale-95 cursor-pointer'
                                : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-white active:scale-95 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 w-full">
                              <span
                                className="font-serif font-black text-xs flex items-center gap-1.5"
                                style={{ color: isUnlocked ? titleDef.color : '#94a3b8' }}
                              >
                                <span>{isUnlocked ? titleDef.icon : '🔒'}</span>
                                <span>{titleOption}</span>
                              </span>
                              {!isUnlocked ? (
                                <span className="text-[9px] font-mono font-bold text-slate-400 shrink-0 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700">
                                  BLOQUEADO
                                </span>
                              ) : isSelectedTitle ? (
                                <span className="text-[9px] font-mono font-black text-cyan-300 shrink-0 px-1.5 py-0.5 rounded bg-cyan-900/60 border border-cyan-400/50">
                                  ACTIVO
                                </span>
                              ) : (
                                <span className="text-[9px] font-mono text-emerald-300/90 shrink-0">
                                  EQUIPAR
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10.5px] font-mono font-bold ${
                                isUnlocked ? 'text-emerald-300' : 'text-slate-400'
                              }`}
                            >
                              {titleDef.passiveName}: {passiveInfo.summaryLines.join(' • ')}
                            </span>
                            <span
                              className={`text-[10px] font-sans leading-snug ${
                                isUnlocked ? 'text-slate-400' : 'text-amber-300/90 font-semibold'
                              }`}
                            >
                              {isUnlocked ? titleDef.flavor : `Requisito: ${titleDef.unlockRequirement}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECCIÓN 2: AUREOLA ELEMENTAL */}
            {activeTab === 'AUREOLA' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pb-4">
                <div className="md:col-span-5">{renderSovereignCard()}</div>

                <div className="md:col-span-7 flex flex-col gap-3.5">
                  <div className={`p-4 rounded-2xl bg-black/85 border border-amber-500/40 ${blurMd} shadow-xl`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <h4 className="text-xs sm:text-sm font-serif font-black text-amber-300">
                        SELECCIÓN DE AUREOLA ELEMENTAL ({unlockedHalosSet.size}/{MASTER_HALOS_CATALOG.length})
                      </h4>
                      <span className="text-[10px] font-mono text-amber-300 px-2 py-0.5 rounded-full bg-amber-950/50 border border-amber-500/40">
                        {rankLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 font-sans mb-3">
                      Las aureolas se desbloquean superando lecciones, duelos del Coliseo y maestría arcana. Su potencia escala en Lv.6 y Lv.12.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {AVATAR_COLORS.map((c) => {
                        const isUnlocked = isHaloUnlocked(c.hex);
                        const isSelected = equippedHaloColor.toLowerCase() === c.hex.toLowerCase();
                        const haloPassive = getHaloPassiveAtLevel(c.hex, playerLevel);
                        return (
                          <button
                            key={c.hex}
                            type="button"
                            aria-disabled={!isUnlocked}
                            onClick={() => {
                              if (!isUnlocked) {
                                gameAudio.playErrorBuzz();
                                triggerNotification?.(
                                  `🔒 Aureola bloqueada (${c.label}): ${c.unlockRequirement}`,
                                  '#f59e0b'
                                );
                                return;
                              }
                              const nextHalo = isSelected ? '' : c.hex;
                              gameAudio.playConfirmSelect();
                              const nextCustom: MasterCustomizationData = {
                                ...masterCustomizationRef.current,
                                avatarColor: nextHalo,
                              };
                              masterCustomizationRef.current = nextCustom;
                              onUpdateMasterCustomization((prev) => ({
                                ...prev,
                                avatarColor: nextHalo,
                              }));
                            }}
                            className={`p-3 rounded-xl border-2 text-left transition transform flex items-start gap-3 ${
                              !isUnlocked
                                ? 'bg-slate-950/60 border-slate-800/80 opacity-75 cursor-not-allowed'
                                : isSelected
                                ? 'bg-black/90 border-white shadow-lg scale-[1.01] active:scale-95 cursor-pointer'
                                : 'bg-slate-950/80 border-slate-800 opacity-90 hover:opacity-100 hover:border-slate-600 active:scale-95 cursor-pointer'
                            }`}
                            style={{
                              boxShadow: isSelected ? `0 0 24px ${c.hex}65` : undefined,
                            }}
                          >
                            <span
                              className={`w-8 h-8 rounded-xl border shrink-0 mt-0.5 flex items-center justify-center text-sm ${
                                isUnlocked ? `border-white/50 ${c.bg}` : 'border-slate-700 bg-slate-900 text-slate-400'
                              }`}
                              style={{ boxShadow: isUnlocked ? `0 0 14px ${c.hex}` : undefined }}
                            >
                              {isUnlocked ? c.icon : '🔒'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className="font-serif font-black text-xs block truncate"
                                  style={{ color: isUnlocked ? c.hex : '#94a3b8' }}
                                >
                                  {c.label}
                                </span>
                                {!isUnlocked ? (
                                  <span className="text-[9px] font-mono font-bold text-slate-400 shrink-0">
                                    BLOQUEADA
                                  </span>
                                ) : isSelected ? (
                                  <span className="text-[9px] font-mono font-black text-amber-300 shrink-0">
                                    ACTIVA
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-mono text-emerald-300/90 shrink-0">
                                    ACTIVAR
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[10px] font-mono font-bold block mt-0.5 ${
                                  isUnlocked ? 'text-emerald-300' : 'text-slate-400'
                                }`}
                              >
                                {c.passiveName}: {haloPassive.summaryLines.join(' • ')}
                              </span>
                              <span
                                className={`text-[10px] font-sans leading-snug block mt-0.5 ${
                                  isUnlocked ? 'text-slate-400' : 'text-amber-300/90 font-semibold'
                                }`}
                              >
                                {isUnlocked ? c.flavor : `Requisito: ${c.unlockRequirement}`}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECCIÓN 3: RANURAS ELEMENTALES Y BANCO DE ORBES */}
            {activeTab === 'ORBES' && (
              <div className="space-y-4 pb-4">
                <div className={`p-4 rounded-2xl bg-black/85 border border-cyan-500/40 ${blurMd} shadow-xl`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h4 className="text-xs sm:text-sm font-serif font-black text-cyan-300">
                        RANURAS DE ORBES ELEMENTALES ({masterCustomization.attachedOrbs.length}/{maxSlots})
                      </h4>
                      <p className="text-[11px] text-slate-300 font-sans">
                        Los orbes engarzados potencian permanentemente a tu Rey Soberano en todos los modos.
                      </p>
                    </div>
                    {nextSlotUnlockLevel && (
                      <span className="text-[10px] text-amber-300 font-mono px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/40">
                        🔒 Siguiente ranura en Nivel {nextSlotUnlockLevel}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[0, 1, 2].map((slotIdx) => {
                      const isUnlocked = slotIdx < maxSlots;
                      const attached = orbSlots[slotIdx];
                      const isSelected = selectedSlotIndex === slotIdx;

                      if (!isUnlocked) {
                        const unlockLevel = slotIdx === 0 ? 3 : slotIdx === 1 ? 5 : 7;
                        return (
                          <div
                            key={slotIdx}
                            className="h-32 rounded-2xl border border-dashed border-slate-700 bg-black/50 flex flex-col items-center justify-center p-3 text-center opacity-60"
                          >
                            <span className="text-2xl mb-1">🔒</span>
                            <span className="text-xs text-slate-300 font-serif font-bold">
                              Ranura {slotIdx + 1}
                            </span>
                            <span className="text-[10px] text-amber-400 font-mono mt-0.5">
                              Desbloquea en Lv.{unlockLevel}
                            </span>
                          </div>
                        );
                      }

                      if (attached) {
                        const orbCandidateUrls = getOrbAllCandidateUrls(
                          attached.name,
                          attached.element,
                          attached.templateId || attached.id
                        );
                        return (
                          <div
                            key={slotIdx}
                            className="h-32 rounded-2xl border-2 border-purple-500/80 bg-purple-950/30 flex flex-col items-center justify-between p-2.5 text-center shadow-lg"
                          >
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-black/80 border border-purple-400/50 flex items-center justify-center p-0.5">
                              <CachedImage
                                cacheKey={getOrbImageCacheKey(
                                  attached.name,
                                  attached.element,
                                  attached.templateId || attached.id
                                )}
                                candidateUrls={orbCandidateUrls}
                                alt={attached.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 w-full">
                              <span className="font-serif font-black text-xs text-purple-200 block truncate leading-tight">
                                {attached.name}
                              </span>
                              <span className="text-[10px] text-purple-300 font-mono block">
                                +{attached.bonusHp || 0} HP • +{attached.bonusAtk || 0} ATK
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleUnequipOrb(slotIdx)}
                              className="px-3 py-0.5 rounded-full bg-rose-900/70 hover:bg-rose-700 text-rose-200 text-[10px] font-serif font-bold border border-rose-500/50 cursor-pointer active:scale-95 transition"
                            >
                              Quitar
                            </button>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            setSelectedSlotIndex(isSelected ? null : slotIdx);
                          }}
                          className={`h-32 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-3 text-center transition cursor-pointer active:scale-95 ${
                            isSelected
                              ? 'border-cyan-400 bg-cyan-950/45 shadow-[0_0_20px_rgba(6,182,212,0.4)]'
                              : 'border-cyan-600/50 hover:border-cyan-400 bg-black/60'
                          }`}
                        >
                          <span className="text-xl mb-1 text-cyan-300">➕</span>
                          <span className="text-xs font-serif font-bold text-cyan-300">
                            Ranura {slotIdx + 1} Libre
                          </span>
                          <span className="text-[10px] text-slate-400 mt-0.5">
                            {isSelected ? 'Elige un orbe abajo' : 'Toca para engarzar'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Banco de Orbes Disponibles */}
                <div className={`p-4 rounded-2xl bg-black/85 border border-purple-500/40 ${blurMd} shadow-xl`}>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs sm:text-sm font-serif font-black text-purple-300">
                      BANCO DE ORBES DISPONIBLES ({orbBank.length})
                    </h4>
                    {selectedSlotIndex !== null && (
                      <span className="text-[10px] text-cyan-300 font-mono animate-pulse">
                        Engarzando en Ranura {selectedSlotIndex + 1}
                      </span>
                    )}
                  </div>

                  {orbBank.length === 0 ? (
                    <div className="p-6 text-center rounded-xl bg-black/60 border border-slate-800 text-slate-400 text-xs font-sans">
                      <span className="block font-serif font-bold text-slate-300 mb-1">
                        No tienes orbes disponibles en tu banco.
                      </span>
                      <span>
                        Gana batallas en la Callejuela o compra orbes en la Tienda de Solomon.
                      </span>
                    </div>
                  ) : maxSlots === 0 ? (
                    <div className="p-6 text-center rounded-xl bg-black/60 border border-amber-500/30 text-amber-400 text-xs font-sans">
                      <span className="block font-serif font-bold mb-1">
                        🔒 Las ranuras de la Ficha Maestra están bloqueadas.
                      </span>
                      <span className="text-slate-300">
                        Alcanza el Nivel 3 venciendo duelistas en la Callejuela para desbloquear tu primera ranura.
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                      {orbBank.map((orb, oIdx) => {
                        const orbCandidateUrls = getOrbAllCandidateUrls(
                          orb.name,
                          orb.element,
                          orb.templateId || orb.id
                        );
                        const isLevelLocked = Boolean(orb.minHeroLevel && playerLevel < orb.minHeroLevel);
                        return (
                          <button
                            key={`${orb.id}_${oIdx}`}
                            type="button"
                            onClick={() => handleEquipOrb(orb)}
                            className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition active:scale-95 ${
                              isLevelLocked
                                ? 'border-amber-500/40 bg-slate-950/60 opacity-70 cursor-not-allowed'
                                : 'border-purple-500/50 hover:border-purple-300 bg-slate-950/85 hover:bg-purple-950/40 cursor-pointer'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-lg overflow-hidden bg-black/80 border border-purple-500/40 flex items-center justify-center shrink-0 p-0.5">
                              <CachedImage
                                cacheKey={getOrbImageCacheKey(
                                  orb.name,
                                  orb.element,
                                  orb.templateId || orb.id
                                )}
                                candidateUrls={orbCandidateUrls}
                                alt={orb.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="font-serif font-bold text-xs text-purple-200 block truncate">
                                {orb.name}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono block truncate">
                                +{orb.bonusHp || 0} HP • +{orb.bonusAtk || 0} ATK
                              </span>
                              {isLevelLocked && (
                                <span className="text-[9px] text-amber-400 font-mono font-bold block mt-0.5">
                                  🔒 Req. Nivel {orb.minHeroLevel}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </MenuSectionOverlay>
    </MenuScreenShell>
  );
}
