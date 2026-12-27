import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Camera,
  Dices,
  Eye,
  EyeOff,
  Layers,
  LogOut,
  RotateCcw,
  Trophy,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CustomizerModal } from './components/CustomizerModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { OfflineSetupModal } from './components/OfflineSetupModal';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { soundEngine } from './lib/audio';
import { DEFAULT_BOARD_THEME_ID, getBoardTheme, resolveBoardMove } from './lib/boardConfig';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  ensureUserProfile,
  loadLocalAvatar,
  loadLocalName,
  recordMatchStats,
  saveLocalAvatar,
  saveLocalName,
  saveUserProfileCustomization,
  submitOnlineDiceMove,
  subscribeToRoom,
} from './lib/gameService';
import { GameScene3D, GameSceneHandle } from './three/GameScene3D';
import {
  BoardThemeId,
  BOT_PRESETS,
  CameraPreset,
  CharacterAvatar,
  GameRoom,
  LastMoveEvent,
  OfflineSlotConfig,
  PLAYER_BADGE_COLORS,
  PlayerState,
  UserProfile,
} from './types/game';

type ActiveModal = 'none' | 'offline' | 'customizer' | 'leaderboard' | 'online';

const LOCAL_BOARD_THEME_KEY = 'ular_tangga_3d_board_theme_v1';

function loadSavedBoardTheme(): BoardThemeId {
  try {
    const raw = localStorage.getItem(LOCAL_BOARD_THEME_KEY) as BoardThemeId | null;
    if (raw && ['candi_rimba', 'istana_pasir', 'samudra_karst', 'kawah_vulkanik'].includes(raw)) {
      return raw;
    }
  } catch {
    // ignore
  }
  return DEFAULT_BOARD_THEME_ID;
}

function buildLocalPlayers(name: string, avatar: CharacterAvatar, totalPlayers = 2): PlayerState[] {
  const me: PlayerState = {
    uid: 'local_p1',
    displayName: name || 'Pemain 1',
    isBot: false,
    position: 1,
    avatar,
    badgeColor: PLAYER_BADGE_COLORS[0],
    joinedAt: 0,
    isReady: true,
  };
  const bots: PlayerState[] = BOT_PRESETS.slice(0, Math.max(1, totalPlayers - 1)).map((bp, i) => ({
    uid: `bot_${i + 1}`,
    displayName: bp.displayName,
    isBot: true,
    position: 1,
    avatar: bp.avatar,
    badgeColor: bp.badgeColor,
    joinedAt: i + 1,
    isReady: true,
  }));
  return [me, ...bots];
}

