export type CitySectionId =
  | 'SOUTH'
  | 'CENTER'
  | 'NORTH'
  | 'WEST_SOUTH'
  | 'WEST_NORTH'
  | 'EAST_SOUTH'
  | 'EAST_NORTH';

export interface SectionBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CitySectionDef {
  id: CitySectionId;
  name: string;
  subtitle: string;
  accentColor: string;
  bounds: SectionBounds;
  floorBounds: SectionBounds;
}

export const CITY_HALF_EXTENT = 68;
export const CITY_PLAYER_LIMIT = 65.5;

export const CITY_SECTIONS: Record<CitySectionId, CitySectionDef> = {
  SOUTH: {
    id: 'SOUTH',
    name: 'Bulevar Sur y Santuario',
    subtitle: 'Capilla Astral y Primeros Retadores',
    accentColor: '#fbbf24',
    bounds: { minX: -17, maxX: 17, minZ: 15, maxZ: 66 },
    floorBounds: { minX: -23, maxX: 23, minZ: 13, maxZ: 69 },
  },
  CENTER: {
    id: 'CENTER',
    name: 'Gran Plaza del Mercado',
    subtitle: 'Fuente Central, Puestos y Bulevar',
    accentColor: '#38bdf8',
    bounds: { minX: -17, maxX: 17, minZ: -20, maxZ: 15 },
    floorBounds: { minX: -23, maxX: 23, minZ: -22, maxZ: 17 },
  },
  NORTH: {
    id: 'NORTH',
    name: 'Distrito Norte — Gran Arena',
    subtitle: 'Coliseo del Torneo y Puerta Norte',
    accentColor: '#f43f5e',
    bounds: { minX: -17, maxX: 17, minZ: -66, maxZ: -20 },
    floorBounds: { minX: -23, maxX: 23, minZ: -69, maxZ: -18 },
  },
  WEST_SOUTH: {
    id: 'WEST_SOUTH',
    name: 'Distrito Suroeste — Bazar',
    subtitle: 'Tienda Arcana de Solomon y Casas Sur',
    accentColor: '#c084fc',
    bounds: { minX: -66, maxX: -17, minZ: 4, maxZ: 66 },
    floorBounds: { minX: -69, maxX: -15, minZ: 2, maxZ: 69 },
  },
  WEST_NORTH: {
    id: 'WEST_NORTH',
    name: 'Distrito Noroeste — Maestros',
    subtitle: 'Residencias de Instructores del Oeste',
    accentColor: '#a855f7',
    bounds: { minX: -66, maxX: -17, minZ: -66, maxZ: 4 },
    floorBounds: { minX: -69, maxX: -15, minZ: -69, maxZ: 6 },
  },
  EAST_SOUTH: {
    id: 'EAST_SOUTH',
    name: 'Distrito Sureste — Taberna',
    subtitle: 'Taberna del Dragón Astral y Casas Sur',
    accentColor: '#f59e0b',
    bounds: { minX: 17, maxX: 66, minZ: 4, maxZ: 66 },
    floorBounds: { minX: 15, maxX: 69, minZ: 2, maxZ: 69 },
  },
  EAST_NORTH: {
    id: 'EAST_NORTH',
    name: 'Distrito Noreste — Gran Forja',
    subtitle: 'Taller de Dados y Casas del Este',
    accentColor: '#0ea5e9',
    bounds: { minX: 17, maxX: 66, minZ: -66, maxZ: 4 },
    floorBounds: { minX: 15, maxX: 69, minZ: -69, maxZ: 6 },
  },
};

export function getCitySectionAtPosition(x: number, z: number): CitySectionDef {
  if (x <= -17) {
    return z >= 4 ? CITY_SECTIONS.WEST_SOUTH : CITY_SECTIONS.WEST_NORTH;
  }
  if (x >= 17) {
    return z >= 4 ? CITY_SECTIONS.EAST_SOUTH : CITY_SECTIONS.EAST_NORTH;
  }
  if (z >= 15) return CITY_SECTIONS.SOUTH;
  if (z <= -20) return CITY_SECTIONS.NORTH;
  return CITY_SECTIONS.CENTER;
}

