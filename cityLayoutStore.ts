import { useEffect, useMemo, useState } from 'react';
import {
  CityBuildingLayoutDef,
  CityLandmarkTransform,
  CityLanternLayoutDef,
  CityOakTreeLayoutDef,
  CityPlanterLayoutDef,
  CityStallLayoutDef,
  CityTransitionLayoutDef,
  DEFAULT_ALLEY_RIVAL_COORDS,
  DEFAULT_CITY_BUILDINGS,
  DEFAULT_CITY_HOUSES,
  DEFAULT_CITY_LANDMARKS,
  DEFAULT_CITY_OAK_TREES,
  DEFAULT_CITY_PLANTERS,
  DEFAULT_CITY_TRANSITIONS,
  DEFAULT_LANTERN_POSITIONS,
  DEFAULT_MARKET_STALLS,
  DEFAULT_STATIC_NPC_POSITIONS,
  computeBuildingDoorPos,
  computeBuildingSafeExitPos,
  computeHouseDoorWorldPos,
} from './cityLayoutData';
import { ResidentialHouseData } from './MedievalHouse';
import {
  CitySectionTransitionPoint,
  buildCityTransitionPointsFromSpecs,
} from './citySections';

export type CityEditorCategory =
  | 'BUILDING'
  | 'LANDMARK'
  | 'HOUSE'
  | 'NPC'
  | 'TREE'
  | 'PLANTER'
  | 'STALL'
  | 'LANTERN'
  | 'TRANSITION';

export interface CityLayoutOverrides {
  buildings: Record<string, { position?: [number, number, number]; rotationY?: number }>;
  landmarks: {
    church?: Partial<CityLandmarkTransform>;
    fountain?: Partial<CityLandmarkTransform>;
  };
  houses: Record<string, { pos?: [number, number, number]; rot?: number }>;
  npcs: Record<string, [number, number, number]>;
  trees: Record<string, { position?: [number, number, number]; scale?: number; canopyColor?: string }>;
  addedTrees: CityOakTreeLayoutDef[];
  deletedTreeIds: string[];
  planters: Record<string, { position?: [number, number, number]; scale?: number; flowerColor?: string }>;
  addedPlanters: CityPlanterLayoutDef[];
  deletedPlanterIds: string[];
  stalls: Record<string, { position?: [number, number, number]; rotationY?: number }>;
  lanterns: Record<string, [number, number, number]>;
  transitions: Record<string, { x?: number; z?: number }>;
}

const CITY_LAYOUT_STORAGE_KEY = 'torneo_city_layout_overrides_v2';

function createEmptyOverrides(): CityLayoutOverrides {
  return {
    buildings: {},
    landmarks: {},
    houses: {},
    npcs: {},
    trees: {},
    addedTrees: [],
    deletedTreeIds: [],
    planters: {},
    addedPlanters: [],
    deletedPlanterIds: [],
    stalls: {},
    lanterns: {},
    transitions: {},
  };
}

function sanitizeOverrides(raw: unknown): CityLayoutOverrides {
  const empty = createEmptyOverrides();
  if (!raw || typeof raw !== 'object') return empty;
  const r = raw as Partial<CityLayoutOverrides>;
  return {
    buildings: r.buildings && typeof r.buildings === 'object' ? r.buildings : {},
    landmarks: r.landmarks && typeof r.landmarks === 'object' ? r.landmarks : {},
    houses: r.houses && typeof r.houses === 'object' ? r.houses : {},
    npcs: r.npcs && typeof r.npcs === 'object' ? r.npcs : {},
    trees: r.trees && typeof r.trees === 'object' ? r.trees : {},
    addedTrees: Array.isArray(r.addedTrees) ? r.addedTrees : [],
    deletedTreeIds: Array.isArray(r.deletedTreeIds) ? r.deletedTreeIds : [],
    planters: r.planters && typeof r.planters === 'object' ? r.planters : {},
    addedPlanters: Array.isArray(r.addedPlanters) ? r.addedPlanters : [],
    deletedPlanterIds: Array.isArray(r.deletedPlanterIds) ? r.deletedPlanterIds : [],
    stalls: r.stalls && typeof r.stalls === 'object' ? r.stalls : {},
    lanterns: r.lanterns && typeof r.lanterns === 'object' ? r.lanterns : {},
    transitions: r.transitions && typeof r.transitions === 'object' ? r.transitions : {},
  };
}

