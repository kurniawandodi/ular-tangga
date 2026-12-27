import { BoardThemeDef, BoardThemeId, LadderDef, SnakeDef } from '../types/game';

export const BOARD_SIZE = 10;
export const TILE_SIZE = 1.6;
export const BOARD_HALF = (BOARD_SIZE * TILE_SIZE) / 2;
export const BOARD_TOP_Y = 0.0;

/**
 * Four complete 3D board models, lighting atmospheres, and unique snake/ladder layouts.
 */
export const BOARD_THEMES: BoardThemeDef[] = [
  {
    id: 'candi_rimba',
    name: 'Candi Rimba',
    subtitle: 'Batu lumut candi, bingkai jati, dan lentera hutan tropis.',
    difficulty: 'Klasik',
    swatchLight: '#e2d5b7',
    swatchDark: '#49684e',
    swatchAccent: '#d4a042',
    skyColor: 0x162219,
    fogColor: 0x162219,
    fogDensity: 0.022,
    groundBase: '#253322',
    groundAccent: '#364f2f',
    frameBase: '#5c3820',
    frameGrain: '#2e180a',
    plinthColor: 0x504c42,
    brassColor: 0xd4a042,
    lanternColor: 0xffa94d,
    lanternEmber: 0xffb347,
    hemiSky: 0xb8d9c8,
    hemiGround: 0x3b2c1a,
    keyColor: 0xffe7bf,
    keyIntensity: 2.25,
    rimColor: 0x7cc4b0,
    tileLightColors: ['#e7dcc4', '#d8c8a8', '#e2d5b7'],
    tileDarkColors: ['#49684e', '#3e5c44', '#527257'],
    startTileColor: '#0f766e',
    finishTileColor: '#b45309',
    groutColor: '#2d241b',
    textOnLight: 'rgba(42,32,22,0.88)',
    textOnDark: 'rgba(255,250,235,0.94)',
    trophyStyle: 'chalice',
    snakes: [
      { id: 'cr_cobra_98', name: 'Kobra Raja', headSquare: 98, tailSquare: 78, palette: 'cobra', thickness: 0.25, archSeed: 1.2 },
      { id: 'cr_python_95', name: 'Sanca Kembang', headSquare: 95, tailSquare: 56, palette: 'python', thickness: 0.29, archSeed: 2.5 },
      { id: 'cr_emerald_87', name: 'Ular Pohon Zamrud', headSquare: 87, tailSquare: 45, palette: 'emerald', thickness: 0.24, archSeed: 0.7 },
      { id: 'cr_coral_62', name: 'Ular Karang', headSquare: 62, tailSquare: 19, palette: 'coral', thickness: 0.23, archSeed: 3.1 },
      { id: 'cr_gold_54', name: 'Beludak Emas', headSquare: 54, tailSquare: 34, palette: 'gold', thickness: 0.22, archSeed: 1.9 },
      { id: 'cr_jade_36', name: 'Ular Giok', headSquare: 36, tailSquare: 6, palette: 'jade', thickness: 0.22, archSeed: 0.4 },
    ],
    ladders: [
      { id: 'cr_l1', fromSquare: 4, toSquare: 25, style: 'teak' },
      { id: 'cr_l2', fromSquare: 13, toSquare: 46, style: 'bamboo' },
      { id: 'cr_l3', fromSquare: 28, toSquare: 51, style: 'bronze' },
      { id: 'cr_l4', fromSquare: 42, toSquare: 63, style: 'teak' },
      { id: 'cr_l5', fromSquare: 50, toSquare: 69, style: 'bamboo' },
      { id: 'cr_l6', fromSquare: 64, toSquare: 85, style: 'bronze' },
      { id: 'cr_l7', fromSquare: 74, toSquare: 92, style: 'teak' },
    ],
  },
  {
    id: 'istana_pasir',
    name: 'Istana Pasir',
    subtitle: 'Batu pasir keemasan, mosaik lapis lazuli, dan piramida puncak.',
    difficulty: 'Menantang',
    swatchLight: '#f3e1bd',
    swatchDark: '#1e4d6b',
    swatchAccent: '#f59e0b',
    skyColor: 0x3a2a1a,
    fogColor: 0x3d2c1b,
    fogDensity: 0.02,
    groundBase: '#7c5a34',
    groundAccent: '#9b7444',
    frameBase: '#8c5319',
    frameGrain: '#4d2b09',
    plinthColor: 0x8b7355,
    brassColor: 0xf5c451,
    lanternColor: 0xffd27d,
    lanternEmber: 0xffd86b,
    hemiSky: 0xffe8c2,
    hemiGround: 0x6b4226,
    keyColor: 0xfff0cc,
    keyIntensity: 2.55,
    rimColor: 0x5ca4d6,
    tileLightColors: ['#f3e1bd', '#ead1a2', '#f7e7c8'],
    tileDarkColors: ['#1e4d6b', '#1b435e', '#245878'],
    startTileColor: '#b45309',
    finishTileColor: '#0369a1',
    groutColor: '#5c4120',
    textOnLight: 'rgba(69,40,12,0.9)',
    textOnDark: 'rgba(255,248,220,0.95)',
    trophyStyle: 'pyramid',
    snakes: [
      { id: 'ip_cobra_99', name: 'Kobra Firaun', headSquare: 99, tailSquare: 41, palette: 'gold', thickness: 0.3, archSeed: 0.9 },
      { id: 'ip_viper_91', name: 'Beludak Gurun', headSquare: 91, tailSquare: 68, palette: 'cobra', thickness: 0.25, archSeed: 2.1 },
      { id: 'ip_python_83', name: 'Sanca Oasis', headSquare: 83, tailSquare: 48, palette: 'python', thickness: 0.27, archSeed: 1.4 },
      { id: 'ip_coral_67', name: 'Ular Bara Pasir', headSquare: 67, tailSquare: 30, palette: 'coral', thickness: 0.23, archSeed: 3.3 },
      { id: 'ip_gold_57', name: 'Viper Emas', headSquare: 57, tailSquare: 20, palette: 'gold', thickness: 0.23, archSeed: 2.8 },
      { id: 'ip_cobra_43', name: 'Kobra Kuno', headSquare: 43, tailSquare: 17, palette: 'cobra', thickness: 0.22, archSeed: 0.6 },
      { id: 'ip_python_29', name: 'Ular Bukit Pasir', headSquare: 29, tailSquare: 8, palette: 'python', thickness: 0.21, archSeed: 1.7 },
    ],
    ladders: [
      { id: 'ip_l1', fromSquare: 3, toSquare: 38, style: 'bronze' },
      { id: 'ip_l2', fromSquare: 12, toSquare: 49, style: 'teak' },
      { id: 'ip_l3', fromSquare: 24, toSquare: 61, style: 'bronze' },
      { id: 'ip_l4', fromSquare: 45, toSquare: 79, style: 'bamboo' },
      { id: 'ip_l5', fromSquare: 58, toSquare: 82, style: 'bronze' },
      { id: 'ip_l6', fromSquare: 70, toSquare: 94, style: 'teak' },
    ],
  },
  {
    id: 'samudra_karst',
    name: 'Samudra Karst',
    subtitle: 'Ubin batu kapur pantai, air pirus jernih, dan tangga bambu laut.',
    difficulty: 'Cepat',
    swatchLight: '#e3f1ed',
    swatchDark: '#0f766e',
    swatchAccent: '#38bdf8',
    skyColor: 0x0f2d38,
    fogColor: 0x123642,
    fogDensity: 0.02,
    groundBase: '#114a56',
    groundAccent: '#1b6d7c',
    frameBase: '#6f5f4c',
    frameGrain: '#3d3327',
    plinthColor: 0x627370,
    brassColor: 0x38bdf8,
    lanternColor: 0x67e8f9,
    lanternEmber: 0xa5f3fc,
    hemiSky: 0xbae6fd,
    hemiGround: 0x134e4a,
    keyColor: 0xfff8e7,
    keyIntensity: 2.35,
    rimColor: 0x38bdf8,
    tileLightColors: ['#e3f1ed', '#d4e8e3', '#ebf6f3'],
    tileDarkColors: ['#0f766e', '#115e59', '#0d9488'],
    startTileColor: '#0284c7',
    finishTileColor: '#d97706',
    groutColor: '#133138',
    textOnLight: 'rgba(15,45,56,0.9)',
    textOnDark: 'rgba(240,253,250,0.95)',
    trophyStyle: 'coral',
    snakes: [
      { id: 'sk_jade_97', name: 'Ular Laut Giok', headSquare: 97, tailSquare: 65, palette: 'jade', thickness: 0.26, archSeed: 0.5 },
      { id: 'sk_coral_89', name: 'Ular Karang Merah', headSquare: 89, tailSquare: 52, palette: 'coral', thickness: 0.25, archSeed: 2.2 },
      { id: 'sk_emerald_76', name: 'Ular Bakau', headSquare: 76, tailSquare: 39, palette: 'emerald', thickness: 0.24, archSeed: 1.5 },
      { id: 'sk_jade_68', name: 'Naga Laguna', headSquare: 68, tailSquare: 27, palette: 'jade', thickness: 0.25, archSeed: 3.0 },
      { id: 'sk_coral_48', name: 'Ular Atol', headSquare: 48, tailSquare: 16, palette: 'coral', thickness: 0.22, archSeed: 1.0 },
      { id: 'sk_emerald_31', name: 'Ular Pasang Surut', headSquare: 31, tailSquare: 9, palette: 'emerald', thickness: 0.22, archSeed: 2.4 },
    ],
    ladders: [
      { id: 'sk_l1', fromSquare: 2, toSquare: 23, style: 'bamboo' },
      { id: 'sk_l2', fromSquare: 11, toSquare: 33, style: 'bronze' },
      { id: 'sk_l3', fromSquare: 21, toSquare: 59, style: 'bamboo' },
      { id: 'sk_l4', fromSquare: 35, toSquare: 66, style: 'teak' },
      { id: 'sk_l5', fromSquare: 44, toSquare: 77, style: 'bamboo' },
      { id: 'sk_l6', fromSquare: 60, toSquare: 84, style: 'bronze' },
      { id: 'sk_l7', fromSquare: 73, toSquare: 96, style: 'bamboo' },
    ],
  },
  {
    id: 'kawah_vulkanik',
    name: 'Kawah Vulkanik',
    subtitle: 'Basalt hitam pekat, urat bara api, dan delapan ular ganas.',
    difficulty: 'Ekstrem',
    swatchLight: '#524b47',
    swatchDark: '#261b18',
    swatchAccent: '#ef4444',
    skyColor: 0x1c1210,
    fogColor: 0x221410,
    fogDensity: 0.024,
    groundBase: '#1b1412',
    groundAccent: '#3d1e15',
    frameBase: '#332926',
    frameGrain: '#1a1210',
    plinthColor: 0x2b2320,
    brassColor: 0xea580c,
    lanternColor: 0xff6b35,
    lanternEmber: 0xff8a3d,
    hemiSky: 0x9ca3af,
    hemiGround: 0x7c2d12,
    keyColor: 0xffd2a6,
    keyIntensity: 2.15,
    rimColor: 0xf97316,
    tileLightColors: ['#574e48', '#4d453f', '#61564f'],
    tileDarkColors: ['#2a1e1a', '#241815', '#32221c'],
    startTileColor: '#9a3412',
    finishTileColor: '#d97706',
    groutColor: '#7c2d12',
    textOnLight: 'rgba(255,240,224,0.94)',
    textOnDark: 'rgba(255,214,170,0.92)',
    trophyStyle: 'obelisk',
    snakes: [
      { id: 'kv_coral_98', name: 'Ular Magma', headSquare: 98, tailSquare: 60, palette: 'coral', thickness: 0.28, archSeed: 0.8 },
      { id: 'kv_cobra_94', name: 'Kobra Obsidian', headSquare: 94, tailSquare: 47, palette: 'cobra', thickness: 0.27, archSeed: 1.9 },
      { id: 'kv_gold_88', name: 'Beludak Lahar', headSquare: 88, tailSquare: 53, palette: 'gold', thickness: 0.24, archSeed: 2.6 },
      { id: 'kv_python_79', name: 'Sanca Kawah', headSquare: 79, tailSquare: 38, palette: 'python', thickness: 0.26, archSeed: 0.3 },
      { id: 'kv_coral_69', name: 'Viper Bara', headSquare: 69, tailSquare: 32, palette: 'coral', thickness: 0.23, archSeed: 3.2 },
      { id: 'kv_viper_56', name: 'Ular Abu', headSquare: 56, tailSquare: 23, palette: 'viper', thickness: 0.22, archSeed: 1.4 },
      { id: 'kv_cobra_40', name: 'Kobra Asap', headSquare: 40, tailSquare: 14, palette: 'cobra', thickness: 0.22, archSeed: 2.2 },
      { id: 'kv_gold_28', name: 'Ular Belerang', headSquare: 28, tailSquare: 7, palette: 'gold', thickness: 0.21, archSeed: 0.9 },
    ],
    ladders: [
      { id: 'kv_l1', fromSquare: 5, toSquare: 27, style: 'bronze' },
      { id: 'kv_l2', fromSquare: 15, toSquare: 43, style: 'bronze' },
      { id: 'kv_l3', fromSquare: 22, toSquare: 57, style: 'teak' },
      { id: 'kv_l4', fromSquare: 37, toSquare: 64, style: 'bronze' },
      { id: 'kv_l5', fromSquare: 49, toSquare: 75, style: 'teak' },
      { id: 'kv_l6', fromSquare: 61, toSquare: 86, style: 'bronze' },
      { id: 'kv_l7', fromSquare: 71, toSquare: 92, style: 'bronze' },
    ],
  },
];

