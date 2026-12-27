import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else {
            setShowGuide(true);
          }
        }}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#e4ded2] bg-[#142018]/90 hover:bg-[#1f3025] border border-[#324637] hover:border-amber-500/60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        title="Pasang sebagai aplikasi di HP atau desktop"
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 text-amber-400" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 text-amber-400" />
        )}
        <span>Pasang App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md bg-[#162219] border border-[#324637] rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Ikon Ular Tangga 3D"
                  className="w-12 h-12 rounded-xl border border-[#324637] shrink-0"
                />
                <div>
                  <h2 className="font-display text-xl font-semibold text-amber-100">
                    Pasang Ular Tangga 3D
                  </h2>
                  <p className="text-xs text-[#9eb098]">
                    Berjalan layar penuh dan bisa dimainkan offline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-[#9eb098] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-sm text-[#d4ddd0] list-decimal list-inside">
                <li>Buka game ini di browser <strong>Safari</strong>.</li>
                <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah.</li>
                <li>Pilih <strong>Tambahkan ke Layar Utama</strong>, lalu ketuk <strong>Tambah</strong>.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm text-[#d4ddd0]">
                <div>
                  <p className="font-semibold text-amber-200 mb-1">Pasang langsung di Android (Chrome):</p>
                  <ol className="space-y-1 text-xs text-[#c2cec0] list-decimal list-inside">
                    <li>Buka alamat game publik di browser <strong>Chrome</strong>.</li>
                    <li>Ketuk ikon menu <strong>⋮</strong> di kanan atas.</li>
                    <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
                  </ol>
                </div>
                <div className="pt-2 border-t border-[#2a3b2e]">
                  <p className="font-semibold text-amber-200 mb-1">Ubah menjadi file APK:</p>
                  <p className="text-xs text-[#c2cec0] leading-relaxed">
                    Setelah dipublikasikan ke URL publik, tempel URL tersebut di{' '}
                    <span className="font-mono-num text-amber-300">pwabuilder.com</span> lalu pilih{' '}
                    <strong>Package for Stores → Android</strong> untuk mengunduh file <span className="font-mono-num">.apk</span> / <span className="font-mono-num">.aab</span> siap pasang.
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition-colors cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 right-4 sm:right-5 z-40 px-3 py-1.5 rounded-lg bg-[#2f2312]/95 border border-amber-500/60 text-xs font-medium text-amber-100 shadow-lg">
      Mode offline — permainan lokal tetap tersedia
    </div>
  );
}