function readInitialOverrides(): CityLayoutOverrides {
  if (typeof window === 'undefined') return createEmptyOverrides();
  try {
    const saved = window.localStorage.getItem(CITY_LAYOUT_STORAGE_KEY);
    if (!saved) return createEmptyOverrides();
    return sanitizeOverrides(JSON.parse(saved));
  } catch {
    return createEmptyOverrides();
  }
}

let currentOverrides: CityLayoutOverrides = readInitialOverrides();
const layoutListeners = new Set<(ov: CityLayoutOverrides) => void>();
let liveCityPlayerPos: [number, number, number] = [0, 0, 12];

export function setLiveCityPlayerPos(x: number, y: number, z: number): void {
  liveCityPlayerPos = [x, y, z];
}

export function getLiveCityPlayerPos(): [number, number, number] {
  return liveCityPlayerPos;
}

function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundVec3(v: [number, number, number]): [number, number, number] {
  return [roundCoord(v[0]), roundCoord(v[1]), roundCoord(v[2])];
}

function persistAndNotify(next: CityLayoutOverrides): void {
  currentOverrides = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CITY_LAYOUT_STORAGE_KEY, JSON.stringify(next));
    }
  } catch (_) {}
  layoutListeners.forEach((cb) => {
    try {
      cb(next);
    } catch (_) {}
  });
}

export function getCityLayoutOverrides(): CityLayoutOverrides {
  return currentOverrides;
}

export function useCityLayoutOverrides(): CityLayoutOverrides {
  const [ov, setOv] = useState<CityLayoutOverrides>(() => currentOverrides);
  useEffect(() => {
    setOv(currentOverrides);
    const listener = (next: CityLayoutOverrides) => setOv(next);
    layoutListeners.add(listener);
    return () => {
      layoutListeners.delete(listener);
    };
  }, []);
  return ov;
}

export interface ResolvedCityBuilding extends CityBuildingLayoutDef {
  doorPos: [number, number, number];
  safeExitPos: [number, number, number];
}

export interface ResolvedCityLayout {
  buildings: ResolvedCityBuilding[];
  church: CityLandmarkTransform;
  fountain: CityLandmarkTransform;
  houses: ResidentialHouseData[];
  staticNpcPositions: Record<string, [number, number, number]>;
  alleyRivalCoords: [number, number, number][];
  trees: CityOakTreeLayoutDef[];
  planters: CityPlanterLayoutDef[];
  stalls: CityStallLayoutDef[];
  lanterns: CityLanternLayoutDef[];
  transitions: CityTransitionLayoutDef[];
  transitionPoints: CitySectionTransitionPoint[];
}

