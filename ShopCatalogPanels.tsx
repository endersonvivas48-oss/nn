import React from 'react';
import { getDieImageCandidateUrls, getDieImageCacheKey } from './diceImageMap';
import { getSpellImageCandidateUrls } from './spellImageMap';
import { DieData, Orb } from './types';
import {
  CATALOG_PURCHASABLE_DICE,
  CatalogPurchasableDie,
  CatalogSpell,
  RARIDADES,
} from './gameCatalogData';
import { OrbThumbnailProps } from './OrbThumbnail';
import { CachedImage } from './CachedImage';

export const ShopBuyDicePanel: React.FC<{
  blurMd: string;
  GoldCoinIcon: React.FC<{ size?: number }>;
  onBuyDie: (die: CatalogPurchasableDie) => void;
}> = ({ blurMd, GoldCoinIcon, onBuyDie }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
    {CATALOG_PURCHASABLE_DICE.map((die) => {
      const candidateUrls = getDieImageCandidateUrls(die.name, die.key, die.rarity);
      return (
        <div
          key={die.key}
          className={`p-3.5 rounded-2xl bg-black/85 border flex flex-col justify-between shadow-lg group ${blurMd}`}
          style={{ borderColor: `${die.color}60` }}
        >
          <div>
            <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-slate-800 overflow-hidden relative mb-2.5 flex items-center justify-center">
              <CachedImage
                cacheKey={`shop_die_${die.key}`}
                candidateUrls={candidateUrls}
                alt={die.name}
                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
              />
            </div>
            <div className="flex items-center justify-between mb-1">
              <h5
                className="font-serif font-bold text-xs sm:text-sm text-slate-100"
                style={{ color: die.color }}
              >
                {die.name}
              </h5>
              <span
                className="text-[9.5px] px-2 py-0.5 rounded-full font-serif font-bold border"
                style={{ borderColor: die.color, color: die.color }}
              >
                {die.slots} {die.slots === 1 ? 'Ranura' : 'Ranuras'}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2">{die.desc}</p>
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
            <span className="text-amber-400 flex items-center gap-1">
              <span>{die.price}</span>
              <GoldCoinIcon size={12} />
            </span>
            <button
              type="button"
              onClick={() => onBuyDie(die)}
              className="py-1 px-3.5 rounded-full bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-slate-950 text-[10.5px] font-bold shadow active:scale-95 transition cursor-pointer"
            >
              Comprar
            </button>
          </div>
        </div>
      );
    })}
  </div>
);

