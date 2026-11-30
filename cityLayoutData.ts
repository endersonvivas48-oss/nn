import { MAIN_CDN } from './assetSources';
import { ResidentialHouseData } from './MedievalHouse';
import type { CitySectionId } from './citySections';

export type BuildingType = 'ARENA' | 'SHOP' | 'FORGE' | 'TAVERN';

export interface CityBuildingLayoutDef {
  id: string;
  name: string;
  type: BuildingType;
  position: [number, number, number];
  rotationY: number;
  size: [number, number, number];
  color: string;
  /** Offset del punto de puerta respecto al centro del edificio cuando rotationY = 0 */
  localDoorOffset: [number, number, number];
  /** Offset del punto seguro de salida frente a la puerta cuando rotationY = 0 */
  localExitOffset: [number, number, number];
  label: string;
  icon: string;
}

export interface CityOakTreeLayoutDef {
  id: string;
  label: string;
  position: [number, number, number];
  scale: number;
  canopyColor: string;
}

export interface CityPlanterLayoutDef {
  id: string;
  label: string;
  position: [number, number, number];
  scale: number;
  flowerColor: string;
}

export interface CityStallLayoutDef {
  id: string;
  label: string;
  position: [number, number, number];
  rotationY: number;
}

export interface CityLanternLayoutDef {
  id: string;
  label: string;
  position: [number, number, number];
}

export interface CityLandmarkTransform {
  position: [number, number, number];
  rotationY: number;
  scale?: number;
}

export interface CityTransitionLayoutDef {
  id: string;
  label: string;
  sectionA: CitySectionId;
  sectionB: CitySectionId;
  x: number;
  z: number;
  normalX: number;
  normalZ: number;
}

/**
 * Rota un vector XZ alrededor del eje Y usando la convención estándar de Three.js:
 * x' = x * cos(rot) + z * sin(rot)
 * z' = -x * sin(rot) + z * cos(rot)
 */
export function rotateOffsetXZ(
  offset: [number, number, number],
  rotationY: number
): [number, number, number] {
  const c = Math.cos(rotationY);
  const s = Math.sin(rotationY);
  return [
    Math.round((offset[0] * c + offset[2] * s) * 1000) / 1000,
    offset[1],
    Math.round((-offset[0] * s + offset[2] * c) * 1000) / 1000,
  ];
}

export function computeBuildingDoorPos(building: {
  position: [number, number, number];
  rotationY: number;
  localDoorOffset: [number, number, number];
}): [number, number, number] {
  const rotated = rotateOffsetXZ(building.localDoorOffset, building.rotationY);
  return [
    Math.round((building.position[0] + rotated[0]) * 100) / 100,
    0,
    Math.round((building.position[2] + rotated[2]) * 100) / 100,
  ];
}

export function computeBuildingSafeExitPos(building: {
  position: [number, number, number];
  rotationY: number;
  localExitOffset: [number, number, number];
}): [number, number, number] {
  const rotated = rotateOffsetXZ(building.localExitOffset, building.rotationY);
  return [
    Math.round((building.position[0] + rotated[0]) * 100) / 100,
    0,
    Math.round((building.position[2] + rotated[2]) * 100) / 100,
  ];
}

export function computeHouseDoorWorldPos(
  pos: [number, number, number],
  rot: number
): [number, number, number] {
  return [
    Math.round((pos[0] + Math.sin(rot) * 5.2) * 100) / 100,
    0,
    Math.round((pos[2] + Math.cos(rot) * 5.2) * 100) / 100,
  ];
}

export const DEFAULT_CITY_BUILDINGS: CityBuildingLayoutDef[] = [
  {
    id: 'tavern',
    name: 'Taberna del Dragón Astral',
    type: 'TAVERN',
    position: [58, 0, 30.5],
    rotationY: Math.PI,
    size: [19, 11, 16],
    color: '#92400e',
    localDoorOffset: [10.2, 0, 0],
    localExitOffset: [13.6, 0, 0],
    label: '🍺 TABERNA ASTRAL',
    icon: '🍺',
  },
  {
    id: 'shop',
    name: 'Tienda Arcana de Solomon',
    type: 'SHOP',
    position: [-30.5, 0, 47.5],
    rotationY: Math.PI,
    size: [20, 12, 18],
    color: '#7e22ce',
    localDoorOffset: [0, 0, 10.8],
    localExitOffset: [0, 0, 13.6],
    label: '🛒 TIENDA DE SOLOMON',
    icon: '🛒',
  },
  {
    id: 'forge',
    name: 'Taller & Forja de Dados',
    type: 'FORGE',
    position: [59, 0, -3],
    rotationY: -Math.PI / 2,
    size: [18, 11, 16],
    color: '#0369a1',
    localDoorOffset: [0, 0, 9.8],
    localExitOffset: [0, 0, 13.4],
    label: '🛠️ FORJA DE DADOS',
    icon: '🛠️',
  },
  {
    id: 'arena',
    name: 'Gran Arena de Torneos',
    type: 'ARENA',
    position: [0, 0, -50],
    rotationY: 0,
    size: [30, 14, 26],
    color: '#b91c1c',
    localDoorOffset: [0, 0, 14.5],
    localExitOffset: [0, 0, 18],
    label: '🏆 VESTÍBULO DEL COLISEO',
    icon: '⚔️',
  },
];

