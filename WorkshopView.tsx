import React, { useState, useRef } from 'react';
import { gameAudio, isAndroidDevice, useCompactViewport } from './utils';
import { DieData, Orb } from './types';
import {
  MenuScreenShell,
  MenuHeader,
  MenuIconRail,
  MenuFooterInfoPanel,
  MenuSectionOverlay,
  useEscapeLayer,
} from './MenuShell';
import { MAIN_RAW as MAIN_RAW_BASE, MAIN_CDN as MAIN_CDN_BASE } from './assetSources';
import { useWorkshopActions } from './useWorkshopActions';
import {
  WorkshopEquippedPanel,
  WorkshopReservePanel,
  WorkshopOrbsPanel,
  WorkshopFusionPanel,
} from './WorkshopPanels';
import {
  WorkshopFusionSelectorModal,
  WorkshopDieInspectModal,
} from './WorkshopModals';

export interface DeckPreset {
  name: string;
  dieIds: string[];
}

export interface WorkshopViewProps {
  playerDeck: DieData[];
  setPlayerDeck: React.Dispatch<React.SetStateAction<DieData[]>>;
  playerDeckRef?: React.MutableRefObject<DieData[]>;
  orbBank: Orb[];
  setOrbBank: React.Dispatch<React.SetStateAction<Orb[]>>;
  orbBankRef?: React.MutableRefObject<Orb[]>;
  playerLevel: number;
  onClose: () => void;
  checkDeckComplete: (destinationName?: string) => boolean;
  triggerNotification?: (text: string, color?: string) => void;
  descFontSize?: number;
  deckPresets: DeckPreset[];
  activeDeckPresetIndex: number | null;
  saveCurrentDeckToPreset: (presetIdx: number) => void;
  loadDeckFromPreset: (presetIdx: number) => void;
  onClearActivePreset?: () => void;
  fuseDice: (diceIds: string[], targetRarity: 'RARO' | 'EPICO' | 'LEGENDARIO') => void;
  isEscapeBlocked?: boolean;
  FullscreenWorkshopBackground: React.FC<{ className?: string }>;
}

