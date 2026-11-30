import { useState, useCallback, useEffect, useRef, MutableRefObject, Dispatch, SetStateAction } from 'react';
import { useStableCallback } from './useStableCallback';
import { UnitData, SpellVFX, BattleCombatStats } from './types';
import { CATALOG_GRIMOIRE_SPELLS, SpellItem } from './gameCatalogData';
import {
  calculateAttackDamagePreview,
  calculateSpellDamageWithShield,
  calculateTitanEntryDirectDamageHp,
  consumeUnitShieldCharge,
  resolveUnitDefeatResurrection,
} from './tacticalCombatFormulas';
import { getUnitSovereignPassives } from './sovereignPassives';
import { getHexDistance, HEX_MAP } from './hexGrid';
import { getGladiatorPortraitUrls } from './gladiatorImageMap';
import { DailyContract } from './TavernInterior';
import { Achievement } from './TrophyModal';
import { gameAudio } from './utils';

export interface EmergentGladiatorBark {
  name: string;
  quote: string;
  portraitUrls: string[];
  color: string;
}

export interface UseCombatResolutionParams {
  unitsRef: MutableRefObject<UnitData[]>;
  updateUnitsSync: (updater: UnitData[] | ((prev: UnitData[]) => UnitData[])) => UnitData[];
  manaRef: MutableRefObject<{ J1: number; J2: number }>;
  setMana: Dispatch<SetStateAction<{ J1: number; J2: number }>>;
  jugadorActivoRef: MutableRefObject<1 | 2>;
  isCombatActionLockedRef?: MutableRefObject<boolean>;
  isAiRunningRef?: MutableRefObject<boolean>;
  invocacionPendienteRef?: MutableRefObject<boolean>;
  hechizoEnEspera: string | null;
  setHechizoEnEspera: Dispatch<SetStateAction<string | null>>;
  cityTimeOfDay: 0 | 1 | 2;
  currentOpponentId: string;
  triggerHapticFeedback: (duration?: number | number[]) => void;
  triggerBattleMessage: (text: string, color?: string) => void;
  spawnFloatingText: (text: string, hexId: number, color?: string) => void;
  triggerSpellVFX: (type: SpellVFX['type'], hexId: number, color?: string) => void;
  clearSelection: () => void;
  cancelInvocation: () => void;
  checkTutorialStepProgression: (
    actionDone: 'ROLL_DICE' | 'SUMMON' | 'BANK_CREST' | 'MOVE' | 'ATTACK' | 'CAST_SPELL' | 'TRANSMUTE' | 'LADDER_CHOICE'
  ) => void;
  handleMasterDefeated: (winner: 1 | 2 | 'DRAW') => void;
  setAchievements: (action: SetStateAction<Achievement[]>) => void;
  setDailyContracts: Dispatch<SetStateAction<DailyContract[]>>;
  setLastPlayerMoveAction: Dispatch<
    SetStateAction<{ unitId: string; fromHex: number; toHex: number } | null>
  >;
  hasTriggeredGladiatorBarkRef: MutableRefObject<boolean>;
  setEmergentGladiatorBark: Dispatch<SetStateAction<EmergentGladiatorBark | null>>;
  onRecordCombatStats?: (delta: Partial<BattleCombatStats>) => void;
}

