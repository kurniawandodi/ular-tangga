import { useEffect, useState } from 'react';
import { Check, Copy, LogIn, Play, RefreshCw, Users, X } from 'lucide-react';
import {
  createOnlineRoom,
  joinOnlineRoom,
  listWaitingPublicRooms,
  startOnlineRoom,
} from '../lib/gameService';
import { GameRoom, UserProfile } from '../types/game';

interface OnlineLobbyModalProps {
  profile: UserProfile | null;
  activeRoom: GameRoom | null;
  authLoading: boolean;
  onSignIn: () => Promise<void>;
  onRoomJoined: (room: GameRoom) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function OnlineLobbyModal({
  profile,
  activeRoom,
  authLoading,
  onSignIn,
  onRoomJoined,
  onLeaveRoom,
  onClose,
}: OnlineLobbyModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(2);
  const [isPublic, setIsPublic] = useState(true);
  const [publicRooms, setPublicRooms] = useState<GameRoom[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const refreshRooms = async () => {
    if (!profile) return;
    try {
      const list = await listWaitingPublicRooms();
      setPublicRooms(list);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (profile && !activeRoom) {
      void refreshRooms();
    }
  }, [profile, activeRoom]);

  const handleCreate = async () => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    try {
      const room = await createOnlineRoom(profile, maxPlayers, isPublic);
      onRoomJoined(room);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat ruangan.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (codeOverride?: string) => {
    if (!profile) return;
    const code = (codeOverride ?? joinCode).trim().toUpperCase();
    if (!code) {
      setError('Masukkan kode ruangan 6 karakter.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const room = await joinOnlineRoom(code, profile);
      onRoomJoined(room);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal bergabung ke ruangan.');
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    if (!activeRoom) return;
    setBusy(true);
    setError(null);
    try {
      await startOnlineRoom(activeRoom.roomId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai permainan.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    if (!activeRoom) return;
    void navigator.clipboard.writeText(activeRoom.roomId).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#1d2b21] border border-[#3a4f3f] rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#314436]">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#f7f2e8]">
                Multiplayer Online
              </h2>
              <p className="text-xs text-[#b0bda9]">
                Main bersama teman secara real-time dengan sinkronisasi animasi 3D.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#b8c4b2] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Tutup lobi online"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {!profile ? (
            <div className="py-10 text-center space-y-4">
              <p className="text-sm text-[#e6dfd1] max-w-md mx-auto">
                Masuk dengan akun Google untuk membuat ruangan online, bergabung bersama teman,
                dan menyimpan peringkat global serta kustomisasi karakter Anda.
              </p>
              <button
                onClick={onSignIn}
                disabled={authLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {authLoading ? 'Menghubungkan...' : 'Masuk dengan Google'}
              </button>
            </div>
          ) : activeRoom && activeRoom.status === 'waiting' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#141f17] border border-[#314436]">
                <div>
                  <div className="text-xs text-[#9eb098]">Kode Ruangan</div>
                  <div className="font-mono-num text-3xl font-semibold tracking-widest text-amber-300 mt-0.5">
                    {activeRoom.roomId}
                  </div>
                </div>
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#27392c] hover:bg-[#324a39] text-sm font-medium text-[#f4efe6] transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Disalin' : 'Salin Kode'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-[#c8d1c4]">
                  Pemain Bergabung ({activeRoom.playerIds.length} / {activeRoom.maxPlayers})
                </div>
                <div className="divide-y divide-[#2c3e30] border border-[#314436] rounded-xl overflow-hidden">
                  {activeRoom.playerIds.map((uid) => {
                    const p = activeRoom.players[uid];
                    if (!p) return null;
                    return (
                      <div key={uid} className="flex items-center justify-between px-4 py-3 bg-[#17231b]">
                        <div className="flex items-center gap-3">
                          <span
                            className="w-3.5 h-3.5 rounded-sm shrink-0"
                            style={{ backgroundColor: p.badgeColor }}
                          />
                          <span className="text-sm font-medium text-[#f4efe6]">
                            {p.displayName}
                          </span>
                        </div>
                        <span className="text-xs text-[#a5b59f]">
                          {uid === activeRoom.hostId ? 'Tuan Rumah' : 'Siap'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {error && <p className="text-xs text-rose-300">{error}</p>}

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  onClick={onLeaveRoom}
                  className="px-4 py-2 text-sm text-[#cbd5c8] hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  Keluar Ruangan
                </button>
                {activeRoom.hostId === profile.uid ? (
                  <button
                    onClick={handleStart}
                    disabled={busy || activeRoom.playerIds.length < 2}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    {activeRoom.playerIds.length < 2
                      ? 'Menunggu Pemain Lain...'
                      : 'Mulai Pertandingan'}
                  </button>
                ) : (
                  <span className="text-xs text-[#a8b6a2]">
                    Menunggu tuan rumah memulai permainan...
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {error && (
                <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800/60 text-xs text-rose-200">
                  {error}
                </div>
              )}

              {/* Create Room */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#f4efe6]">Buat Ruangan Baru</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#9eb098] mb-1">Maks. Pemain</label>
                    <div className="flex gap-1.5">
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setMaxPlayers(n)}
                          className={`flex-1 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                            maxPlayers === n
                              ? 'bg-amber-600 text-white'
                              : 'bg-[#141f17] text-[#c8d1c4] hover:bg-[#27392c]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#9eb098] mb-1">Akses Ruangan</label>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPublic(true)}
                        className={`flex-1 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                          isPublic
                            ? 'bg-amber-600 text-white'
                            : 'bg-[#141f17] text-[#c8d1c4] hover:bg-[#27392c]'
                        }`}
                      >
                        Publik
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPublic(false)}
                        className={`flex-1 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                          !isPublic
                            ? 'bg-amber-600 text-white'
                            : 'bg-[#141f17] text-[#c8d1c4] hover:bg-[#27392c]'
                        }`}
                      >
                        Privat
                      </button>
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCreate}
                      className="w-full py-2 px-4 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Buat Ruangan
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#314436]" />

              {/* Join by code */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#f4efe6]">Gabung dengan Kode</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: A7K9P2"
                    className="flex-1 px-3.5 py-2 rounded-lg bg-[#141f17] border border-[#3a4f3f] font-mono-num uppercase text-sm text-[#f4efe6] placeholder:text-[#6f7e6b] focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleJoin()}
                    className="px-5 py-2 bg-[#2b3f30] hover:bg-[#36503d] disabled:opacity-50 text-sm font-medium text-[#f4efe6] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Gabung
                  </button>
                </div>
              </div>

              {/* Public waiting rooms */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#f4efe6]">Ruangan Publik Terbuka</h3>
                  <button
                    type="button"
                    onClick={refreshRooms}
                    className="inline-flex items-center gap-1.5 text-xs text-[#a5b59f] hover:text-amber-300 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Segarkan
                  </button>
                </div>
                {publicRooms.length === 0 ? (
                  <p className="text-xs text-[#91a18b] py-4">
                    Belum ada ruangan publik yang menunggu pemain. Silakan buat ruangan baru.
                  </p>
                ) : (
                  <div className="divide-y divide-[#29392d] border border-[#314436] rounded-xl overflow-hidden">
                    {publicRooms.map((r) => (
                      <div
                        key={r.roomId}
                        className="flex items-center justify-between px-4 py-3 bg-[#17231b]"
                      >
                        <div>
                          <div className="font-mono-num text-sm font-semibold text-amber-300">
                            {r.roomId}
                          </div>
                          <div className="text-xs text-[#a0b09b]">
                            {r.players[r.hostId]?.displayName || 'Pemain'} · {r.playerIds.length}/{r.maxPlayers} pemain
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy || r.playerIds.length >= r.maxPlayers}
                          onClick={() => handleJoin(r.roomId)}
                          className="px-3.5 py-1.5 text-xs font-medium bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white rounded-lg cursor-pointer"
                        >
                          Masuk
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