export function resolveCityLayout(overrides: CityLayoutOverrides = currentOverrides): ResolvedCityLayout {
  const buildings: ResolvedCityBuilding[] = DEFAULT_CITY_BUILDINGS.map((b) => {
    const ov = overrides.buildings[b.id];
    const position = ov?.position ? roundVec3(ov.position) : b.position;
    const rotationY = typeof ov?.rotationY === 'number' ? ov.rotationY : b.rotationY;
    const merged = { ...b, position, rotationY };
    return {
      ...merged,
      doorPos: computeBuildingDoorPos(merged),
      safeExitPos: computeBuildingSafeExitPos(merged),
    };
  });

  const church: CityLandmarkTransform = {
    position: overrides.landmarks.church?.position
      ? roundVec3(overrides.landmarks.church.position)
      : DEFAULT_CITY_LANDMARKS.church.position,
    rotationY:
      typeof overrides.landmarks.church?.rotationY === 'number'
        ? overrides.landmarks.church.rotationY
        : DEFAULT_CITY_LANDMARKS.church.rotationY,
  };

  const fountain: CityLandmarkTransform = {
    position: overrides.landmarks.fountain?.position
      ? roundVec3(overrides.landmarks.fountain.position)
      : DEFAULT_CITY_LANDMARKS.fountain.position,
    rotationY:
      typeof overrides.landmarks.fountain?.rotationY === 'number'
        ? overrides.landmarks.fountain.rotationY
        : DEFAULT_CITY_LANDMARKS.fountain.rotationY,
    scale:
      typeof overrides.landmarks.fountain?.scale === 'number'
        ? overrides.landmarks.fountain.scale
        : DEFAULT_CITY_LANDMARKS.fountain.scale,
  };

  const houses: ResidentialHouseData[] = DEFAULT_CITY_HOUSES.map((h) => {
    const ov = overrides.houses[h.id];
    const pos = ov?.pos ? roundVec3(ov.pos) : h.pos;
    const rot = typeof ov?.rot === 'number' ? ov.rot : h.rot;
    return {
      ...h,
      pos,
      rot,
      doorWorldPos: computeHouseDoorWorldPos(pos, rot),
    };
  });

  const staticNpcPositions: Record<string, [number, number, number]> = {};
  Object.entries(DEFAULT_STATIC_NPC_POSITIONS).forEach(([npcId, defPos]) => {
    staticNpcPositions[npcId] = overrides.npcs[npcId] ? roundVec3(overrides.npcs[npcId]) : defPos;
  });

  const alleyRivalCoords: [number, number, number][] = DEFAULT_ALLEY_RIVAL_COORDS.map(
    (defPos, idx) => {
      const ovPos = overrides.npcs[`alley_${idx}`];
      return ovPos ? roundVec3(ovPos) : defPos;
    }
  );

  const deletedTreeSet = new Set(overrides.deletedTreeIds);
  const trees: CityOakTreeLayoutDef[] = [
    ...DEFAULT_CITY_OAK_TREES.filter((t) => !deletedTreeSet.has(t.id)),
    ...overrides.addedTrees.filter((t) => !deletedTreeSet.has(t.id)),
  ].map((t) => {
    const ov = overrides.trees[t.id];
    if (!ov) return t;
    return {
      ...t,
      position: ov.position ? roundVec3(ov.position) : t.position,
      scale: typeof ov.scale === 'number' ? Math.max(0.3, Math.min(2.5, ov.scale)) : t.scale,
      canopyColor: ov.canopyColor || t.canopyColor,
    };
  });

  const deletedPlanterSet = new Set(overrides.deletedPlanterIds);
  const planters: CityPlanterLayoutDef[] = [
    ...DEFAULT_CITY_PLANTERS.filter((p) => !deletedPlanterSet.has(p.id)),
    ...overrides.addedPlanters.filter((p) => !deletedPlanterSet.has(p.id)),
  ].map((p) => {
    const ov = overrides.planters[p.id];
    if (!ov) return p;
    return {
      ...p,
      position: ov.position ? roundVec3(ov.position) : p.position,
      scale: typeof ov.scale === 'number' ? Math.max(0.3, Math.min(2.5, ov.scale)) : p.scale,
      flowerColor: ov.flowerColor || p.flowerColor,
    };
  });

  const stalls: CityStallLayoutDef[] = DEFAULT_MARKET_STALLS.map((s) => {
    const ov = overrides.stalls[s.id];
    if (!ov) return s;
    return {
      ...s,
      position: ov.position ? roundVec3(ov.position) : s.position,
      rotationY: typeof ov.rotationY === 'number' ? ov.rotationY : s.rotationY,
    };
  });

  const lanterns: CityLanternLayoutDef[] = DEFAULT_LANTERN_POSITIONS.map((l) => {
    const ov = overrides.lanterns[l.id];
    return ov ? { ...l, position: roundVec3(ov) } : l;
  });

  const transitions: CityTransitionLayoutDef[] = DEFAULT_CITY_TRANSITIONS.map((t) => {
    const ov = overrides.transitions[t.id];
    if (!ov) return t;
    return {
      ...t,
      x: typeof ov.x === 'number' ? roundCoord(ov.x) : t.x,
      z: typeof ov.z === 'number' ? roundCoord(ov.z) : t.z,
    };
  });

  const transitionPoints = buildCityTransitionPointsFromSpecs(transitions);

  return {
    buildings,
    church,
    fountain,
    houses,
    staticNpcPositions,
    alleyRivalCoords,
    trees,
    planters,
    stalls,
    lanterns,
    transitions,
    transitionPoints,
  };
}