export function isPointInSection(x: number, z: number, sectionId: CitySectionId): boolean {
  const b = CITY_SECTIONS[sectionId].bounds;
  return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
}

export interface SectionTransitionResult {
  nextSection: CitySectionId;
  entryX: number;
  entryZ: number;
}

export interface CitySectionTransitionPoint {
  id: string;
  specId: string;
  fromSection: CitySectionId;
  toSection: CitySectionId;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  entryX: number;
  entryZ: number;
}

export const CITY_PORTAL_TRIGGER_RADIUS = 1.75;

export interface BidirectionalTransitionSpec {
  id: string;
  sectionA: CitySectionId;
  sectionB: CitySectionId;
  x: number;
  z: number;
  /** Vector unitario apuntando desde sectionA hacia sectionB */
  normalX: number;
  normalZ: number;
}

const CITY_TRANSITION_SPECS: BidirectionalTransitionSpec[] = [
  {
    id: 'south_center',
    sectionA: 'SOUTH',
    sectionB: 'CENTER',
    x: 0,
    z: 15,
    normalX: 0,
    normalZ: -1,
  },
  {
    id: 'center_north',
    sectionA: 'CENTER',
    sectionB: 'NORTH',
    x: 0,
    z: -20,
    normalX: 0,
    normalZ: -1,
  },
  {
    id: 'south_westsouth',
    sectionA: 'SOUTH',
    sectionB: 'WEST_SOUTH',
    x: -17,
    z: 18,
    normalX: -1,
    normalZ: 0,
  },
  {
    id: 'south_eastsouth',
    sectionA: 'SOUTH',
    sectionB: 'EAST_SOUTH',
    x: 17,
    z: 18,
    normalX: 1,
    normalZ: 0,
  },
  {
    id: 'center_westnorth',
    sectionA: 'CENTER',
    sectionB: 'WEST_NORTH',
    x: -17,
    z: 0,
    normalX: -1,
    normalZ: 0,
  },
  {
    id: 'center_eastnorth',
    sectionA: 'CENTER',
    sectionB: 'EAST_NORTH',
    x: 17,
    z: 0,
    normalX: 1,
    normalZ: 0,
  },
  {
    id: 'westsouth_westnorth',
    sectionA: 'WEST_SOUTH',
    sectionB: 'WEST_NORTH',
    x: -34,
    z: 4,
    normalX: 0,
    normalZ: -1,
  },
  {
    id: 'eastsouth_eastnorth',
    sectionA: 'EAST_SOUTH',
    sectionB: 'EAST_NORTH',
    x: 34,
    z: 4,
    normalX: 0,
    normalZ: -1,
  },
  {
    id: 'north_westnorth',
    sectionA: 'NORTH',
    sectionB: 'WEST_NORTH',
    x: -17,
    z: -28,
    normalX: -1,
    normalZ: 0,
  },
  {
    id: 'north_eastnorth',
    sectionA: 'NORTH',
    sectionB: 'EAST_NORTH',
    x: 17,
    z: -28,
    normalX: 1,
    normalZ: 0,
  },
];

const ENTRY_OFFSET = 2.6;

export function clampPositionToCitySection(
  sectionId: CitySectionId,
  x: number,
  z: number
): { x: number; z: number } {
  const b = CITY_SECTIONS[sectionId].bounds;
  const minX = b.minX <= -66 ? -CITY_PLAYER_LIMIT : b.minX + 0.35;
  const maxX = b.maxX >= 66 ? CITY_PLAYER_LIMIT : b.maxX - 0.35;
  const minZ = b.minZ <= -66 ? -CITY_PLAYER_LIMIT : b.minZ + 0.35;
  const maxZ = b.maxZ >= 66 ? CITY_PLAYER_LIMIT : b.maxZ - 0.35;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    z: Math.max(minZ, Math.min(maxZ, z)),
  };
}

