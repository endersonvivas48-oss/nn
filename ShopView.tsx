import React, { useState, useRef, useEffect } from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import { DieData, Orb } from './types';
import { CatalogSpell } from './gameCatalogData';
import { OrbThumbnailProps } from './OrbThumbnail';
import { CachedImage } from './CachedImage';
import { useShopTransactions } from './useShopTransactions';
import {
  ShopBuyDicePanel,
  ShopSellDicePanel,
  ShopBuyOrbsPanel,
  ShopSellOrbsPanel,
  ShopBuySpellsPanel,
} from './ShopCatalogPanels';

export interface ShopViewProps {
  playerGold: number;
  setPlayerGold: React.Dispatch<React.SetStateAction<number>>;
  playerDeck: DieData[];
  setPlayerDeck: React.Dispatch<React.SetStateAction<DieData[]>>;
  orbBank: Orb[];
  setOrbBank: React.Dispatch<React.SetStateAction<Orb[]>>;
  unlockedSpells: string[];
  setUnlockedSpells: React.Dispatch<React.SetStateAction<string[]>>;
  maxSpellSlots: number;
  setMaxSpellSlots: React.Dispatch<React.SetStateAction<number>>;
  playerLevel?: number;
  onClose: () => void;
  GRIMOIRE_SPELLS: Record<string, CatalogSpell>;
  ELEMENT_ORBS: Orb[];
  OrbThumbnail: React.FC<OrbThumbnailProps>;
  GoldCoinIcon: React.FC<{ size?: number }>;
  FullscreenShopBackground: React.FC;
  MAIN_CDN_BASE: string;
  MAIN_RAW_BASE: string;
}