export const DEFAULT_CITY_LANDMARKS: {
  church: CityLandmarkTransform;
  fountain: CityLandmarkTransform;
} = {
  church: { position: [4, 0, 53], rotationY: 0 },
  fountain: { position: [0, 0, 0], rotationY: 0, scale: 0.85 },
};

export const DEFAULT_CITY_HOUSES: ResidentialHouseData[] = [
  {
    id: 'house_1',
    houseName: 'Casa del Maestro de Dados',
    pos: [-55.5, 0, -53],
    rot: Math.PI / 2,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#991b1b',
    wall: '#475569',
    doorWorldPos: [-50.3, 0, -53],
    resident: {
      id: 'res_1',
      name: 'Maestro Roderic',
      title: 'Erudito de las Combinaciones',
      topic: 'Tiradas y Maestría',
      icon: '🎲',
      color: '#fbbf24',
      tip: '¡Saludos, recluta! Cuando dos dados coinciden fijan el nivel de tu invocación (Lv.4), y el tercer dado libre define su Maestría.',
    },
  },
  {
    id: 'house_2',
    houseName: 'Casona del Astrólogo',
    pos: [-55, 0, -40.5],
    rot: Math.PI / 2,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#78350f',
    wall: '#334155',
    doorWorldPos: [-49.8, 0, -40.5],
    resident: {
      id: 'res_2',
      name: 'Sabio Vaelin',
      title: 'Observador Cósmico',
      topic: 'Titanes Ascendidos',
      icon: '⚡',
      color: '#38bdf8',
      tip: 'Los Titanes Ascendidos despiertan con tiradas triples idénticas (1-1-1 al 6-6-6), desatando escudos divinos y tormentas de rayos.',
    },
  },
  {
    id: 'house_3',
    houseName: 'Refugio del Alquimista',
    pos: [-54, 0, -25],
    rot: Math.PI / 2,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#0f766e',
    wall: '#475569',
    doorWorldPos: [-48.8, 0, -25],
    resident: {
      id: 'res_3',
      name: 'Alquimista Caelen',
      title: 'Canalizador de Energía',
      topic: 'Transmutación Arcana',
      icon: '🔮',
      color: '#a855f7',
      tip: 'Puedes invocar de emergencia usando 4 de Maná cuando el rival tiene más piezas en el campo mediante la Transmutación.',
    },
  },
  {
    id: 'house_4',
    houseName: 'Taller del Engarzador',
    pos: [-52.5, 0, -3],
    rot: Math.PI / 2,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#581c87',
    wall: '#334155',
    doorWorldPos: [-47.3, 0, -3],
    resident: {
      id: 'res_4',
      name: 'Orfebre Darian',
      title: 'Maestro de Gemas',
      topic: 'Orbes Elementales',
      icon: '💎',
      color: '#ec4899',
      tip: 'Los dados Raros, Épicos y Legendarios tienen ranuras para engarzar orbes elementales en el taller y multiplicar el daño.',
    },
  },
  {
    id: 'house_9',
    houseName: 'Templo del Juicio',
    pos: [-57, 0, 21.5],
    rot: Math.PI / 2,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#78350f',
    wall: '#334155',
    doorWorldPos: [-51.8, 0, 21.5],
    resident: {
      id: 'res_9',
      name: 'Inquisidor Malakar',
      title: 'Juez de la Arena',
      topic: 'El Gran Torneo',
      icon: '⚖️',
      color: '#e2e8f0',
      tip: 'Derrota a los 12 duelistas del bulevar lineal para abrir las puertas de la Gran Arena y disputar el Torneo del Legado.',
    },
  },
  {
    id: 'house_11',
    houseName: 'Armería del Recluta',
    pos: [-55.5, 0, 50.5],
    rot: Math.PI / 2,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#15803d',
    wall: '#475569',
    doorWorldPos: [-50.3, 0, 50.5],
    resident: {
      id: 'res_11',
      name: 'Sargento Torin',
      title: 'Instructor de Infantería',
      topic: 'Curva de Daño y Escudos',
      icon: '⚔️',
      color: '#4ade80',
      tip: 'El Escudo Arcano absorbe hasta 4 puntos de daño de impacto directo antes de afectar los puntos de vida de tu tropa.',
    },
  },
  {
    id: 'house_5',
    houseName: 'Academia del Estratega',
    pos: [30, 0, -56],
    rot: 0,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#075985',
    wall: '#334155',
    doorWorldPos: [30, 0, -50.8],
    resident: {
      id: 'res_5',
      name: 'Comandante Theron',
      title: 'Veterano de la Falange',
      topic: 'Posicionamiento y Movimiento',
      icon: '🛡️',
      color: '#10b981',
      tip: 'Las tropas de Nivel 4 o superior y aquellas con orbe de rayo pueden mover 2 casillas en el tablero hexagonal.',
    },
  },
  {
    id: 'house_6',
    houseName: 'Baluarte del Soberano',
    pos: [41.5, 0, -55.5],
    rot: 0,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#78350f',
    wall: '#475569',
    doorWorldPos: [41.5, 0, -50.3],
    resident: {
      id: 'res_6',
      name: 'Senescal Alistair',
      title: 'Guardián del Rey',
      topic: 'Protección del Rey Celeste',
      icon: '👑',
      color: '#fbbf24',
      tip: 'Tu Rey Soberano es la pieza más vital: si sus puntos de salud caen a 0, la partida termina inmediatamente.',
    },
  },
  {
    id: 'house_7',
    houseName: 'Cripta del Grimorio',
    pos: [54, 0, -38],
    rot: -Math.PI / 2,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#b45309',
    wall: '#334155',
    doorWorldPos: [48.8, 0, -38],
    resident: {
      id: 'res_7',
      name: 'Hechicera Morgana',
      title: 'Custodia de Hechizos',
      topic: 'Magia y Grimorio',
      icon: '📜',
      color: '#60a5fa',
      tip: 'Puedes desbloquear hechizos avanzados en la Tienda de Solomon y equipar hasta 4 simultáneamente en tu Grimorio.',
    },
  },
  {
    id: 'house_8',
    houseName: 'Pabellón de la Reserva',
    pos: [52.5, 0, -24.5],
    rot: -Math.PI / 2,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#0284c7',
    wall: '#334155',
    doorWorldPos: [47.3, 0, -24.5],
    resident: {
      id: 'res_8',
      name: 'Intendente Garrick',
      title: 'Custodio de Reservas',
      topic: 'Reserva y Límite de Campo',
      icon: '📥',
      color: '#38bdf8',
      tip: 'Cuando una tirada te otorgue una ficha que prefieras no desplegar de inmediato, guárdala en tu reserva táctica: ganarás +3 Maná adicional y podrás invocarla en cualquier turno posterior.',
      avatarUrl: `${MAIN_CDN}/garrick_intendente.webp`,
    },
  },
  {
    id: 'house_10',
    houseName: 'Cámara de las Cuatro Coronas',
    pos: [44, 0, 55.5],
    rot: Math.PI,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#075985',
    wall: '#475569',
    doorWorldPos: [44, 0, 50.3],
    resident: {
      id: 'res_10',
      name: 'Cronista Aldous',
      title: 'Historiador del Reino',
      topic: 'Selector de Campañas',
      icon: '🏆',
      color: '#f59e0b',
      tip: 'Existen 4 campañas con sus propios entornos y reglamentos. Todo tu arsenal de dados se comparte entre ellas.',
    },
  },
  {
    id: 'house_12',
    houseName: 'Santuario de la Escalera Táctica',
    pos: [30.5, 0, 57],
    rot: Math.PI,
    w: 8.2,
    d: 7.4,
    h: 6.4,
    roof: '#78350f',
    wall: '#334155',
    doorWorldPos: [30.5, 0, 51.8],
    resident: {
      id: 'res_12',
      name: 'Monje Zephyr',
      title: 'Guardián de la Armonía',
      topic: 'Escalera Táctica y Armonía',
      icon: '✨',
      color: '#c084fc',
      tip: 'Cuando tus 3 dados forman una secuencia consecutiva (1-2-3 al 4-5-6), se activa la Escalera Táctica. Puedes elegir libremente entre Fervor Marcial (+1 ATK a tus tropas), Bálsamo Real (+3 HP y Escudo al Soberano) o Sobrecarga (+2 Maná).',
    },
  },
];