export default function App() {
  const sceneRef = useRef<GameSceneHandle | null>(null);

  // Auth & persistent user profile
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Player customization (works immediately offline via localStorage, syncs to Firestore when signed in)
  const [myName, setMyName] = useState<string>(() => loadLocalName());
  const [myAvatar, setMyAvatar] = useState<CharacterAvatar>(() => loadLocalAvatar());
  const [savingCustom, setSavingCustom] = useState(false);

  // UI overlays & preferences
  const [showMainMenu, setShowMainMenu] = useState(true);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('classic');
  const [boardThemeId, setBoardThemeId] = useState<BoardThemeId>(() => loadSavedBoardTheme());
  const [muted, setMuted] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [mobileCamOpen, setMobileCamOpen] = useState(false);
  const [banner, setBanner] = useState<{ text: string; tone: 'neutral' | 'danger' | 'success' } | null>(null);

  // Local game state (default ready-to-play 3D arena immediately!)
  const [localPlayers, setLocalPlayers] = useState<PlayerState[]>(() =>
    buildLocalPlayers(loadLocalName(), loadLocalAvatar(), 2)
  );
  const [localTurnIndex, setLocalTurnIndex] = useState(0);
  const [localWinner, setLocalWinner] = useState<PlayerState | null>(null);
  const [lastDice, setLastDice] = useState<number>(6);
  const [animating, setAnimating] = useState(false);
  const [matchStats, setMatchStats] = useState<{ snakes: number; ladders: number; rolls: number }>({
    snakes: 0,
    ladders: 0,
    rolls: 0,
  });
  const matchStatsRef = useRef(matchStats);
  matchStatsRef.current = matchStats;
  const activeModalRef = useRef(activeModal);
  activeModalRef.current = activeModal;
  const boardThemeRef = useRef(boardThemeId);
  boardThemeRef.current = boardThemeId;

  // Online multiplayer room state
  const [onlineRoom, setOnlineRoom] = useState<GameRoom | null>(null);
  const [onlineRoomId, setOnlineRoomId] = useState<string | null>(null);
  const lastProcessedSeqRef = useRef<number>(0);
  const statsRecordedRoomRef = useRef<string | null>(null);

  const isOnlinePlaying = Boolean(onlineRoom && onlineRoom.status !== 'waiting');
  const isMyOnlineTurn =
    Boolean(
      onlineRoom &&
        user &&
        onlineRoom.status === 'playing' &&
        onlineRoom.turnOrder[onlineRoom.turnIndex] === user.uid
    );

  // Unified players & active turn for the 3D viewport
  const displayedPlayers = useMemo<PlayerState[]>(() => {
    if (onlineRoom && onlineRoom.status !== 'waiting') {
      return onlineRoom.turnOrder
        .map((uid) => onlineRoom.players[uid])
        .filter((p): p is PlayerState => Boolean(p));
    }
    return localPlayers;
  }, [onlineRoom, localPlayers]);

  const activePlayerUid = useMemo<string | null>(() => {
    if (onlineRoom && onlineRoom.status === 'playing') {
      return onlineRoom.turnOrder[onlineRoom.turnIndex] || null;
    }
    if (localWinner) return localWinner.uid;
    return localPlayers[localTurnIndex]?.uid || null;
  }, [onlineRoom, localPlayers, localTurnIndex, localWinner]);

  const activePlayer = useMemo<PlayerState | null>(() => {
    return displayedPlayers.find((p) => p.uid === activePlayerUid) || displayedPlayers[0] || null;
  }, [displayedPlayers, activePlayerUid]);

  const winnerPlayer = useMemo<PlayerState | null>(() => {
    if (onlineRoom && onlineRoom.status === 'finished' && onlineRoom.winnerId) {
      return onlineRoom.players[onlineRoom.winnerId] || null;
    }
    return localWinner;
  }, [onlineRoom, localWinner]);

  // Startup Firestore connectivity check & auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        try {
          const prof = await ensureUserProfile(
            fbUser.uid,
            fbUser.displayName || loadLocalName()
          );
          setProfile(prof);
          setMyName(prof.displayName);
          setMyAvatar(prof.avatar);
          saveLocalName(prof.displayName);
          saveLocalAvatar(prof.avatar);
          setLocalPlayers((prev) =>
            prev.map((p) =>
              p.uid === 'local_p1'
                ? { ...p, displayName: prof.displayName, avatar: prof.avatar }
                : p
            )
          );
        } catch (err) {
          console.error('Failed loading user profile:', err);
        }
      } else {
        setProfile(null);
      }
    });
    return unsub;
  }, []);

  // Subscribe to online room live updates
  useEffect(() => {
    if (!onlineRoomId) return;
    lastProcessedSeqRef.current = 0;
    const unsub = subscribeToRoom(
      onlineRoomId,
      (room) => {
        setOnlineRoom(room);
        if (room.status === 'playing' && activeModalRef.current === 'online') {
          setActiveModal('none');
          setShowMainMenu(false);
        }
        // Trigger synchronized 3D move animation when a new move sequence arrives
        if (room.lastMove && room.lastMove.seq > lastProcessedSeqRef.current) {
          lastProcessedSeqRef.current = room.lastMove.seq;
          const mv = room.lastMove;
          setLastDice(mv.dice);
          setAnimating(true);
          void sceneRef.current?.playMoveSequence(mv).finally(() => {
            setAnimating(false);
          });
          if (user && mv.uid === user.uid) {
            setMatchStats((s) => ({
              rolls: s.rolls + 1,
              snakes: s.snakes + (mv.eventType === 'snake' ? 1 : 0),
              ladders: s.ladders + (mv.eventType === 'ladder' ? 1 : 0),
            }));
          }
        }

        // Persist online match stats once per finished room
        if (
          room.status === 'finished' &&
          user &&
          statsRecordedRoomRef.current !== room.roomId
        ) {
          statsRecordedRoomRef.current = room.roomId;
          const won = room.winnerId === user.uid;
          void recordMatchStats(user.uid, {
            won,
            snakesSwallowed: matchStatsRef.current.snakes,
            laddersClimbed: matchStatsRef.current.ladders,
            isOnline: true,
          }).then((updated) => {
            if (updated) setProfile(updated);
          });
        }
      },
      (err) => {
        console.error('Room subscription error:', err);
        setBanner({ text: 'Koneksi ruangan terputus.', tone: 'danger' });
      }
    );
    return unsub;
  }, [onlineRoomId, user]);

  // Execute a local player or bot turn
  const executeLocalMove = useCallback(
    async (playerIdx: number) => {
      const player = localPlayers[playerIdx];
      if (!player || localWinner || animating) return;

      soundEngine.unlock();
      setAnimating(true);
      const dice = 1 + Math.floor(Math.random() * 6);
      setLastDice(dice);

      const resolved = resolveBoardMove(player.position, dice, boardThemeRef.current);
      const moveEvent: LastMoveEvent = {
        uid: player.uid,
        from: player.position,
        landed: resolved.landed,
        finalPos: resolved.finalPos,
        dice,
        eventType: resolved.eventType,
        snakeId: resolved.snakeId,
        ladderId: resolved.ladderId,
        seq: Date.now(),
        timestamp: Date.now(),
      };

      if (!player.isBot) {
        setMatchStats((s) => ({
          rolls: s.rolls + 1,
          snakes: s.snakes + (resolved.eventType === 'snake' ? 1 : 0),
          ladders: s.ladders + (resolved.eventType === 'ladder' ? 1 : 0),
        }));
      }

      await sceneRef.current?.playMoveSequence(moveEvent);

      setLocalPlayers((prev) =>
        prev.map((p, idx) =>
          idx === playerIdx ? { ...p, position: resolved.finalPos } : p
        )
      );

      if (resolved.eventType === 'win') {
        const winPlayer = { ...player, position: 100 };
        setLocalWinner(winPlayer);
        if (user) {
          void recordMatchStats(user.uid, {
            won: !player.isBot,
            snakesSwallowed: matchStatsRef.current.snakes,
            laddersClimbed: matchStatsRef.current.ladders,
            isOnline: false,
          }).then((updated) => {
            if (updated) setProfile(updated);
          });
        }
      } else {
        // Extra turn on rolling a 6!
        if (dice === 6) {
          setBanner({ text: `${player.displayName} dapat angka 6 — lempar lagi!`, tone: 'success' });
          window.setTimeout(() => setBanner(null), 1600);
        } else {
          setLocalTurnIndex((prev) => (prev + 1) % localPlayers.length);
        }
      }

      setAnimating(false);
    },
    [localPlayers, localWinner, animating, user, matchStats]
  );

  // Automatic bot turn execution in local mode
  useEffect(() => {
    if (showMainMenu || isOnlinePlaying || localWinner || animating || activeModal !== 'none') return;
    const current = localPlayers[localTurnIndex];
    if (!current || !current.isBot) return;
    const timer = window.setTimeout(() => {
      void executeLocalMove(localTurnIndex);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [showMainMenu, isOnlinePlaying, localWinner, animating, activeModal, localPlayers, localTurnIndex, executeLocalMove]);

  const handleRollDice = async () => {
    if (animating || winnerPlayer) return;
    soundEngine.unlock();
    if (isOnlinePlaying && onlineRoom && user) {
      if (!isMyOnlineTurn) return;
      const dice = 1 + Math.floor(Math.random() * 6);
      setAnimating(true);
      try {
        await submitOnlineDiceMove(onlineRoom.roomId, user.uid, dice);
      } catch (err) {
        setAnimating(false);
        setBanner({ text: 'Gagal melempar dadu online.', tone: 'danger' });
        console.error(err);
      }
      return;
    }

    const cur = localPlayers[localTurnIndex];
    if (cur?.isBot) return;
    await executeLocalMove(localTurnIndex);
  };

  // Spacebar shortcut for rolling dice
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showMainMenu || activeModal !== 'none') return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        void handleRollDice();
      } else if (e.key.toLowerCase() === 'h') {
        setHudHidden((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleResetLocal = (botTotal?: number) => {
    soundEngine.playClick();
    setOnlineRoom(null);
    setOnlineRoomId(null);
    setLocalWinner(null);
    setLocalTurnIndex(0);
    setMatchStats({ snakes: 0, ladders: 0, rolls: 0 });
    setBanner(null);

    const fresh =
      typeof botTotal === 'number'
        ? buildLocalPlayers(myName, myAvatar, botTotal)
        : localPlayers.map((p) => ({ ...p, position: 1 }));
    setLocalPlayers(fresh);
    window.setTimeout(() => {
      sceneRef.current?.syncPlayersImmediate(fresh);
    }, 50);
  };

  const handleStartOfflineMatch = (themeId: BoardThemeId, slots: OfflineSlotConfig[]) => {
    soundEngine.playClick();
    setBoardThemeId(themeId);
    try {
      localStorage.setItem(LOCAL_BOARD_THEME_KEY, themeId);
    } catch {
      // ignore
    }
    setOnlineRoom(null);
    setOnlineRoomId(null);
    setLocalWinner(null);
    setLocalTurnIndex(0);
    setMatchStats({ snakes: 0, ladders: 0, rolls: 0 });
    const players: PlayerState[] = slots.map((s, idx) => ({
      uid: s.id,
      displayName: s.displayName,
      isBot: s.isBot,
      position: 1,
      avatar: s.avatar,
      badgeColor: s.badgeColor,
      joinedAt: idx,
      isReady: true,
    }));
    setLocalPlayers(players);
    setActiveModal('none');
    setShowMainMenu(false);
    const theme = getBoardTheme(themeId);
    const humanCount = slots.filter((s) => !s.isBot).length;
    setBanner({
      text: `${theme.name} · ${humanCount > 1 ? `Mode ${humanCount} Teman Offline` : 'Mode Lawan Bot'}`,
      tone: 'success',
    });
    window.setTimeout(() => {
      sceneRef.current?.syncPlayersImmediate(players);
    }, 60);
    window.setTimeout(() => setBanner(null), 2200);
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign in failed:', err);
      setBanner({ text: 'Gagal masuk dengan Google.', tone: 'danger' });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setOnlineRoom(null);
    setOnlineRoomId(null);
  };

  const handleSaveCustomization = async (name: string, avatar: CharacterAvatar) => {
    setSavingCustom(true);
    try {
      setMyName(name);
      setMyAvatar(avatar);
      saveLocalName(name);
      saveLocalAvatar(avatar);
      setLocalPlayers((prev) =>
        prev.map((p) =>
          p.uid === 'local_p1' ? { ...p, displayName: name, avatar } : p
        )
      );
      if (user) {
        const updated = await saveUserProfileCustomization(user.uid, name, avatar, profile);
        setProfile(updated);
      }
      setActiveModal('none');
      setBanner({ text: 'Karakter 3D berhasil diperbarui.', tone: 'success' });
      window.setTimeout(() => setBanner(null), 1800);
    } catch (err) {
      console.error('Save customization failed:', err);
      setBanner({ text: 'Gagal menyimpan karakter ke cloud.', tone: 'danger' });
    } finally {
      setSavingCustom(false);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.playClick();
  };

  const handleLeaveOnlineRoom = () => {
    setOnlineRoom(null);
    setOnlineRoomId(null);
    setActiveModal('none');
    handleResetLocal(2);
  };

  const canRollNow =
    !animating &&
    !winnerPlayer &&
    (isOnlinePlaying ? isMyOnlineTurn : !localPlayers[localTurnIndex]?.isBot);

  const handleBannerCallback = useCallback(
    (text: string | null, tone: 'neutral' | 'danger' | 'success' = 'neutral') => {
      if (!text) setBanner(null);
      else setBanner({ text, tone });
    },
    []
  );

  const activeTheme = getBoardTheme(isOnlinePlaying ? DEFAULT_BOARD_THEME_ID : boardThemeId);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#162219] text-[#f4efe6]">
      {/* Full-viewport interactive 3D Arena */}
      <GameScene3D
        ref={sceneRef}
        players={displayedPlayers}
        activePlayerUid={activePlayerUid}
        cameraPreset={cameraPreset}
        boardThemeId={activeTheme.id}
        onStatusBanner={handleBannerCallback}
      />

      {/* Main Menu Title Screen (hidden during active match) */}
      {showMainMenu && activeModal === 'none' && (
        <MainMenuOverlay
          boardThemeId={boardThemeId}
          playerName={myName}
          userSignedIn={Boolean(user)}
          profile={profile}
          authLoading={authLoading}
          muted={muted}
          onSelectThemePreview={(themeId) => {
            soundEngine.playClick();
            setBoardThemeId(themeId);
            try {
              localStorage.setItem(LOCAL_BOARD_THEME_KEY, themeId);
            } catch {
              // ignore
            }
          }}
          onQuickPlay={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setShowMainMenu(false);
          }}
          onOpenOffline={() => {
            soundEngine.playClick();
            setActiveModal('offline');
          }}
          onOpenOnline={() => {
            soundEngine.playClick();
            setActiveModal('online');
          }}
          onOpenCustomizer={() => {
            soundEngine.playClick();
            setActiveModal('customizer');
          }}
          onOpenLeaderboard={() => {
            soundEngine.playClick();
            setActiveModal('leaderboard');
          }}
          onToggleMute={toggleMute}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />
      )}

      {/* Minimal Top Bar (shown during gameplay) */}
      {!showMainMenu && (
      <header className="absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-2 sm:gap-6 px-3 sm:px-5 py-2.5 sm:py-3 bg-[#121c15]/88 border-b border-[#2f4234]">
        <button
          onClick={() => {
            soundEngine.playClick();
            setActiveModal('none');
            setShowMainMenu(true);
          }}
          className="font-display text-sm sm:text-lg font-semibold tracking-tight text-amber-100 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Kembali ke Menu Utama"
        >
          <span className="sm:hidden">Ular Tangga</span>
          <span className="hidden sm:inline">Ular Tangga 3D</span>
        </button>

        <nav className="flex items-center gap-1 sm:gap-4 md:gap-5 text-sm font-medium text-[#cdd7c9]">
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveModal('none');
              setShowMainMenu(true);
            }}
            className="hidden md:inline-flex hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Menu
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveModal('offline');
            }}
            className={`inline-flex items-center gap-1.5 p-2 sm:p-0 rounded-lg sm:rounded-none hover:text-amber-300 hover:bg-white/10 sm:hover:bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModal === 'offline' ? 'text-amber-300' : ''
            }`}
            aria-label="Offline & Papan"
            title="Offline & Papan"
          >
            <Layers className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden md:inline">Offline &amp; Papan</span>
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveModal('online');
            }}
            className={`inline-flex items-center gap-1.5 p-2 sm:p-0 rounded-lg sm:rounded-none hover:text-amber-300 hover:bg-white/10 sm:hover:bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModal === 'online' ? 'text-amber-300' : ''
            }`}
            aria-label="Online"
            title="Online"
          >
            <Users className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden md:inline">Online</span>
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveModal('customizer');
            }}
            className={`inline-flex items-center gap-1.5 p-2 sm:p-0 rounded-lg sm:rounded-none hover:text-amber-300 hover:bg-white/10 sm:hover:bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModal === 'customizer' ? 'text-amber-300' : ''
            }`}
            aria-label="Karakter"
            title="Karakter"
          >
            <UserIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden md:inline">Karakter</span>
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveModal('leaderboard');
            }}
            className={`inline-flex items-center gap-1.5 p-2 sm:p-0 rounded-lg sm:rounded-none hover:text-amber-300 hover:bg-white/10 sm:hover:bg-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModal === 'leaderboard' ? 'text-amber-300' : ''
            }`}
            aria-label="Peringkat"
            title="Peringkat"
          >
            <Trophy className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden md:inline">Peringkat</span>
          </button>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            onClick={toggleMute}
            className="p-2 text-[#cbd5c8] hover:text-amber-300 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {user ? (
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#e6dfd1] bg-[#223227] hover:bg-[#2d4233] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Keluar akun Google"
            >
              <span className="hidden sm:inline truncate max-w-[100px]">{profile?.displayName || myName}</span>
              <LogOut className="w-3.5 h-3.5 text-[#9eb098]" />
            </button>
          ) : (
            <button
              onClick={handleSignIn}
              disabled={authLoading}
              className="px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authLoading ? '...' : <><span className="sm:hidden">Masuk</span><span className="hidden sm:inline">Masuk Google</span></>}
            </button>
          )}
        </div>
      </header>
      )}

      {/* Event Banner (Swallow alert, Ladder climb, Bounce, Win) */}
      {!showMainMenu && banner && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30">
          <div
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold shadow-xl border ${
              banner.tone === 'danger'
                ? 'bg-[#450a0a]/92 border-rose-700 text-rose-100'
                : banner.tone === 'success'
                ? 'bg-[#064e3b]/92 border-emerald-600 text-emerald-100'
                : 'bg-[#1a281e]/92 border-[#3a4f3f] text-amber-100'
            }`}
          >
            {banner.text}
          </div>
        </div>
      )}


      {/* Top-Left Compact Board & Players Card (tucked clear of center board) */}
      {!showMainMenu && !hudHidden && (
        <aside className="fixed top-16 left-4 sm:left-5 z-20 w-[194px] h-[102.5px] bg-[#111a14]/88 border border-[#2c3f31] rounded-xl px-3 py-2.5 shadow-lg space-y-2">
          {isOnlinePlaying && onlineRoom ? (
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#26372b] text-[11px] text-[#b2c0ad]">
              <span>Ruang</span>
              <span className="font-mono-num font-semibold text-amber-300">{onlineRoom.roomId}</span>
            </div>
          ) : (
            <button
              onClick={() => setActiveModal('offline')}
              className="w-full flex items-center justify-between gap-2 pb-1.5 border-b border-[#26372b] text-left text-[11px] text-[#b2c0ad] hover:text-amber-200 transition-colors cursor-pointer"
              title="Ubah model papan atau pemain"
            >
              <span className="truncate font-medium text-[#e4ded2]">{activeTheme.name}</span>
              <span className="shrink-0 text-[#8fa18a] font-mono-num">
                {activeTheme.snakes.length}U · {activeTheme.ladders.length}T
              </span>
            </button>
          )}

          {/* Compact Player List (desktop: all players, mobile: active turn highlighted) */}
          <div className="space-y-1">
            {displayedPlayers.map((p) => {
              const isTurn = activePlayerUid === p.uid && !winnerPlayer;
              return (
                <button
                  key={p.uid}
                  onClick={() => sceneRef.current?.focusPlayer(p.uid)}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                    isTurn
                      ? 'bg-[#213226] text-amber-100 font-semibold'
                      : 'text-[#aebba8] hover:bg-[#1a271e] hover:text-[#f4efe6]'
                  }`}
                  title={`Fokus kamera ke ${p.displayName}`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: p.badgeColor }}
                    />
                    <span className="truncate">{p.displayName}</span>
                  </span>
                  <span
                    className={`font-mono-num text-[11px] shrink-0 ${
                      isTurn ? 'text-amber-300' : 'text-[#8ea089]'
                    }`}
                  >
                    {p.position}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Bottom-Left Slim Camera & Match Utility Strip */}
      {!showMainMenu && (
        <div className="fixed bottom-4 left-4 sm:left-5 z-20 flex flex-col items-start gap-2">
          {/* Mobile camera popover */}
          {mobileCamOpen && !hudHidden && (
            <div className="sm:hidden flex flex-col gap-0.5 bg-[#111a14]/94 border border-[#2c3f31] rounded-xl p-1.5 shadow-xl">
              {(
                [
                  { id: 'classic', label: 'Klasik' },
                  { id: 'low', label: 'Rendah' },
                  { id: 'top', label: 'Atas' },
                  { id: 'dramatic', label: 'Sudut' },
                ] as { id: CameraPreset; label: string }[]
              ).map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setCameraPreset(c.id);
                    setMobileCamOpen(false);
                  }}
                  className={`px-3 py-1.5 text-left text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPreset === c.id
                      ? 'bg-[#283c2d] text-amber-200'
                      : 'text-[#b7c5b2] hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1 bg-[#111a14]/88 border border-[#2c3f31] rounded-xl p-1 shadow-lg">
            {!hudHidden && (
              <>
                {/* Desktop camera presets */}
                <div className="hidden sm:flex items-center gap-0.5">
                  <Camera className="w-3.5 h-3.5 text-[#879982] mx-1.5 shrink-0" />
                  {(
                    [
                      { id: 'classic', label: 'Klasik' },
                      { id: 'low', label: 'Rendah' },
                      { id: 'top', label: 'Atas' },
                      { id: 'dramatic', label: 'Sudut' },
                    ] as { id: CameraPreset; label: string }[]
                  ).map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setCameraPreset(c.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        cameraPreset === c.id
                          ? 'bg-[#26382b] text-amber-200'
                          : 'text-[#a5b59f] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                {/* Mobile camera toggle button */}
                <button
                  onClick={() => setMobileCamOpen((v) => !v)}
                  className={`sm:hidden p-2 rounded-lg transition-colors cursor-pointer ${
                    mobileCamOpen
                      ? 'bg-[#26382b] text-amber-200'
                      : 'text-[#b7c5b2] hover:text-white'
                  }`}
                  aria-label="Ubah sudut kamera"
                >
                  <Camera className="w-4 h-4" />
                </button>

                <span className="w-px h-5 bg-[#2a3b2e] mx-0.5" aria-hidden="true" />

                {isOnlinePlaying ? (
                  <button
                    onClick={handleLeaveOnlineRoom}
                    className="px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-950/70 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Keluar
                  </button>
                ) : (
                  <button
                    onClick={() => handleResetLocal()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#d2dad0] hover:text-amber-200 hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    title="Mulai ulang permainan"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Ulang</span>
                  </button>
                )}

                <span className="w-px h-5 bg-[#2a3b2e] mx-0.5" aria-hidden="true" />
              </>
            )}

            <button
              onClick={() => {
                setHudHidden((h) => !h);
                setMobileCamOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-[#9eb098] hover:text-amber-200 hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              title={hudHidden ? 'Tampilkan panel (H)' : 'Sembunyikan panel (H)'}
              aria-label={hudHidden ? 'Tampilkan panel' : 'Sembunyikan panel'}
            >
              {hudHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              {hudHidden && <span>Panel</span>}
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Right Floating Dice Action Cluster */}
      {!showMainMenu && !hudHidden && (
        <div className="fixed bottom-4 right-4 sm:right-5 z-20 flex flex-col items-end gap-1.5">
          {activePlayer && !winnerPlayer && (
            <div className="text-[11px] font-medium text-[#dde4d8] bg-[#0e1711]/72 px-2.5 py-0.5 rounded-md whitespace-nowrap">
              Giliran <span className="text-amber-300 font-semibold">{activePlayer.displayName}</span>
            </div>
          )}
          <div className="flex items-center gap-2 bg-[#111a14]/92 border border-[#3a4f3f] rounded-2xl p-1.5 shadow-2xl">
            <div
              className="w-10 h-10 rounded-xl bg-[#f5eedc] text-[#1f1916] font-mono-num text-lg font-bold flex items-center justify-center border border-[#c5b493] shrink-0"
              aria-label={`Hasil dadu ${lastDice}`}
            >
              {lastDice}
            </div>
            <button
              onClick={handleRollDice}
              disabled={!canRollNow}
              className="inline-flex items-center gap-2 px-4 sm:px-5 h-10 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-45 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Dices className="w-4 h-4" />
              {animating
                ? 'Bergerak...'
                : isOnlinePlaying && !isMyOnlineTurn
                ? 'Tunggu Lawan'
                : 'Lempar Dadu'}
            </button>
          </div>
        </div>
      )}

      {/* Victory Dialog */}
      {!showMainMenu && winnerPlayer && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md bg-[#1d2b21] border border-amber-600/60 rounded-2xl p-6 text-center space-y-5 shadow-2xl">
            <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
            <div>
              <h2 className="font-display text-3xl font-semibold text-amber-100">
                {winnerPlayer.displayName} Menang!
              </h2>
              <p className="text-sm text-[#b9c6b4] mt-1">
                Berhasil menaklukkan {activeTheme.name} dan mencapai petak 100.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#314436]">
              <div>
                <div className="font-mono-num text-xl font-semibold text-[#f7f2e8]">
                  {matchStats.rolls}
                </div>
                <div className="text-xs text-[#9eb098]">Lemparan</div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-semibold text-rose-300">
                  {matchStats.snakes}
                </div>
                <div className="text-xs text-[#9eb098]">Ditelan Ular</div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-semibold text-emerald-300">
                  {matchStats.ladders}
                </div>
                <div className="text-xs text-[#9eb098]">Tangga</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {!isOnlinePlaying && (
                <>
                  <button
                    onClick={() => handleResetLocal()}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Main Lagi
                  </button>
                  <button
                    onClick={() => setActiveModal('offline')}
                    className="px-4 py-2 bg-[#2b3f30] hover:bg-[#36503d] text-[#f4efe6] text-sm font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    Ganti Papan / Pemain
                  </button>
                </>
              )}
              {isOnlinePlaying && (
                <button
                  onClick={handleLeaveOnlineRoom}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Kembali ke Arena
                </button>
              )}
              <button
                onClick={() => setActiveModal('leaderboard')}
                className="px-4 py-2 bg-[#141f17] hover:bg-[#223326] text-amber-200 text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                Peringkat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {activeModal === 'offline' && (
        <OfflineSetupModal
          initialThemeId={boardThemeId}
          player1Name={myName}
          player1Avatar={myAvatar}
          onStartMatch={handleStartOfflineMatch}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'customizer' && (
        <CustomizerModal
          initialName={myName}
          initialAvatar={myAvatar}
          saving={savingCustom}
          onSave={handleSaveCustomization}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'leaderboard' && (
        <LeaderboardModal
          currentUid={user?.uid ?? null}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'online' && (
        <OnlineLobbyModal
          profile={profile}
          activeRoom={onlineRoom}
          authLoading={authLoading}
          onSignIn={handleSignIn}
          onRoomJoined={(room) => {
            setOnlineRoom(room);
            setOnlineRoomId(room.roomId);
            statsRecordedRoomRef.current = null;
          }}
          onLeaveRoom={handleLeaveOnlineRoom}
          onClose={() => setActiveModal('none')}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