export const ShopSellDicePanel: React.FC<{
  sellableDice: DieData[];
  sellingDieKeys: string[];
  blurMd: string;
  GoldCoinIcon: React.FC<{ size?: number }>;
  onSellDie: (die: DieData, dieSellKey: string, sellPrice: number) => void;
}> = ({ sellableDice, sellingDieKeys, blurMd, GoldCoinIcon, onSellDie }) => {
  if (sellableDice.length === 0) {
    return (
      <div
        className={`p-8 sm:p-10 bg-black/75 rounded-2xl border border-dashed border-amber-500/40 text-center space-y-2 ${blurMd}`}
      >
        <h6 className="font-serif font-bold text-xs sm:text-sm text-amber-200">
          No tienes dados disponibles para vender
        </h6>
        <p className="text-[11px] text-slate-400 max-w-lg mx-auto font-sans leading-relaxed">
          Los dados equipados en tu baraja activa están protegidos para el combate. Solo puedes
          vender dados que estén en la reserva.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
      {sellableDice.map((die, dIdx) => {
        const dieSellKey = `${die.id || 'die'}::${dIdx}`;
        const isDieBeingSold = sellingDieKeys.includes(dieSellKey);
        const rarityName = die.rarity?.name || 'Normal';
        const candidateUrls = getDieImageCandidateUrls(die.name, die.id, rarityName);
        const baseSellPrice =
          rarityName === 'Legendario'
            ? 300
            : rarityName === 'Épico'
            ? 140
            : rarityName === 'Raro'
            ? 60
            : 15;
        const baseRaritySlots =
          rarityName === 'Legendario'
            ? RARIDADES.LEGENDARIO.slots
            : rarityName === 'Épico'
            ? RARIDADES.EPICO.slots
            : rarityName === 'Raro'
            ? RARIDADES.RARO.slots
            : RARIDADES.NORMAL.slots;
        const extraSlots = Math.max(0, (die.rarity?.slots || 0) - baseRaritySlots);
        const bonusHp = die.bonusHp || 0;
        const bonusAtk = die.bonusAtk || 0;
        const isForged = die.id?.startsWith('d_forge_');
        const catalystBonusGold =
          bonusHp * 25 + bonusAtk * 35 + extraSlots * 200 + (isForged ? 40 : 0);
        const sellPrice = baseSellPrice + catalystBonusGold;
        const color = die.rarity?.color || '#38bdf8';

        return (
          <div
            key={dieSellKey}
            className={`p-3.5 rounded-2xl bg-black/85 border-2 border-emerald-500/60 flex flex-col justify-between shadow-lg group ${blurMd}`}
          >
            <div>
              <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-slate-800 overflow-hidden relative mb-2.5 flex items-center justify-center">
                <CachedImage
                  cacheKey={getDieImageCacheKey(die.name, die.id, rarityName)}
                  candidateUrls={candidateUrls}
                  alt={die.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <span className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-mono font-bold bg-black/85 text-emerald-300 border border-emerald-500/40">
                  En Reserva
                </span>
              </div>
              <div className="flex items-center justify-between mb-1">
                <h5
                  className="font-serif font-bold text-xs sm:text-sm text-slate-100 truncate"
                  style={{ color }}
                >
                  {die.name}
                </h5>
                <span
                  className="text-[9.5px] px-2 py-0.5 rounded-full font-serif font-bold border"
                  style={{ borderColor: color, color }}
                >
                  {die.rarity?.name || 'Normal'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2">
                Ranuras: {die.rarity?.slots || 0} • Orbes engarzados:{' '}
                {die.attachedOrbs?.length || 0}
              </p>
              {(bonusHp > 0 || bonusAtk > 0 || extraSlots > 0) && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {bonusHp > 0 && (
                    <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 font-mono">
                      +{bonusHp} HP Forjado
                    </span>
                  )}
                  {bonusAtk > 0 && (
                    <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-rose-950/80 text-rose-300 border border-rose-500/40 font-mono">
                      +{bonusAtk} ATK Forjado
                    </span>
                  )}
                  {extraSlots > 0 && (
                    <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-purple-950/80 text-purple-300 border border-purple-500/40 font-mono">
                      +{extraSlots} Ranura Extra
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
              <span className="text-emerald-400 flex items-center gap-1">
                <span>+{sellPrice}</span>
                <GoldCoinIcon size={12} />
              </span>
              <button
                type="button"
                disabled={isDieBeingSold}
                onClick={() => onSellDie(die, dieSellKey, sellPrice)}
                className={`py-1 px-3.5 rounded-full font-serif font-bold text-[10.5px] shadow transition ${
                  isDieBeingSold
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-black active:scale-95 cursor-pointer'
                }`}
              >
                {isDieBeingSold ? 'Vendido' : 'Vender'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ShopBuyOrbsPanel: React.FC<{
  ELEMENT_ORBS: Orb[];
  playerLevel: number;
  blurMd: string;
  OrbThumbnail: React.FC<OrbThumbnailProps>;
  GoldCoinIcon: React.FC<{ size?: number }>;
  onBuyOrb: (orb: Orb) => void;
}> = ({ ELEMENT_ORBS, playerLevel, blurMd, OrbThumbnail, GoldCoinIcon, onBuyOrb }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
    {ELEMENT_ORBS.map((orb) => {
      const isLevelLocked = Boolean(orb.minHeroLevel && playerLevel < orb.minHeroLevel);
      return (
        <div
          key={orb.id}
          className={`p-3.5 rounded-2xl bg-black/85 border flex flex-col justify-between shadow-lg group ${blurMd} transition ${
            isLevelLocked ? 'border-slate-800 opacity-75' : 'border-blue-500/50'
          }`}
        >
          <div>
            <OrbThumbnail
              element={orb.element}
              name={orb.name}
              orbId={orb.templateId || orb.id}
              isLargeCard={true}
            />
            <div className="flex items-center justify-between mb-1 gap-1.5">
              <span className="font-serif font-bold text-xs text-slate-100 truncate">
                {orb.name}
              </span>
              <span className="text-[9px] px-2 py-0.5 rounded-full font-serif font-bold bg-blue-950/80 text-blue-300 border border-blue-500/50 shrink-0">
                {orb.element}
              </span>
            </div>
            <p className="text-[11px] text-cyan-300 font-sans leading-snug mb-2">{orb.effect}</p>
            {orb.minHeroLevel && orb.minHeroLevel > 1 && (
              <div
                className={`mb-2 text-[9.5px] font-mono font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                  isLevelLocked
                    ? 'bg-slate-900/90 text-amber-300 border-amber-500/40'
                    : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                }`}
              >
                <span>{isLevelLocked ? '🔒' : '✓'}</span>
                <span>Nivel Héroe: Lv.{orb.minHeroLevel}</span>
              </div>
            )}
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
            <span className="text-amber-400 flex items-center gap-1">
              <span>{orb.price}</span>
              <GoldCoinIcon size={12} />
            </span>
            <button
              type="button"
              aria-disabled={isLevelLocked}
              onClick={() => onBuyOrb(orb)}
              className={`py-1 px-3.5 rounded-full font-serif font-black text-[10.5px] transition border ${
                isLevelLocked
                  ? 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-slate-950 border-cyan-300 shadow active:scale-95 cursor-pointer'
              }`}
            >
              {isLevelLocked ? `Lv.${orb.minHeroLevel} Requerido` : 'Comprar'}
            </button>
          </div>
        </div>
      );
    })}
  </div>
);

export const ShopSellOrbsPanel: React.FC<{
  orbBank: Orb[];
  sellingOrbKeys: string[];
  blurMd: string;
  OrbThumbnail: React.FC<OrbThumbnailProps>;
  GoldCoinIcon: React.FC<{ size?: number }>;
  onSellOrb: (orb: Orb, oIdx: number, sellKey: string, sellPrice: number) => void;
}> = ({ orbBank, sellingOrbKeys, blurMd, OrbThumbnail, GoldCoinIcon, onSellOrb }) => {
  if (orbBank.length === 0) {
    return (
      <div
        className={`p-8 sm:p-10 bg-black/75 rounded-2xl border border-dashed border-blue-500/40 text-center space-y-2 ${blurMd}`}
      >
        <h6 className="font-serif font-bold text-xs sm:text-sm text-blue-200">
          No tienes orbes en tu inventario para vender
        </h6>
        <p className="text-[11px] text-slate-400 max-w-lg mx-auto font-sans leading-relaxed">
          Solo puedes vender orbes que se encuentren en tu cofre libre del Taller. Los orbes
          engarzados en dados deben desengarzarse primero en el taller si deseas venderlos.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
      {orbBank.map((orb, oIdx) => {
        const sellPrice = Math.floor((orb.price || 100) * 0.6);
        const sellKey = `${orb.id || 'orb'}::${oIdx}`;
        const isBeingSold = sellingOrbKeys.includes(sellKey);
        return (
          <div
            key={sellKey}
            className={`p-3.5 rounded-2xl bg-black/85 border-2 border-blue-500/60 flex flex-col justify-between shadow-lg group ${blurMd}`}
          >
            <div>
              <OrbThumbnail
                element={orb.element}
                name={orb.name}
                orbId={orb.templateId || orb.id}
                isLargeCard={true}
              />
              <div className="flex items-center justify-between mb-1">
                <span className="font-serif font-bold text-xs text-slate-100 truncate">
                  {orb.name}
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded-full font-serif font-bold bg-blue-950/80 text-blue-300 border border-blue-500/50">
                  {orb.element}
                </span>
              </div>
              <p className="text-[11px] text-cyan-300 font-sans leading-snug mb-2">{orb.effect}</p>
            </div>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
              <span className="text-emerald-400 flex items-center gap-1">
                <span>+{sellPrice}</span>
                <GoldCoinIcon size={12} />
              </span>
              <button
                type="button"
                disabled={isBeingSold}
                onClick={() => onSellOrb(orb, oIdx, sellKey, sellPrice)}
                className={`py-1 px-3.5 rounded-full font-serif font-bold text-[10.5px] shadow transition ${
                  isBeingSold
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-black active:scale-95 cursor-pointer'
                }`}
              >
                {isBeingSold ? 'Vendido' : 'Vender'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ShopBuySpellsPanel: React.FC<{
  GRIMOIRE_SPELLS: Record<string, CatalogSpell>;
  unlockedSpells: string[];
  maxSpellSlots: number;
  playerLevel: number;
  blurMd: string;
  MAIN_CDN_BASE: string;
  MAIN_RAW_BASE: string;
  GoldCoinIcon: React.FC<{ size?: number }>;
  onBuySpellSlot: () => void;
  onLearnSpell: (sp: CatalogSpell) => void;
}> = ({
  GRIMOIRE_SPELLS,
  unlockedSpells,
  maxSpellSlots,
  playerLevel,
  blurMd,
  MAIN_CDN_BASE,
  MAIN_RAW_BASE,
  GoldCoinIcon,
  onBuySpellSlot,
  onLearnSpell,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
    <div
      className={`p-3.5 rounded-2xl bg-black/85 border-2 border-amber-500/80 flex flex-col justify-between shadow-[0_0_20px_rgba(245,158,11,0.3)] group ${blurMd}`}
    >
      <div>
        <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-amber-500/40 overflow-hidden relative mb-2.5 flex items-center justify-center">
          <CachedImage
            cacheKey="ranura_hechizo"
            candidateUrls={[
              `${MAIN_CDN_BASE}/ranura_hechizo.webp`,
              `${MAIN_RAW_BASE}/ranura_hechizo.webp`,
            ]}
            alt="Ranura de Hechizo"
            className="w-full h-full object-contain filter drop-shadow-[0_0_15px_rgba(245,158,11,0.5)] group-hover:scale-105 transition duration-300"
          />
          <span className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-serif font-bold border bg-black/85 border-amber-400 text-amber-300">
            {maxSpellSlots}/4 Ranuras
          </span>
        </div>
        <h5 className="font-serif font-black text-xs sm:text-sm text-amber-300 mb-1">
          Ranura de Hechizo
        </h5>
        <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2">
          Amplía el límite de tu Grimorio para equipar un conjuro táctico adicional en batalla (hasta
          4 ranuras completas).
        </p>
      </div>

      <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
        <span className="text-amber-400 flex items-center gap-1">
          <span>250</span>
          <GoldCoinIcon size={12} />
        </span>

        <button
          type="button"
          aria-disabled={maxSpellSlots >= 4}
          onClick={onBuySpellSlot}
          className={`py-1 px-3.5 rounded-full font-serif font-black text-[10.5px] transition border ${
            maxSpellSlots >= 4
              ? 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
              : 'bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-slate-950 border-amber-300 shadow active:scale-95 cursor-pointer'
          }`}
        >
          {maxSpellSlots >= 4 ? 'Máximo' : 'Desbloquear'}
        </button>
      </div>
    </div>

    {(Object.values(GRIMOIRE_SPELLS) as CatalogSpell[]).map((sp) => {
      const isUnlocked = unlockedSpells.includes(sp.id);
      const requiredLevel = sp.minHeroLevel ?? (sp.category === 'Avanzado' ? 10 : 1);
      const isLevelLocked = playerLevel < requiredLevel;
      const candidateUrls = getSpellImageCandidateUrls(sp.id, sp.name);

      return (
        <div
          key={sp.id}
          className={`p-3.5 rounded-2xl bg-black/85 border flex flex-col justify-between shadow-lg group ${blurMd}`}
          style={{ borderColor: `${sp.color}60` }}
        >
          <div>
            <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-slate-800 overflow-hidden relative mb-2.5 flex items-center justify-center">
              <CachedImage
                cacheKey={`shop_spell_${sp.id}`}
                candidateUrls={candidateUrls}
                alt={sp.name}
                className="w-full h-full object-contain filter drop-shadow group-hover:scale-105 transition duration-300"
              />
              <span
                className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-serif font-bold border bg-black/80"
                style={{ borderColor: sp.color, color: sp.color }}
              >
                {sp.category}
                {requiredLevel > 1 ? ` • Nv.${requiredLevel}+` : ''} • {sp.cost}M
              </span>
            </div>
            <h5
              className="font-serif font-bold text-xs sm:text-sm text-slate-100 mb-1"
              style={{ color: sp.color }}
            >
              {sp.name}
            </h5>
            <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2">{sp.desc}</p>
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
            <span className="text-amber-400 flex items-center gap-1">
              <span>{sp.price}</span>
              <GoldCoinIcon size={12} />
            </span>
            {isUnlocked ? (
              <span className="text-emerald-300 text-[10px] font-serif font-bold">
                Ya Adquirido
              </span>
            ) : (
              <button
                type="button"
                aria-disabled={isLevelLocked}
                onClick={() => onLearnSpell(sp)}
                className={`py-1 px-3.5 rounded-full font-serif font-black text-[10.5px] transition border ${
                  isLevelLocked
                    ? 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
                    : 'bg-gradient-to-r from-fuchsia-600 to-purple-500 hover:from-fuchsia-500 hover:to-purple-400 text-white border-fuchsia-400/60 shadow active:scale-95 cursor-pointer'
                }`}
              >
                {isLevelLocked ? `Lv.${requiredLevel} Requerido` : 'Aprender'}
              </button>
            )}
          </div>
        </div>
      );
    })}
  </div>
);