export const ShopView: React.FC<ShopViewProps> = ({
  playerGold,
  setPlayerGold,
  playerDeck,
  setPlayerDeck,
  orbBank,
  setOrbBank,
  unlockedSpells,
  setUnlockedSpells,
  maxSpellSlots,
  setMaxSpellSlots,
  playerLevel = 1,
  onClose,
  GRIMOIRE_SPELLS,
  ELEMENT_ORBS,
  OrbThumbnail,
  GoldCoinIcon,
  FullscreenShopBackground,
  MAIN_CDN_BASE,
  MAIN_RAW_BASE,
}) => {
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';
  const blurSoft = isAndroid ? '' : 'backdrop-blur-[2px]';
  const [shopMode, setShopMode] = useState<'BUY' | 'SELL'>('BUY');
  const [shopCatalogTab, setShopCatalogTab] = useState<'dados' | 'orbes' | 'hechizos'>('dados');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const isModalOpenRef = useRef(false);
  isModalOpenRef.current = isModalOpen;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      gameAudio.playCrispClick();
      if (isModalOpenRef.current) {
        setIsModalOpen(false);
      } else {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const {
    localNotification,
    sellableDice,
    sellingDieKeys,
    sellingOrbKeys,
    buyDie,
    sellDie,
    buyOrb,
    sellOrb,
    buySpellSlot,
    learnSpell,
  } = useShopTransactions({
    playerGold,
    setPlayerGold,
    playerDeck,
    setPlayerDeck,
    orbBank,
    setOrbBank,
    unlockedSpells,
    setUnlockedSpells,
    maxSpellSlots,
    setMaxSpellSlots,
    playerLevel,
  });

  const exitIconUrls = [
    `${MAIN_CDN_BASE}/icono_salir.webp`,
    `${MAIN_RAW_BASE}/icono_salir.webp`,
    'https://cdn.jsdelivr.net/gh/endersonvivas48-oss/main@main/icono_salir.webp',
    'https://raw.githubusercontent.com/endersonvivas48-oss/main/main/icono_salir.webp',
  ];

  return (
    <div className="absolute inset-0 overflow-hidden select-none bg-[#020617] z-20 flex flex-col items-center justify-between p-3 sm:p-6 animate-fadeIn">
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#020617]">
        <FullscreenShopBackground />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#020617]/82 via-blue-950/42 to-cyan-900/18 pointer-events-none" />
        <div className="absolute inset-0 bg-radial-vignette from-transparent via-[#020617]/30 to-[#020617]/85 pointer-events-none" />
      </div>

      {!isModalOpen && (
        <>
          <div className="relative z-10 w-full max-w-5xl flex items-center justify-between pt-1 pointer-events-auto gap-2">
            <div className={`flex flex-col text-left px-3.5 py-2 rounded-2xl bg-[#040b1a]/90 border border-cyan-400/45 shadow-[0_0_28px_rgba(2,6,23,0.85),0_0_16px_rgba(6,182,212,0.16)] ${blurMd}`}>
              <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-cyan-400 uppercase drop-shadow">
                BAZAR MÍSTICO
              </span>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-2xl font-black font-serif tracking-wider drop-shadow-[0_2px_12px_rgba(0,0,0,1)] text-white uppercase">
                  LA TIENDA DE SALOMÓN
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#040b1a]/90 border border-cyan-400/45 shadow-[0_0_18px_rgba(6,182,212,0.22)] ${blurMd}`}
              >
                <GoldCoinIcon size={16} />
                <span className="font-mono font-black text-amber-300 text-xs sm:text-sm drop-shadow">
                  {playerGold} ORO
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  onClose();
                }}
                className={`flex flex-col items-center justify-center p-1.5 sm:p-2 px-3 rounded-xl border border-cyan-400/45 hover:border-cyan-300/80 transition-all duration-300 transform active:scale-95 cursor-pointer group relative ${blurMd}`}
                style={{
                  backgroundColor: 'rgba(4, 11, 26, 0.88)',
                  boxShadow:
                    '0 0 26px rgba(56, 189, 248, 0.35), inset 0 0 14px rgba(34, 211, 238, 0.18)',
                }}
                aria-label="Volver"
              >
                <CachedImage
                  cacheKey="icono_salir_main"
                  candidateUrls={exitIconUrls}
                  alt="Volver"
                  fallbackPlaceholder={<></>}
                  className="w-7 h-7 sm:w-8 sm:h-8 object-contain filter brightness-115 contrast-110 pointer-events-none group-hover:scale-110 transition-transform"
                  style={{ mixBlendMode: 'screen' }}
                />
                <span className="font-serif font-bold tracking-widest text-cyan-100/90 group-hover:text-cyan-300 transition-colors text-[9px] sm:text-[10px] mt-0.5">
                  VOLVER
                </span>
              </button>
            </div>
          </div>

          <div className="relative z-10 w-full max-w-5xl flex-1 flex items-center justify-center pointer-events-none" />

          <div className="relative z-10 w-full max-w-4xl flex flex-col items-center justify-center pb-2 sm:pb-4 pointer-events-auto gap-3">
            <div
              className={`w-full max-w-md px-5 py-2 rounded-2xl bg-[#040b1a]/92 border border-cyan-400/40 ${blurMd} text-center shadow-[0_0_28px_rgba(2,6,23,0.9)] animate-fadeIn`}
            >
              <span className="text-[11px] sm:text-xs font-serif font-bold text-cyan-100">
                «¿Qué quieres hacer hoy, viajero?»
              </span>
            </div>

            <div className="flex items-center justify-center gap-4 sm:gap-6 w-full max-w-lg">
              <button
                type="button"
                onClick={() => {
                  setShopMode('BUY');
                  setIsModalOpen(true);
                  gameAudio.playConfirmSelect();
                }}
                className={`flex-1 flex items-center justify-center py-2.5 sm:py-3 px-6 sm:px-8 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-600 hover:brightness-110 border border-cyan-300/80 shadow-[0_0_26px_rgba(37,99,235,0.5)] transition-all duration-200 transform active:scale-95 cursor-pointer ${blurMd}`}
                aria-label="Comprar"
              >
                <span className="font-serif font-black tracking-widest text-white text-xs sm:text-sm uppercase drop-shadow">
                  COMPRAR
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShopMode('SELL');
                  setShopCatalogTab('dados');
                  setIsModalOpen(true);
                  gameAudio.playConfirmSelect();
                }}
                className={`flex-1 flex items-center justify-center py-2.5 sm:py-3 px-6 sm:px-8 rounded-xl bg-[#040b1a]/92 hover:bg-emerald-950/75 border border-emerald-400/65 hover:border-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition-all duration-200 transform active:scale-95 cursor-pointer ${blurMd}`}
                aria-label="Vender"
              >
                <span className="font-serif font-black tracking-widest text-emerald-300 text-xs sm:text-sm uppercase drop-shadow">
                  VENDER
                </span>
              </button>
            </div>
          </div>
        </>
      )}

      {isModalOpen && (
        <div
          className={`fixed inset-0 z-50 overflow-hidden select-none ${
            isAndroid ? 'bg-[#020617]/84' : `bg-[#020617]/74 ${blurSoft}`
          } flex flex-col items-center justify-between p-3 sm:p-6 animate-fadeIn`}
          onClick={() => setIsModalOpen(false)}
        >
          {localNotification && (
            <div className="fixed top-2.5 sm:top-3 left-1/2 -translate-x-1/2 z-[120] w-auto max-w-[min(360px,calc(100vw-12rem))] sm:max-w-md pointer-events-none animate-fadeIn">
              <div
                className={`px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl border bg-[#040b1a]/95 shadow-2xl ${blurMd} text-[11px] sm:text-xs font-serif font-bold tracking-wide text-left flex items-center gap-2`}
                style={{
                  borderColor: `${localNotification.color}95`,
                  color: localNotification.color,
                  boxShadow: `0 0 24px ${localNotification.color}40`,
                }}
              >
                <span className="shrink-0">
                  {localNotification.color === '#ef4444' ? (
                    <span className="text-base">⚠️</span>
                  ) : (
                    <GoldCoinIcon size={18} />
                  )}
                </span>
                <div className="leading-snug">{localNotification.text}</div>
              </div>
            </div>
          )}

          <div
            className="relative z-10 w-full max-w-5xl flex items-center justify-between pt-1 pointer-events-auto gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex flex-col text-left px-3.5 py-2 rounded-2xl bg-[#040b1a]/92 border border-cyan-400/45 shadow-lg ${blurMd}`}>
              <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-cyan-400 uppercase drop-shadow">
                BAZAR DE SALOMÓN • {shopMode === 'BUY' ? 'ADQUISICIONES' : 'VENTA Y TRUEQUE'}
              </span>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-2xl font-black font-serif tracking-wider drop-shadow-[0_2px_12px_rgba(0,0,0,1)] text-white uppercase">
                  {shopMode === 'BUY' ? 'COMPRAR ARTÍCULOS' : 'VENDER PERTENENCIAS'}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#040b1a]/92 border border-cyan-400/45 shadow-[0_0_18px_rgba(6,182,212,0.22)] ${blurMd}`}
              >
                <GoldCoinIcon size={16} />
                <span className="font-mono font-black text-amber-300 text-xs sm:text-sm drop-shadow">
                  {playerGold} ORO
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsModalOpen(false);
                }}
                className={`flex flex-col items-center justify-center p-1.5 sm:p-2 px-3 rounded-xl border border-cyan-400/45 hover:border-cyan-300/80 transition-all duration-300 transform active:scale-95 cursor-pointer group relative ${blurMd}`}
                style={{
                  backgroundColor: 'rgba(4, 11, 26, 0.88)',
                  boxShadow:
                    '0 0 26px rgba(56, 189, 248, 0.35), inset 0 0 14px rgba(34, 211, 238, 0.18)',
                }}
                aria-label="Volver"
              >
                <CachedImage
                  cacheKey="icono_salir_modal"
                  candidateUrls={exitIconUrls}
                  alt="Volver"
                  fallbackPlaceholder={<></>}
                  className="w-7 h-7 sm:w-8 sm:h-8 object-contain filter brightness-115 contrast-110 pointer-events-none group-hover:scale-110 transition-transform"
                  style={{ mixBlendMode: 'screen' }}
                />
                <span className="font-serif font-bold tracking-widest text-cyan-100/90 group-hover:text-cyan-300 transition-colors text-[9px] sm:text-[10px] mt-0.5">
                  VOLVER
                </span>
              </button>
            </div>
          </div>

          <div
            className="relative z-10 w-full max-w-5xl flex-1 min-h-0 flex flex-col justify-start pointer-events-auto my-auto overflow-y-auto touch-pan-y px-1 sm:px-3 py-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center gap-2 mb-3 shrink-0">
              {[
                { id: 'dados' as const, title: 'DADOS DE COMBATE', color: '#34d399' },
                { id: 'orbes' as const, title: 'ORBES ELEMENTALES', color: '#38bdf8' },
                ...(shopMode === 'BUY'
                  ? [{ id: 'hechizos' as const, title: 'HECHIZOS Y RANURAS', color: '#e879f9' }]
                  : []),
              ].map((tab) => {
                const isActive =
                  shopCatalogTab === tab.id ||
                  (shopMode === 'SELL' && shopCatalogTab === 'hechizos' && tab.id === 'dados');
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setShopCatalogTab(tab.id);
                      gameAudio.playCrispClick();
                    }}
                    className={`py-1.5 px-3.5 rounded-xl font-serif font-black text-xs uppercase tracking-wider transition border ${blurMd} ${
                      isActive
                        ? 'bg-[#040b1a]/95 text-white shadow-[0_0_20px_rgba(56,189,248,0.4)] scale-[1.03]'
                        : 'bg-[#040b1a]/75 text-slate-300 border-slate-700/80 hover:text-white hover:border-cyan-400/50'
                    }`}
                    style={{
                      borderColor: isActive ? tab.color : undefined,
                      color: isActive ? tab.color : undefined,
                    }}
                  >
                    {tab.title}
                  </button>
                );
              })}
            </div>

            <div className="w-full">
              {(shopCatalogTab === 'dados' ||
                (shopMode === 'SELL' && shopCatalogTab === 'hechizos')) &&
                (shopMode === 'BUY' ? (
                  <ShopBuyDicePanel
                    blurMd={blurMd}
                    GoldCoinIcon={GoldCoinIcon}
                    onBuyDie={buyDie}
                  />
                ) : (
                  <ShopSellDicePanel
                    sellableDice={sellableDice}
                    sellingDieKeys={sellingDieKeys}
                    blurMd={blurMd}
                    GoldCoinIcon={GoldCoinIcon}
                    onSellDie={sellDie}
                  />
                ))}

              {shopCatalogTab === 'orbes' &&
                (shopMode === 'BUY' ? (
                  <ShopBuyOrbsPanel
                    ELEMENT_ORBS={ELEMENT_ORBS}
                    playerLevel={playerLevel}
                    blurMd={blurMd}
                    OrbThumbnail={OrbThumbnail}
                    GoldCoinIcon={GoldCoinIcon}
                    onBuyOrb={buyOrb}
                  />
                ) : (
                  <ShopSellOrbsPanel
                    orbBank={orbBank}
                    sellingOrbKeys={sellingOrbKeys}
                    blurMd={blurMd}
                    OrbThumbnail={OrbThumbnail}
                    GoldCoinIcon={GoldCoinIcon}
                    onSellOrb={sellOrb}
                  />
                ))}

              {shopCatalogTab === 'hechizos' && shopMode === 'BUY' && (
                <ShopBuySpellsPanel
                  GRIMOIRE_SPELLS={GRIMOIRE_SPELLS}
                  unlockedSpells={unlockedSpells}
                  maxSpellSlots={maxSpellSlots}
                  playerLevel={playerLevel}
                  blurMd={blurMd}
                  MAIN_CDN_BASE={MAIN_CDN_BASE}
                  MAIN_RAW_BASE={MAIN_RAW_BASE}
                  GoldCoinIcon={GoldCoinIcon}
                  onBuySpellSlot={buySpellSlot}
                  onLearnSpell={learnSpell}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShopView;
