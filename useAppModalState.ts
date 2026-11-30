import React, { useState } from 'react';

export interface AppModalState {
  isGameMenuOpen: boolean;
  setIsGameMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isHowToPlayOpen: boolean;
  setIsHowToPlayOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCampaignSelectorOpen: boolean;
  setIsCampaignSelectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showExitConfirmModal: boolean;
  setShowExitConfirmModal: React.Dispatch<React.SetStateAction<boolean>>;
  showReturnTitleConfirmModal: boolean;
  setShowReturnTitleConfirmModal: React.Dispatch<React.SetStateAction<boolean>>;
  showResetConfirmModal: boolean;
  setShowResetConfirmModal: React.Dispatch<React.SetStateAction<boolean>>;
  isCodexOpen: boolean;
  setIsCodexOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showDevPanel: boolean;
  setShowDevPanel: React.Dispatch<React.SetStateAction<boolean>>;
  showNameModal: boolean;
  setShowNameModal: React.Dispatch<React.SetStateAction<boolean>>;
  secretCodeActivatedModal: boolean;
  setSecretCodeActivatedModal: React.Dispatch<React.SetStateAction<boolean>>;
  isTrophyModalOpen: boolean;
  setIsTrophyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTieredModalOpen: boolean;
  setIsTieredModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isColiseumDifficultyModalOpen: boolean;
  setIsColiseumDifficultyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isMasterPieceModalOpen: boolean;
  setIsMasterPieceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAssetDownloaderOpen: boolean;
  setIsAssetDownloaderOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isGladiatorDuelModalOpen: boolean;
  setIsGladiatorDuelModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  deckFullModal: boolean;
  setDeckFullModal: React.Dispatch<React.SetStateAction<boolean>>;
  showRetireConfirm: boolean;
  setShowRetireConfirm: React.Dispatch<React.SetStateAction<boolean>>;
  isStatsModalOpen: boolean;
  setIsStatsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showDefeatResultModal: boolean;
  setShowDefeatResultModal: React.Dispatch<React.SetStateAction<boolean>>;
  showDrawResultModal: boolean;
  setShowDrawResultModal: React.Dispatch<React.SetStateAction<boolean>>;
  showSecretUnlockModal: boolean;
  setShowSecretUnlockModal: React.Dispatch<React.SetStateAction<boolean>>;
  showColiseumUnlockedHub: boolean;
  setShowColiseumUnlockedHub: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useAppModalState(): AppModalState {
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isCampaignSelectorOpen, setIsCampaignSelectorOpen] = useState(false);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState(false);
  const [showReturnTitleConfirmModal, setShowReturnTitleConfirmModal] = useState(false);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const [isCodexOpen, setIsCodexOpen] = useState(false);
  const [showDevPanel, setShowDevPanel] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const [secretCodeActivatedModal, setSecretCodeActivatedModal] = useState<boolean>(false);
  const [isTrophyModalOpen, setIsTrophyModalOpen] = useState(false);
  const [isTieredModalOpen, setIsTieredModalOpen] = useState(false);
  const [isColiseumDifficultyModalOpen, setIsColiseumDifficultyModalOpen] =
    useState<boolean>(false);
  const [isMasterPieceModalOpen, setIsMasterPieceModalOpen] = useState<boolean>(false);
  const [isAssetDownloaderOpen, setIsAssetDownloaderOpen] = useState<boolean>(false);
  const [isGladiatorDuelModalOpen, setIsGladiatorDuelModalOpen] = useState<boolean>(false);
  const [deckFullModal, setDeckFullModal] = useState<boolean>(false);
  const [showRetireConfirm, setShowRetireConfirm] = useState(false);
  const [isStatsModalOpen, setIsStatsModalOpen] = useState<boolean>(false);
  const [showDefeatResultModal, setShowDefeatResultModal] = useState<boolean>(false);
  const [showDrawResultModal, setShowDrawResultModal] = useState<boolean>(false);
  const [showSecretUnlockModal, setShowSecretUnlockModal] = useState<boolean>(false);
  const [showColiseumUnlockedHub, setShowColiseumUnlockedHub] = useState<boolean>(false);

  return {
    isGameMenuOpen,
    setIsGameMenuOpen,
    isHowToPlayOpen,
    setIsHowToPlayOpen,
    isCampaignSelectorOpen,
    setIsCampaignSelectorOpen,
    showExitConfirmModal,
    setShowExitConfirmModal,
    showReturnTitleConfirmModal,
    setShowReturnTitleConfirmModal,
    showResetConfirmModal,
    setShowResetConfirmModal,
    isCodexOpen,
    setIsCodexOpen,
    showDevPanel,
    setShowDevPanel,
    showNameModal,
    setShowNameModal,
    secretCodeActivatedModal,
    setSecretCodeActivatedModal,
    isTrophyModalOpen,
    setIsTrophyModalOpen,
    isTieredModalOpen,
    setIsTieredModalOpen,
    isColiseumDifficultyModalOpen,
    setIsColiseumDifficultyModalOpen,
    isMasterPieceModalOpen,
    setIsMasterPieceModalOpen,
    isAssetDownloaderOpen,
    setIsAssetDownloaderOpen,
    isGladiatorDuelModalOpen,
    setIsGladiatorDuelModalOpen,
    deckFullModal,
    setDeckFullModal,
    showRetireConfirm,
    setShowRetireConfirm,
    isStatsModalOpen,
    setIsStatsModalOpen,
    showDefeatResultModal,
    setShowDefeatResultModal,
    showDrawResultModal,
    setShowDrawResultModal,
    showSecretUnlockModal,
    setShowSecretUnlockModal,
    showColiseumUnlockedHub,
    setShowColiseumUnlockedHub,
  };
}