export function useResolvedCityLayout(): ResolvedCityLayout {
  const overrides = useCityLayoutOverrides();
  return useMemo(() => resolveCityLayout(overrides), [overrides]);
}

export function getResolvedBuildingSafeExitPos(
  buildingType: 'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN'
): [number, number, number] {
  const resolved = resolveCityLayout();
  const match = resolved.buildings.find((b) => b.type === buildingType);
  if (match) return match.safeExitPos;
  if (buildingType === 'ARENA') return [0, 0, -32];
  if (buildingType === 'SHOP') return [-20.4, 0, 18];
  if (buildingType === 'FORGE') return [20.6, 0, -18];
  return [20.4, 0, 18];
}

export function getAlleyRivalEditorKey(index: number): string {
  return `alley_${index}`;
}

export function updateCityEntityTransform(
  category: CityEditorCategory,
  id: string,
  patch: {
    position?: [number, number, number];
    rotationY?: number;
    scale?: number;
  }
): void {
  const next = sanitizeOverrides({
    ...currentOverrides,
    buildings: { ...currentOverrides.buildings },
    landmarks: { ...currentOverrides.landmarks },
    houses: { ...currentOverrides.houses },
    npcs: { ...currentOverrides.npcs },
    trees: { ...currentOverrides.trees },
    addedTrees: [...currentOverrides.addedTrees],
    deletedTreeIds: [...currentOverrides.deletedTreeIds],
    planters: { ...currentOverrides.planters },
    addedPlanters: [...currentOverrides.addedPlanters],
    deletedPlanterIds: [...currentOverrides.deletedPlanterIds],
    stalls: { ...currentOverrides.stalls },
    lanterns: { ...currentOverrides.lanterns },
    transitions: { ...currentOverrides.transitions },
  });

  if (category === 'BUILDING') {
    const prev = next.buildings[id] || {};
    next.buildings[id] = {
      ...prev,
      ...(patch.position ? { position: roundVec3(patch.position) } : {}),
      ...(typeof patch.rotationY === 'number' ? { rotationY: patch.rotationY } : {}),
    };
  } else if (category === 'LANDMARK' && (id === 'church' || id === 'fountain')) {
    const prev = next.landmarks[id] || {};
    next.landmarks[id] = {
      ...prev,
      ...(patch.position ? { position: roundVec3(patch.position) } : {}),
      ...(typeof patch.rotationY === 'number' ? { rotationY: patch.rotationY } : {}),
      ...(typeof patch.scale === 'number' ? { scale: Math.max(0.3, Math.min(2.5, roundCoord(patch.scale))) } : {}),
    };
  } else if (category === 'HOUSE') {
    const prev = next.houses[id] || {};
    next.houses[id] = {
      ...prev,
      ...(patch.position ? { pos: roundVec3(patch.position) } : {}),
      ...(typeof patch.rotationY === 'number' ? { rot: patch.rotationY } : {}),
    };
  } else if (category === 'NPC') {
    if (patch.position) {
      next.npcs[id] = roundVec3(patch.position);
    }
  } else if (category === 'TREE') {
    const addedIdx = next.addedTrees.findIndex((t) => t.id === id);
    if (addedIdx !== -1) {
      const prevTree = next.addedTrees[addedIdx];
      next.addedTrees[addedIdx] = {
        ...prevTree,
        ...(patch.position ? { position: roundVec3(patch.position) } : {}),
        ...(typeof patch.scale === 'number'
          ? { scale: Math.max(0.3, Math.min(2.5, roundCoord(patch.scale))) }
          : {}),
      };
    } else {
      const prev = next.trees[id] || {};
      next.trees[id] = {
        ...prev,
        ...(patch.position ? { position: roundVec3(patch.position) } : {}),
        ...(typeof patch.scale === 'number'
          ? { scale: Math.max(0.3, Math.min(2.5, roundCoord(patch.scale))) }
          : {}),
      };
    }
  } else if (category === 'PLANTER') {
    const addedIdx = next.addedPlanters.findIndex((p) => p.id === id);
    if (addedIdx !== -1) {
      const prevPlanter = next.addedPlanters[addedIdx];
      next.addedPlanters[addedIdx] = {
        ...prevPlanter,
        ...(patch.position ? { position: roundVec3(patch.position) } : {}),
        ...(typeof patch.scale === 'number'
          ? { scale: Math.max(0.3, Math.min(2.5, roundCoord(patch.scale))) }
          : {}),
      };
    } else {
      const prev = next.planters[id] || {};
      next.planters[id] = {
        ...prev,
        ...(patch.position ? { position: roundVec3(patch.position) } : {}),
        ...(typeof patch.scale === 'number'
          ? { scale: Math.max(0.3, Math.min(2.5, roundCoord(patch.scale))) }
          : {}),
      };
    }
  } else if (category === 'STALL') {
    const prev = next.stalls[id] || {};
    next.stalls[id] = {
      ...prev,
      ...(patch.position ? { position: roundVec3(patch.position) } : {}),
      ...(typeof patch.rotationY === 'number' ? { rotationY: patch.rotationY } : {}),
    };
  } else if (category === 'LANTERN') {
    if (patch.position) {
      next.lanterns[id] = roundVec3(patch.position);
    }
  } else if (category === 'TRANSITION') {
    if (patch.position) {
      next.transitions[id] = {
        x: roundCoord(patch.position[0]),
        z: roundCoord(patch.position[2]),
      };
    }
  }

  persistAndNotify(next);
}

