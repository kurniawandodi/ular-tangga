export type AccessoryType =
  | 'none'
  | 'cap'
  | 'crown'
  | 'headband'
  | 'sunhat'
  | 'glasses'
  | 'backpack';

export type OutfitStyle = 'explorer' | 'royal' | 'sport' | 'batik';

export type HairStyle = 'short' | 'spiky' | 'bun' | 'ponytail' | 'curly' | 'bald';

export interface CharacterAvatar {
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  accessory: AccessoryType;
  accessoryColor: string;
  outfitStyle: OutfitStyle;
  scaleHeight: number; // 0.9 to 1.15
}

export interface PlayerState {
  uid: string;
  displayName: string;
  isBot?: boolean;
  position: number; // 1..100
  avatar: CharacterAvatar;
  badgeColor: string;
  joinedAt: number;
  isReady: boolean;
}

export type MoveEventType = 'normal' | 'snake' | 'ladder' | 'win' | 'bounce';

export interface LastMoveEvent {
  uid: string;
  from: number;
  landed: number;
  finalPos: number;
  dice: number;
  eventType: MoveEventType;
  snakeId?: string;
  ladderId?: string;
  seq: number;
  timestamp: number;
}

export interface GameRoom {
  roomId: string;
  hostId: string;
  status: 'waiting' | 'playing' | 'finished';
  isPublic: boolean;
  maxPlayers: number;
  playerIds: string[];
  turnOrder: string[];
  turnIndex: number;
  moveSeq: number;
  lastRoll: number;
  lastMove: LastMoveEvent | null;
  players: Record<string, PlayerState>;
  winnerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  avatar: CharacterAvatar;
  wins: number;
  gamesPlayed: number;
  snakesSwallowed: number;
  laddersClimbed: number;
  elo: number;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  elo: number;
  wins: number;
  gamesPlayed: number;
  snakesSwallowed: number;
  laddersClimbed: number;
  shirtColor: string;
  accessory: AccessoryType;
  isPublic: boolean;
  updatedAt?: unknown;
}

export type GameMode = 'menu' | 'local' | 'online_lobby' | 'online_game';

export type CameraPreset = 'classic' | 'low' | 'top' | 'dramatic';

export interface SnakeDef {
  id: string;
  name: string;
  headSquare: number;
  tailSquare: number;
  palette: 'emerald' | 'coral' | 'python' | 'cobra' | 'viper' | 'gold' | 'jade';
  thickness: number;
  archSeed: number;
}

export interface LadderDef {
  id: string;
  fromSquare: number;
  toSquare: number;
  style: 'teak' | 'bamboo' | 'bronze';
}

export type BoardThemeId = 'candi_rimba' | 'istana_pasir' | 'samudra_karst' | 'kawah_vulkanik';

export interface BoardThemeDef {
  id: BoardThemeId;
  name: string;
  subtitle: string;
  difficulty: string;
  snakes: SnakeDef[];
  ladders: LadderDef[];
  swatchLight: string;
  swatchDark: string;
  swatchAccent: string;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  groundBase: string;
  groundAccent: string;
  frameBase: string;
  frameGrain: string;
  plinthColor: number;
  brassColor: number;
  lanternColor: number;
  lanternEmber: number;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  tileLightColors: string[];
  tileDarkColors: string[];
  startTileColor: string;
  finishTileColor: string;
  groutColor: string;
  textOnLight: string;
  textOnDark: string;
  trophyStyle: 'chalice' | 'pyramid' | 'coral' | 'obelisk';
}

export interface OfflineSlotConfig {
  id: string;
  displayName: string;
  isBot: boolean;
  badgeColor: string;
  avatar: CharacterAvatar;
}

export const DEFAULT_AVATAR: CharacterAvatar = {
  skinColor: '#d9a074',
  hairStyle: 'short',
  hairColor: '#1f1916',
  shirtColor: '#c2410c',
  pantsColor: '#1e293b',
  shoeColor: '#3f2e21',
  accessory: 'cap',
  accessoryColor: '#f59e0b',
  outfitStyle: 'explorer',
  scaleHeight: 1.0,
};

export const BOT_PRESETS: { displayName: string; badgeColor: string; avatar: CharacterAvatar }[] = [
  {
    displayName: 'Bima (Bot)',
    badgeColor: '#0284c7',
    avatar: {
      skinColor: '#c68642',
      hairStyle: 'spiky',
      hairColor: '#171717',
      shirtColor: '#0369a1',
      pantsColor: '#334155',
      shoeColor: '#1f2937',
      accessory: 'headband',
      accessoryColor: '#facc15',
      outfitStyle: 'sport',
      scaleHeight: 1.03,
    },
  },
  {
    displayName: 'Sari (Bot)',
    badgeColor: '#be185d',
    avatar: {
      skinColor: '#e0ac69',
      hairStyle: 'bun',
      hairColor: '#271c19',
      shirtColor: '#9d174d',
      pantsColor: '#1e1b4b',
      shoeColor: '#451a03',
      accessory: 'crown',
      accessoryColor: '#fbbf24',
      outfitStyle: 'batik',
      scaleHeight: 0.96,
    },
  },
  {
    displayName: 'Raka (Bot)',
    badgeColor: '#0f766e',
    avatar: {
      skinColor: '#8d5524',
      hairStyle: 'curly',
      hairColor: '#0f0e0d',
      shirtColor: '#115e59',
      pantsColor: '#292524',
      shoeColor: '#1c1917',
      accessory: 'backpack',
      accessoryColor: '#b45309',
      outfitStyle: 'explorer',
      scaleHeight: 1.06,
    },
  },
];

export const PLAYER_BADGE_COLORS = ['#ea580c', '#0284c7', '#be185d', '#0f766e'];