export const DEFAULT_BOARD_THEME_ID: BoardThemeId = 'candi_rimba';

export function getBoardTheme(themeId?: BoardThemeId): BoardThemeDef {
  return BOARD_THEMES.find((t) => t.id === themeId) || BOARD_THEMES[0];
}

// Default classic layout exports preserved for backward compatibility
export const SNAKES: SnakeDef[] = BOARD_THEMES[0].snakes;
export const LADDERS: LadderDef[] = BOARD_THEMES[0].ladders;
export const SNAKE_BY_HEAD = new Map<number, SnakeDef>(
  SNAKES.map((s) => [s.headSquare, s])
);
export const LADDER_BY_FROM = new Map<number, LadderDef>(
  LADDERS.map((l) => [l.fromSquare, l])
);

/**
 * Converts a 1-indexed board square (1..100) into world (x, y, z) center.
 * Boustrophedon layout:
 *   Row 0 (bottom, +Z): 1 (left, -X) -> 10 (right, +X)
 *   Row 1: 11 (right, +X) -> 20 (left, -X)
 *   ...
 *   Row 9 (top, -Z): 91 (right, +X) -> 100 (left, -X)
 */
export function squareToWorld(square: number): { x: number; y: number; z: number; row: number; col: number } {
  const clamped = Math.max(1, Math.min(100, Math.round(square)));
  const idx = clamped - 1;
  const row = Math.floor(idx / BOARD_SIZE);
  const colInRow = idx % BOARD_SIZE;
  const col = row % 2 === 0 ? colInRow : BOARD_SIZE - 1 - colInRow;

  const x = (col - (BOARD_SIZE - 1) / 2) * TILE_SIZE;
  const z = ((BOARD_SIZE - 1) / 2 - row) * TILE_SIZE;
  return { x, y: BOARD_TOP_Y, z, row, col };
}