export function addCityTreeAt(position: [number, number, number]): CityOakTreeLayoutDef {
  const palette = ['#2e5c1e', '#366b23', '#28521a', '#326322', '#386e26'];
  const idx = currentOverrides.addedTrees.length;
  const newTree: CityOakTreeLayoutDef = {
    id: `tree_custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    label: `Roble Extra ${DEFAULT_CITY_OAK_TREES.length + idx + 1}`,
    position: roundVec3([position[0], 0, position[2]]),
    scale: 0.94,
    canopyColor: palette[idx % palette.length],
  };
  persistAndNotify({
    ...currentOverrides,
    addedTrees: [...currentOverrides.addedTrees, newTree],
  });
  return newTree;
}

export function addCityPlanterAt(position: [number, number, number]): CityPlanterLayoutDef {
  const palette = ['#f59e0b', '#ef4444', '#38bdf8', '#a855f7', '#eab308', '#ec4899'];
  const idx = currentOverrides.addedPlanters.length;
  const newPlanter: CityPlanterLayoutDef = {
    id: `planter_custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    label: `Macetero Extra ${DEFAULT_CITY_PLANTERS.length + idx + 1}`,
    position: roundVec3([position[0], 0, position[2]]),
    scale: 0.9,
    flowerColor: palette[idx % palette.length],
  };
  persistAndNotify({
    ...currentOverrides,
    addedPlanters: [...currentOverrides.addedPlanters, newPlanter],
  });
  return newPlanter;
}

export function removeCityPropById(category: 'TREE' | 'PLANTER', id: string): void {
  if (category === 'TREE') {
    const isAdded = currentOverrides.addedTrees.some((t) => t.id === id);
    const nextTrees = { ...currentOverrides.trees };
    delete nextTrees[id];
    persistAndNotify({
      ...currentOverrides,
      trees: nextTrees,
      addedTrees: currentOverrides.addedTrees.filter((t) => t.id !== id),
      deletedTreeIds: isAdded
        ? currentOverrides.deletedTreeIds
        : Array.from(new Set([...currentOverrides.deletedTreeIds, id])),
    });
  } else {
    const isAdded = currentOverrides.addedPlanters.some((p) => p.id === id);
    const nextPlanters = { ...currentOverrides.planters };
    delete nextPlanters[id];
    persistAndNotify({
      ...currentOverrides,
      planters: nextPlanters,
      addedPlanters: currentOverrides.addedPlanters.filter((p) => p.id !== id),
      deletedPlanterIds: isAdded
        ? currentOverrides.deletedPlanterIds
        : Array.from(new Set([...currentOverrides.deletedPlanterIds, id])),
    });
  }
}