export const WorkshopView: React.FC<WorkshopViewProps> = ({
  playerDeck,
  setPlayerDeck,
  playerDeckRef: externalPlayerDeckRef,
  orbBank,
  setOrbBank,
  orbBankRef: externalOrbBankRef,
  playerLevel,
  onClose,
  checkDeckComplete,
  triggerNotification,
  descFontSize = 12,
  deckPresets,
  activeDeckPresetIndex,
  saveCurrentDeckToPreset,
  loadDeckFromPreset,
  onClearActivePreset,
  fuseDice,
  isEscapeBlocked = false,
  FullscreenWorkshopBackground,
}) => {
  const [workshopTab, setWorkshopTab] = useState<'EQUIPADOS' | 'RESERVA' | 'ORBES' | 'FUSION'>(
    'EQUIPADOS'
  );
  const [isSectionModalOpen, setIsSectionModalOpen] = useState<boolean>(false);
  const isSectionModalOpenRef = useRef<boolean>(false);
  isSectionModalOpenRef.current = isSectionModalOpen;
  const isCompact = useCompactViewport(500, 640);
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  const actions = useWorkshopActions({
    playerDeck,
    setPlayerDeck,
    externalPlayerDeckRef,
    orbBank,
    setOrbBank,
    externalOrbBankRef,
    playerLevel,
    deckPresets,
    onClearActivePreset,
    triggerNotification,
  });

  const selectedDieIdRef = useRef<string | null>(actions.selectedDieId);
  selectedDieIdRef.current = actions.selectedDieId;
  const fusionTargetRarityRef = useRef<'RARO' | 'EPICO' | 'LEGENDARIO' | null>(
    actions.fusionTargetRarity
  );
  fusionTargetRarityRef.current = actions.fusionTargetRarity;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const checkDeckCompleteRef = useRef(checkDeckComplete);
  checkDeckCompleteRef.current = checkDeckComplete;

  const openSectionModal = (tabId: typeof workshopTab) => {
    if (isSectionModalOpenRef.current) return;
    isSectionModalOpenRef.current = true;
    gameAudio.playConfirmSelect();
    actions.setFusionTargetRarity(null);
    actions.setSelectedFusionDieIds([]);
    setWorkshopTab(tabId);
    setIsSectionModalOpen(true);
  };

  const closeSectionModal = () => {
    isSectionModalOpenRef.current = false;
    actions.closeFusionSelector();
    setIsSectionModalOpen(false);
  };

  useEscapeLayer({
    enabled: !isEscapeBlocked,
    onEscape: (e) => {
      if (e.defaultPrevented) return;
      if (selectedDieIdRef.current) {
        e.preventDefault();
        gameAudio.playCrispClick();
        actions.setSelectedDieId(null);
      } else if (fusionTargetRarityRef.current) {
        e.preventDefault();
        gameAudio.playCrispClick();
        actions.closeFusionSelector();
      } else if (isSectionModalOpenRef.current) {
        e.preventDefault();
        gameAudio.playCrispClick();
        closeSectionModal();
      } else {
        e.preventDefault();
        gameAudio.playCrispClick();
        if (!checkDeckCompleteRef.current('salir del taller')) return;
        onCloseRef.current();
      }
    },
  });

  const getWorkshopIconCandidates = (primaryNames: string[]) => {
    const urls: string[] = [];
    primaryNames.forEach((fileBase) => {
      urls.push(`${MAIN_CDN_BASE}/${fileBase}.webp`, `${MAIN_RAW_BASE}/${fileBase}.webp`);
    });
    return urls;
  };

  const workshopSections = [
    {
      id: 'EQUIPADOS' as const,
      title: 'DADOS EQUIPADOS',
      sub: 'Mazo de Batalla Activo',
      color: '#f59e0b',
      badge: `${actions.activeDice.length}/24 Dados`,
      desc: 'Gestiona tus 24 dados equipados para combate, engarza orbes elementales y alterna entre 3 preajustes de mazo.',
      iconCandidates: getWorkshopIconCandidates(['icono_taller_equipados']),
    },
    {
      id: 'RESERVA' as const,
      title: 'INVENTARIO',
      sub: 'Reserva de Dados',
      color: '#38bdf8',
      badge: `${actions.reserveDiceList.length} en Reserva`,
      desc: 'Inspecciona los dados guardados en tu reserva, personaliza sus ranuras y añádelos a tu mazo de batalla.',
      iconCandidates: getWorkshopIconCandidates(['icono_taller_inventario']),
    },
    {
      id: 'ORBES' as const,
      title: 'COFRE DE ORBES',
      sub: 'Reliquias Elementales',
      color: '#a855f7',
      badge: `${orbBank.length} Orbes`,
      desc: 'Revisa los orbes elementales disponibles en tu cofre para imbuir poder arcano en dados Raros, Épicos y Legendarios.',
      iconCandidates: getWorkshopIconCandidates(['icono_taller_orbes']),
    },
    {
      id: 'FUSION' as const,
      title: 'FUSIÓN DE DADOS',
      sub: 'Caldero de Transmutación',
      color: '#ec4899',
      badge: 'Aumentar Rareza',
      desc: 'Transmuta 3 dados de reserva de igual rareza para forjar dados superiores con más ranuras de orbes.',
      iconCandidates: getWorkshopIconCandidates(['icono_taller_fusion']),
    },
  ];

  const selectedSec =
    workshopSections.find((s) => s.id === workshopTab) || workshopSections[0];

  return (
    <MenuScreenShell
      positioning="absolute"
      zIndexClass="z-20"
      background={<FullscreenWorkshopBackground />}
    >
      {!isSectionModalOpen && (
        <>
          <MenuHeader
            eyebrow="TALLER Y GESTIÓN DE DADOS"
            title={selectedSec.title}
            titleColor={selectedSec.color}
            onBack={() => {
              if (!checkDeckComplete('salir del taller')) return;
              onClose();
            }}
          />

          <MenuIconRail
            items={workshopSections.map((sec) => ({
              id: sec.id,
              title: sec.title,
              color: sec.color,
              cacheKey: `workshop_sec_icon_${sec.id}`,
              candidateUrls: sec.iconCandidates,
            }))}
            activeId={workshopTab}
            isCompact={isCompact}
            variant="luminous"
            desktopSizeStyle={{
              width: 'clamp(48px, 12vh, 74px)',
              height: 'clamp(48px, 12vh, 74px)',
            }}
            gapClassName="gap-3 sm:gap-4"
            onSelect={(id, e) => {
              const secId = id as typeof workshopTab;
              if (workshopTab === secId || e.detail >= 2) {
                openSectionModal(secId);
              } else {
                setWorkshopTab(secId);
                gameAudio.playCrispClick();
              }
            }}
            onHoverSelect={(id) => {
              setWorkshopTab(id as typeof workshopTab);
              gameAudio.playCrispClick();
            }}
          />

          <MenuFooterInfoPanel
            description={selectedSec.desc}
            badge={selectedSec.badge}
            color={selectedSec.color}
            onEnter={() => openSectionModal(selectedSec.id)}
          />
        </>
      )}

      <MenuSectionOverlay
        isOpen={isSectionModalOpen}
        backdropTone="subtle"
        onClose={closeSectionModal}
        header={
          <MenuHeader
            eyebrow="TALLER Y GESTIÓN DE DADOS"
            extraClassName="mb-2"
            title={selectedSec.title}
            titleColor={selectedSec.color}
            onBack={closeSectionModal}
            stopPropagation
          />
        }
      >
        {workshopTab === 'EQUIPADOS' && (
          <WorkshopEquippedPanel
            activeDice={actions.activeDice}
            sortedActiveDice={actions.sortedActiveDice}
            deckPresets={deckPresets}
            activeDeckPresetIndex={activeDeckPresetIndex}
            workshopRarityFilter={actions.workshopRarityFilter}
            setWorkshopRarityFilter={actions.setWorkshopRarityFilter}
            selectedDieId={actions.selectedDieId}
            onSelectDie={(id) => actions.setSelectedDieId(id)}
            onToggleDieInDeck={actions.toggleDieInDeck}
            loadDeckFromPreset={loadDeckFromPreset}
            saveCurrentDeckToPreset={saveCurrentDeckToPreset}
            blurMd={blurMd}
          />
        )}

        {workshopTab === 'RESERVA' && (
          <WorkshopReservePanel
            reserveDiceList={actions.reserveDiceList}
            sortedReserveDice={actions.sortedReserveDice}
            workshopRarityFilter={actions.workshopRarityFilter}
            setWorkshopRarityFilter={actions.setWorkshopRarityFilter}
            selectedDieId={actions.selectedDieId}
            onSelectDie={(id) => actions.setSelectedDieId(id)}
            onToggleDieInDeck={actions.toggleDieInDeck}
            blurMd={blurMd}
          />
        )}

        {workshopTab === 'ORBES' && (
          <WorkshopOrbsPanel
            orbBank={orbBank}
            descFontSize={descFontSize}
            blurMd={blurMd}
          />
        )}

        {workshopTab === 'FUSION' && (
          <WorkshopFusionPanel
            playerDeck={playerDeck}
            reserveDiceCount={actions.reserveDiceList.length}
            blurMd={blurMd}
            onOpenFusionSelector={actions.openFusionSelector}
          />
        )}
      </MenuSectionOverlay>

      {isSectionModalOpen && workshopTab === 'FUSION' && actions.fusionTargetRarity && (
        <WorkshopFusionSelectorModal
          fusionTargetRarity={actions.fusionTargetRarity}
          playerDeck={playerDeck}
          selectedFusionDieIds={actions.selectedFusionDieIds}
          setSelectedFusionDieIds={actions.setSelectedFusionDieIds}
          selectedDieId={actions.selectedDieId}
          setSelectedDieId={actions.setSelectedDieId}
          fusionSubmittingRef={actions.fusionSubmittingRef}
          blurMd={blurMd}
          getPresetNumbersForDie={actions.getPresetNumbersForDie}
          toggleFusionDieSelection={actions.toggleFusionDieSelection}
          closeFusionSelector={actions.closeFusionSelector}
          fuseDice={fuseDice}
        />
      )}

      {actions.selectedDieForOrbs && (
        <WorkshopDieInspectModal
          selectedDieForOrbs={actions.selectedDieForOrbs}
          orbBank={orbBank}
          isAndroid={isAndroid}
          blurMd={blurMd}
          onClose={() => actions.setSelectedDieId(null)}
          onUnequipOrb={actions.unequipSpecificOrbFromDie}
          onEquipOrb={actions.equipSpecificOrbToDie}
        />
      )}
    </MenuScreenShell>
  );
};

export default WorkshopView;
