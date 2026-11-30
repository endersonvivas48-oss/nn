import React, { useMemo, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { gameAudio } from './utils';
import {
  CityEditorCategory,
  addCityPlanterAt,
  addCityTreeAt,
  countCityLayoutModifications,
  generateCityLayoutDiffJson,
  generateCityLayoutExportTs,
  getLiveCityPlayerPos,
  removeCityPropById,
  resetAllCityLayoutOverrides,
  resetCityLayoutItem,
  updateCityEntityTransform,
  useCityLayoutOverrides,
  useResolvedCityLayout,
} from './cityLayoutStore';
import {
  ALLEY_OPPONENTS_ROSTER,
  DUNGEON_LORDS_QUALIFIERS_ROSTER,
  RECRUIT_PRACTICE_ROSTER,
  SHADOW_THRONE_PURGE_ROSTER,
} from './campaignData';

export interface CityEditorSelection {
  category: CityEditorCategory;
  id: string;
}

export interface CityEditorCatalogItem {
  category: CityEditorCategory;
  id: string;
  label: string;
  sublabel: string;
  icon: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  supportsRotation: boolean;
  supportsScale: boolean;
  canDelete: boolean;
}

const STATIC_NPC_LABELS: Record<string, { label: string; sublabel: string }> = {
  guide_arena: { label: 'Heraldo Valerius', sublabel: 'Guía Arena' },
  guide_shop: { label: 'Custodio Eldrin', sublabel: 'Guía Tienda' },
  guide_forge: { label: 'Aprendiz Borin', sublabel: 'Guía Forja' },
  guide_tavern: { label: 'Tabernero Brom', sublabel: 'Guía Taberna' },
  cit_blacksmith: { label: 'Herrero Darren', sublabel: 'Ciudadano' },
  cit_scholar: { label: 'Erudita Selene', sublabel: 'Ciudadana' },
  cit_bard: { label: 'Bardo Alistair', sublabel: 'Ciudadano' },
  cit_night_guard: { label: 'Centinela Vaelor', sublabel: 'Guardia Noche' },
  cit_guard_north_w: { label: 'Centinela Aldric', sublabel: 'Guardia Norte O' },
  cit_guard_north_e: { label: 'Centinela Garran', sublabel: 'Guardia Norte E' },
  cit_guard_south_w: { label: 'Centinela Marcus', sublabel: 'Guardia Sur O' },
  cit_guard_south_e: { label: 'Centinela Corvin', sublabel: 'Guardia Sur E' },
};

export const CityLayoutEditorOverlay: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  activeCampaignIndex: number;
  playerPos: [number, number, number];
  selectedEntity: CityEditorSelection | null;
  onSelectEntity: (sel: CityEditorSelection | null) => void;
  moveOnFloorClick: boolean;
  setMoveOnFloorClick: React.Dispatch<React.SetStateAction<boolean>>;
  snapToGrid: boolean;
  setSnapToGrid: React.Dispatch<React.SetStateAction<boolean>>;
  showAllSections: boolean;
  setShowAllSections: React.Dispatch<React.SetStateAction<boolean>>;
  onFocusPosition: (pos: [number, number, number]) => void;
}> = ({
  isOpen,
  onClose,
  activeCampaignIndex,
  playerPos,
  selectedEntity,
  onSelectEntity,
  moveOnFloorClick,
  setMoveOnFloorClick,
  snapToGrid,
  setSnapToGrid,
  showAllSections,
  setShowAllSections,
  onFocusPosition,
}) => {
  const overrides = useCityLayoutOverrides();
  const layout = useResolvedCityLayout();
  const [filterTab, setFilterTab] = useState<
    'ALL' | 'NPC' | 'TREE' | 'HOUSE' | 'BUILDING' | 'TRANSITION' | 'PROPS'
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [exportModalTab, setExportModalTab] = useState<'JSON' | 'TS' | null>(null);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const modCount = useMemo(() => countCityLayoutModifications(overrides), [overrides]);

  const catalogItems: CityEditorCatalogItem[] = useMemo(() => {
    const campaignRoster =
      activeCampaignIndex === 1
        ? DUNGEON_LORDS_QUALIFIERS_ROSTER
        : activeCampaignIndex === 2
        ? RECRUIT_PRACTICE_ROSTER
        : activeCampaignIndex === 3
        ? SHADOW_THRONE_PURGE_ROSTER
        : ALLEY_OPPONENTS_ROSTER;

    const list: CityEditorCatalogItem[] = [];

    layout.buildings.forEach((b) => {
      list.push({
        category: 'BUILDING',
        id: b.id,
        label: b.name,
        sublabel: `Edificio (${b.type})`,
        icon: b.icon,
        position: b.position,
        rotationY: b.rotationY,
        supportsRotation: true,
        supportsScale: false,
        canDelete: false,
      });
    });

    list.push({
      category: 'LANDMARK',
      id: 'church',
      label: 'Santuario y Capilla Astral',
      sublabel: 'Edificio Sur',
      icon: '⛪',
      position: layout.church.position,
      rotationY: layout.church.rotationY,
      supportsRotation: true,
      supportsScale: false,
      canDelete: false,
    });

    list.push({
      category: 'LANDMARK',
      id: 'fountain',
      label: 'Fuente Central de la Plaza',
      sublabel: 'Monumento',
      icon: '⛲',
      position: layout.fountain.position,
      rotationY: layout.fountain.rotationY,
      scale: layout.fountain.scale ?? 0.85,
      supportsRotation: true,
      supportsScale: true,
      canDelete: false,
    });

    layout.houses.forEach((h) => {
      list.push({
        category: 'HOUSE',
        id: h.id,
        label: h.houseName,
        sublabel: `${h.resident.name} (${h.id})`,
        icon: '🏠',
        position: h.pos,
        rotationY: h.rot,
        supportsRotation: true,
        supportsScale: false,
        canDelete: false,
      });
    });

    Object.entries(layout.staticNpcPositions).forEach(([id, pos]) => {
      const meta = STATIC_NPC_LABELS[id] || { label: id, sublabel: 'NPC' };
      list.push({
        category: 'NPC',
        id,
        label: meta.label,
        sublabel: meta.sublabel,
        icon: '🧑',
        position: pos,
        supportsRotation: false,
        supportsScale: false,
        canDelete: false,
      });
    });

    layout.alleyRivalCoords.forEach((pos, idx) => {
      const rival = campaignRoster[idx];
      list.push({
        category: 'NPC',
        id: `alley_${idx}`,
        label: rival ? rival.name : `Retador #${idx + 1}`,
        sublabel: `Retador Callejuela #${idx + 1}`,
        icon: '⚔️',
        position: pos,
        supportsRotation: false,
        supportsScale: false,
        canDelete: false,
      });
    });

    layout.trees.forEach((t) => {
      list.push({
        category: 'TREE',
        id: t.id,
        label: t.label,
        sublabel: `Árbol Roble (${t.id})`,
        icon: '🌳',
        position: t.position,
        scale: t.scale,
        supportsRotation: false,
        supportsScale: true,
        canDelete: true,
      });
    });

    layout.planters.forEach((p) => {
      list.push({
        category: 'PLANTER',
        id: p.id,
        label: p.label,
        sublabel: 'Macetero floral',
        icon: '🪴',
        position: p.position,
        scale: p.scale,
        supportsRotation: false,
        supportsScale: true,
        canDelete: true,
      });
    });

    layout.stalls.forEach((s) => {
      list.push({
        category: 'STALL',
        id: s.id,
        label: s.label,
        sublabel: 'Puesto del mercado',
        icon: '⛺',
        position: s.position,
        rotationY: s.rotationY,
        supportsRotation: true,
        supportsScale: false,
        canDelete: false,
      });
    });

    layout.lanterns.forEach((l) => {
      list.push({
        category: 'LANTERN',
        id: l.id,
        label: l.label,
        sublabel: 'Farol medieval',
        icon: '🏮',
        position: l.position,
        supportsRotation: false,
        supportsScale: false,
        canDelete: false,
      });
    });

    layout.transitions.forEach((tr) => {
      list.push({
        category: 'TRANSITION',
        id: tr.id,
        label: tr.label,
        sublabel: `Transición (${tr.sectionA} ↔ ${tr.sectionB})`,
        icon: '🌀',
        position: [tr.x, 0, tr.z],
        supportsRotation: false,
        supportsScale: false,
        canDelete: false,
      });
    });

    return list;
  }, [activeCampaignIndex, layout]);

  const selectedItem = useMemo(() => {
    if (!selectedEntity) return null;
    return (
      catalogItems.find(
        (item) => item.category === selectedEntity.category && item.id === selectedEntity.id
      ) || null
    );
  }, [catalogItems, selectedEntity]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogItems.filter((item) => {
      if (filterTab === 'NPC' && item.category !== 'NPC') return false;
      if (filterTab === 'TREE' && item.category !== 'TREE') return false;
      if (filterTab === 'HOUSE' && item.category !== 'HOUSE') return false;
      if (filterTab === 'TRANSITION' && item.category !== 'TRANSITION') return false;
      if (
        filterTab === 'BUILDING' &&
        item.category !== 'BUILDING' &&
        item.category !== 'LANDMARK'
      ) {
        return false;
      }
      if (
        filterTab === 'PROPS' &&
        item.category !== 'PLANTER' &&
        item.category !== 'STALL' &&
        item.category !== 'LANTERN'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.sublabel.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [catalogItems, filterTab, searchQuery]);

  if (!isOpen) return null;

  const snapVal = (v: number) => (snapToGrid ? Math.round(v * 2) / 2 : Math.round(v * 100) / 100);

  const nudgeSelected = (dx: number, dz: number) => {
    if (!selectedItem) return;
    gameAudio.playCrispClick();
    updateCityEntityTransform(selectedItem.category, selectedItem.id, {
      position: [
        snapVal(selectedItem.position[0] + dx),
        selectedItem.position[1],
        snapVal(selectedItem.position[2] + dz),
      ],
    });
  };

  const rotateSelectedDeg = (deltaDeg: number) => {
    if (!selectedItem || !selectedItem.supportsRotation) return;
    gameAudio.playCrispClick();
    const prevRad = selectedItem.rotationY || 0;
    const nextRad = prevRad + (deltaDeg * Math.PI) / 180;
    updateCityEntityTransform(selectedItem.category, selectedItem.id, {
      rotationY: nextRad,
    });
  };

  const copyTextToClipboard = async (text: string, label: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      gameAudio.playConfirmSelect();
      setCopiedBanner(`✅ ${label} copiado al portapapeles`);
      window.setTimeout(() => setCopiedBanner(null), 2600);
    } catch (_) {
      gameAudio.playErrorBuzz();
    }
  };

  const downloadExportFile = (text: string) => {
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cityLayoutData_export.ts';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      gameAudio.playConfirmSelect();
    } catch (_) {}
  };

  const exportText =
    exportModalTab === 'TS'
      ? generateCityLayoutExportTs(layout)
      : exportModalTab === 'JSON'
      ? generateCityLayoutDiffJson(overrides)
      : '';

  return (
    <>
      {/* Píldora superior de ayuda rápida mientras el editor está activo */}
      <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none hidden md:flex">
        <div className="px-3.5 py-1 rounded-full bg-slate-950/90 border border-amber-400/60 text-[10.5px] font-mono text-amber-200 shadow-lg flex items-center gap-2">
          <span>🛠️ MODO EDITOR DE CIUDAD</span>
          <span className="text-slate-400">•</span>
            <span>
            {selectedItem
              ? moveOnFloorClick
                ? `Haz clic en el suelo para mover: ${selectedItem.label}`
                : `Seleccionado: ${selectedItem.label}`
              : 'Haz clic en un NPC, Árbol, Casa, Edificio o Transición (o elígelo en la lista)'}
          </span>
        </div>
      </div>

      {/* Botón compacto si el panel está minimizado */}
      {isCollapsed ? (
        <div className="fixed top-16 right-2.5 z-40 pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsCollapsed(false);
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-950/95 border border-amber-400/75 text-amber-300 font-serif font-black text-xs shadow-xl cursor-pointer flex items-center gap-1.5"
          >
            <span>🛠️ Editor ({modCount})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onClose();
            }}
            className="px-2.5 py-1.5 rounded-xl bg-rose-950/95 border border-rose-500/70 text-rose-200 font-mono font-bold text-xs shadow-xl cursor-pointer"
          >
            ✕
          </button>
        </div>
      ) : (
        <aside className="fixed top-16 right-2.5 bottom-2.5 w-[278px] sm:w-[310px] z-40 pointer-events-auto flex flex-col rounded-2xl bg-[#040b1a]/95 border border-amber-400/55 shadow-[0_0_32px_rgba(2,6,23,0.92)] overflow-hidden text-white">
          {/* Cabecera del Editor */}
          <div className="px-3 py-2 bg-slate-900/95 border-b border-amber-400/30 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm">🛠️</span>
              <div className="flex flex-col leading-tight min-w-0">
                <span className="text-xs font-serif font-black text-amber-300 truncate">
                  Editor de Mapa
                </span>
                <span className="text-[9.5px] font-mono text-cyan-300">
                  {modCount === 0 ? 'Sin cambios sin fijar' : `${modCount} cambio(s) activos`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsCollapsed(true);
                }}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-mono border border-slate-600 cursor-pointer"
                title="Minimizar panel"
              >
                —
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  onClose();
                }}
                className="px-2 py-1 rounded-lg bg-rose-950/90 hover:bg-rose-900 text-rose-200 text-[10px] font-mono font-bold border border-rose-500/60 cursor-pointer"
                title="Cerrar editor"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Opciones rápidas de colocación */}
          <div className="px-2.5 py-2 border-b border-slate-800 bg-slate-950/75 grid grid-cols-3 gap-1 shrink-0 text-[9.5px] font-mono">
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setMoveOnFloorClick((v) => !v);
              }}
              className={`px-1.5 py-1 rounded-lg border transition cursor-pointer truncate ${
                moveOnFloorClick
                  ? 'bg-emerald-950/90 border-emerald-400/75 text-emerald-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
              title="Al hacer clic en el piso mueve el objeto seleccionado"
            >
              {moveOnFloorClick ? '✓ Clic=Mover' : 'Clic=Caminar'}
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setSnapToGrid((v) => !v);
              }}
              className={`px-1.5 py-1 rounded-lg border transition cursor-pointer truncate ${
                snapToGrid
                  ? 'bg-cyan-950/90 border-cyan-400/75 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
              title="Ajustar coordenadas a pasos de 0.5"
            >
              {snapToGrid ? '✓ Grid 0.5' : 'Grid Libre'}
            </button>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setShowAllSections((v) => !v);
              }}
              className={`px-1.5 py-1 rounded-lg border transition cursor-pointer truncate ${
                showAllSections
                  ? 'bg-amber-950/90 border-amber-400/75 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
              title="Mostrar todos los distritos de la ciudad simultáneamente"
            >
              {showAllSections ? '✓ Todo Mapa' : 'Solo Sección'}
            </button>
          </div>

          {/* Inspector del elemento seleccionado */}
          {selectedItem ? (
            <div className="p-2.5 border-b border-amber-400/35 bg-slate-900/85 space-y-2 shrink-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-serif font-black text-amber-300 truncate flex items-center gap-1">
                    <span>{selectedItem.icon}</span>
                    <span className="truncate">{selectedItem.label}</span>
                  </div>
                  <div className="text-[9.5px] font-mono text-slate-300 truncate">
                    {selectedItem.sublabel}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      onFocusPosition([
                        selectedItem.position[0],
                        0,
                        Math.min(64, selectedItem.position[2] + 6),
                      ]);
                    }}
                    className="px-1.5 py-0.5 rounded bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-400/60 text-[9.5px] font-mono text-cyan-200 cursor-pointer"
                    title="Mover cámara/jugador frente al objeto"
                  >
                    👁️ Ir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      resetCityLayoutItem(selectedItem.category, selectedItem.id);
                    }}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[9.5px] font-mono text-slate-200 cursor-pointer"
                    title="Restaurar posición original"
                  >
                    ↺
                  </button>
                </div>
              </div>

              {/* Coordenadas X / Z */}
              <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                <div className="bg-slate-950/90 border border-slate-700 rounded-lg p-1.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-rose-300 font-bold">X</span>
                    <input
                      type="number"
                      step={snapToGrid ? 0.5 : 0.1}
                      value={selectedItem.position[0]}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!Number.isFinite(val)) return;
                        updateCityEntityTransform(selectedItem.category, selectedItem.id, {
                          position: [snapVal(val), selectedItem.position[1], selectedItem.position[2]],
                        });
                      }}
                      className="w-16 text-right bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-white text-[10px]"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-0.5">
                    {[-1, -0.5, 0.5, 1].map((d) => (
                      <button
                        key={`dx_${d}`}
                        type="button"
                        onClick={() => nudgeSelected(d, 0)}
                        className="py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] cursor-pointer"
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-950/90 border border-slate-700 rounded-lg p-1.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sky-300 font-bold">Z</span>
                    <input
                      type="number"
                      step={snapToGrid ? 0.5 : 0.1}
                      value={selectedItem.position[2]}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!Number.isFinite(val)) return;
                        updateCityEntityTransform(selectedItem.category, selectedItem.id, {
                          position: [selectedItem.position[0], selectedItem.position[1], snapVal(val)],
                        });
                      }}
                      className="w-16 text-right bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-white text-[10px]"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-0.5">
                    {[-1, -0.5, 0.5, 1].map((d) => (
                      <button
                        key={`dz_${d}`}
                        type="button"
                        onClick={() => nudgeSelected(0, d)}
                        className="py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] cursor-pointer"
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Rotación y Escala */}
              {(selectedItem.supportsRotation || selectedItem.supportsScale) && (
                <div className="flex items-center gap-1.5 text-[9.5px] font-mono">
                  {selectedItem.supportsRotation && (
                    <div className="flex-1 bg-slate-950/90 border border-slate-700 rounded-lg p-1 flex items-center justify-between gap-1">
                      <span className="text-amber-300 flex items-center gap-1">
                        <RotateCw className="w-3 h-3" />
                        {Math.round((((selectedItem.rotationY || 0) * 180) / Math.PI) % 360)}°
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => rotateSelectedDeg(-90)}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        >
                          -90°
                        </button>
                        <button
                          type="button"
                          onClick={() => rotateSelectedDeg(-45)}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        >
                          -45°
                        </button>
                        <button
                          type="button"
                          onClick={() => rotateSelectedDeg(45)}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        >
                          +45°
                        </button>
                        <button
                          type="button"
                          onClick={() => rotateSelectedDeg(90)}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        >
                          +90°
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedItem.supportsScale && (
                    <div className="flex-1 bg-slate-950/90 border border-slate-700 rounded-lg p-1 flex items-center justify-between gap-1">
                      <span className="text-emerald-300">
                        Esc {(selectedItem.scale ?? 1).toFixed(2)}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            updateCityEntityTransform(selectedItem.category, selectedItem.id, {
                              scale: (selectedItem.scale ?? 1) - 0.08,
                            });
                          }}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            updateCityEntityTransform(selectedItem.category, selectedItem.id, {
                              scale: (selectedItem.scale ?? 1) + 0.08,
                            });
                          }}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Acciones sobre el item */}
              <div className="flex items-center gap-1.5 text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    const curP = getLiveCityPlayerPos() || playerPos;
                    updateCityEntityTransform(selectedItem.category, selectedItem.id, {
                      position: [snapVal(curP[0] + 2), 0, snapVal(curP[2])],
                    });
                  }}
                  className="flex-1 py-1 px-2 rounded-lg bg-blue-950/90 hover:bg-blue-900 border border-blue-400/60 text-blue-200 cursor-pointer"
                >
                  📍 Traer aquí
                </button>
                {selectedItem.canDelete &&
                  (selectedItem.category === 'TREE' || selectedItem.category === 'PLANTER') && (
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        const cat = selectedItem.category as 'TREE' | 'PLANTER';
                        removeCityPropById(cat, selectedItem.id);
                        onSelectEntity(null);
                      }}
                      className="py-1 px-2 rounded-lg bg-rose-950/90 hover:bg-rose-900 border border-rose-500/60 text-rose-200 cursor-pointer"
                    >
                      🗑️ Quitar
                    </button>
                  )}
              </div>
            </div>
          ) : (
            <div className="px-3 py-2 border-b border-slate-800 bg-slate-900/55 text-[10px] font-sans text-slate-300 shrink-0">
              Selecciona un elemento abajo o haz clic sobre un NPC, Árbol, Casa, Edificio o Transición en el mapa.
            </div>
          )}

          {/* Barra de añadir props + filtro */}
          <div className="p-2 border-b border-slate-800 space-y-1.5 shrink-0">
            <div className="grid grid-cols-2 gap-1 text-[10px] font-mono">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  const curP = getLiveCityPlayerPos() || playerPos;
                  const created = addCityTreeAt([snapVal(curP[0] + 2.5), 0, snapVal(curP[2])]);
                  onSelectEntity({ category: 'TREE', id: created.id });
                  setFilterTab('TREE');
                }}
                className="py-1 px-2 rounded-lg bg-emerald-950/85 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-200 cursor-pointer"
              >
                ➕ Nuevo Árbol
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  const curP = getLiveCityPlayerPos() || playerPos;
                  const created = addCityPlanterAt([snapVal(curP[0] - 2.5), 0, snapVal(curP[2])]);
                  onSelectEntity({ category: 'PLANTER', id: created.id });
                  setFilterTab('PROPS');
                }}
                className="py-1 px-2 rounded-lg bg-teal-950/85 hover:bg-teal-900 border border-teal-500/60 text-teal-200 cursor-pointer"
              >
                ➕ Macetero
              </button>
            </div>

            <div className="flex flex-wrap gap-1 text-[9px] font-mono">
              {(
                [
                  { id: 'ALL', label: 'Todo' },
                  { id: 'NPC', label: 'NPC' },
                  { id: 'TREE', label: 'Árbol' },
                  { id: 'HOUSE', label: 'Casas' },
                  { id: 'BUILDING', label: 'Edif' },
                  { id: 'TRANSITION', label: 'Transic.' },
                  { id: 'PROPS', label: 'Props' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setFilterTab(tab.id);
                  }}
                  className={`flex-1 min-w-[44px] py-1 px-1 rounded border cursor-pointer transition ${
                    filterTab === tab.id
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre o ID..."
              className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[10.5px] text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Lista filtrada de entidades */}
          <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-1 [scrollbar-width:thin]">
            {filteredItems.map((item) => {
              const isSelected =
                selectedEntity?.category === item.category && selectedEntity?.id === item.id;
              return (
                <button
                  key={`${item.category}_${item.id}`}
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    onSelectEntity({ category: item.category, id: item.id });
                  }}
                  className={`w-full text-left px-2 py-1.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-amber-500/20 border-amber-400 text-white shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                      : 'bg-slate-900/70 hover:bg-slate-800/85 border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold truncate">{item.label}</div>
                      <div className="text-[9px] font-mono text-slate-400 truncate">
                        {item.sublabel}
                      </div>
                    </div>
                  </div>
                  <span className="text-[9px] font-mono text-cyan-300 shrink-0">
                    ({item.position[0]}, {item.position[2]})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pie del editor: Exportar / Fijar en código */}
          <div className="p-2 bg-slate-900/95 border-t border-amber-400/30 space-y-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                gameAudio.playConfirmSelect();
                setExportModalTab('JSON');
              }}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:brightness-110 text-black font-serif font-black text-[11px] shadow-lg cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>📋 Fijar / Exportar Código ({modCount})</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!confirmResetAll) {
                    gameAudio.playCrispClick();
                    setConfirmResetAll(true);
                    window.setTimeout(() => setConfirmResetAll(false), 3000);
                    return;
                  }
                  gameAudio.playConfirmSelect();
                  resetAllCityLayoutOverrides();
                  setConfirmResetAll(false);
                  onSelectEntity(null);
                }}
                disabled={modCount === 0}
                className={`flex-1 py-1 px-2 rounded-lg border text-[10px] font-mono transition cursor-pointer ${
                  modCount === 0
                    ? 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
                    : confirmResetAll
                    ? 'bg-rose-700 border-rose-400 text-white font-bold'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                }`}
              >
                {confirmResetAll ? '¿Confirmar Reset?' : '↺ Restaurar todo'}
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Modal de Exportación para fijar en el código */}
      {exportModalTab && (
        <div
          className="fixed inset-0 z-[170] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setExportModalTab(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[88dvh] bg-[#040b1a] border border-amber-400/60 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-900/95 border-b border-amber-400/30 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif font-black text-sm sm:text-base text-amber-300">
                  📋 Fijar Posiciones en el Código
                </h3>
                <p className="text-[11px] text-slate-300">
                  Copia el resumen JSON (ideal para pegarlo aquí en el chat y fijarlo) o el bloque TypeScript de <span className="font-mono text-cyan-300">cityLayoutData.ts</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalTab(null)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono cursor-pointer"
              >
                CERRAR
              </button>
            </div>

            <div className="px-4 py-2 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setExportModalTab('JSON');
                  }}
                  className={`px-3 py-1 rounded-lg border cursor-pointer ${
                    exportModalTab === 'JSON'
                      ? 'bg-amber-500 text-black border-amber-300 font-bold'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  Resumen Cambios (JSON)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setExportModalTab('TS');
                  }}
                  className={`px-3 py-1 rounded-lg border cursor-pointer ${
                    exportModalTab === 'TS'
                      ? 'bg-cyan-500 text-black border-cyan-300 font-bold'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  Código Completo (TS)
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-mono">
                <button
                  type="button"
                  onClick={() =>
                    copyTextToClipboard(
                      exportText,
                      exportModalTab === 'JSON' ? 'JSON de cambios' : 'Código TypeScript'
                    )
                  }
                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  📋 Copiar
                </button>
                {exportModalTab === 'TS' && (
                  <button
                    type="button"
                    onClick={() => downloadExportFile(exportText)}
                    className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                  >
                    📥 Descargar .ts
                  </button>
                )}
              </div>
            </div>

            {copiedBanner && (
              <div className="px-4 py-1.5 bg-emerald-950/90 border-b border-emerald-500/40 text-emerald-300 text-xs font-mono">
                {copiedBanner}
              </div>
            )}

            <div className="flex-1 min-h-0 p-3 overflow-auto bg-slate-950">
              <pre className="text-[11px] leading-relaxed font-mono text-cyan-200 whitespace-pre-wrap break-all select-text">
                {exportText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CityLayoutEditorOverlay;