export const DEFAULT_STATIC_NPC_POSITIONS: Record<string, [number, number, number]> = {
  guide_arena: [-2.5, 0, -23.5],
  guide_shop: [-34, 0, 36.5],
  guide_forge: [36.5, 0, -3.5],
  guide_tavern: [35.5, 0, 28.5],
  cit_blacksmith: [4.5, 0, 12],
  cit_scholar: [14.5, 0, -4],
  cit_bard: [4.5, 0, -1],
  cit_night_guard: [-35.5, 0, -24.5],
  cit_guard_north_w: [-13, 0, -17.5],
  cit_guard_north_e: [-6.5, 0, -23.5],
  cit_guard_south_w: [-16.5, 0, 48.5],
  cit_guard_south_e: [3.5, 0, 29],
};

export const DEFAULT_ALLEY_RIVAL_COORDS: [number, number, number][] = [
  [-55, 0, 35.5],
  [19, 0, 37],
  [-17, 0, 30.5],
  [25, 0, 34.5],
  [-21.5, 0, 12],
  [13.5, 0, 32],
  [-6, 0, -4],
  [28, 0, 0],
  [-25.5, 0, -26.5],
  [6, 0, -21],
  [-24, 0, -43],
  [29.5, 0, -31],
];

export const DEFAULT_CITY_OAK_TREES: CityOakTreeLayoutDef[] = [];

