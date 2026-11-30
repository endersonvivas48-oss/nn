import React, { useState, useRef } from 'react';
import { gameAudio, isAndroidDevice, useCompactViewport } from './utils';
import { DieData, Orb } from './types';
import { CampaignProgressData } from './playerPersistenceStore';
import {
  MenuScreenShell,
  MenuHeader,
  MenuIconRail,
  MenuFooterInfoPanel,
  MenuSectionOverlay,
  useEscapeLayer,
} from './MenuShell';
import { MAIN_RAW as MAIN_RAW_BASE, MAIN_CDN as MAIN_CDN_BASE } from './assetSources';
import { CATALOG_PURCHASABLE_DICE } from './gameCatalogData';
import { CodexTabId, InspectedCodexItem, useCodexData } from './useCodexData';
import {
  CodexCreaturesPanel,
  CodexTitansPanel,
  CodexBestiaryPanel,
  CodexBasicDicePanel,
  CodexSpecialDicePanel,
  CodexOrbsPanel,
  CodexSpellsPanel,
  CodexInspectModal,
} from './CodexCatalogPanels';

export const CODEX_PURCHASABLE_DICE = CATALOG_PURCHASABLE_DICE;

export interface CodexViewProps {
  playerDeck?: DieData[];
  orbBank?: Orb[];
  masterOrbs?: Orb[];
  unlockedSpells?: string[];
  defeatedAlleyOpponents?: string[];
  defeatedTournamentContenders?: string[];
  isChampion?: boolean;
  tournamentRound?: number;
  campaignPhase?: 'ALLEY' | 'TOURNAMENT';
  activeCampaignIndex?: number;
  campaignsProgress?: Record<number, CampaignProgressData>;
  onClose: () => void;
  FullscreenCodexBackground: React.FC<{ className?: string }>;
  initialTab?: CodexTabId;
  isKeyboardBlocked?: boolean;
  positioning?: 'absolute' | 'fixed';
  zIndexClass?: string;
}

