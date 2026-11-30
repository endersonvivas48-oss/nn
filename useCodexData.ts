import { useMemo } from 'react';
import { DieData, Orb } from './types';
import { CampaignProgressData } from './playerPersistenceStore';
import {
  ALLEY_OPPONENTS_ROSTER,
  TOURNAMENT_CONTENDERS_ROSTER,
  DUNGEON_LORDS_QUALIFIERS_ROSTER,
  DUNGEON_LORDS_TOURNAMENT_ROSTER,
  RECRUIT_PRACTICE_ROSTER,
  RECRUIT_TOURNAMENT_ROSTER,
  SHADOW_THRONE_PURGE_ROSTER,
  SHADOW_THRONE_TOURNAMENT_ROSTER,
} from './campaignData';
import {
  CATALOG_ASCENDED_TITANS,
  CATALOG_CREATURES_J1,
  CATALOG_CREATURES_J2,
  CATALOG_GRIMOIRE_SPELLS,
  CATALOG_PURCHASABLE_DICE,
  CatalogSpell,
} from './gameCatalogData';

export type CodexTabId =
  | 'j1'
  | 'j2'
  | 'titanes'
  | 'bestiario'
  | 'dados'
  | 'dados_especiales'
  | 'orbes'
  | 'hechizos';

export interface InspectedCodexItem {
  title: string;
  sub: string;
  desc: string;
  color: string;
  imgUrl?: string;
  candidateUrls?: string[];
  stats?: { label: string; value: string | number; color?: string }[];
}

export const CODEX_SPELLS_LIST: CatalogSpell[] = Object.values(CATALOG_GRIMOIRE_SPELLS);