export const DEFAULT_CITY_PLANTERS: CityPlanterLayoutDef[] = [
  { id: 'planter_0', label: 'Macetero Plaza SO', position: [-8.2, 0, 12.5], scale: 0.88, flowerColor: '#f59e0b' },
  { id: 'planter_1', label: 'Macetero Plaza SE', position: [8.2, 0, 12.5], scale: 0.88, flowerColor: '#ef4444' },
  { id: 'planter_2', label: 'Macetero Plaza NO', position: [-8.2, 0, -12.5], scale: 0.88, flowerColor: '#38bdf8' },
  { id: 'planter_3', label: 'Macetero Plaza NE', position: [8.2, 0, -12.5], scale: 0.88, flowerColor: '#a855f7' },
  { id: 'planter_4', label: 'Macetero Fuente O', position: [-7.5, 0, 0], scale: 0.85, flowerColor: '#eab308' },
  { id: 'planter_5', label: 'Macetero Fuente E', position: [7.5, 0, 0], scale: 0.85, flowerColor: '#ec4899' },
  { id: 'planter_6', label: 'Macetero Taberna N', position: [46, 0, 33], scale: 0.92, flowerColor: '#fbbf24' },
  { id: 'planter_7', label: 'Macetero Taberna S', position: [46, 0, 36], scale: 0.92, flowerColor: '#f97316' },
];

export const DEFAULT_MARKET_STALLS: CityStallLayoutDef[] = [
  { id: 'stall_0', label: 'Puesto Mercado O1', position: [-10.5, 0, 9.5], rotationY: Math.PI / 2 },
  { id: 'stall_1', label: 'Puesto Mercado O2', position: [-19, 0, 4], rotationY: Math.PI / 2 },
  { id: 'stall_2', label: 'Puesto Mercado O3', position: [-18.5, 0, -2.5], rotationY: Math.PI / 2 },
  { id: 'stall_3', label: 'Puesto Mercado O4', position: [-17, 0, -10.5], rotationY: Math.PI / 2 },
  { id: 'stall_4', label: 'Puesto Mercado E1', position: [21.5, 0, 12], rotationY: -Math.PI / 2 },
  { id: 'stall_5', label: 'Puesto Mercado E2', position: [23.5, 0, 2.5], rotationY: -Math.PI / 2 },
  { id: 'stall_6', label: 'Puesto Mercado E3', position: [24, 0, -4], rotationY: -Math.PI / 2 },
  { id: 'stall_7', label: 'Puesto Mercado E4', position: [24.5, 0, -9.5], rotationY: -Math.PI / 2 },
];

