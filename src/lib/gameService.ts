import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  CharacterAvatar,
  DEFAULT_AVATAR,
  GameRoom,
  LastMoveEvent,
  LeaderboardEntry,
  PLAYER_BADGE_COLORS,
  PlayerState,
  UserProfile,
} from '../types/game';
import { resolveBoardMove } from './boardConfig';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_AVATAR_KEY = 'ular_tangga_3d_avatar_v1';
const LOCAL_NAME_KEY = 'ular_tangga_3d_name_v1';

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 32);
  return cleaned.length > 0 ? cleaned : 'Petualang';
}

export function loadLocalAvatar(): CharacterAvatar {
  try {
    const raw = localStorage.getItem(LOCAL_AVATAR_KEY);
    if (!raw) return DEFAULT_AVATAR;
    const parsed = JSON.parse(raw) as Partial<CharacterAvatar>;
    return {
      ...DEFAULT_AVATAR,
      ...parsed,
      scaleHeight: Math.max(0.9, Math.min(1.15, Number(parsed.scaleHeight ?? 1))),
    };
  } catch {
    return DEFAULT_AVATAR;
  }
}

export function saveLocalAvatar(avatar: CharacterAvatar): void {
  try {
    localStorage.setItem(LOCAL_AVATAR_KEY, JSON.stringify(avatar));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalName(): string {
  try {
    return sanitizeDisplayName(localStorage.getItem(LOCAL_NAME_KEY) || 'Pemain 1');
  } catch {
    return 'Pemain 1';
  }
}

export function saveLocalName(name: string): void {
  try {
    localStorage.setItem(LOCAL_NAME_KEY, sanitizeDisplayName(name));
  } catch {
    // ignore
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function ensureUserProfile(
  uid: string,
  fallbackName: string
): Promise<UserProfile> {
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const avatar = loadLocalAvatar();
    const displayName = sanitizeDisplayName(fallbackName || loadLocalName());
    const newProfile: UserProfile = {
      uid,
      displayName,
      avatar,
      wins: 0,
      gamesPlayed: 0,
      snakesSwallowed: 0,
      laddersClimbed: 0,
      elo: 1000,
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);
    await syncLeaderboardEntry(newProfile);
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function saveUserProfileCustomization(
  uid: string,
  displayName: string,
  avatar: CharacterAvatar,
  currentProfile: UserProfile | null
): Promise<UserProfile> {
  const safeName = sanitizeDisplayName(displayName);
  saveLocalAvatar(avatar);
  saveLocalName(safeName);

  const safeAvatar: CharacterAvatar = {
    skinColor: avatar.skinColor,
    hairStyle: avatar.hairStyle,
    hairColor: avatar.hairColor,
    shirtColor: avatar.shirtColor,
    pantsColor: avatar.pantsColor,
    shoeColor: avatar.shoeColor,
    accessory: avatar.accessory,
    accessoryColor: avatar.accessoryColor,
    outfitStyle: avatar.outfitStyle,
    scaleHeight: Math.max(0.85, Math.min(1.2, Number(avatar.scaleHeight.toFixed(2)))),
  };

  const userRef = doc(db, 'users', uid);
  const next: UserProfile = {
    uid,
    displayName: safeName,
    avatar: safeAvatar,
    wins: currentProfile?.wins ?? 0,
    gamesPlayed: currentProfile?.gamesPlayed ?? 0,
    snakesSwallowed: currentProfile?.snakesSwallowed ?? 0,
    laddersClimbed: currentProfile?.laddersClimbed ?? 0,
    elo: currentProfile?.elo ?? 1000,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, next);
    await syncLeaderboardEntry(next);
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function syncLeaderboardEntry(profile: UserProfile): Promise<void> {
  const ref = doc(db, 'leaderboard', profile.uid);
  const entry: LeaderboardEntry = {
    uid: profile.uid,
    displayName: sanitizeDisplayName(profile.displayName),
    elo: Math.max(0, Math.min(10000, Math.round(profile.elo))),
    wins: Math.max(0, Math.round(profile.wins)),
    gamesPlayed: Math.max(0, Math.round(profile.gamesPlayed)),
    snakesSwallowed: Math.max(0, Math.round(profile.snakesSwallowed)),
    laddersClimbed: Math.max(0, Math.round(profile.laddersClimbed)),
    shirtColor: profile.avatar.shirtColor,
    accessory: profile.avatar.accessory,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(ref, entry);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${profile.uid}`);
  }
}

export async function recordMatchStats(
  uid: string,
  delta: {
    won: boolean;
    snakesSwallowed: number;
    laddersClimbed: number;
    isOnline: boolean;
  }
): Promise<UserProfile | null> {
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    const prev = snap.data() as UserProfile;
    const eloDelta = delta.won ? (delta.isOnline ? 32 : 18) : delta.isOnline ? -12 : -4;
    const next: UserProfile = {
      uid: prev.uid,
      displayName: prev.displayName,
      avatar: prev.avatar,
      wins: prev.wins + (delta.won ? 1 : 0),
      gamesPlayed: prev.gamesPlayed + 1,
      snakesSwallowed: prev.snakesSwallowed + Math.max(0, delta.snakesSwallowed),
      laddersClimbed: prev.laddersClimbed + Math.max(0, delta.laddersClimbed),
      elo: Math.max(100, Math.min(10000, prev.elo + eloDelta)),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(userRef, {
      wins: next.wins,
      gamesPlayed: next.gamesPlayed,
      snakesSwallowed: next.snakesSwallowed,
      laddersClimbed: next.laddersClimbed,
      elo: next.elo,
      updatedAt: serverTimestamp(),
    });
    await syncLeaderboardEntry(next);
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchGlobalLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('isPublic', '==', true),
      orderBy('elo', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (error) {
    // Fallback without orderBy if composite index is still building
    try {
      const qFallback = query(
        collection(db, 'leaderboard'),
        where('isPublic', '==', true),
        limit(50)
      );
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => d.data() as LeaderboardEntry)
        .sort((a, b) => b.elo - a.elo || b.wins - a.wins)
        .slice(0, 30);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, 'leaderboard');
    }
  }
}

export async function listWaitingPublicRooms(): Promise<GameRoom[]> {
  if (!auth.currentUser) return [];
  try {
    const q = query(
      collection(db, 'rooms'),
      where('isPublic', '==', true),
      where('status', '==', 'waiting'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GameRoom);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rooms');
  }
}

export async function createOnlineRoom(
  hostProfile: UserProfile,
  maxPlayers: number,
  isPublic: boolean
): Promise<GameRoom> {
  const roomId = generateRoomCode();
  const roomRef = doc(db, 'rooms', roomId);
  const hostPlayer: PlayerState = {
    uid: hostProfile.uid,
    displayName: sanitizeDisplayName(hostProfile.displayName),
    position: 1,
    avatar: hostProfile.avatar,
    badgeColor: PLAYER_BADGE_COLORS[0],
    joinedAt: Date.now(),
    isReady: true,
  };
  const room: GameRoom = {
    roomId,
    hostId: hostProfile.uid,
    status: 'waiting',
    isPublic,
    maxPlayers: Math.max(2, Math.min(4, maxPlayers)),
    playerIds: [hostProfile.uid],
    turnOrder: [hostProfile.uid],
    turnIndex: 0,
    moveSeq: 0,
    lastRoll: 0,
    lastMove: null,
    players: {
      [hostProfile.uid]: hostPlayer,
    },
    winnerId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(roomRef, room);
    return room;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}`);
  }
}

export async function joinOnlineRoom(
  roomCode: string,
  profile: UserProfile
): Promise<GameRoom> {
  const roomId = roomCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(roomId)) {
    throw new Error('Kode ruangan harus 6 karakter huruf atau angka.');
  }
  const roomRef = doc(db, 'rooms', roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        throw new Error('Ruangan tidak ditemukan.');
      }
      const data = snap.data() as GameRoom;
      if (data.playerIds.includes(profile.uid)) {
        return data;
      }
      if (data.status !== 'waiting') {
        throw new Error('Permainan di ruangan ini sudah dimulai.');
      }
      if (data.playerIds.length >= data.maxPlayers) {
        throw new Error('Ruangan sudah penuh.');
      }
      const nextIndex = data.playerIds.length;
      const newPlayer: PlayerState = {
        uid: profile.uid,
        displayName: sanitizeDisplayName(profile.displayName),
        position: 1,
        avatar: profile.avatar,
        badgeColor: PLAYER_BADGE_COLORS[nextIndex % PLAYER_BADGE_COLORS.length],
        joinedAt: Date.now(),
        isReady: true,
      };
      const nextPlayerIds = [...data.playerIds, profile.uid];
      const nextTurnOrder = [...data.turnOrder, profile.uid];
      const nextPlayers = { ...data.players, [profile.uid]: newPlayer };
      tx.update(roomRef, {
        playerIds: nextPlayerIds,
        turnOrder: nextTurnOrder,
        players: nextPlayers,
        updatedAt: serverTimestamp(),
      });
      return {
        ...data,
        playerIds: nextPlayerIds,
        turnOrder: nextTurnOrder,
        players: nextPlayers,
      };
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('Ruangan') ||
      error.message.includes('Kode') ||
      error.message.includes('Permainan')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function startOnlineRoom(roomId: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await updateDoc(roomRef, {
      status: 'playing',
      turnIndex: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function submitOnlineDiceMove(
  roomId: string,
  uid: string,
  dice: number
): Promise<LastMoveEvent | null> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return null;
      const room = snap.data() as GameRoom;
      if (room.status !== 'playing') return null;
      const activeUid = room.turnOrder[room.turnIndex];
      if (activeUid !== uid) return null;

      const player = room.players[uid];
      if (!player) return null;

      const from = player.position;
      const resolved = resolveBoardMove(from, dice);
      const nextSeq = room.moveSeq + 1;

      const lastMove: LastMoveEvent = {
        uid,
        from,
        landed: resolved.landed,
        finalPos: resolved.finalPos,
        dice,
        eventType: resolved.eventType,
        snakeId: resolved.snakeId,
        ladderId: resolved.ladderId,
        seq: nextSeq,
        timestamp: Date.now(),
      };

      const nextPlayers = {
        ...room.players,
        [uid]: {
          ...player,
          position: resolved.finalPos,
        },
      };

      const isWin = resolved.eventType === 'win';
      const nextTurnIndex =
        isWin || dice === 6
          ? room.turnIndex
          : (room.turnIndex + 1) % room.turnOrder.length;

      tx.update(roomRef, {
        players: nextPlayers,
        turnIndex: nextTurnIndex,
        moveSeq: nextSeq,
        lastRoll: dice,
        lastMove,
        status: isWin ? 'finished' : 'playing',
        winnerId: isWin ? uid : '',
        updatedAt: serverTimestamp(),
      });

      return lastMove;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export function subscribeToRoom(
  roomId: string,
  onUpdate: (room: GameRoom) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const roomRef = doc(db, 'rooms', roomId);
  return onSnapshot(
    roomRef,
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as GameRoom);
      }
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `rooms/${roomId}`);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}
