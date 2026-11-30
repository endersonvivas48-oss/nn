import React from 'react';
import { gameAudio } from './utils';
import { getDieImageCandidateUrls, getDieImageCacheKey } from './diceImageMap';
import { getOrbAllCandidateUrls } from './irvbeOrbImages';
import { OrbThumbnail } from './OrbThumbnail';
import { getGladiatorPortraitUrls } from './gladiatorImageMap';
import { getSpellImageCandidateUrls } from './spellImageMap';
import { DieData, Orb } from './types';
import { AlleyOpponent, TournamentContender } from './campaignData';
import { CachedImage } from './CachedImage';
import { MenuHeader } from './MenuShell';
import {
  MAIN_RAW as MAIN_RAW_BASE,
  MAIN_CDN as MAIN_CDN_BASE,
} from './assetSources';
import {
  CATALOG_ASCENDED_TITANS,
  CATALOG_CREATURES_J1,
  CATALOG_CREATURES_J2,
  CATALOG_PURCHASABLE_DICE,
} from './gameCatalogData';
import { CODEX_SPELLS_LIST, CodexTabId, InspectedCodexItem } from './useCodexData';

export const CodexCreaturesPanel: React.FC<{
  faction: 'j1' | 'j2';
  onInspect: (item: InspectedCodexItem) => void;
}> = ({ faction, onInspect }) => {
  const isJ1 = faction === 'j1';
  const list = isJ1 ? CATALOG_CREATURES_J1 : CATALOG_CREATURES_J2;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mb-4">
      {list.map((c: any) => {
        const candidateUrls = isJ1
          ? [
              `${MAIN_CDN_BASE}/${c.id}.webp`,
              `${MAIN_RAW_BASE}/${c.id}.webp`,
            ]
          : c.candidateUrls || [
              `${MAIN_CDN_BASE}/${c.id}.webp`,
              `${MAIN_RAW_BASE}/${c.id}.webp`,
              `${MAIN_CDN_BASE}/${c.id.replace('j2_', '')}.webp`,
              `${MAIN_RAW_BASE}/${c.id.replace('j2_', '')}.webp`,
            ];
        return (
          <div
            key={c.id}
            onClick={() => {
              onInspect({
                title: c.nombre,
                sub: `Lv.${c.nivel} [${c.rango}]`,
                desc: c.desc,
                color: c.color,
                imgUrl: candidateUrls[0],
                candidateUrls,
                stats: [
                  { label: 'Vida', value: `${c.hp} HP`, color: '#10b981' },
                  { label: 'Ataque', value: `${c.atk} ATK`, color: '#ef4444' },
                  {
                    label: 'Movimiento',
                    value: `${c.mov} casilla${c.mov > 1 ? 's' : ''}`,
                    color: isJ1 ? '#38bdf8' : '#f43f5e',
                  },
                ],
              });
              gameAudio.playCrispClick();
            }}
            className={`p-3 rounded-2xl bg-black/85 border ${
              isJ1
                ? 'border-cyan-500/50 hover:border-cyan-300'
                : 'border-rose-500/50 hover:border-rose-300'
            } transition cursor-pointer flex flex-col justify-between shadow-lg`}
          >
            <div className="w-full h-32 rounded-xl bg-slate-950 overflow-hidden mb-2 relative flex items-center justify-center p-1">
              <CachedImage
                cacheKey={`codex_${faction}_${c.id}`}
                candidateUrls={candidateUrls}
                alt={c.nombre}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex items-center justify-between mb-0.5">
              <span className="font-serif font-bold text-xs text-white">{c.nombre}</span>
              <span
                className={`text-[9px] px-2 py-0.2 rounded font-mono ${
                  isJ1
                    ? 'text-cyan-300 border border-cyan-500/40'
                    : 'text-rose-300 border border-rose-500/40'
                }`}
              >
                Lv.{c.nivel} [{c.rango}]
              </span>
            </div>
            <p className="text-[10px] text-slate-300 font-sans mb-2 leading-tight line-clamp-3">
              {c.desc}
            </p>
            <div className="flex justify-between text-xs font-serif font-bold pt-1.5 border-t border-slate-800">
              <span className="text-emerald-400 font-mono">{c.hp} HP</span>
              <span className="text-rose-400 font-mono">{c.atk} ATK</span>
              <span
                className={`${isJ1 ? 'text-cyan-300' : 'text-rose-300'} text-[10px] font-mono`}
              >
                Mov: {c.mov}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const CodexTitansPanel: React.FC<{
  blurMd: string;
  onInspect: (item: InspectedCodexItem) => void;
}> = ({ blurMd, onInspect }) => (
  <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mb-4">
    {CATALOG_ASCENDED_TITANS.map((titan) => {
      const candidateUrls = [
        titan.imgUrl,
        `${MAIN_RAW_BASE}/asc${titan.id}.webp`,
      ];
      return (
        <div
          key={titan.id}
          onClick={() => {
            onInspect({
              title: titan.name,
              sub: `Titán Ascendido • ${titan.element}`,
              desc: `${titan.desc} ${titan.habilidad}`,
              color: titan.color,
              imgUrl: candidateUrls[0],
              candidateUrls,
              stats: [
                { label: 'Salud', value: `${titan.hp} HP`, color: '#10b981' },
                { label: 'Ataque', value: `${titan.atk} ATK`, color: '#ef4444' },
                { label: 'Elemento', value: titan.element, color: titan.color },
              ],
            });
            gameAudio.playCrispClick();
          }}
          className={`bg-black/85 border border-amber-500/50 rounded-2xl p-3.5 flex flex-col justify-between hover:border-amber-400 transition shadow-lg cursor-pointer group ${blurMd}`}
        >
          <div>
            <div className="w-full h-40 rounded-xl overflow-hidden bg-slate-950 border border-slate-800 relative mb-2.5 flex items-center justify-center p-1.5 shadow-inner">
              <CachedImage
                cacheKey={`codex_titan_${titan.id}`}
                candidateUrls={candidateUrls}
                alt={titan.name}
                className="w-full h-full object-contain filter drop-shadow group-hover:scale-105 transition duration-300"
              />
            </div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-serif font-black text-sm text-slate-100 group-hover:text-amber-300 transition">
                {titan.name}
              </span>
              <span className="text-[10px] font-mono font-bold text-cyan-300">
                {titan.element}
              </span>
            </div>
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 font-serif font-bold text-[11px] leading-snug mb-1">
              {titan.habilidad}
            </div>
          </div>
          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800 font-serif font-bold">
            <span className="text-emerald-400 font-mono">{titan.hp} HP</span>
            <span className="text-rose-400 font-mono">{titan.atk} ATK</span>
            <span className="text-amber-400 text-[10px]">🔍 Detalle</span>
          </div>
        </div>
      );
    })}
  </div>
);

export const CodexBestiaryPanel: React.FC<{
  defeatedAlley: AlleyOpponent[];
  defeatedTournament: TournamentContender[];
  blurMd: string;
  blurSm: string;
  onInspect: (item: InspectedCodexItem) => void;
}> = ({ defeatedAlley, defeatedTournament, blurMd, blurSm, onInspect }) => (
  <div className="w-full space-y-4">
    <div
      className={`p-3 bg-black/80 rounded-2xl border border-red-500/40 ${blurMd} flex items-center justify-between`}
    >
      <div>
        <h5 className="font-serif font-bold text-xs sm:text-sm text-red-300">
          RIVALES Y GLADIADORES VENCIDOS
        </h5>
        <p className="text-[11px] text-slate-300 font-sans">
          Expedientes de los contrincantes derrotados en la Callejuela y en el Torneo.
        </p>
      </div>
      <span className="text-xs font-mono font-bold text-red-400 bg-red-950/60 px-3 py-1 rounded-full border border-red-500/40">
        {defeatedAlley.length + defeatedTournament.length} DERROTADOS
      </span>
    </div>

    {defeatedAlley.length === 0 && defeatedTournament.length === 0 ? (
      <div
        className={`p-8 bg-black/75 rounded-2xl border border-dashed border-red-500/40 text-center space-y-2 ${blurMd}`}
      >
        <h6 className="font-serif font-bold text-xs sm:text-red-200">
          Aún no has derrotado a ningún rival
        </h6>
        <p className="text-[11px] text-slate-400 font-sans">
          Vence a los duelistas en las Callejuelas o conquista rondas de la Gran Arena para
          registrar sus fichas.
        </p>
      </div>
    ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
        {defeatedAlley.map((opp) => {
          const portraits = getGladiatorPortraitUrls(opp.id, opp.name);
          return (
            <div
              key={opp.id}
              onClick={() => {
                onInspect({
                  title: opp.name,
                  sub: `${opp.title} • [${opp.archetype}]`,
                  desc: `${opp.description} Mazo: ${opp.deckTheme}. Recompensa de victoria: +${opp.rewards.gold} Oro.`,
                  color: opp.avatarColor || '#ef4444',
                  imgUrl: portraits[0] || '',
                  candidateUrls: portraits,
                  stats: [
                    { label: 'Vida', value: `${opp.masterHp} HP`, color: '#10b981' },
                    { label: 'Ataque', value: `${opp.masterAtk} ATK`, color: '#ef4444' },
                    { label: 'Estado', value: '✓ Vencido', color: '#fbbf24' },
                  ],
                });
                gameAudio.playCrispClick();
              }}
              className={`p-3.5 rounded-2xl border-2 bg-black/85 border-emerald-500/60 hover:border-emerald-400 flex flex-col justify-between transition shadow-lg group ${blurMd} cursor-pointer`}
            >
              <div>
                <div className="w-full h-36 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden relative mb-2.5 flex items-center justify-center">
                  <CachedImage
                    cacheKey={`gladiator_portrait_${opp.id}`}
                    candidateUrls={portraits}
                    alt={opp.name}
                    className="w-full h-full object-cover filter brightness-95 group-hover:scale-105 transition duration-300"
                  />
                  <span
                    className={`absolute top-1.5 right-1.5 text-[9px] font-mono px-2 py-0.5 rounded-full font-bold border ${blurSm} bg-emerald-950/90 text-emerald-300 border-emerald-400`}
                  >
                    ✓ DERROTADO
                  </span>
                </div>
                <div className="flex items-center justify-between mb-0.5">
                  <h5 className="font-serif font-black text-xs sm:text-sm text-slate-100 group-hover:text-purple-300 transition truncate">
                    {opp.name}
                  </h5>
                  <span
                    className="text-[9px] px-1.5 py-0.2 rounded-full font-serif font-bold border"
                    style={{ borderColor: opp.avatarColor, color: opp.avatarColor }}
                  >
                    {opp.archetype}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2">
                  {opp.description}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
                <span className="text-emerald-400 font-mono">{opp.masterHp} HP</span>
                <span className="text-rose-400 font-mono">{opp.masterAtk} ATK</span>
                <span className="text-amber-400 font-mono text-[10px]">+{opp.rewards.gold} Oro</span>
              </div>
            </div>
          );
        })}

        {defeatedTournament.map((contender) => {
          const portraits = getGladiatorPortraitUrls(contender.id, contender.name);
          return (
            <div
              key={contender.id}
              onClick={() => {
                onInspect({
                  title: contender.name,
                  sub: `${contender.title} • ${contender.difficulty}`,
                  desc: `${contender.lore} ${contender.quote} Aura: ${contender.specialAura}.`,
                  color: contender.avatarColor || '#fbbf24',
                  imgUrl: portraits[0] || '',
                  candidateUrls: portraits,
                  stats: [
                    { label: 'Vida', value: `${contender.masterHp} HP`, color: '#10b981' },
                    { label: 'Ataque', value: `${contender.masterAtk} ATK`, color: '#ef4444' },
                    {
                      label: 'Fase',
                      value: `Ronda ${contender.phaseRound}/3`,
                      color: '#fbbf24',
                    },
                  ],
                });
                gameAudio.playCrispClick();
              }}
              className={`p-3.5 rounded-2xl border-2 bg-black/85 border-amber-400 hover:border-yellow-300 flex flex-col justify-between transition shadow-lg group ${blurMd} cursor-pointer`}
            >
              <div>
                <div className="w-full h-36 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden relative mb-2.5 flex items-center justify-center">
                  <CachedImage
                    cacheKey={`gladiator_portrait_${contender.id}`}
                    candidateUrls={portraits}
                    alt={contender.name}
                    className="w-full h-full object-cover filter brightness-100 group-hover:scale-105 transition duration-300"
                  />
                  <span
                    className={`absolute top-1.5 right-1.5 text-[9px] font-mono px-2 py-0.5 rounded-full font-bold border ${blurSm} bg-amber-500 text-black border-amber-300`}
                  >
                    👑 DESTRONADO
                  </span>
                </div>
                <div className="flex items-center justify-between mb-0.5">
                  <h5 className="font-serif font-black text-xs sm:text-sm text-amber-300 group-hover:text-yellow-200 truncate">
                    {contender.name}
                  </h5>
                  <span className="text-[9px] px-1.5 py-0.2 rounded-full font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                    Ronda {contender.phaseRound}/3
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2 line-clamp-3">
                  {contender.lore}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
                <span className="text-emerald-400 font-mono">{contender.masterHp} HP</span>
                <span className="text-rose-400 font-mono">{contender.masterAtk} ATK</span>
                <span className="text-cyan-300 font-mono text-[10px]">{contender.difficulty}</span>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

function getDieOrnamentBg(rarityName?: string): { cubeBg: string; dotColor: string } {
  if (rarityName === 'Legendario') {
    return {
      cubeBg: 'bg-gradient-to-br from-amber-500 via-yellow-400 to-amber-600 text-black',
      dotColor: '#fbbf24',
    };
  }
  if (rarityName === 'Épico') {
    return {
      cubeBg: 'bg-gradient-to-br from-purple-600 via-fuchsia-500 to-purple-800 text-white',
      dotColor: '#c084fc',
    };
  }
  if (rarityName === 'Raro') {
    return {
      cubeBg: 'bg-gradient-to-br from-cyan-500 via-sky-400 to-blue-600 text-white',
      dotColor: '#38bdf8',
    };
  }
  return {
    cubeBg: 'bg-gradient-to-br from-slate-600 via-slate-500 to-slate-700 text-white',
    dotColor: '#ffffff',
  };
}

export const CodexBasicDicePanel: React.FC<{
  blurMd: string;
  onInspect: (item: InspectedCodexItem) => void;
}> = ({ blurMd, onInspect }) => (
  <div className="w-full">
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5 mb-4">
      {CATALOG_PURCHASABLE_DICE.map((dieItem) => {
        const candidateUrls = getDieImageCandidateUrls(dieItem.name, dieItem.key, dieItem.rarity);
        const { cubeBg, dotColor } = getDieOrnamentBg(dieItem.rarity);

        return (
          <div
            key={dieItem.key}
            onClick={() => {
              onInspect({
                title: dieItem.name,
                sub: `Dado Comprable • [${dieItem.rarity}] (${dieItem.slots} Ranuras)`,
                desc: `${dieItem.desc} Disponible para su adquisición en el Bazar de Salomón por ${dieItem.price} Monedas de Oro.`,
                color: dieItem.color,
                imgUrl: candidateUrls[0] || '',
                candidateUrls,
                stats: [
                  { label: 'Rareza', value: dieItem.rarity, color: dieItem.color },
                  { label: 'Ranuras Orbe', value: `${dieItem.slots} Orbes`, color: '#fbbf24' },
                  { label: 'Precio Tienda', value: `${dieItem.price} Oro`, color: '#38bdf8' },
                ],
              });
              gameAudio.playCrispClick();
            }}
            className={`p-3.5 rounded-2xl bg-black/85 border-2 flex flex-col justify-between shadow-lg group ${blurMd} cursor-pointer hover:border-emerald-300 transition`}
            style={{ borderColor: `${dieItem.color}80` }}
          >
            <div>
              <div className="w-full h-32 rounded-xl bg-slate-950/90 border border-slate-800 overflow-hidden relative mb-2.5 flex items-center justify-center p-2">
                <CachedImage
                  cacheKey={`codex_die_basic_${dieItem.key}`}
                  candidateUrls={candidateUrls}
                  alt={dieItem.name}
                  className="w-full h-full object-contain filter drop-shadow group-hover:scale-105 transition duration-300 relative z-10"
                />
                <div
                  className={`absolute inset-0 flex items-center justify-center ${cubeBg} -z-0 rounded-lg p-1 opacity-20`}
                >
                  <svg viewBox="0 0 100 100" className="w-16 h-16 block">
                    <circle cx="50" cy="50" r="10" fill={dotColor} />
                  </svg>
                </div>
                <span className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-mono font-bold bg-black/85 border text-amber-300 border-amber-500 z-20">
                  {dieItem.price} Oro
                </span>
              </div>
              <div className="flex items-center justify-between mb-1">
                <h5
                  className="font-serif font-black text-xs sm:text-sm text-slate-100 group-hover:text-amber-300 truncate"
                  style={{ color: dieItem.color }}
                >
                  {dieItem.name}
                </h5>
                <span
                  className="text-[9.5px] px-2 py-0.5 rounded-full font-serif font-bold border"
                  style={{ borderColor: dieItem.color, color: dieItem.color }}
                >
                  {dieItem.rarity}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2 line-clamp-2">
                {dieItem.desc}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
              <span className="text-emerald-400 text-[10px]">Bazar de Salomón</span>
              <span className="text-cyan-300 text-[10px]">🔍 Detalle</span>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export const CodexSpecialDicePanel: React.FC<{
  specialAcquiredDiceList: DieData[];
  blurMd: string;
  onInspect: (item: InspectedCodexItem) => void;
}> = ({ specialAcquiredDiceList, blurMd, onInspect }) => (
  <div className="w-full">
    {specialAcquiredDiceList.length === 0 ? (
      <div
        className={`p-8 sm:p-12 bg-black/75 rounded-2xl border border-dashed border-amber-500/40 text-center space-y-2.5 ${blurMd}`}
      >
        <h6 className="font-serif font-black text-sm sm:text-base text-amber-300">
          Aún no has adquirido dados especiales
        </h6>
        <p className="text-xs text-slate-300 font-sans max-w-md mx-auto leading-relaxed">
          Los dados especiales con orbes engarzados, recetas forjadas en el Taller de Vulkan o
          reliquias únicas de Campaña aparecerán aquí{' '}
          <strong>a medida que los vayas forjando o desbloqueando</strong>.
        </p>
      </div>
    ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mb-4">
        {specialAcquiredDiceList.map((die) => {
          const candidateUrls = getDieImageCandidateUrls(die.name, die.id, die.rarity?.name);
          const color = die.rarity?.color || '#eab308';
          const attachedCount = die.attachedOrbs?.length || 0;
          const { cubeBg, dotColor } = getDieOrnamentBg(die.rarity?.name);

          return (
            <div
              key={die.name}
              onClick={() => {
                onInspect({
                  title: die.name,
                  sub: `Dado Especial • [${die.rarity?.name || 'Raro'}] (${die.rarity?.slots || 1} Ranuras)`,
                  desc: `Artefacto especial en tu poder. Ranuras: ${die.rarity?.slots || 1} | Orbes engarzados: ${attachedCount}.`,
                  color,
                  imgUrl: candidateUrls[0] || '',
                  candidateUrls,
                  stats: [
                    { label: 'Rareza', value: die.rarity?.name || 'Especial', color },
                    {
                      label: 'Ranuras Orbe',
                      value: `${die.rarity?.slots || 1} Orbes`,
                      color: '#fbbf24',
                    },
                    { label: 'Engarzados', value: `${attachedCount} Activos`, color: '#38bdf8' },
                  ],
                });
                gameAudio.playCrispClick();
              }}
              className={`p-3.5 rounded-2xl bg-black/85 border-2 flex flex-col justify-between shadow-xl group ${blurMd} cursor-pointer hover:border-amber-300 transition`}
              style={{ borderColor: `${color}90`, boxShadow: `0 0 20px ${color}30` }}
            >
              <div>
                <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-slate-800 overflow-hidden relative mb-2.5 flex items-center justify-center p-2">
                  <CachedImage
                    cacheKey={getDieImageCacheKey(die.name, die.id, die.rarity?.name)}
                    candidateUrls={candidateUrls}
                    alt={die.name}
                    className="w-full h-full object-contain filter drop-shadow group-hover:scale-105 transition duration-300 relative z-10"
                  />
                  <div
                    className={`absolute inset-0 flex items-center justify-center ${cubeBg} -z-0 rounded-lg p-1 opacity-20`}
                  >
                    <svg viewBox="0 0 100 100" className="w-16 h-16 block">
                      <circle cx="50" cy="50" r="10" fill={dotColor} />
                    </svg>
                  </div>
                  <span
                    className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-mono font-bold bg-black/85 border z-20"
                    style={{ borderColor: color, color }}
                  >
                    {die.rarity?.name || 'Especial'}
                  </span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <h5
                    className="font-serif font-black text-xs sm:text-sm text-slate-100 truncate"
                    style={{ color }}
                  >
                    {die.name}
                  </h5>
                  <span
                    className="text-[9.5px] px-2 py-0.5 rounded-full font-serif font-bold border"
                    style={{ borderColor: color, color }}
                  >
                    {die.rarity?.slots || 1} Ranuras
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2">
                  Ranuras: {die.rarity?.slots || 1} • Orbes Engarzados: {attachedCount}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
                <span className="text-amber-400 text-[10px]">
                  {die.enMazo ? 'En Mazo de Batalla' : 'Reserva de Dados'}
                </span>
                <span className="text-cyan-300 text-[10px]">🔍 Detalle</span>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

export const CodexOrbsPanel: React.FC<{
  consolidatedOrbs: Array<{ orb: Orb; equippedIn: string[] }>;
  blurMd: string;
  onInspect: (item: InspectedCodexItem) => void;
}> = ({ consolidatedOrbs, blurMd, onInspect }) => (
  <div className="w-full">
    {consolidatedOrbs.length === 0 ? (
      <div
        className={`p-8 bg-black/75 rounded-2xl border border-dashed border-purple-500/40 text-center space-y-2 ${blurMd}`}
      >
        <h6 className="font-serif font-bold text-xs sm:text-sm text-purple-200">
          Aún no has descubierto ningún orbe elemental
        </h6>
      </div>
    ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
        {consolidatedOrbs.map(({ orb, equippedIn }) => {
          const candidateUrls = getOrbAllCandidateUrls(
            orb.name,
            orb.element,
            orb.templateId || orb.id
          );
          return (
            <div
              key={orb.name}
              onClick={() => {
                onInspect({
                  title: orb.name,
                  sub: `Elemento: ${orb.element}`,
                  desc: `${orb.effect || 'Potenciador mágico de dados.'}${
                    equippedIn.length > 0 ? ` (Engarzado en: ${equippedIn.join(', ')})` : ''
                  }`,
                  color: '#a855f7',
                  imgUrl: candidateUrls[0] || '',
                  candidateUrls,
                  stats: [
                    { label: 'Elemento', value: orb.element, color: '#38bdf8' },
                    { label: 'Bono Vida', value: `+${orb.bonusHp || 0} HP`, color: '#10b981' },
                    { label: 'Bono Daño', value: `+${orb.bonusAtk || 0} ATK`, color: '#ef4444' },
                  ],
                });
                gameAudio.playCrispClick();
              }}
              className={`p-3.5 rounded-2xl bg-black/85 border border-purple-500/50 flex flex-col justify-between shadow-lg group ${blurMd} cursor-pointer hover:border-purple-300 transition`}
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
                  <span className="text-[9px] px-2 py-0.5 rounded-full font-serif font-bold bg-purple-950/80 text-purple-300 border border-purple-500/50">
                    {orb.element}
                  </span>
                </div>
                <p className="text-[11px] text-cyan-300 font-sans leading-snug mb-2">
                  {orb.effect}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
                <span className="text-emerald-400 font-mono">+{orb.bonusHp || 0} HP</span>
                <span className="text-rose-400 font-mono">+{orb.bonusAtk || 0} ATK</span>
                <span className="text-cyan-400 text-[10px]">🔍 Detalle</span>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

export const CodexSpellsPanel: React.FC<{
  unlockedSpells: string[];
  blurMd: string;
  onInspect: (item: InspectedCodexItem) => void;
}> = ({ unlockedSpells, blurMd, onInspect }) => (
  <div className="w-full">
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mb-4">
      {CODEX_SPELLS_LIST.map((sp) => {
        const isLearned = unlockedSpells.includes(sp.id);
        const candidateUrls = getSpellImageCandidateUrls(sp.id, sp.name);

        return (
          <div
            key={sp.id}
            onClick={() => {
              onInspect({
                title: sp.name,
                sub: `${sp.category} • Coste: ${sp.cost} Maná`,
                desc: sp.desc,
                color: sp.color,
                imgUrl: candidateUrls[0] || '',
                candidateUrls,
                stats: [
                  { label: 'Categoría', value: sp.category, color: sp.color },
                  { label: 'Coste Maná', value: `${sp.cost}M`, color: '#38bdf8' },
                  {
                    label: 'Estado',
                    value: isLearned ? 'Desbloqueado' : 'Disponible en Tienda',
                    color: isLearned ? '#10b981' : '#fbbf24',
                  },
                ],
              });
              gameAudio.playCrispClick();
            }}
            className={`p-3.5 rounded-2xl bg-black/85 border flex flex-col justify-between shadow-lg group ${blurMd} cursor-pointer transition ${
              isLearned
                ? 'hover:border-fuchsia-300'
                : 'opacity-70 hover:opacity-100 hover:border-slate-500'
            }`}
            style={{ borderColor: isLearned ? `${sp.color}80` : '#334155' }}
          >
            <div>
              <div className="w-full h-32 rounded-xl bg-slate-950/80 border border-slate-800 overflow-hidden relative mb-2.5 flex items-center justify-center p-2">
                <CachedImage
                  cacheKey={`codex_spell_${sp.id}`}
                  candidateUrls={candidateUrls}
                  alt={sp.name}
                  className="w-full h-full object-contain filter drop-shadow group-hover:scale-105 transition duration-300"
                />
                <span
                  className="absolute top-1.5 right-1.5 text-[9px] px-2 py-0.5 rounded-full font-mono font-bold bg-black/85 border"
                  style={{ borderColor: sp.color, color: sp.color }}
                >
                  {sp.cost} Maná
                </span>
              </div>

              <div className="flex items-center justify-between mb-1">
                <h5 className="font-serif font-black text-xs sm:text-sm text-slate-100 group-hover:text-amber-300 truncate">
                  {sp.name}
                </h5>
                <span
                  className={`text-[8.5px] px-1.5 py-0.2 rounded font-mono font-bold border shrink-0 ${
                    isLearned
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500/50'
                      : 'bg-slate-900 text-slate-500 border-slate-700'
                  }`}
                >
                  {isLearned ? 'DESBLOQUEADO' : 'BLOQUEADO'}
                </span>
              </div>

              <p className="text-[11px] text-slate-300 font-sans leading-snug mb-2">{sp.desc}</p>
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
              <span style={{ color: sp.color }}>{sp.category}</span>
              <span className="text-cyan-300 text-[10px]">🔍 Detalle</span>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export const CodexInspectModal: React.FC<{
  inspectedItem: InspectedCodexItem;
  activeTab: CodexTabId;
  isAndroid: boolean;
  blurSm: string;
  blurMd: string;
  onClose: () => void;
}> = ({ inspectedItem, activeTab, isAndroid, blurSm, blurMd, onClose }) => (
  <div
    className={`fixed inset-0 z-50 flex flex-col items-center justify-between p-3 sm:p-6 select-none ${
      isAndroid ? 'bg-black/90' : `bg-black/80 ${blurSm}`
    } animate-fadeIn`}
    onClick={onClose}
  >
    <MenuHeader
      eyebrow="INSPECCIÓN DEL SABER"
      title={inspectedItem.title}
      titleColor={inspectedItem.color}
      onBack={onClose}
      backButtonProps={{ label: 'SALIR', ariaLabel: 'Salir de la observación' }}
      stopPropagation
    />

    <div
      className={`relative z-10 max-w-xl w-full my-auto flex flex-col items-center gap-3.5 text-center pointer-events-auto p-4 sm:p-6 bg-black/80 border-2 rounded-3xl ${blurMd} animate-scaleUp max-h-[82dvh] overflow-y-auto touch-pan-y [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
      style={{
        borderColor: inspectedItem.color,
        boxShadow: `0 0 50px ${inspectedItem.color}50`,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {inspectedItem.imgUrl && (
        <div
          className="w-[clamp(140px,36dvh,300px)] h-[clamp(140px,36dvh,300px)] rounded-2xl border-2 overflow-hidden shadow-2xl bg-black/60 p-2.5 flex items-center justify-center relative shrink-0"
          style={{
            borderColor: `${inspectedItem.color}90`,
            boxShadow: `0 0 35px ${inspectedItem.color}40`,
          }}
        >
          <CachedImage
            cacheKey={`codex_inspect_${activeTab}_${inspectedItem.title}`}
            candidateUrls={
              inspectedItem.candidateUrls ||
              (inspectedItem.imgUrl ? [inspectedItem.imgUrl] : [])
            }
            alt={inspectedItem.title}
            className="w-full h-full object-contain filter drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)]"
          />
        </div>
      )}

      <div>
        <span
          className="text-xs font-mono font-bold uppercase tracking-widest block drop-shadow"
          style={{ color: inspectedItem.color }}
        >
          {inspectedItem.sub}
        </span>
      </div>

      <p className="text-xs sm:text-sm text-slate-200 font-sans leading-relaxed max-w-md drop-shadow">
        {inspectedItem.desc}
      </p>

      {inspectedItem.stats && inspectedItem.stats.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5 w-full pt-1 max-w-md">
          {inspectedItem.stats.map((st, sIdx) => (
            <div
              key={sIdx}
              className="p-2 sm:p-2.5 rounded-xl bg-black/80 border border-slate-800 text-center shadow-inner"
            >
              <span className="text-[9.5px] text-slate-400 block font-serif">{st.label}</span>
              <span
                className="text-xs sm:text-sm font-mono font-bold"
                style={{ color: st.color || '#ffffff' }}
              >
                {st.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>

    <div className="w-full h-2" />
  </div>
);