export function resetCityLayoutItem(category: CityEditorCategory, id: string): void {
  const next = sanitizeOverrides({
    ...currentOverrides,
    buildings: { ...currentOverrides.buildings },
    landmarks: { ...currentOverrides.landmarks },
    houses: { ...currentOverrides.houses },
    npcs: { ...currentOverrides.npcs },
    trees: { ...currentOverrides.trees },
    planters: { ...currentOverrides.planters },
    stalls: { ...currentOverrides.stalls },
    lanterns: { ...currentOverrides.lanterns },
    transitions: { ...currentOverrides.transitions },
  });

  if (category === 'BUILDING') delete next.buildings[id];
  else if (category === 'LANDMARK' && (id === 'church' || id === 'fountain')) {
    delete next.landmarks[id];
  } else if (category === 'HOUSE') delete next.houses[id];
  else if (category === 'NPC') delete next.npcs[id];
  else if (category === 'TREE') delete next.trees[id];
  else if (category === 'PLANTER') delete next.planters[id];
  else if (category === 'STALL') delete next.stalls[id];
  else if (category === 'LANTERN') delete next.lanterns[id];
  else if (category === 'TRANSITION') delete next.transitions[id];

  persistAndNotify(next);
}

export function resetAllCityLayoutOverrides(): void {
  persistAndNotify(createEmptyOverrides());
}

export function countCityLayoutModifications(ov: CityLayoutOverrides = currentOverrides): number {
  return (
    Object.keys(ov.buildings).length +
    Object.keys(ov.landmarks).length +
    Object.keys(ov.houses).length +
    Object.keys(ov.npcs).length +
    Object.keys(ov.trees).length +
    ov.addedTrees.length +
    ov.deletedTreeIds.length +
    Object.keys(ov.planters).length +
    ov.addedPlanters.length +
    ov.deletedPlanterIds.length +
    Object.keys(ov.stalls).length +
    Object.keys(ov.lanterns).length +
    Object.keys(ov.transitions).length
  );
}

function fmtVec3(v: [number, number, number]): string {
  return `[${roundCoord(v[0])}, ${roundCoord(v[1])}, ${roundCoord(v[2])}]`;
}

function fmtRot(rad: number): string {
  const eps = 0.002;
  if (Math.abs(rad) < eps) return '0';
  if (Math.abs(rad - Math.PI / 2) < eps) return 'Math.PI / 2';
  if (Math.abs(rad + Math.PI / 2) < eps) return '-Math.PI / 2';
  if (Math.abs(Math.abs(rad) - Math.PI) < eps) return 'Math.PI';
  return String(Math.round(rad * 10000) / 10000);
}

/**
 * Genera el bloque TypeScript completo listo para pegar o reemplazar en `cityLayoutData.ts`
 * y dejar las posiciones fijadas permanentemente en el código.
 */