export function useCodexData({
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
}: {
  playerDeck: DieData[];
  orbBank: Orb[];
  masterOrbs: Orb[];
  unlockedSpells: string[];
  defeatedAlleyOpponents: string[];
  defeatedTournamentContenders: string[];
  isChampion: boolean;
  tournamentRound: number;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  activeCampaignIndex: number;
  campaignsProgress?: Record<number, CampaignProgressData>;
}) {
  const specialAcquiredDiceList = useMemo(() => {
    const purchasableNamesSet = new Set(
      CATALOG_PURCHASABLE_DICE.map((p) => p.name.trim().toLowerCase())
    );
    const map = new Map<string, DieData>();
    playerDeck.forEach((d) => {
      if (!d) return;
      const rawName = (d.name || '').trim();
      const lowerName = rawName.toLowerCase();
      const id = (d.id || '').trim();
      if (
        /^dado\s+(\d+|normal|básico|épico\s+\d+|legendario\s+\d+|raro\s+\d+)$/i.test(rawName)
      ) {
        return;
      }
      if (/^d_\d+$/i.test(id)) return;
      if (purchasableNamesSet.has(lowerName)) return;
      if (!rawName || lowerName === 'dado normal' || lowerName === 'dado') return;
      if (!map.has(rawName)) {
        map.set(rawName, d);
      }
    });
    return Array.from(map.values());
  }, [playerDeck]);

  const consolidatedOrbs = useMemo(() => {
    const ownedOrbsMap = new Map<string, { orb: Orb; equippedIn: string[] }>();
    playerDeck.forEach((d) => {
      (d.attachedOrbs || []).forEach((o) => {
        if (o && o.name) {
          const key = o.name.trim();
          if (!ownedOrbsMap.has(key)) {
            ownedOrbsMap.set(key, { orb: o, equippedIn: [d.name] });
          } else {
            const entry = ownedOrbsMap.get(key)!;
            if (!entry.equippedIn.includes(d.name)) {
              entry.equippedIn.push(d.name);
            }
          }
        }
      });
    });
    masterOrbs.forEach((o) => {
      if (o && o.name) {
        const key = o.name.trim();
        if (!ownedOrbsMap.has(key)) {
          ownedOrbsMap.set(key, { orb: o, equippedIn: ['Rey Soberano'] });
        } else {
          const entry = ownedOrbsMap.get(key)!;
          if (!entry.equippedIn.includes('Rey Soberano')) {
            entry.equippedIn.push('Rey Soberano');
          }
        }
      }
    });
    orbBank.forEach((o) => {
      if (o && o.name) {
        const key = o.name.trim();
        if (!ownedOrbsMap.has(key)) {
          ownedOrbsMap.set(key, { orb: o, equippedIn: [] });
        }
      }
    });
    return Array.from(ownedOrbsMap.values());
  }, [playerDeck, masterOrbs, orbBank]);

  const defeatedAlley = useMemo(() => {
    const allCampaignRosters = [
      ...ALLEY_OPPONENTS_ROSTER,
      ...DUNGEON_LORDS_QUALIFIERS_ROSTER,
      ...RECRUIT_PRACTICE_ROSTER,
      ...SHADOW_THRONE_PURGE_ROSTER,
    ];
    const allDefeatedAlleyIds = new Set<string>(defeatedAlleyOpponents);
    if (campaignsProgress) {
      [0, 1, 2, 3].forEach((cIdx) => {
        const defeatedList = campaignsProgress[cIdx]?.defeated;
        if (Array.isArray(defeatedList)) {
          defeatedList.forEach((id) => {
            if (id) allDefeatedAlleyIds.add(id);
          });
        }
      });
    }
    const seenAlleyIds = new Set<string>();
    return allCampaignRosters.filter((opp) => {
      if (allDefeatedAlleyIds.has(opp.id) && !seenAlleyIds.has(opp.id)) {
        seenAlleyIds.add(opp.id);
        return true;
      }
      return false;
    });
  }, [defeatedAlleyOpponents, campaignsProgress]);

  const defeatedTournament = useMemo(() => {
    const allTournamentContendersMap = new Map<string, (typeof TOURNAMENT_CONTENDERS_ROSTER)[0]>();
    [
      ...TOURNAMENT_CONTENDERS_ROSTER,
      ...DUNGEON_LORDS_TOURNAMENT_ROSTER,
      ...RECRUIT_TOURNAMENT_ROSTER,
      ...SHADOW_THRONE_TOURNAMENT_ROSTER,
    ].forEach((c) => {
      if (c && c.id) allTournamentContendersMap.set(c.id, c);
    });

    const campaignTournamentRosters: Record<number, typeof TOURNAMENT_CONTENDERS_ROSTER> = {
      0: TOURNAMENT_CONTENDERS_ROSTER,
      1: DUNGEON_LORDS_TOURNAMENT_ROSTER,
      2: RECRUIT_TOURNAMENT_ROSTER,
      3: SHADOW_THRONE_TOURNAMENT_ROSTER,
    };

    const list: typeof TOURNAMENT_CONTENDERS_ROSTER = [];
    const seenTournamentIds = new Set<string>();

    defeatedTournamentContenders.forEach((cId) => {
      const contender = allTournamentContendersMap.get(cId);
      if (contender && !seenTournamentIds.has(contender.id)) {
        seenTournamentIds.add(contender.id);
        list.push(contender);
      }
    });

    [0, 1, 2, 3].forEach((cIdx) => {
      const roster = campaignTournamentRosters[cIdx] || TOURNAMENT_CONTENDERS_ROSTER;
      const prog = campaignsProgress ? campaignsProgress[cIdx] : null;
      const isCurrentActive = cIdx === activeCampaignIndex;
      const cCompleted = isCurrentActive
        ? Boolean(isChampion || prog?.completed)
        : Boolean(prog?.completed);
      const cPhase = isCurrentActive ? campaignPhase : prog?.phase;
      const cRound = isCurrentActive ? tournamentRound : prog?.round || 1;

      const contendersByRound: Record<number, typeof TOURNAMENT_CONTENDERS_ROSTER> = {
        1: [],
        2: [],
        3: [],
      };
      roster.forEach((c) => {
        if (contendersByRound[c.phaseRound]) {
          contendersByRound[c.phaseRound].push(c);
        }
      });

      const maxWonRound = cCompleted ? 3 : cPhase === 'TOURNAMENT' ? cRound - 1 : 0;
      for (let r = 1; r <= maxWonRound; r++) {
        const roundContenders = contendersByRound[r] || [];
        const alreadyRecordedInRound = roundContenders.some((c) => seenTournamentIds.has(c.id));
        const targetContender = roundContenders[0];
        if (
          !alreadyRecordedInRound &&
          targetContender &&
          !seenTournamentIds.has(targetContender.id)
        ) {
          seenTournamentIds.add(targetContender.id);
          list.push(targetContender);
        }
      }
    });

    return list;
  }, [
    defeatedTournamentContenders,
    campaignsProgress,
    activeCampaignIndex,
    isChampion,
    campaignPhase,
    tournamentRound,
  ]);

  const codexSections: Array<{
    id: CodexTabId;
    title: string;
    sub: string;
    color: string;
    iconFile: string;
    fallbackIconFile?: string;
    desc: string;
    badge: string;
  }> = [
    {
      id: 'j1',
      title: 'CRIATURAS J1',
      sub: 'Aliados del Invocador Celeste',
      color: '#38bdf8',
      iconFile: 'icono_codice_j1',
      desc: 'Compendio ilustrado de las criaturas y campeones aliados invocables por el Jugador 1.',
      badge: `${CATALOG_CREATURES_J1.length} Aliados`,
    },
    {
      id: 'j2',
      title: 'CRIATURAS J2',
      sub: 'Fuerzas del Invocador Carmesí',
      color: '#f43f5e',
      iconFile: 'icono_codice_j2',
      desc: 'Registro de unidades y criaturas rivales comandadas por el contrincante en la arena.',
      badge: `${CATALOG_CREATURES_J2.length} Rivales`,
    },
    {
      id: 'titanes',
      title: 'TITANES',
      sub: 'Entidades Ascendidas de Tirada Triple',
      color: '#f59e0b',
      iconFile: 'icono_codice_titanes',
      desc: 'Monstruos colosales y entidades legendarias de máximo poder invocadas con triples rúnicos.',
      badge: `${CATALOG_ASCENDED_TITANS.length} Titanes`,
    },
    {
      id: 'bestiario',
      title: 'BESTIARIO',
      sub: 'Rivales y Duelistas Vencidos',
      color: '#ef4444',
      iconFile: 'icono_codice_bestiario',
      desc: 'Expedientes tácticos y debilidades de los duelistas de la callejuela y gladiadores que has vencido.',
      badge: `${defeatedAlley.length + defeatedTournament.length} Vencidos`,
    },
    {
      id: 'dados',
      title: 'DADOS BÁSICOS',
      sub: 'Las 4 Rarezas Comprables en la Tienda',
      color: '#34d399',
      iconFile: 'icono_codice_dados',
      desc: 'Catálogo de los dados estándar de las 4 rarezas adquiribles en el Bazar de Salomón.',
      badge: `${CATALOG_PURCHASABLE_DICE.length} Comprables`,
    },
    {
      id: 'dados_especiales',
      title: 'DADOS ESPECIALES',
      sub: 'Dados Especiales Adquiridos en Campañas y Forja',
      color: '#eab308',
      iconFile: 'icono_codice_dados_esp',
      fallbackIconFile: 'icono_codice_dados_especiales',
      desc: 'Dados especiales y reliquias de combate desbloqueados a medida que los vas adquiriendo.',
      badge: `${specialAcquiredDiceList.length} Especiales`,
    },
    {
      id: 'orbes',
      title: 'ORBES',
      sub: 'Esferas de Poder y Reliquias',
      color: '#a855f7',
      iconFile: 'icono_codice_orbes',
      desc: 'Orbes arcanos y reliquias elementales que has adquirido e incorporado a tus dados.',
      badge: `${consolidatedOrbs.length} Descubiertos`,
    },
    {
      id: 'hechizos',
      title: 'HECHIZOS',
      sub: 'Conjuros Arcanos del Grimorio',
      color: '#e879f9',
      iconFile: 'icono_codice_hechizos',
      desc: 'Compendio de conjuros tácticos de inicio y alta magia del gran grimorio del reino.',
      badge: `${unlockedSpells.length}/${CODEX_SPELLS_LIST.length} Aprendidos`,
    },
  ];

  return {
    specialAcquiredDiceList,
    consolidatedOrbs,
    defeatedAlley,
    defeatedTournament,
    codexSections,
  };
}
