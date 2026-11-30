export type LoadingTipCategory = 'CONSEJO' | 'TRIVIA';

export interface LoadingTipItem {
  category: LoadingTipCategory;
  icon: string;
  text: string;
}

export const LOADING_TIPS_AND_TRIVIA: LoadingTipItem[] = [
  {
    category: 'CONSEJO',
    icon: '🎲',
    text: 'Si sacas dos dados iguales y uno distinto, invocas una criatura de ese nivel con la Maestría del tercer dado.',
  },
  {
    category: 'TRIVIA',
    icon: '⚡',
    text: 'Una tirada triple (1-1-1 a 6-6-6) despierta a un Titán Ascendido legendario con efecto inmediato al entrar al tablero.',
  },
  {
    category: 'CONSEJO',
    icon: '🪜',
    text: 'Tres números seguidos (1-2-3, 2-3-4, 3-4-5 o 4-5-6) activan la Escalera Táctica: elige entre Escudo+3 HP, +2 Maná o +1 ATK global.',
  },
  {
    category: 'CONSEJO',
    icon: '📥',
    text: 'Guardar una ficha en tu reserva táctica te otorga +3 de Maná inmediato (o +3 de Maná si canalizas un Titán).',
  },
  {
    category: 'CONSEJO',
    icon: '🔮',
    text: 'Los orbes engarzados en un dado transfieren sus bonificaciones y efectos (Fuego, Hielo, Rayo, Veneno o Robo de Vida) a la criatura invocada.',
  },
  {
    category: 'TRIVIA',
    icon: '⚖️',
    text: 'El Titán Señor del Juicio (6-6-6) cuenta con 50 HP y 9 ATK base, y al entrar otorga Escudo protector a todo tu ejército aliado.',
  },
  {
    category: 'CONSEJO',
    icon: '🏘️',
    text: 'Completa las 12 lecciones en las casas de la Ciudadela para ganar +6 HP Máx permanente, +1000 Oro y la Aureola Rey Celeste.',
  },
  {
    category: 'TRIVIA',
    icon: '🔥',
    text: 'El Titán Fénix Eterno (5-5-5) renace una vez por combate con 10 HP, mientras que el orbe Corona del Abismo evita la caída dejando 1 HP.',
  },
  {
    category: 'CONSEJO',
    icon: '👑',
    text: 'En Menú > Ficha Maestra puedes equipar Títulos y Aureolas desbloqueadas: sus habilidades pasivas escalan en los niveles 6 y 12.',
  },
  {
    category: 'CONSEJO',
    icon: '🍺',
    text: 'Visita la Taberna del Dragón Astral para cumplir contratos diarios y conseguir Oro y materiales raros para la Gran Forja.',
  },
  {
    category: 'TRIVIA',
    icon: '🌋',
    text: 'En tableros avanzados hay runas místicas: la Lava resta 1 HP pero suma +2 ATK, el Manantial cura +2 HP y la Runa Cósmica da +1 Maná.',
  },
  {
    category: 'CONSEJO',
    icon: '⚡',
    text: 'Con 4 de Maná y menos tropas en el campo que el rival, puedes activar la Transmutación Arcana para invocar al instante.',
  },
  {
    category: 'CONSEJO',
    icon: '⚒️',
    text: 'En el Taller de Dados puedes fusionar dados duplicados para subir su rareza y conseguir más ranuras para orbes elementales.',
  },
  {
    category: 'TRIVIA',
    icon: '🌑',
    text: 'Al conquistar las 3 primeras campañas se abre El Trono de las Sombras junto a la Gran Fragua, capaz de forjar dados de 4 ranuras.',
  },
  {
    category: 'CONSEJO',
    icon: '🏟️',
    text: 'Al superar el Coliseo puedes retar de nuevo a los campeones en Duelos de Gladiadores con desventajas para obtener grandes recompensas.',
  },
  {
    category: 'CONSEJO',
    icon: '📜',
    text: 'El hechizo Relámpago alcanza hasta 3 casillas desde tu Soberano; usa Transposición o Gravedad para alejarlo del peligro.',
  },
];

export function pickInitialTipIndex(): number {
  return Math.floor(Math.random() * LOADING_TIPS_AND_TRIVIA.length);
}