export function generateCityLayoutExportTs(
  resolved: ResolvedCityLayout = resolveCityLayout()
): string {
  const buildingsCode = resolved.buildings
    .map(
      (b) => `  {
    id: '${b.id}',
    name: '${b.name}',
    type: '${b.type}',
    position: ${fmtVec3(b.position)},
    rotationY: ${fmtRot(b.rotationY)},
    size: ${fmtVec3(b.size)},
    color: '${b.color}',
    localDoorOffset: ${fmtVec3(b.localDoorOffset)},
    localExitOffset: ${fmtVec3(b.localExitOffset)},
    label: '${b.label}',
    icon: '${b.icon}',
  }`
    )
    .join(',\n');

  const housesCode = resolved.houses
    .map(
      (h) => `  {
    id: '${h.id}',
    pos: ${fmtVec3(h.pos)},
    rot: ${fmtRot(h.rot)},
    doorWorldPos: ${fmtVec3(h.doorWorldPos)},
  }`
    )
    .join(',\n');

  const staticNpcsCode = Object.entries(resolved.staticNpcPositions)
    .map(([id, pos]) => `  ${id}: ${fmtVec3(pos)},`)
    .join('\n');

  const alleyCode = resolved.alleyRivalCoords.map((pos) => `  ${fmtVec3(pos)},`).join('\n');

  const treesCode = resolved.trees
    .map(
      (t, idx) =>
        `  { id: 'tree_${idx}', label: ${JSON.stringify(t.label)}, position: ${fmtVec3(t.position)}, scale: ${roundCoord(t.scale)}, canopyColor: '${t.canopyColor}' },`
    )
    .join('\n');

  const plantersCode = resolved.planters
    .map(
      (p, idx) =>
        `  { id: 'planter_${idx}', label: ${JSON.stringify(p.label)}, position: ${fmtVec3(p.position)}, scale: ${roundCoord(p.scale)}, flowerColor: '${p.flowerColor}' },`
    )
    .join('\n');

  const stallsCode = resolved.stalls
    .map(
      (s) =>
        `  { id: '${s.id}', label: ${JSON.stringify(s.label)}, position: ${fmtVec3(s.position)}, rotationY: ${fmtRot(s.rotationY)} },`
    )
    .join('\n');

  const lanternsCode = resolved.lanterns
    .map((l) => `  { id: '${l.id}', label: ${JSON.stringify(l.label)}, position: ${fmtVec3(l.position)} },`)
    .join('\n');

  const transitionsCode = resolved.transitions
    .map(
      (t) =>
        `  { id: '${t.id}', label: ${JSON.stringify(t.label)}, sectionA: '${t.sectionA}', sectionB: '${t.sectionB}', x: ${roundCoord(t.x)}, z: ${roundCoord(t.z)}, normalX: ${t.normalX}, normalZ: ${t.normalZ} },`
    )
    .join('\n');

  return `// ============================================================================
// POSICIONES FIJADAS DESDE EL EDITOR DE CIUDAD -> Aplicar en cityLayoutData.ts
// ============================================================================

export const DEFAULT_CITY_BUILDINGS = [
${buildingsCode}
];

export const DEFAULT_CITY_LANDMARKS = {
  church: { position: ${fmtVec3(resolved.church.position)}, rotationY: ${fmtRot(resolved.church.rotationY)} },
  fountain: { position: ${fmtVec3(resolved.fountain.position)}, rotationY: ${fmtRot(resolved.fountain.rotationY)}, scale: ${roundCoord(resolved.fountain.scale ?? 0.85)} },
};

// Casas (pos, rot, doorWorldPos)
export const HOUSE_TRANSFORMS = [
${housesCode}
];

export const DEFAULT_STATIC_NPC_POSITIONS: Record<string, [number, number, number]> = {
${staticNpcsCode}
};

export const DEFAULT_ALLEY_RIVAL_COORDS: [number, number, number][] = [
${alleyCode}
];

export const DEFAULT_CITY_OAK_TREES = [
${treesCode}
];

export const DEFAULT_CITY_PLANTERS = [
${plantersCode}
];

export const DEFAULT_MARKET_STALLS = [
${stallsCode}
];

export const DEFAULT_LANTERN_POSITIONS = [
${lanternsCode}
];

export const DEFAULT_CITY_TRANSITIONS = [
${transitionsCode}
];`;
}

export function generateCityLayoutDiffJson(ov: CityLayoutOverrides = currentOverrides): string {
  const diff: Record<string, unknown> = {};
  if (Object.keys(ov.buildings).length > 0) diff.buildings = ov.buildings;
  if (Object.keys(ov.landmarks).length > 0) diff.landmarks = ov.landmarks;
  if (Object.keys(ov.houses).length > 0) diff.houses = ov.houses;
  if (Object.keys(ov.npcs).length > 0) diff.npcs = ov.npcs;
  if (Object.keys(ov.trees).length > 0) diff.trees = ov.trees;
  if (ov.addedTrees.length > 0) diff.addedTrees = ov.addedTrees;
  if (ov.deletedTreeIds.length > 0) diff.deletedTreeIds = ov.deletedTreeIds;
  if (Object.keys(ov.planters).length > 0) diff.planters = ov.planters;
  if (ov.addedPlanters.length > 0) diff.addedPlanters = ov.addedPlanters;
  if (ov.deletedPlanterIds.length > 0) diff.deletedPlanterIds = ov.deletedPlanterIds;
  if (Object.keys(ov.stalls).length > 0) diff.stalls = ov.stalls;
  if (Object.keys(ov.lanterns).length > 0) diff.lanterns = ov.lanterns;
  if (Object.keys(ov.transitions).length > 0) diff.transitions = ov.transitions;
  return JSON.stringify(diff, null, 2);
}