export const CodexView = ({
  playerDeck = [] as DieData[],
  orbBank = [] as Orb[],
  masterOrbs = [] as Orb[],
  unlockedSpells = ['rayo', 'escudo'] as string[],
  defeatedAlleyOpponents = [] as string[],
  defeatedTournamentContenders = [] as string[],
  isChampion = false,
  tournamentRound = 1,
  campaignPhase = 'ALLEY',
  activeCampaignIndex = 0,
  campaignsProgress,
  onClose,
  FullscreenCodexBackground,
  initialTab = 'j1',
  isKeyboardBlocked = false,
  positioning = 'absolute',
  zIndexClass = 'z-20',
}: CodexViewProps) => {
  const [activeTab, setActiveTab] = useState<CodexTabId>(initialTab || 'j1');
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const isCatalogModalOpenRef = useRef<boolean>(false);
  isCatalogModalOpenRef.current = isCatalogModalOpen;
  const isCompact = useCompactViewport(660, 640);
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';
  const blurSm = isAndroid ? '' : 'backdrop-blur-sm';
  const [inspectedItem, setInspectedItem] = useState<InspectedCodexItem | null>(null);
  const inspectedItemRef = useRef(inspectedItem);
  inspectedItemRef.current = inspectedItem;

  useEscapeLayer({
    enabled: !isKeyboardBlocked,
    capture: true,
    onEscape: (e) => {
      if (inspectedItemRef.current) {
        e.preventDefault();
        e.stopPropagation();
        gameAudio.playCrispClick();
        setInspectedItem(null);
      } else if (isCatalogModalOpenRef.current) {
        e.preventDefault();
        e.stopPropagation();
        gameAudio.playCrispClick();
        isCatalogModalOpenRef.current = false;
        setIsCatalogModalOpen(false);
      }
    },
  });

  const {
    specialAcquiredDiceList,
    consolidatedOrbs,
    defeatedAlley,
    defeatedTournament,
    codexSections,
  } = useCodexData({
    playerDeck,
    orbBank,
    masterOrbs,
    unlockedSpells,
    defeatedAlleyOpponents,
    defeatedTournamentContenders,
    isChampion,
    tournamentRound,
    campaignPhase,
    activeCampaignIndex,
    campaignsProgress,
  });

  const selectedSec = codexSections.find((s) => s.id === activeTab) || codexSections[0];

  const getCodiceIconCandidates = (fileBase: string, fallbackBase?: string) => [
    `${MAIN_CDN_BASE}/${fileBase}.webp`,
    `${MAIN_RAW_BASE}/${fileBase}.webp`,
    `${MAIN_CDN_BASE}/iconos/${fileBase}.webp`,
    `${MAIN_RAW_BASE}/iconos/${fileBase}.webp`,
    ...(fallbackBase
      ? [
          `${MAIN_CDN_BASE}/${fallbackBase}.webp`,
          `${MAIN_RAW_BASE}/${fallbackBase}.webp`,
          `${MAIN_CDN_BASE}/iconos/${fallbackBase}.webp`,
          `${MAIN_RAW_BASE}/iconos/${fallbackBase}.webp`,
        ]
      : []),
  ];

  const openSectionModal = (tabId: CodexTabId) => {
    if (isCatalogModalOpenRef.current) return;
    isCatalogModalOpenRef.current = true;
    gameAudio.playConfirmSelect();
    setActiveTab(tabId);
    setIsCatalogModalOpen(true);
  };

  const closeCatalogModal = () => {
    isCatalogModalOpenRef.current = false;
    setIsCatalogModalOpen(false);
  };

  return (
    <MenuScreenShell
      positioning={positioning}
      zIndexClass={zIndexClass}
      background={<FullscreenCodexBackground />}
      vignetteClassName={
        inspectedItem
          ? 'from-transparent via-black/40 to-black/85'
          : 'from-transparent via-black/25 to-black/75'
      }
    >
      {!isCatalogModalOpen && !inspectedItem && (
        <>
          <MenuHeader
            eyebrow="ENCICLOPEDIA DEL SABER"
            title={selectedSec.title}
            titleColor={selectedSec.color}
            onBack={onClose}
          />

          <MenuIconRail
            items={codexSections.map((sec) => ({
              id: sec.id,
              title: sec.title,
              color: sec.color,
              cacheKey: `codex_sec_icon_${sec.id}`,
              candidateUrls: getCodiceIconCandidates(sec.iconFile, sec.fallbackIconFile),
            }))}
            activeId={activeTab}
            isCompact={isCompact}
            variant="cover"
            compactWrapClassName="max-w-[270px] sm:max-w-[310px]"
            compactSizeClassName="w-12 h-12 sm:w-13 sm:h-13"
            desktopSizeClassName="w-12 h-12 md:w-14 md:h-14"
            gapClassName="gap-2"
            onSelect={(id, e) => {
              const secId = id as CodexTabId;
              if (activeTab === secId || e.detail >= 2) {
                openSectionModal(secId);
              } else {
                setActiveTab(secId);
                gameAudio.playCrispClick();
              }
            }}
            onHoverSelect={(id) => {
              setActiveTab(id as CodexTabId);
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
        isOpen={isCatalogModalOpen}
        hidden={Boolean(inspectedItem)}
        onClose={closeCatalogModal}
        header={
          <MenuHeader
            eyebrow="ENCICLOPEDIA DEL SABER"
            title={selectedSec.title}
            titleColor={selectedSec.color}
            onBack={closeCatalogModal}
            stopPropagation
          />
        }
      >
        {activeTab === 'j1' && (
          <CodexCreaturesPanel faction="j1" onInspect={setInspectedItem} />
        )}
        {activeTab === 'j2' && (
          <CodexCreaturesPanel faction="j2" onInspect={setInspectedItem} />
        )}
        {activeTab === 'titanes' && (
          <CodexTitansPanel blurMd={blurMd} onInspect={setInspectedItem} />
        )}
        {activeTab === 'bestiario' && (
          <CodexBestiaryPanel
            defeatedAlley={defeatedAlley}
            defeatedTournament={defeatedTournament}
            blurMd={blurMd}
            blurSm={blurSm}
            onInspect={setInspectedItem}
          />
        )}
        {activeTab === 'dados' && (
          <CodexBasicDicePanel blurMd={blurMd} onInspect={setInspectedItem} />
        )}
        {activeTab === 'dados_especiales' && (
          <CodexSpecialDicePanel
            specialAcquiredDiceList={specialAcquiredDiceList}
            blurMd={blurMd}
            onInspect={setInspectedItem}
          />
        )}
        {activeTab === 'orbes' && (
          <CodexOrbsPanel
            consolidatedOrbs={consolidatedOrbs}
            blurMd={blurMd}
            onInspect={setInspectedItem}
          />
        )}
        {activeTab === 'hechizos' && (
          <CodexSpellsPanel
            unlockedSpells={unlockedSpells}
            blurMd={blurMd}
            onInspect={setInspectedItem}
          />
        )}
      </MenuSectionOverlay>

      {inspectedItem && (
        <CodexInspectModal
          inspectedItem={inspectedItem}
          activeTab={activeTab}
          isAndroid={isAndroid}
          blurSm={blurSm}
          blurMd={blurMd}
          onClose={() => setInspectedItem(null)}
        />
      )}
    </MenuScreenShell>
  );
};

export default CodexView;