/**
 * Returns a gentle horizontal offset when multiple players share a square
 * so characters stand shoulder-to-shoulder without clipping into each other.
 */
export function getStandingSlotOffset(slotIndex: number, totalOnSquare: number): { dx: number; dz: number } {
  if (totalOnSquare <= 1) return { dx: 0, dz: 0 };
  const radius = totalOnSquare === 2 ? 0.34 : 0.42;
  const angle = (slotIndex / totalOnSquare) * Math.PI * 2 + Math.PI * 0.25;
  return {
    dx: Math.cos(angle) * radius,
    dz: Math.sin(angle) * radius,
  };
}

/**
 * Resolves a dice roll from `fromSquare` (exact landing on 100 or bounce back)
 * using the specified board theme's snake & ladder layout.
 */
export function resolveBoardMove(
  fromSquare: number,
  dice: number,
  themeId: BoardThemeId = DEFAULT_BOARD_THEME_ID
): {
  landed: number;
  finalPos: number;
  eventType: 'normal' | 'snake' | 'ladder' | 'win' | 'bounce';
  snakeId?: string;
  ladderId?: string;
} {
  const theme = getBoardTheme(themeId);
  let target = fromSquare + dice;
  let bounced = false;
  if (target > 100) {
    target = 100 - (target - 100);
    bounced = true;
  }

  const snake = theme.snakes.find((s) => s.headSquare === target);
  if (snake) {
    return {
      landed: target,
      finalPos: snake.tailSquare,
      eventType: 'snake',
      snakeId: snake.id,
    };
  }

  const ladder = theme.ladders.find((l) => l.fromSquare === target);
  if (ladder) {
    return {
      landed: target,
      finalPos: ladder.toSquare,
      eventType: 'ladder',
      ladderId: ladder.id,
    };
  }

  if (target === 100) {
    return {
      landed: 100,
      finalPos: 100,
      eventType: 'win',
    };
  }

  return {
    landed: target,
    finalPos: target,
    eventType: bounced ? 'bounce' : 'normal',
  };
}