export const DEFAULT_LANTERN_POSITIONS: CityLanternLayoutDef[] = [
  { id: 'lamp_0', label: 'Farol Norte O1', position: [-11.5, 0, -31.5] },
  { id: 'lamp_1', label: 'Farol Norte E1', position: [23.5, 0, -36] },
  { id: 'lamp_2', label: 'Farol Norte O2', position: [-11.5, 0, -24] },
  { id: 'lamp_3', label: 'Farol Norte E2', position: [11.5, 0, -24] },
  { id: 'lamp_4', label: 'Farol Plaza O1', position: [-11.5, 0, -12] },
  { id: 'lamp_5', label: 'Farol Plaza E1', position: [11.5, 0, -12] },
  { id: 'lamp_6', label: 'Farol Centro O', position: [-11.5, 0, 0] },
  { id: 'lamp_7', label: 'Farol Centro E', position: [11.5, 0, 0] },
  { id: 'lamp_8', label: 'Farol Plaza O2', position: [-11.5, 0, 12] },
  { id: 'lamp_9', label: 'Farol Plaza E2', position: [11.5, 0, 12] },
  { id: 'lamp_10', label: 'Farol Sur O1', position: [-11.5, 0, 24] },
  { id: 'lamp_11', label: 'Farol Sur E1', position: [11.5, 0, 24] },
  { id: 'lamp_12', label: 'Farol Sur O2', position: [-11.5, 0, 38] },
  { id: 'lamp_13', label: 'Farol Sur E2', position: [11.5, 0, 38] },
  { id: 'lamp_14', label: 'Farol Tienda', position: [-26, 0, 22.5] },
  { id: 'lamp_15', label: 'Farol Forja', position: [35, 0, 0.5] },
  { id: 'lamp_16', label: 'Farol Taberna', position: [39, 0, 37.5] },
];

export const DEFAULT_CITY_TRANSITIONS: CityTransitionLayoutDef[] = [
  {
    id: 'south_center',
    label: 'Bulevar Sur ↔ Gran Plaza',
    sectionA: 'SOUTH',
    sectionB: 'CENTER',
    x: 0,
    z: 15,
    normalX: 0,
    normalZ: -1,
  },
  {
    id: 'center_north',
    label: 'Gran Plaza ↔ Gran Arena',
    sectionA: 'CENTER',
    sectionB: 'NORTH',
    x: -0.5,
    z: -19,
    normalX: 0,
    normalZ: -1,
  },
  {
    id: 'south_westsouth',
    label: 'Bulevar Sur ↔ Bazar (SO)',
    sectionA: 'SOUTH',
    sectionB: 'WEST_SOUTH',
    x: -17,
    z: 18,
    normalX: -1,
    normalZ: 0,
  },
  {
    id: 'south_eastsouth',
    label: 'Bulevar Sur ↔ Taberna (SE)',
    sectionA: 'SOUTH',
    sectionB: 'EAST_SOUTH',
    x: 17,
    z: 18,
    normalX: 1,
    normalZ: 0,
  },
  {
    id: 'center_westnorth',
    label: 'Gran Plaza ↔ Maestros (NO)',
    sectionA: 'CENTER',
    sectionB: 'WEST_NORTH',
    x: -17,
    z: 0,
    normalX: -1,
    normalZ: 0,
  },
  {
    id: 'center_eastnorth',
    label: 'Gran Plaza ↔ Gran Forja (NE)',
    sectionA: 'CENTER',
    sectionB: 'EAST_NORTH',
    x: 17,
    z: 0,
    normalX: 1,
    normalZ: 0,
  },
  {
    id: 'westsouth_westnorth',
    label: 'Bazar (SO) ↔ Maestros (NO)',
    sectionA: 'WEST_SOUTH',
    sectionB: 'WEST_NORTH',
    x: -34,
    z: 4,
    normalX: 0,
    normalZ: -1,
  },
  {
    id: 'eastsouth_eastnorth',
    label: 'Taberna (SE) ↔ Gran Forja (NE)',
    sectionA: 'EAST_SOUTH',
    sectionB: 'EAST_NORTH',
    x: 34,
    z: 4,
    normalX: 0,
    normalZ: -1,
  },
  {
    id: 'north_westnorth',
    label: 'Gran Arena ↔ Maestros (NO)',
    sectionA: 'NORTH',
    sectionB: 'WEST_NORTH',
    x: -17,
    z: -28,
    normalX: -1,
    normalZ: 0,
  },
  {
    id: 'north_eastnorth',
    label: 'Gran Arena ↔ Gran Forja (NE)',
    sectionA: 'NORTH',
    sectionB: 'EAST_NORTH',
    x: 17,
    z: -28,
    normalX: 1,
    normalZ: 0,
  },
];
