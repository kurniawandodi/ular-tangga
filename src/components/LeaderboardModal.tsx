import { useEffect, useState } from 'react';
import { RefreshCw, Trophy, X } from 'lucide-react';
import { fetchGlobalLeaderboard } from '../lib/gameService';
import { LeaderboardEntry } from '../types/game';

interface LeaderboardModalProps {
  currentUid: string | null;
  onClose: () => void;
}

export function LeaderboardModal({ currentUid, onClose }: LeaderboardModalProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGlobalLeaderboard();
      setEntries(data);
    } catch (err) {
      setError('Gagal memuat peringkat global. Pastikan koneksi stabil.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl max-h-[85vh] bg-[#1d2b21] border border-[#3a4f3f] rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#314436]">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#f7f2e8]">
                Peringkat Global
              </h2>
              <p className="text-xs text-[#b0bda9]">
                Klasemen pemain berdasarkan rating Elo dan kemenangan.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={load}
              className="p-2 text-[#b8c4b2] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Muat ulang peringkat"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-[#b8c4b2] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Tutup peringkat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="py-12 text-center text-sm text-[#b0bda9]">
              Memuat klasemen global...
            </div>
          ) : error ? (
            <div className="py-12 text-center text-sm text-rose-300">
              {error}
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm text-[#e6dfd1]">Belum ada pemain tercatat di peringkat global.</p>
              <p className="text-xs text-[#9aa894]">
                Masuk dengan akun Google dan menangkan pertandingan pertama Anda!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#314436] text-xs font-medium text-[#9eb098]">
                    <th className="py-3 pr-3">Peringkat</th>
                    <th className="py-3 px-3">Pemain</th>
                    <th className="py-3 px-3 text-right">Elo</th>
                    <th className="py-3 px-3 text-right">Menang / Main</th>
                    <th className="py-3 px-3 text-right">Ditelan Ular</th>
                    <th className="py-3 pl-3 text-right">Tangga</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#29392d] text-sm">
                  {entries.map((entry, idx) => {
                    const isMe = currentUid !== null && entry.uid === currentUid;
                    return (
                      <tr
                        key={entry.uid}
                        className={isMe ? 'bg-amber-600/15' : 'hover:bg-white/[0.03]'}
                      >
                        <td className="py-3.5 pr-3 font-mono-num font-semibold text-amber-300">
                          #{idx + 1}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: entry.shirtColor || '#ea580c' }}
                            />
                            <span className="font-medium text-[#f4efe6] truncate max-w-[180px]">
                              {entry.displayName}
                              {isMe ? ' (Anda)' : ''}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-num font-semibold text-[#f7f2e8]">
                          {entry.elo}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-num text-[#cbd5c8]">
                          {entry.wins} / {entry.gamesPlayed}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-num text-rose-300">
                          {entry.snakesSwallowed}
                        </td>
                        <td className="py-3.5 pl-3 text-right font-mono-num text-emerald-300">
                          {entry.laddersClimbed}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