function computeSafePortalEntry(
  toSection: CitySectionId,
  portalX: number,
  portalZ: number,
  dirX: number,
  dirZ: number
): { entryX: number; entryZ: number } {
  const clamped = clampPositionToCitySection(
    toSection,
    portalX + dirX * ENTRY_OFFSET,
    portalZ + dirZ * ENTRY_OFFSET
  );
  if (Math.hypot(clamped.x - portalX, clamped.z - portalZ) >= CITY_PORTAL_TRIGGER_RADIUS + 0.55) {
    return { entryX: clamped.x, entryZ: clamped.z };
  }
  const b = CITY_SECTIONS[toSection].bounds;
  const centerX = (b.minX + b.maxX) * 0.5;
  const centerZ = (b.minZ + b.maxZ) * 0.5;
  const dx = centerX - portalX;
  const dz = centerZ - portalZ;
  const len = Math.hypot(dx, dz) || 1;
  const nudged = clampPositionToCitySection(
    toSection,
    portalX + (dx / len) * (CITY_PORTAL_TRIGGER_RADIUS + 0.85),
    portalZ + (dz / len) * (CITY_PORTAL_TRIGGER_RADIUS + 0.85)
  );
  return { entryX: nudged.x, entryZ: nudged.z };
}

export function buildCityTransitionPointsFromSpecs(
  specs: ReadonlyArray<BidirectionalTransitionSpec>
): CitySectionTransitionPoint[] {
  return specs.flatMap((spec) => {
    const abEntry = computeSafePortalEntry(
      spec.sectionB,
      spec.x,
      spec.z,
      spec.normalX,
      spec.normalZ
    );
    const baEntry = computeSafePortalEntry(
      spec.sectionA,
      spec.x,
      spec.z,
      -spec.normalX,
      -spec.normalZ
    );
    return [
      {
        id: `${spec.id}_ab`,
        specId: spec.id,
        fromSection: spec.sectionA,
        toSection: spec.sectionB,
        x: spec.x,
        z: spec.z,
        dirX: spec.normalX,
        dirZ: spec.normalZ,
        entryX: abEntry.entryX,
        entryZ: abEntry.entryZ,
      },
      {
        id: `${spec.id}_ba`,
        specId: spec.id,
        fromSection: spec.sectionB,
        toSection: spec.sectionA,
        x: spec.x,
        z: spec.z,
        dirX: -spec.normalX,
        dirZ: -spec.normalZ,
        entryX: baEntry.entryX,
        entryZ: baEntry.entryZ,
      },
    ];
  });
}

export const CITY_SECTION_TRANSITION_POINTS: CitySectionTransitionPoint[] =
  buildCityTransitionPointsFromSpecs(CITY_TRANSITION_SPECS);

export function getCitySectionTransitions(
  sectionId: CitySectionId,
  customPortals?: ReadonlyArray<CitySectionTransitionPoint>
): CitySectionTransitionPoint[] {
  const source = customPortals || CITY_SECTION_TRANSITION_POINTS;
  return source.filter((p) => p.fromSection === sectionId);
}

/**
 * Detecta únicamente cuando el jugador pisa el punto único de transición entre dos mapas
 * de la ciudad (en lugar de cruzar cualquier parte del borde).
 */
export function resolveCitySectionLimitTransition(
  currentSectionId: CitySectionId,
  x: number,
  z: number,
  customPortals?: ReadonlyArray<CitySectionTransitionPoint>
): SectionTransitionResult | null {
  const portals = getCitySectionTransitions(currentSectionId, customPortals);
  for (const portal of portals) {
    if (Math.hypot(x - portal.x, z - portal.z) <= CITY_PORTAL_TRIGGER_RADIUS) {
      return {
        nextSection: portal.toSection,
        entryX: portal.entryX,
        entryZ: portal.entryZ,
      };
    }
  }
  return null;
}
