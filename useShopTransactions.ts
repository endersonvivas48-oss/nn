import { useEffect, useRef, useState } from 'react';
import { gameAudio } from './utils';
import { DieData, Orb } from './types';
import { CatalogPurchasableDie, CatalogSpell, RARIDADES } from './gameCatalogData';

export interface UseShopTransactionsParams {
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
  playerLevel: number;
}

export function useShopTransactions({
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
}: UseShopTransactionsParams) {
  const [localNotification, setLocalNotification] = useState<{
    text: string;
    color: string;
  } | null>(null);
  const notificationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  const playerGoldRef = useRef<number>(playerGold);
  playerGoldRef.current = playerGold;
  const orbBankRef = useRef<Orb[]>(orbBank);
  orbBankRef.current = orbBank;
  const playerDeckRef = useRef<DieData[]>(playerDeck);
  playerDeckRef.current = playerDeck;
  const unlockedSpellsRef = useRef<string[]>(unlockedSpells);
  unlockedSpellsRef.current = unlockedSpells;
  const maxSpellSlotsRef = useRef<number>(maxSpellSlots);
  maxSpellSlotsRef.current = maxSpellSlots;

  const soldOrbsWeakSetRef = useRef<WeakSet<Orb>>(new WeakSet());
  const soldDiceWeakSetRef = useRef<WeakSet<DieData>>(new WeakSet());
  const [sellingDieKeys, setSellingDieKeys] = useState<string[]>([]);
  const [sellingOrbKeys, setSellingOrbKeys] = useState<string[]>([]);

  useEffect(() => {
    setSellingDieKeys((prev) => (prev.length > 0 ? [] : prev));
  }, [playerDeck]);

  useEffect(() => {
    setSellingOrbKeys((prev) => (prev.length > 0 ? [] : prev));
  }, [orbBank]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (notificationTimerRef.current) {
        clearTimeout(notificationTimerRef.current);
        notificationTimerRef.current = null;
      }
    };
  }, []);

  const notify = (text: string, color: string) => {
    if (!isMountedRef.current) return;
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    setLocalNotification({ text, color });
    notificationTimerRef.current = setTimeout(() => {
      notificationTimerRef.current = null;
      if (!isMountedRef.current) return;
      setLocalNotification(null);
    }, 2500);
  };

  const sellableDice = playerDeck.filter(
    (d) => !d.enMazo && !soldDiceWeakSetRef.current.has(d)
  );

  const buyDie = (die: CatalogPurchasableDie) => {
    if (playerGoldRef.current < die.price) {
      notify('No tienes suficiente oro para adquirir este dado.', '#ef4444');
      gameAudio.playErrorBuzz();
      return;
    }
    playerGoldRef.current -= die.price;
    const canonicalRarity =
      die.rarity === 'Legendario'
        ? RARIDADES.LEGENDARIO
        : die.rarity === 'Épico'
        ? RARIDADES.EPICO
        : die.rarity === 'Raro'
        ? RARIDADES.RARO
        : RARIDADES.NORMAL;
    const newDie: DieData = {
      id: `d_shop_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      name: die.name,
      rarity: {
        ...canonicalRarity,
        slots: die.slots,
      },
      level: 1,
      enMazo: false,
      attachedOrbs: [],
    };
    playerDeckRef.current = [...playerDeckRef.current, newDie];
    setPlayerGold((prev) => Math.max(0, prev - die.price));
    setPlayerDeck((prev) => [...prev, newDie]);
    gameAudio.playPowerupChime();
    notify(`¡Has adquirido el ${die.name}! Guardado en Reserva.`, '#34d399');
  };

  const sellDie = (die: DieData, dieSellKey: string, sellPrice: number) => {
    if (soldDiceWeakSetRef.current.has(die) || sellingDieKeys.includes(dieSellKey)) {
      return;
    }
    const currentDeck = playerDeckRef.current;
    const exactRefIdx = currentDeck.indexOf(die);
    const resolvedIdx =
      exactRefIdx !== -1 && !currentDeck[exactRefIdx].enMazo
        ? exactRefIdx
        : currentDeck.findIndex((d) => d.id === die.id && !d.enMazo);
    if (resolvedIdx === -1) return;

    const liveDie = currentDeck[resolvedIdx];
    soldDiceWeakSetRef.current.add(die);
    soldDiceWeakSetRef.current.add(liveDie);
    setSellingDieKeys((prev) => (prev.includes(dieSellKey) ? prev : [...prev, dieSellKey]));

    playerDeckRef.current = currentDeck.filter((_, idx) => idx !== resolvedIdx);
    playerGoldRef.current += sellPrice;

    if (liveDie.attachedOrbs && liveDie.attachedOrbs.length > 0) {
      const existingBankIds = new Set(orbBankRef.current.map((o) => o.id).filter(Boolean));
      const normalizedReturnedOrbs = liveDie.attachedOrbs.map((o, oIdx) => {
        if (!o.id || existingBankIds.has(o.id)) {
          const freshId = `o_ret_${Date.now()}_${oIdx}_${Math.random().toString(36).slice(2, 6)}`;
          existingBankIds.add(freshId);
          return {
            ...o,
            templateId: o.templateId || o.id,
            id: freshId,
          };
        }
        existingBankIds.add(o.id);
        return o;
      });
      orbBankRef.current = [...orbBankRef.current, ...normalizedReturnedOrbs];
      setOrbBank((prev) => {
        const prevIdSet = new Set(prev.map((o) => o.id).filter(Boolean));
        const toAppend = normalizedReturnedOrbs.map((o, oIdx) => {
          if (!o.id || prevIdSet.has(o.id)) {
            const freshId = `o_ret_${Date.now()}_${oIdx}_${Math.random().toString(36).slice(2, 6)}`;
            prevIdSet.add(freshId);
            return {
              ...o,
              templateId: o.templateId || o.id,
              id: freshId,
            };
          }
          prevIdSet.add(o.id);
          return o;
        });
        return [...prev, ...toAppend];
      });
    }

    setPlayerGold((prev) => prev + sellPrice);
    setPlayerDeck((prev) => {
      const refIdx = prev.indexOf(liveDie);
      if (refIdx !== -1) {
        return prev.filter((_, idx) => idx !== refIdx);
      }
      const idIdx = prev.findIndex((d) => d.id === liveDie.id && !d.enMazo);
      if (idIdx !== -1) {
        return prev.filter((_, idx) => idx !== idIdx);
      }
      return prev;
    });
    gameAudio.playPowerupChime();
    const orbsNote =
      liveDie.attachedOrbs && liveDie.attachedOrbs.length > 0
        ? ` (sus ${liveDie.attachedOrbs.length} orbe(s) fueron devueltos a tu cofre)`
        : '';
    notify(`¡Has vendido ${liveDie.name} por +${sellPrice} Oro!${orbsNote}`, '#34d399');
  };

  const buyOrb = (orb: Orb) => {
    const isLevelLocked = Boolean(orb.minHeroLevel && playerLevel < orb.minHeroLevel);
    if (isLevelLocked) {
      notify(
        `🔒 Este orbe requiere Nivel de Héroe ${orb.minHeroLevel} para poder adquirirlo.`,
        '#f59e0b'
      );
      gameAudio.playErrorBuzz();
      return;
    }
    if (playerGoldRef.current < orb.price) {
      notify('No tienes suficiente oro para comprar este orbe.', '#ef4444');
      gameAudio.playErrorBuzz();
      return;
    }
    playerGoldRef.current -= orb.price;
    const purchasedOrb: Orb = {
      ...orb,
      templateId: orb.templateId || orb.id,
      id: 'o_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
    };
    orbBankRef.current = [...orbBankRef.current, purchasedOrb];
    setPlayerGold((prev) => Math.max(0, prev - orb.price));
    setOrbBank((prev) => [...prev, purchasedOrb]);
    gameAudio.playPowerupChime();
    notify(`¡Has adquirido el ${orb.name}! Guardado en tu cofre del Taller.`, '#60a5fa');
  };

  const sellOrb = (orb: Orb, oIdx: number, sellKey: string, sellPrice: number) => {
    if (soldOrbsWeakSetRef.current.has(orb) || sellingOrbKeys.includes(sellKey)) return;
    const currentBank = orbBankRef.current;
    const exactRefIdx = currentBank.indexOf(orb);
    const resolvedIdx =
      exactRefIdx !== -1
        ? exactRefIdx
        : currentBank[oIdx] && currentBank[oIdx].id === orb.id
        ? oIdx
        : orb.id
        ? currentBank.findIndex((o) => o.id === orb.id)
        : -1;
    if (resolvedIdx === -1) return;

    const liveOrb = currentBank[resolvedIdx];
    soldOrbsWeakSetRef.current.add(orb);
    soldOrbsWeakSetRef.current.add(liveOrb);
    setSellingOrbKeys((prev) => (prev.includes(sellKey) ? prev : [...prev, sellKey]));
    orbBankRef.current = currentBank.filter((_, idx) => idx !== resolvedIdx);
    playerGoldRef.current += sellPrice;

    setPlayerGold((prev) => prev + sellPrice);
    setOrbBank((prev) => {
      const refIdx = prev.indexOf(orb);
      if (refIdx !== -1) {
        return prev.filter((_, idx) => idx !== refIdx);
      }
      if (prev[oIdx] && prev[oIdx].id === orb.id) {
        return prev.filter((_, idx) => idx !== oIdx);
      }
      if (orb.id) {
        const idIdx = prev.findIndex((o) => o.id === orb.id);
        if (idIdx !== -1) {
          return prev.filter((_, idx) => idx !== idIdx);
        }
      }
      return prev;
    });
    gameAudio.playPowerupChime();
    notify(`¡Has vendido ${orb.name} por +${sellPrice} Oro!`, '#34d399');
  };

  const buySpellSlot = () => {
    if (maxSpellSlotsRef.current >= 4) {
      gameAudio.playErrorBuzz();
      notify('Has alcanzado el límite máximo de 4 ranuras de combate.', '#f59e0b');
      return;
    }
    if (playerGoldRef.current < 250) {
      notify('No tienes suficiente oro para ampliar tus ranuras.', '#ef4444');
      gameAudio.playErrorBuzz();
      return;
    }
    playerGoldRef.current -= 250;
    const nextSlots = Math.min(4, maxSpellSlotsRef.current + 1);
    maxSpellSlotsRef.current = nextSlots;
    setPlayerGold((prev) => Math.max(0, prev - 250));
    setMaxSpellSlots((prev) => Math.min(4, prev + 1));
    gameAudio.playPowerupChime();
    notify(`¡Ranura de Hechizo desbloqueada! (${nextSlots}/4)`, '#fbbf24');
  };

  const learnSpell = (sp: CatalogSpell) => {
    const requiredLevel = sp.minHeroLevel ?? (sp.category === 'Avanzado' ? 10 : 1);
    const isLevelLocked = playerLevel < requiredLevel;
    if (isLevelLocked) {
      notify(
        `🔒 ${sp.name} requiere Nivel de Héroe ${requiredLevel} para aprenderse.`,
        '#f59e0b'
      );
      gameAudio.playErrorBuzz();
      return;
    }
    if (unlockedSpellsRef.current.includes(sp.id)) {
      return;
    }
    if (playerGoldRef.current < sp.price) {
      notify('No tienes suficiente oro para aprender este hechizo.', '#ef4444');
      gameAudio.playErrorBuzz();
      return;
    }
    playerGoldRef.current -= sp.price;
    unlockedSpellsRef.current = [...unlockedSpellsRef.current, sp.id];
    setPlayerGold((prev) => Math.max(0, prev - sp.price));
    setUnlockedSpells((prev) => (prev.includes(sp.id) ? prev : [...prev, sp.id]));
    gameAudio.playPowerupChime();
    notify(`¡Has aprendido ${sp.name}! Añadido a tu Grimorio.`, '#e879f9');
  };

  return {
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
  };
}
