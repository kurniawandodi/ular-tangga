import {
  Layers,
  LogIn,
  LogOut,
  Play,
  Trophy,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BOARD_THEMES } from '../lib/boardConfig';
import { BoardThemeId, UserProfile } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuOverlayProps {
  boardThemeId: BoardThemeId;
  playerName: string;
  userSignedIn: boolean;
  profile: UserProfile | null;
  authLoading: boolean;
  muted: boolean;
  onSelectThemePreview: (themeId: BoardThemeId) => void;
  onQuickPlay: () => void;
  onOpenOffline: () => void;
  onOpenOnline: () => void;
  onOpenCustomizer: () => void;
  onOpenLeaderboard: () => void;
  onToggleMute: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function MainMenuOverlay({
  boardThemeId,
  playerName,
  userSignedIn,
  profile,
  authLoading,
  muted,
  onSelectThemePreview,
  onQuickPlay,
  onOpenOffline,
  onOpenOnline,
  onOpenCustomizer,
  onOpenLeaderboard,
  onToggleMute,
  onSignIn,
  onSignOut,
}: MainMenuOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#0e1711]/92 via-[#0e1711]/62 to-transparent pointer-events-none">
      {/* Top quiet utility strip */}
      <div className="flex items-center justify-between px-6 sm:px-10 pt-6 pointer-events-auto">
        <div className="text-xs font-medium text-[#b8c4b2]">
          {userSignedIn && profile ? (
            <span>
              {profile.displayName} · Elo{' '}
              <span className="font-mono-num text-amber-300 font-semibold">{profile.elo}</span>
            </span>
          ) : (
            <span>Pemain: {playerName}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d6ded2] bg-[#142018]/90 hover:bg-[#1f3025] border border-[#324637] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{muted ? 'Bisu' : 'Suara'}</span>
          </button>

          {userSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d6ded2] bg-[#142018]/90 hover:bg-[#1f3025] border border-[#324637] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              {authLoading ? 'Masuk...' : 'Masuk Google'}
            </button>
          )}
        </div>
      </div>

      {/* Main Left-Aligned Title & Navigation Actions */}
      <div className="px-6 sm:px-10 max-w-lg pointer-events-auto space-y-7">
        <div className="space-y-2.5">
          <h1
            className="font-display font-semibold text-amber-100 leading-[1.06] tracking-tight"
            style={{ fontSize: 'clamp(2.5rem, 5vw, 4rem)', textWrap: 'balance' }}
          >
            Ular Tangga 3D
          </h1>
          <p className="text-sm sm:text-base text-[#cbd5c8] max-w-md leading-relaxed">
            Lempar dadu, daki tangga, dan rasakan serunya animasi ditelan ular 3D. Main sendiri,
            bersama teman offline, atau online peringkat global.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 max-w-xs">
          <button
            type="button"
            onClick={onQuickPlay}
            className="flex items-center justify-center gap-2.5 px-6 py-3.5 bg-amber-600 hover:bg-amber-500 text-white text-base font-semibold rounded-xl shadow-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" />
            Main Sekarang
          </button>

          <button
            type="button"
            onClick={onOpenOffline}
            className="flex items-center justify-between px-4 py-3 bg-[#152119]/92 hover:bg-[#1f3025] border border-[#324637] hover:border-amber-500/60 text-sm font-medium text-[#f4efe6] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-amber-400" />
              Main Offline &amp; Papan
            </span>
            <span className="text-[11px] text-[#9eb098]">2–4 Pemain</span>
          </button>

          <button
            type="button"
            onClick={onOpenOnline}
            className="flex items-center justify-between px-4 py-3 bg-[#152119]/92 hover:bg-[#1f3025] border border-[#324637] hover:border-amber-500/60 text-sm font-medium text-[#f4efe6] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-2.5">
              <Users className="w-4 h-4 text-emerald-400" />
              Multiplayer Online
            </span>
            <span className="text-[11px] text-[#9eb098]">Ruang Kode</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenCustomizer}
              className="flex items-center justify-center gap-2 px-3 py-2.5 bg-[#152119]/92 hover:bg-[#1f3025] border border-[#324637] hover:border-amber-500/60 text-sm font-medium text-[#f4efe6] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserIcon className="w-4 h-4 text-amber-300" />
              Karakter
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex items-center justify-center gap-2 px-3 py-2.5 bg-[#152119]/92 hover:bg-[#1f3025] border border-[#324637] hover:border-amber-500/60 text-sm font-medium text-[#f4efe6] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4 text-amber-300" />
              Peringkat
            </button>
          </div>
        </div>

        {/* Compact Board Theme Switcher tucked neatly in the left column */}
        <div className="space-y-2 max-w-xs pt-1">
          <div className="text-xs font-medium text-[#a8b6a2]">
            Model Papan 3D
          </div>
          <div className="grid grid-cols-2 gap-2">
            {BOARD_THEMES.map((t) => {
              const active = boardThemeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectThemePreview(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#25372a] border-amber-500 text-amber-100'
                      : 'bg-[#121c15]/88 border-[#314436] text-[#c2cec0] hover:border-[#4b6752] hover:text-white'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm border border-black/30 shrink-0"
                    style={{ backgroundColor: t.swatchDark }}
                  />
                  <span className="truncate">{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Minimal Bottom Hint */}
      <div className="px-6 sm:px-10 pb-5 flex justify-end pointer-events-none">
        <div className="text-xs text-[#b5c2b0]/85 bg-[#0e1711]/55 px-3 py-1 rounded-lg">
          Seret layar untuk memutar kamera 3D
        </div>
      </div>
    </div>
  );
}