export function useCombatResolution({
  unitsRef,
  updateUnitsSync,
  manaRef,
  setMana,
  jugadorActivoRef,
  isCombatActionLockedRef,
  isAiRunningRef,
  invocacionPendienteRef,
  hechizoEnEspera,
  setHechizoEnEspera,
  cityTimeOfDay,
  currentOpponentId,
  triggerHapticFeedback,
  triggerBattleMessage,
  spawnFloatingText,
  triggerSpellVFX,
  clearSelection,
  cancelInvocation,
  checkTutorialStepProgression,
  handleMasterDefeated,
  setAchievements,
  setDailyContracts,
  setLastPlayerMoveAction,
  hasTriggeredGladiatorBarkRef,
  setEmergentGladiatorBark,
  onRecordCombatStats,
}: UseCombatResolutionParams) {
  const [spellToConfirm, setSpellToConfirm] = useState<SpellItem | null>(null);
  const isMountedRef = useRef(true);
  const pendingTimeoutsRef = useRef<number[]>([]);

  const spendManaSync = useCallback(
    (player: 1 | 2, cost: number) => {
      const playerKey = `J${player}` as 'J1' | 'J2';
      const nextMana = {
        ...manaRef.current,
        [playerKey]: Math.max(0, manaRef.current[playerKey] - cost),
      };
      manaRef.current = nextMana;
      setMana(nextMana);
      return nextMana;
    },
    [manaRef, setMana]
  );

  const getDefeatResurrection = (u: UnitData) => resolveUnitDefeatResurrection(u);

  const advanceArcaneMightContract = useCallback(() => {
    setDailyContracts((prev) =>
      prev.map((c) => {
        if (c.id === 'contract_arcane_might') {
          const nextVal = c.currentCount + 1;
          return {
            ...c,
            currentCount: Math.min(c.targetCount, nextVal),
            isCompleted: nextVal >= c.targetCount,
          };
        }
        return c;
      })
    );
  }, [setDailyContracts]);

  const advanceMinionSlayerContract = useCallback(
    (killsCount: number = 1) => {
      if (killsCount <= 0) return;
      setDailyContracts((prev) =>
        prev.map((c) =>
          c.id === 'contract_minion_slayer'
            ? {
                ...c,
                currentCount: Math.min(c.targetCount, c.currentCount + killsCount),
                isCompleted: c.currentCount + killsCount >= c.targetCount,
              }
            : c
        )
      );
    },
    [setDailyContracts]
  );

  const clearCombatResolutionTimeouts = useCallback(() => {
    pendingTimeoutsRef.current.forEach((id) => clearTimeout(id));
    pendingTimeoutsRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      pendingTimeoutsRef.current = pendingTimeoutsRef.current.filter((t) => t !== id);
      if (!isMountedRef.current) return;
      fn();
    }, delayMs);
    pendingTimeoutsRef.current.push(id);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearCombatResolutionTimeouts();
    };
  }, [clearCombatResolutionTimeouts]);

  const executeMeleeAttack = useStableCallback((attacker: UnitData, defender: UnitData) => {
    triggerHapticFeedback(40);
    gameAudio.playSwordClash();
    gameAudio.playMeleePunch();

    // Cálculo canónico único compartido con tacticalCombatFormulas.ts, combatStateMachine.ts y previsualización UI
    const calc = calculateAttackDamagePreview(attacker, defender, cityTimeOfDay, 0, unitsRef.current);
    const {
      shieldBrokenDefender: shieldConsumed,
      isMasterShieldFullBlock,
      fireResidualDmg,
      poisonDmg,
      totalEstimatedDamage: totalSubtracted,
      remainingHp: newHp,
      resurrectionKind,
      resurrectionHp,
      hasVampiric,
      masterVampHeal,
      defenderFrozen,
      hasLightning,
      hasChainLightning,
      hasSolarLight,
      hasCosmic,
      hasSingularity,
      vampiricHealAmount,
    } = calc;
    const effectiveSolarLight = hasSolarLight && !isMasterShieldFullBlock;
    const effectiveChainLightning = hasChainLightning && !isMasterShieldFullBlock;

    if (shieldConsumed) {
      const remainingCharges = Math.max(0, (defender.shieldCharges ?? 1) - 1);
      gameAudio.playShieldBlock();
      if (defender.esMaestra) {
        spawnFloatingText(
          remainingCharges > 0 ? `🛡️ ¡ESCUDO ANULÓ DAÑO (${remainingCharges} rest.)!` : '🛡️ ¡ESCUDO ANULÓ TODO EL DAÑO!',
          defender.posicion,
          '#34d399'
        );
        triggerBattleMessage(
          `🛡️ ¡La Barrera Solar de ${defender.nombre} anuló por completo el ataque enemigo (0 Daño)${remainingCharges > 0 ? ` — quedan ${remainingCharges} cargas` : ''}!`,
          '#34d399'
        );
      } else {
        spawnFloatingText('🛡️ ¡ESCUDO ABSORBIÓ DAÑO!', defender.posicion, '#34d399');
        triggerBattleMessage(`🛡️ ¡El Escudo Arcano de ${defender.nombre} absorbió 4 de daño!`, '#34d399');
      }
    }

    if (!(defender.esMaestra && shieldConsumed && totalSubtracted === 0)) {
      spawnFloatingText(`-${totalSubtracted} HP`, defender.posicion, '#ef4444');
      triggerBattleMessage(
        `⚔️ ¡${attacker.nombre} atacó a ${defender.nombre} infligiendo -${totalSubtracted} HP!`,
        '#ef4444'
      );
    }
    checkTutorialStepProgression('ATTACK');

    if (fireResidualDmg > 0) {
      scheduleTimeout(() => {
        spawnFloatingText(`🔥 ¡LLAMA ÍGNEA (-${fireResidualDmg})!`, defender.posicion, '#f97316');
      }, 250);
    }

    if (defenderFrozen) {
      scheduleTimeout(() => {
        spawnFloatingText('❄️ CONGELADO', defender.posicion, '#38bdf8');
      }, 280);
      triggerBattleMessage(`❄️ ¡Orbe de Hielo congeló a ${defender.nombre}!`, '#38bdf8');
    }

    if (poisonDmg > 0) {
      scheduleTimeout(() => {
        spawnFloatingText(`☠️ VENENO (-${poisonDmg})`, defender.posicion, '#22c55e');
      }, 320);
    }

    if (attacker.dueño === 1 && totalSubtracted >= 10) {
      setAchievements((prev) =>
        prev.map((a) =>
          a.id === 'ach_damage_10'
            ? { ...a, progress: Math.max(a.progress || 0, totalSubtracted), isUnlocked: true }
            : a
        )
      );
    }

    if (hasLightning) {
      scheduleTimeout(() => {
        spawnFloatingText('⚡ DESCARGA ELÉCTRICA', defender.posicion, '#facc15');
      }, 200);
    }

    if (hasCosmic || hasSingularity) {
      scheduleTimeout(() => {
        spawnFloatingText('🌌 IMPACTO CÓSMICO', defender.posicion, '#c084fc');
      }, 300);
    }

    const attackerNewHp = attacker.hpActual + vampiricHealAmount;
    if ((hasVampiric || masterVampHeal > 0) && vampiricHealAmount > 0) {
      scheduleTimeout(() => {
        spawnFloatingText(
          cityTimeOfDay === 2 && hasVampiric
            ? `+${vampiricHealAmount} HP DRENADO (LUNA 🌙)`
            : `+${vampiricHealAmount} HP DRENADO`,
          attacker.posicion,
          '#a855f7'
        );
      }, 300);
    }

    if (effectiveSolarLight) {
      const allyMaster = unitsRef.current.find((u) => u.dueño === attacker.dueño && u.esMaestra);
      if (allyMaster && allyMaster.hpActual < allyMaster.hpMax) {
        scheduleTimeout(() => {
          spawnFloatingText('☀️ BENDICIÓN (+1 HP)', allyMaster.posicion, '#fde047');
        }, 350);
      }
    }

    // Tras atacar cuerpo a cuerpo se consolida la acción y ya no se puede deshacer el movimiento previo
    setLastPlayerMoveAction(null);

    const isDefenderKilled = newHp <= 0 && !resurrectionKind;
    if (attacker.dueño === 1 && (totalSubtracted > 0 || isDefenderKilled)) {
      onRecordCombatStats?.({
        damageDealt: totalSubtracted,
        enemiesDefeated: isDefenderKilled && defender.dueño === 2 ? 1 : 0,
      });
    }

    const triggerChainLightningBounce = () => {
      if (!effectiveChainLightning) return;
      const bounceTargets = unitsRef.current.filter(
        (u) =>
          u.id !== defender.id &&
          !u.esMaestra &&
          u.dueño !== attacker.dueño &&
          getHexDistance(defender.posicion, u.posicion) <= 2
      );
      if (bounceTargets.length === 0) return;
      bounceTargets.sort(
        (a, b) =>
          getHexDistance(defender.posicion, a.posicion) -
            getHexDistance(defender.posicion, b.posicion) || a.hpActual - b.hpActual
      );
      const secondary = bounceTargets[0];
      const bounceRes = calculateTitanEntryDirectDamageHp(secondary, 2);
      updateUnitsSync((prev) =>
        prev
          .map((u) => {
            if (u.id !== secondary.id) return u;
            return {
              ...u,
              hpActual: bounceRes.nextHp,
              ...(bounceRes.shieldBroken ? consumeUnitShieldCharge(u) : {}),
              ...(bounceRes.phoenixResurrected || bounceRes.shadowOrbResurrected
                ? { hasResurrected: true }
                : {}),
            };
          })
          .filter((u) => u.hpActual > 0 || u.esMaestra)
      );
      if (attacker.dueño === 1) {
        onRecordCombatStats?.({
          damageDealt: bounceRes.effectiveDamage,
          enemiesDefeated: bounceRes.defeatedMinion ? 1 : 0,
        });
        if (bounceRes.defeatedMinion) {
          advanceMinionSlayerContract(1);
        }
      }
      scheduleTimeout(() => {
        triggerSpellVFX('rayo', secondary.posicion, '#facc15');
        spawnFloatingText(
          bounceRes.shieldBroken
            ? `🛡️ ARCO (-${bounceRes.effectiveDamage})`
            : `⚡ ARCO (-${bounceRes.effectiveDamage})`,
          secondary.posicion,
          '#facc15'
        );
        if (bounceRes.phoenixResurrected || bounceRes.shadowOrbResurrected) {
          gameAudio.playVictoryFanfare();
          const isPhoenix = bounceRes.phoenixResurrected;
          spawnFloatingText(
            isPhoenix ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
            secondary.posicion,
            isPhoenix ? '#f97316' : '#c084fc'
          );
          triggerBattleMessage(
            isPhoenix
              ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
              : `🌑 ¡La Corona del Abismo resucita a ${secondary.nombre} con 1 HP!`,
            isPhoenix ? '#f97316' : '#c084fc'
          );
        }
      }, 240);
    };

    if (newHp <= 0) {
      if (resurrectionKind) {
        const revivedHp = resurrectionHp ?? (resurrectionKind === 'SHADOW_ORB' ? 1 : 10);
        const isPhoenix = resurrectionKind === 'PHOENIX';
        gameAudio.playVictoryFanfare();
        spawnFloatingText(
          isPhoenix ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
          defender.posicion,
          isPhoenix ? '#f97316' : '#c084fc'
        );
        triggerBattleMessage(
          isPhoenix
            ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
            : `🌑 ¡La Corona del Abismo resucita a ${defender.nombre} con 1 HP!`,
          isPhoenix ? '#f97316' : '#c084fc'
        );
        updateUnitsSync((prev) =>
          prev.map((u) => {
            if (u.id === defender.id) {
              return {
                ...u,
                hpActual: revivedHp,
                hasResurrected: true,
                ...(shieldConsumed ? consumeUnitShieldCharge(u) : {}),
                isFrozen: defenderFrozen ? true : u.isFrozen,
                frozenTurns: defenderFrozen ? Math.max(u.frozenTurns || 0, 1) : u.frozenTurns,
                yaSeMovio: defenderFrozen ? true : u.yaSeMovio,
              };
            }
            if (u.id === attacker.id) {
              const effectiveHp =
                effectiveSolarLight && u.esMaestra ? Math.min(u.hpMax, attackerNewHp + 1) : attackerNewHp;
              return { ...u, hpActual: effectiveHp, yaSeMovio: true, bonusDamageNextTurn: 0, lastAttackSeq: (u.lastAttackSeq || 0) + 1 };
            }
            if (effectiveSolarLight && u.dueño === attacker.dueño && u.esMaestra) {
              return { ...u, hpActual: Math.min(u.hpMax, u.hpActual + 1) };
            }
            return u;
          })
        );
        triggerChainLightningBounce();
        clearSelection();
        return;
      } else if (defender.esMaestra) {
        updateUnitsSync((prev) =>
          prev.map((u) => {
          if (u.id === defender.id) {
            return { ...u, hpActual: 0, hasShield: false, shieldCharges: 0 };
          }
            if (u.id === attacker.id) {
              const effectiveHp =
                effectiveSolarLight && u.esMaestra ? Math.min(u.hpMax, attackerNewHp + 1) : attackerNewHp;
              return { ...u, hpActual: effectiveHp, yaSeMovio: true, bonusDamageNextTurn: 0, lastAttackSeq: (u.lastAttackSeq || 0) + 1 };
            }
            if (effectiveSolarLight && u.dueño === attacker.dueño && u.esMaestra) {
              return { ...u, hpActual: Math.min(u.hpMax, u.hpActual + 1) };
            }
            return u;
          })
        );
        handleMasterDefeated(defender.dueño === 2 ? 1 : 2);
        clearSelection();
        return;
      } else {
        gameAudio.playMeleePunch();
        spawnFloatingText('💀 CAÍDO', defender.posicion, '#94a3b8');
        triggerBattleMessage(`💀 ¡${defender.nombre} ha caído en combate!`, '#94a3b8');
      }

      updateUnitsSync((prev) =>
        prev
          .filter((u) => u.id !== defender.id)
          .map((u) => {
            if (u.id === attacker.id) {
              const effectiveHp =
                effectiveSolarLight && u.esMaestra ? Math.min(u.hpMax, attackerNewHp + 1) : attackerNewHp;
              return { ...u, hpActual: effectiveHp, yaSeMovio: true, bonusDamageNextTurn: 0, lastAttackSeq: (u.lastAttackSeq || 0) + 1 };
            }
            if (effectiveSolarLight && u.dueño === attacker.dueño && u.esMaestra) {
              return { ...u, hpActual: Math.min(u.hpMax, u.hpActual + 1) };
            }
            return u;
          })
      );

      // Progreso de contrato diario: Caza de Vanguardias (eliminar 4 esbirros)
      if (!defender.esMaestra && defender.dueño === 2) {
        advanceMinionSlayerContract(1);
      }
      triggerChainLightningBounce();
    } else {
      // ACTUALIZAR ESTADO DEL DEFENSOR Y ATACANTE CUANDO EL DEFENSOR SOBREVIVE
      updateUnitsSync((prev) =>
        prev.map((u) => {
          if (u.id === defender.id) {
            return {
              ...u,
              hpActual: newHp,
              ...(shieldConsumed ? consumeUnitShieldCharge(u) : {}),
              isFrozen: defenderFrozen ? true : u.isFrozen,
              frozenTurns: defenderFrozen ? Math.max(u.frozenTurns || 0, 1) : u.frozenTurns,
              yaSeMovio: defenderFrozen ? true : u.yaSeMovio,
            };
          }
          if (u.id === attacker.id) {
            const effectiveHp =
              effectiveSolarLight && u.esMaestra ? Math.min(u.hpMax, attackerNewHp + 1) : attackerNewHp;
            return {
              ...u,
              hpActual: effectiveHp,
              yaSeMovio: true,
              bonusDamageNextTurn: 0,
              lastAttackSeq: (u.lastAttackSeq || 0) + 1,
            };
          }
          if (effectiveSolarLight && u.dueño === attacker.dueño && u.esMaestra) {
            return { ...u, hpActual: Math.min(u.hpMax, u.hpActual + 1) };
          }
          return u;
        })
      );

      // Línea de diálogo emergente del gladiador si su salud baja del 45% (Crisis en combate)
      if (
        defender.esMaestra &&
        defender.dueño === 2 &&
        newHp > 0 &&
        newHp <= defender.hpMax * 0.45 &&
        !hasTriggeredGladiatorBarkRef.current
      ) {
        hasTriggeredGladiatorBarkRef.current = true;
        const gladiatorName = defender.nombre || 'El Rival';
        const portUrls = getGladiatorPortraitUrls(currentOpponentId, gladiatorName);

        const barkQuotes: Record<string, string> = {
          'Sir Gareth': '«¡Mi escudo no cederá tan fácilmente ante tus dados, Soberano!»',
          Vespera: '«Las sombras del abismo se alimentan del dolor... ¡aún no has ganado!»',
          Zephyrus: '«¡El viento ruge con más fuerza cuando la tormenta arrecia!»',
          Ignis: '«¡Arderemos juntos antes de que reclames mi corona de fuego!»',
          'Lady Aurelia': '«¡Digno rival! Pero el trono del Legado exige sangre y templanza.»',
          Malakor: '«¡Mi dominio arcano trasciende esta herida pasajera!»',
          'Lord Malakor': '«¡El abismo aún guarda su último conjuro para ti!»',
          Kaelen: '«¡Un verdadero emperador no se rinde ni al borde de la caída!»',
          'Soberano Oscuro': '«¡La oscuridad eterna devorará tu estrategia!»',
          'Señor del Trono': '«¡Mi guardia de hierro resistirá hasta el final!»',
        };

        const matchingQuote =
          Object.entries(barkQuotes).find(([k]) => gladiatorName.includes(k))?.[1] ||
          '«¡No subestimes el temple de un gladiador en el momento de la verdad!»';

        scheduleTimeout(() => {
          setEmergentGladiatorBark({
            name: gladiatorName,
            quote: matchingQuote,
            portraitUrls: portUrls,
            color: '#f43f5e',
          });
          gameAudio.playPowerupChime();
        }, 300);

        scheduleTimeout(() => {
          setEmergentGladiatorBark(null);
        }, 5500);
      }
      triggerChainLightningBounce();
    }
    clearSelection();
  });

  const selectSpell = useCallback(
    (spellType: string) => {
      if (isCombatActionLockedRef?.current || isAiRunningRef?.current || jugadorActivoRef.current !== 1) {
        return;
      }
      if (invocacionPendienteRef?.current) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('Coloca o guarda tu invocación pendiente antes de lanzar hechizos.', '#fbbf24');
        return;
      }
      const spell = CATALOG_GRIMOIRE_SPELLS[spellType];
      if (!spell) return;
      const activeP = jugadorActivoRef.current;
      const currentMana = manaRef.current[`J${activeP}`];
      if (currentMana < spell.cost) {
        triggerBattleMessage(`¡Maná insuficiente! Requiere ${spell.cost} Maná.`, '#ef4444');
        return;
      }
      // Abrir confirmación antes de gastar maná
      setSpellToConfirm(spell);
      gameAudio.playCrispClick();
    },
    [isCombatActionLockedRef, isAiRunningRef, invocacionPendienteRef, jugadorActivoRef, manaRef, triggerBattleMessage]
  );

  const confirmSpellCast = useStableCallback(() => {
    if (!spellToConfirm) return;
    if (
      isCombatActionLockedRef?.current ||
      isAiRunningRef?.current ||
      jugadorActivoRef.current !== 1 ||
      invocacionPendienteRef?.current
    ) {
      if (invocacionPendienteRef?.current) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('Coloca o guarda tu invocación pendiente antes de lanzar hechizos.', '#fbbf24');
      }
      setSpellToConfirm(null);
      return;
    }
    const spell = spellToConfirm;
    const cost = spell.cost;
    const activeP = jugadorActivoRef.current;
    const currentMana = manaRef.current[`J${activeP}`];
    if (currentMana < cost) {
      triggerBattleMessage('¡Maná insuficiente!', '#ef4444');
      setSpellToConfirm(null);
      return;
    }

    if (spell.id === 'tormenta') {
      // Tormenta: 1 de daño a todos los enemigos simultáneamente (+ bono de Título/Aureola)
      const currentUnits = unitsRef.current;
      const casterMaster = currentUnits.find((u) => u.dueño === activeP && u.esMaestra);
      const spellDmgBonus = getUnitSovereignPassives(casterMaster).spellDamageBonus;
      setLastPlayerMoveAction(null);
      gameAudio.playChiptuneExplosion();
      spendManaSync(activeP, cost);
      triggerBattleMessage(
        spellDmgBonus > 0
          ? `¡Tormenta Potenciada (+${spellDmgBonus}): Ráfaga sobre todos los rivales!`
          : '¡Tormenta: Ráfaga sobre todos los rivales!',
        '#60a5fa'
      );
      checkTutorialStepProgression('CAST_SPELL');

      // Progreso de contrato de cazador: Lanzar hechizos
      if (activeP === 1) {
        advanceArcaneMightContract();
      }

      let rivalMasterKilled = false;
      let killedEnemyMinions = 0;
      let totalTormentaDamage = 0;
      const revivedEntries: Array<{ pos: number; kind: 'PHOENIX' | 'SHADOW_ORB' }> = [];
      const tormentaHitEffects: Array<{
        pos: number;
        effectiveDmg: number;
        shieldBroken: boolean;
      }> = [];

      const nextUnits = currentUnits
        .map((u) => {
          if (u.dueño !== activeP) {
            const spellDmg = calculateSpellDamageWithShield(u, 1, spellDmgBonus);
            totalTormentaDamage += spellDmg.effectiveDmg;
            tormentaHitEffects.push({
              pos: u.posicion,
              effectiveDmg: spellDmg.effectiveDmg,
              shieldBroken: spellDmg.shieldBroken,
            });
            const revInfo = spellDmg.remainingHp <= 0 ? getDefeatResurrection(u) : null;
            if (revInfo) {
              revivedEntries.push({ pos: u.posicion, kind: revInfo.kind });
              return {
                ...u,
                hpActual: revInfo.reviveHp,
                hasResurrected: true,
                ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
              };
            } else if (spellDmg.remainingHp <= 0 && u.esMaestra) {
              rivalMasterKilled = true;
            } else if (spellDmg.remainingHp <= 0 && !u.esMaestra) {
              killedEnemyMinions++;
            }
            return {
              ...u,
              hpActual: spellDmg.remainingHp,
              ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
            };
          }
          return u;
        })
        .filter((u) => u.hpActual > 0 || u.esMaestra);

      updateUnitsSync(nextUnits);

      tormentaHitEffects.forEach((fx) => {
        if (fx.shieldBroken) {
          gameAudio.playShieldBlock();
          spawnFloatingText(
            fx.effectiveDmg === 0 ? '🛡️ BARRERA ABSORBIÓ' : `🛡️ -${fx.effectiveDmg} HP`,
            fx.pos,
            '#34d399'
          );
        } else {
          spawnFloatingText(`-${fx.effectiveDmg} HP`, fx.pos, '#60a5fa');
        }
        triggerSpellVFX('rayo', fx.pos, '#60a5fa');
      });

      if (revivedEntries.length > 0) {
        gameAudio.playVictoryFanfare();
        revivedEntries.forEach((entry) => {
          spawnFloatingText(
            entry.kind === 'PHOENIX' ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
            entry.pos,
            entry.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
          );
        });
        triggerBattleMessage(
          revivedEntries.some((e) => e.kind === 'PHOENIX')
            ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
            : '🌑 ¡La Corona del Abismo evita la caída y resucita con 1 HP!',
          '#f97316'
        );
      }
      if (activeP === 1) {
        onRecordCombatStats?.({
          spellsCast: 1,
          damageDealt: totalTormentaDamage,
          enemiesDefeated: killedEnemyMinions + (rivalMasterKilled ? 1 : 0),
        });
        if (killedEnemyMinions > 0) {
          advanceMinionSlayerContract(killedEnemyMinions);
        }
      }
      if (rivalMasterKilled) {
        handleMasterDefeated(activeP);
      }
      setSpellToConfirm(null);
    } else if (spell.id === 'supremo') {
      // Hechizo Definitivo: Elimina fulminantemente a la criatura rival más fuerte (mayor nivel)
      const rivalMinions = unitsRef.current.filter((u) => u.dueño !== activeP && !u.esMaestra);
      if (rivalMinions.length === 0) {
        triggerBattleMessage('No hay criaturas rivales en el tablero para eliminar.', '#f87171');
        setSpellToConfirm(null);
        return;
      }
      const strongest = [...rivalMinions].sort(
        (a, b) => b.nivel - a.nivel || b.hpActual - a.hpActual
      )[0];
      setLastPlayerMoveAction(null);
      gameAudio.playChiptuneExplosion();
      triggerSpellVFX('supremo', strongest.posicion, '#fbbf24');
      spendManaSync(activeP, cost);
      checkTutorialStepProgression('CAST_SPELL');
      if (activeP === 1) {
        advanceArcaneMightContract();
      }
      const strongestRevive = getDefeatResurrection(strongest);
      if (strongestRevive) {
        gameAudio.playVictoryFanfare();
        const isPhoenix = strongestRevive.kind === 'PHOENIX';
        spawnFloatingText(
          isPhoenix ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
          strongest.posicion,
          isPhoenix ? '#f97316' : '#c084fc'
        );
        triggerBattleMessage(
          isPhoenix
            ? '🔥 ¡El Fénix Eterno resiste la Sentencia Sagrada y renace con 10 HP!'
            : `🌑 ¡${strongest.nombre} resucita con 1 HP gracias a la Corona del Abismo!`,
          isPhoenix ? '#f97316' : '#c084fc'
        );
        if (activeP === 1) {
          onRecordCombatStats?.({
            spellsCast: 1,
            damageDealt: strongest.hpActual,
          });
        }
        updateUnitsSync((prev) =>
          prev.map((u) =>
            u.id === strongest.id ? { ...u, hpActual: strongestRevive.reviveHp, hasResurrected: true } : u
          )
        );
      } else {
        spawnFloatingText('¡FULMINADO!', strongest.posicion, '#fbbf24');
        triggerBattleMessage(`¡Sentencia Sagrada: ${strongest.nombre} ha sido destruido!`, '#fbbf24');
        if (activeP === 1) {
          onRecordCombatStats?.({
            spellsCast: 1,
            damageDealt: strongest.hpActual,
            enemiesDefeated: 1,
          });
        }
        updateUnitsSync((prev) => prev.filter((u) => u.id !== strongest.id));
        if (activeP === 1) {
          advanceMinionSlayerContract(1);
        }
      }
      setSpellToConfirm(null);
    } else if (spell.id === 'gravedad') {
      // Gravedad: Bloquea temporalmente las casillas adyacentes a tu Maestra (2 turnos rivales) y repele esbirros rivales adyacentes
      const master = unitsRef.current.find((u) => u.dueño === activeP && u.esMaestra);
      if (!master) {
        triggerBattleMessage('No se encontró a tu Soberano en el tablero.', '#ef4444');
        setSpellToConfirm(null);
        return;
      }
      if ((master.gravityTurns || 0) >= 2) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('🌌 ¡La barrera de Gravedad ya está activa al máximo (2 turnos)!', '#818cf8');
        setSpellToConfirm(null);
        return;
      }

      setLastPlayerMoveAction(null);
      gameAudio.playShieldBlock();
      spendManaSync(activeP, cost);
      checkTutorialStepProgression('CAST_SPELL');

      if (activeP === 1) {
        advanceArcaneMightContract();
      }

      let pushedCount = 0;
      const repelledVisuals: number[] = [];

      const currentUnits = unitsRef.current;
      const liveMaster = currentUnits.find((u) => u.id === master.id);
      if (liveMaster) {
        const occupiedSet = new Set(currentUnits.map((u) => u.posicion));
        const enemyMaster = currentUnits.find((u) => u.dueño !== activeP && u.esMaestra);
        const repelledPositions = new Map<string, number>();

        currentUnits.forEach((u) => {
          if (
            u.dueño !== activeP &&
            !u.esMaestra &&
            getHexDistance(liveMaster.posicion, u.posicion) === 1
          ) {
            const pushCandidates = Object.keys(HEX_MAP)
              .map((k) => parseInt(k, 10))
              .filter(
                (hexId) =>
                  !occupiedSet.has(hexId) &&
                  getHexDistance(u.posicion, hexId) === 1 &&
                  getHexDistance(liveMaster.posicion, hexId) === 2
              );
            if (pushCandidates.length > 0) {
              if (enemyMaster) {
                pushCandidates.sort(
                  (a, b) => getHexDistance(a, enemyMaster.posicion) - getHexDistance(b, enemyMaster.posicion)
                );
              }
              const destHex = pushCandidates[0];
              occupiedSet.delete(u.posicion);
              occupiedSet.add(destHex);
              repelledPositions.set(u.id, destHex);
              repelledVisuals.push(destHex);
              pushedCount++;
            }
          }
        });

        const nextUnits = currentUnits.map((u) => {
          if (u.id === liveMaster.id) {
            return { ...u, gravityTurns: 2 };
          }
          const pushedHex = repelledPositions.get(u.id);
          if (pushedHex !== undefined) {
            return { ...u, posicion: pushedHex };
          }
          return u;
        });
        updateUnitsSync(nextUnits);
      }

      repelledVisuals.forEach((destHex) => {
        spawnFloatingText('🌌 REPELIDO', destHex, '#818cf8');
      });
      if (activeP === 1) {
        onRecordCombatStats?.({ spellsCast: 1 });
      }
      spawnFloatingText('🌌 GRAVEDAD ACTIVA (2T)', master.posicion, '#818cf8');
      triggerSpellVFX('gravedad', master.posicion, '#818cf8');
      triggerBattleMessage(
        pushedCount > 0
          ? `🌌 ¡Gravedad activa (2 turnos): ${pushedCount} rival(es) repelido(s) y casillas adyacentes bloqueadas!`
          : '🌌 ¡Gravedad activa (2 turnos): las casillas adyacentes a tu Soberano bloquean el paso rival!',
        '#818cf8'
      );
      setSpellToConfirm(null);
    } else {
      // Hechizos dirigidos a objetivo (Relámpago, Escudo, Transposición, Juicio, Vínculo, Prisión, Ira de Ra)
      clearSelection();
      cancelInvocation();
      setHechizoEnEspera(spell.id);
      setSpellToConfirm(null);
      triggerBattleMessage(
        `Selecciona la unidad objetivo para ${spell.name} (o pulsa Cancelar Hechizo)`,
        spell.color
      );
    }
  });

  const cancelSpellCast = useCallback(() => {
    setSpellToConfirm(null);
    setHechizoEnEspera(null);
    gameAudio.playCrispClick();
  }, [setHechizoEnEspera]);

  const castSpellOnTarget = useStableCallback((target: UnitData) => {
    if (!hechizoEnEspera) return;
    if (isCombatActionLockedRef?.current || isAiRunningRef?.current || jugadorActivoRef.current !== 1) {
      setHechizoEnEspera(null);
      return;
    }
    const spell = CATALOG_GRIMOIRE_SPELLS[hechizoEnEspera];
    if (!spell) {
      setHechizoEnEspera(null);
      return;
    }
    const cost = spell.cost;
    const activeP = jugadorActivoRef.current;
    const currentMana = manaRef.current[`J${activeP}`];
    if (currentMana < cost) {
      triggerBattleMessage('¡Maná insuficiente!', '#ef4444');
      setHechizoEnEspera(null);
      return;
    }

    const liveUnitsSnapshot = unitsRef.current;
    const myMaster = liveUnitsSnapshot.find((u) => u.dueño === activeP && u.esMaestra);

    if (hechizoEnEspera === 'rayo') {
      // Relámpago: Quita 2 HP a una unidad enemiga a máx 3 celdas de tu Maestra
      if (target.dueño === activeP) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('Relámpago debe ser lanzado contra un enemigo.', '#f87171');
        return;
      }
      if (myMaster && getHexDistance(myMaster.posicion, target.posicion) > 3) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('El objetivo está fuera del rango de 3 celdas de tu Maestra.', '#f87171');
        return;
      }
      setLastPlayerMoveAction(null);
      gameAudio.playArcadeLaser();
      triggerSpellVFX('rayo', target.posicion, '#38bdf8');
      spendManaSync(activeP, cost);
      checkTutorialStepProgression('CAST_SPELL');

      // Progreso de contrato de cazador: Lanzar hechizos
      if (activeP === 1) {
        advanceArcaneMightContract();
      }

      const spellDmgBonus = getUnitSovereignPassives(myMaster).spellDamageBonus;
      const spellDmg = calculateSpellDamageWithShield(target, 2, spellDmgBonus);
      if (spellDmg.shieldBroken) {
        gameAudio.playShieldBlock();
        spawnFloatingText(
          spellDmg.effectiveDmg === 0 ? '🛡️ BARRERA ABSORBIÓ' : `🛡️ -${spellDmg.effectiveDmg} HP`,
          target.posicion,
          '#34d399'
        );
        triggerBattleMessage(
          `🛡️ ¡El Escudo de ${target.nombre} absorbió el Relámpago (${spellDmg.effectiveDmg} HP)!`,
          '#34d399'
        );
      } else {
        spawnFloatingText(`-${spellDmg.effectiveDmg} Relámpago`, target.posicion, '#38bdf8');
        triggerBattleMessage(`⚡ ¡Relámpago impactó a ${target.nombre} (-${spellDmg.effectiveDmg} HP)!`, '#38bdf8');
      }
      let revivedKind: 'PHOENIX' | 'SHADOW_ORB' | null = null;
      let minionKilled = false;
      const nextUnits = unitsRef.current
        .map((u) => {
          if (u.id !== target.id) return u;
          const revInfo = spellDmg.remainingHp <= 0 ? getDefeatResurrection(u) : null;
          if (revInfo) {
            revivedKind = revInfo.kind;
            return {
              ...u,
              hpActual: revInfo.reviveHp,
              hasResurrected: true,
              ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
            };
          }
          if (spellDmg.remainingHp <= 0 && !u.esMaestra) {
            minionKilled = true;
          }
          return {
            ...u,
            hpActual: spellDmg.remainingHp,
            ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
          };
        })
        .filter((u) => u.hpActual > 0 || u.esMaestra);
      updateUnitsSync(nextUnits);

      if (activeP === 1) {
        onRecordCombatStats?.({
          spellsCast: 1,
          damageDealt: spellDmg.effectiveDmg,
          enemiesDefeated:
            spellDmg.remainingHp <= 0 && !revivedKind ? 1 : 0,
        });
      }
      if (revivedKind) {
        gameAudio.playVictoryFanfare();
        const isPhoenix = revivedKind === 'PHOENIX';
        spawnFloatingText(
          isPhoenix ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
          target.posicion,
          isPhoenix ? '#f97316' : '#c084fc'
        );
        triggerBattleMessage(
          isPhoenix
            ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
            : `🌑 ¡La Corona del Abismo resucita a ${target.nombre} con 1 HP!`,
          isPhoenix ? '#f97316' : '#c084fc'
        );
      } else if (activeP === 1 && minionKilled) {
        advanceMinionSlayerContract(1);
      }

      if (spellDmg.remainingHp <= 0 && target.esMaestra && !revivedKind) {
        handleMasterDefeated(target.dueño === 2 ? 1 : 2);
      }
    } else if (hechizoEnEspera === 'escudo') {
      // Escudo: Otorga una barrera protectora permanente hasta que absorba el próximo ataque rival (-4 Daño)
      if (target.dueño !== activeP) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('El Escudo solo puede ser otorgado a una unidad aliada.', '#f87171');
        return;
      }
      setLastPlayerMoveAction(null);
      gameAudio.playShieldBlock();
      triggerSpellVFX('escudo', target.posicion, '#34d399');
      spendManaSync(activeP, cost);
      spawnFloatingText('🛡️ BARRERA ACTIVA', target.posicion, '#34d399');
      triggerBattleMessage(
        `🛡️ ¡Escudo divino activo en ${target.nombre} (Absorberá el próximo daño recibido)!`,
        '#34d399'
      );
      checkTutorialStepProgression('CAST_SPELL');
      if (activeP === 1) {
        advanceArcaneMightContract();
        onRecordCombatStats?.({ spellsCast: 1 });
      }
      updateUnitsSync((prev) =>
        prev.map((u) => {
          if (u.id === target.id) {
            const nextCharges = (u.shieldCharges ?? (u.hasShield ? 1 : 0)) + 1;
            return { ...u, hasShield: true, shieldCharges: nextCharges };
          }
          return u;
        })
      );
    } else if (hechizoEnEspera === 'transposicion') {
      // Transposición: Intercambia posiciones entre dos unidades
      if (!myMaster) return;
      if (target.id === myMaster.id) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage(
          'Selecciona otra unidad en el tablero para intercambiar lugares con tu Soberano.',
          '#f87171'
        );
        return;
      }
      setLastPlayerMoveAction(null);
      gameAudio.playConfirmSelect();
      triggerSpellVFX('transposicion', myMaster.posicion, '#a78bfa');
      triggerSpellVFX('transposicion', target.posicion, '#a78bfa');
      spendManaSync(activeP, cost);
      checkTutorialStepProgression('CAST_SPELL');
      if (activeP === 1) {
        advanceArcaneMightContract();
        onRecordCombatStats?.({ spellsCast: 1 });
      }
      const pos1 = myMaster.posicion;
      const pos2 = target.posicion;
      updateUnitsSync((prev) =>
        prev.map((u) => {
          if (u.id === myMaster.id) return { ...u, posicion: pos2 };
          if (u.id === target.id) return { ...u, posicion: pos1 };
          return u;
        })
      );
      spawnFloatingText('🔄 TRANSPOSICIÓN', pos2, '#a78bfa');
      triggerBattleMessage(
        `🔄 ¡Transposición: ${myMaster.nombre} y ${target.nombre} han intercambiado lugares!`,
        '#a78bfa'
      );
    } else if (hechizoEnEspera === 'juicio') {
      // Juicio: Destruye instantáneamente a un enemigo en rango de ataque de una de tus unidades
      if (target.dueño === activeP || target.esMaestra) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('Juicio solo destruye criaturas enemigas no Maestras.', '#f87171');
        return;
      }
      const hasAdjacentAlly = liveUnitsSnapshot.some(
        (u) => u.dueño === activeP && getHexDistance(u.posicion, target.posicion) === 1
      );
      if (!hasAdjacentAlly) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('Juicio requiere que una de tus criaturas esté adyacente al objetivo.', '#f87171');
        return;
      }
      setLastPlayerMoveAction(null);
      gameAudio.playSwordClash();
      triggerSpellVFX('juicio', target.posicion, '#fbbf24');
      spendManaSync(activeP, cost);
      checkTutorialStepProgression('CAST_SPELL');
      if (activeP === 1) {
        advanceArcaneMightContract();
      }
      const juicioRevive = getDefeatResurrection(target);
      if (juicioRevive) {
        gameAudio.playVictoryFanfare();
        const isPhoenix = juicioRevive.kind === 'PHOENIX';
        spawnFloatingText(
          isPhoenix ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
          target.posicion,
          isPhoenix ? '#f97316' : '#c084fc'
        );
        triggerBattleMessage(
          isPhoenix
            ? '🔥 ¡El Fénix Eterno resiste el Juicio y renace de sus cenizas con 10 HP!'
            : `🌑 ¡${target.nombre} resucita con 1 HP tras el Juicio!`,
          isPhoenix ? '#f97316' : '#c084fc'
        );
        if (activeP === 1) {
          onRecordCombatStats?.({
            spellsCast: 1,
            damageDealt: target.hpActual,
          });
        }
        updateUnitsSync((prev) =>
          prev.map((u) =>
            u.id === target.id ? { ...u, hpActual: juicioRevive.reviveHp, hasResurrected: true } : u
          )
        );
      } else {
        spawnFloatingText('⚖️ ¡JUICIO!', target.posicion, '#fbbf24');
        triggerBattleMessage(`¡Juicio: ${target.nombre} ha sido eliminado!`, '#fbbf24');
        if (activeP === 1) {
          onRecordCombatStats?.({
            spellsCast: 1,
            damageDealt: target.hpActual,
            enemiesDefeated: 1,
          });
        }
        updateUnitsSync((prev) => prev.filter((u) => u.id !== target.id));
        if (activeP === 1) {
          advanceMinionSlayerContract(1);
        }
      }
    } else if (hechizoEnEspera === 'vinculo') {
      // Vínculo: Sacrifica criatura aliada no Maestra para curar 5 HP a tu Maestra
      if (target.dueño !== activeP || target.esMaestra) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('Debes sacrificar una criatura aliada no Maestra.', '#f87171');
        return;
      }
      setLastPlayerMoveAction(null);
      gameAudio.playPowerupChime();
      triggerSpellVFX('vinculo', target.posicion, '#f43f5e');
      spendManaSync(activeP, cost);
      checkTutorialStepProgression('CAST_SPELL');
      if (activeP === 1) {
        advanceArcaneMightContract();
        onRecordCombatStats?.({ spellsCast: 1 });
      }
      if (myMaster) {
        triggerSpellVFX('escudo', myMaster.posicion, '#10b981');
        spawnFloatingText('+5 HP', myMaster.posicion, '#10b981');
      }
      triggerBattleMessage(`¡Vínculo: Sacrificio completado (+5 HP al Rey)!`, '#f43f5e');
      updateUnitsSync((prev) =>
        prev
          .filter((u) => u.id !== target.id)
          .map((u) =>
            u.esMaestra && u.dueño === activeP
              ? { ...u, hpActual: Math.min(u.hpMax, u.hpActual + 5) }
              : u
          )
      );
    } else if (hechizoEnEspera === 'prision') {
      // Prisión: Inmoviliza criatura enemiga no Maestra durante 2 turnos
      if (target.dueño === activeP || target.esMaestra) {
        gameAudio.playErrorBuzz();
        triggerBattleMessage('Prisión solo se aplica a criaturas enemigas no Maestras.', '#f87171');
        return;
      }
      setLastPlayerMoveAction(null);
      gameAudio.playShieldBlock();
      triggerSpellVFX('prision', target.posicion, '#94a3b8');
      spendManaSync(activeP, cost);
      checkTutorialStepProgression('CAST_SPELL');
      if (activeP === 1) {
        advanceArcaneMightContract();
        onRecordCombatStats?.({ spellsCast: 1 });
      }
      spawnFloatingText('⛓️ PRISIÓN (2T)', target.posicion, '#94a3b8');
      triggerBattleMessage(`¡Prisión: ${target.nombre} ha sido inmovilizado durante 2 turnos!`, '#94a3b8');
      updateUnitsSync((prev) =>
        prev.map((u) =>
          u.id === target.id
            ? {
                ...u,
                yaSeMovio: true,
                isFrozen: true,
                frozenTurns: Math.max(u.frozenTurns || 0, 2),
              }
            : u
        )
      );
    } else if (hechizoEnEspera === 'ira_ra') {
      // Ira de Ra: 4 puntos de daño en toda la fila de la celda seleccionada
      setLastPlayerMoveAction(null);
      gameAudio.playChiptuneExplosion();
      triggerSpellVFX('ira_ra', target.posicion, '#f97316');
      spendManaSync(activeP, cost);
      checkTutorialStepProgression('CAST_SPELL');
      if (activeP === 1) {
        advanceArcaneMightContract();
      }
      const targetCoord = HEX_MAP[target.posicion];
      const targetRow = targetCoord ? targetCoord.r : 0;
      spawnFloatingText('🔥 IRA DE RA', target.posicion, '#f97316');
      triggerBattleMessage('¡Ira de Ra: Línea de fuego calcinante (-4 HP)!', '#f97316');
      const spellDmgBonus = getUnitSovereignPassives(myMaster).spellDamageBonus;
      let enemyMasterKilled = false;
      let casterMasterKilled = false;
      let killedEnemyMinions = 0;
      let totalIraEnemyDamage = 0;
      const iraRevivedEntries: Array<{ pos: number; kind: 'PHOENIX' | 'SHADOW_ORB' }> = [];
      const iraHitEffects: Array<{
        pos: number;
        effectiveDmg: number;
        shieldBroken: boolean;
      }> = [];

      const nextUnits = unitsRef.current
        .map((u) => {
          const c = HEX_MAP[u.posicion];
          if (c && c.r === targetRow) {
            const spellDmg = calculateSpellDamageWithShield(u, 4, spellDmgBonus);
            if (u.dueño !== activeP) {
              totalIraEnemyDamage += spellDmg.effectiveDmg;
            }
            iraHitEffects.push({
              pos: u.posicion,
              effectiveDmg: spellDmg.effectiveDmg,
              shieldBroken: spellDmg.shieldBroken,
            });
            const revInfo = spellDmg.remainingHp <= 0 ? getDefeatResurrection(u) : null;
            if (revInfo) {
              iraRevivedEntries.push({ pos: u.posicion, kind: revInfo.kind });
              return {
                ...u,
                hpActual: revInfo.reviveHp,
                hasResurrected: true,
                ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
              };
            } else if (spellDmg.remainingHp <= 0 && u.esMaestra) {
              if (u.dueño !== activeP) enemyMasterKilled = true;
              else casterMasterKilled = true;
            } else if (spellDmg.remainingHp <= 0 && !u.esMaestra && u.dueño !== activeP) {
              killedEnemyMinions++;
            }
            return {
              ...u,
              hpActual: spellDmg.remainingHp,
              ...(spellDmg.shieldBroken ? consumeUnitShieldCharge(u) : {}),
            };
          }
          return u;
        })
        .filter((u) => u.hpActual > 0 || u.esMaestra);

      updateUnitsSync(nextUnits);

      iraHitEffects.forEach((fx) => {
        if (fx.shieldBroken) {
          gameAudio.playShieldBlock();
          spawnFloatingText(
            fx.effectiveDmg === 0 ? '🛡️ BARRERA ABSORBIÓ' : `🛡️ -${fx.effectiveDmg} HP`,
            fx.pos,
            '#34d399'
          );
        } else {
          spawnFloatingText(`-${fx.effectiveDmg} HP`, fx.pos, '#f97316');
        }
        triggerSpellVFX('ira_ra', fx.pos, '#f97316');
      });

      if (iraRevivedEntries.length > 0) {
        gameAudio.playVictoryFanfare();
        iraRevivedEntries.forEach((entry) => {
          spawnFloatingText(
            entry.kind === 'PHOENIX' ? '🔥 ¡RENACER ÍGNEO (10 HP)!' : '🌑 ¡CORONA DEL ABISMO (1 HP)!',
            entry.pos,
            entry.kind === 'PHOENIX' ? '#f97316' : '#c084fc'
          );
        });
        triggerBattleMessage(
          iraRevivedEntries.some((e) => e.kind === 'PHOENIX')
            ? '🔥 ¡El Fénix Eterno renace de sus cenizas con 10 HP!'
            : '🌑 ¡La Corona del Abismo evita la caída y resucita con 1 HP!',
          '#f97316'
        );
      }
      if (activeP === 1) {
        onRecordCombatStats?.({
          spellsCast: 1,
          damageDealt: totalIraEnemyDamage,
          enemiesDefeated: killedEnemyMinions + (enemyMasterKilled ? 1 : 0),
        });
        if (killedEnemyMinions > 0) {
          advanceMinionSlayerContract(killedEnemyMinions);
        }
      }

      if (enemyMasterKilled && casterMasterKilled) {
        triggerBattleMessage(
          '⚖️ ¡EMPATE! Ambos Soberanos cayeron simultáneamente bajo la Ira de Ra.',
          '#fbbf24'
        );
        handleMasterDefeated('DRAW');
      } else if (enemyMasterKilled) {
        handleMasterDefeated(activeP);
      } else if (casterMasterKilled) {
        handleMasterDefeated(activeP === 1 ? 2 : 1);
      }
    }

    setHechizoEnEspera(null);
  });

  return {
    spellToConfirm,
    setSpellToConfirm,
    executeMeleeAttack,
    selectSpell,
    confirmSpellCast,
    cancelSpellCast,
    castSpellOnTarget,
    clearCombatResolutionTimeouts,
  };
}
