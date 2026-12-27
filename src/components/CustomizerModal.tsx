import { useState } from 'react';
import { Dices, Save, X } from 'lucide-react';
import { AccessoryType, CharacterAvatar, HairStyle, OutfitStyle } from '../types/game';
import { AvatarPreview3D } from './AvatarPreview3D';

interface CustomizerModalProps {
  initialName: string;
  initialAvatar: CharacterAvatar;
  saving?: boolean;
  onSave: (name: string, avatar: CharacterAvatar) => Promise<void> | void;
  onClose: () => void;
}

const SKIN_COLORS = ['#f6d5b8', '#e8b991', '#d9a074', '#c68642', '#9b6030', '#6b3f20'];
const HAIR_COLORS = ['#171311', '#3b2619', '#6b4226', '#9a6b3e', '#d4a359', '#991b1b', '#475569'];
const SHIRT_COLORS = ['#c2410c', '#0369a1', '#0f766e', '#9d174d', '#b45309', '#3f6212', '#4338ca', '#1e293b'];
const PANTS_COLORS = ['#1e293b', '#292524', '#334155', '#422006', '#1e3a5f', '#14532d'];
const SHOE_COLORS = ['#1c1917', '#3f2e21', '#7c2d12', '#e2e8f0', '#92400e'];
const ACC_COLORS = ['#f59e0b', '#dc2626', '#0284c7', '#10b981', '#e2e8f0', '#7c3aed'];

const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'short', label: 'Pendek' },
  { id: 'spiky', label: 'Tajam' },
  { id: 'curly', label: 'Keriting' },
  { id: 'bun', label: 'Sanggul' },
  { id: 'ponytail', label: 'Kuncir' },
  { id: 'bald', label: 'Polos' },
];

const OUTFIT_STYLES: { id: OutfitStyle; label: string }[] = [
  { id: 'explorer', label: 'Penjelajah' },
  { id: 'batik', label: 'Batik' },
  { id: 'royal', label: 'Kerajaan' },
  { id: 'sport', label: 'Olahraga' },
];

const ACCESSORIES: { id: AccessoryType; label: string }[] = [
  { id: 'none', label: 'Tanpa' },
  { id: 'cap', label: 'Topi' },
  { id: 'crown', label: 'Mahkota' },
  { id: 'headband', label: 'Ikat Kepala' },
  { id: 'sunhat', label: 'Topi Rimba' },
  { id: 'glasses', label: 'Kacamata' },
  { id: 'backpack', label: 'Ransel' },
];

function SwatchRow({
  label,
  colors,
  value,
  onChange,
}: {
  label: string;
  colors: string[];
  value: string;
  onChange: (c: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-[#c8d1c4]">{label}</div>
      <div className="flex flex-wrap gap-2">
        {colors.map((hex) => {
          const active = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              onClick={() => onChange(hex)}
              style={{ backgroundColor: hex }}
              className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                active
                  ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#1d2b21] scale-110'
                  : 'opacity-85 hover:opacity-100 hover:scale-105'
              }`}
              aria-label={`Pilih warna ${hex}`}
            />
          );
        })}
      </div>
    </div>
  );
}

export function CustomizerModal({
  initialName,
  initialAvatar,
  saving = false,
  onSave,
  onClose,
}: CustomizerModalProps) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<CharacterAvatar>(initialAvatar);

  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

  const handleRandomize = () => {
    setAvatar({
      skinColor: pick(SKIN_COLORS),
      hairStyle: pick(HAIR_STYLES).id,
      hairColor: pick(HAIR_COLORS),
      shirtColor: pick(SHIRT_COLORS),
      pantsColor: pick(PANTS_COLORS),
      shoeColor: pick(SHOE_COLORS),
      accessory: pick(ACCESSORIES).id,
      accessoryColor: pick(ACC_COLORS),
      outfitStyle: pick(OUTFIT_STYLES).id,
      scaleHeight: Number((0.92 + Math.random() * 0.18).toFixed(2)),
    });
  };

  const handleSubmit = async () => {
    await onSave(name.trim() || 'Petualang', avatar);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#1d2b21] border border-[#3a4f3f] rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#314436]">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f7f2e8]">
              Kustomisasi Karakter 3D
            </h2>
            <p className="text-xs text-[#b0bda9] mt-0.5">
              Putar model 3D untuk melihat detail pakaian, rambut, dan aksesori.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#b8c4b2] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Tutup kustomisasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
          {/* Left: Live 3D Turntable */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <div className="h-[300px] md:h-[360px] w-full rounded-xl border border-[#314436] overflow-hidden bg-[#162219]">
              <AvatarPreview3D avatar={avatar} badgeColor={avatar.shirtColor} />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#c8d1c4]">
                Nama Pemain
              </label>
              <input
                type="text"
                maxLength={32}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masukkan nama panggilan"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#141f17] border border-[#3a4f3f] text-sm text-[#f4efe6] placeholder:text-[#70806c] focus:outline-none focus:border-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={handleRandomize}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#27392c] hover:bg-[#314737] text-sm font-medium text-[#e6dfd1] transition-colors cursor-pointer"
            >
              <Dices className="w-4 h-4" />
              Acak Penampilan
            </button>
          </div>

          {/* Right: Customization controls */}
          <div className="md:col-span-7 space-y-5">
            <SwatchRow
              label="Warna Kulit"
              colors={SKIN_COLORS}
              value={avatar.skinColor}
              onChange={(c) => setAvatar((a) => ({ ...a, skinColor: c }))}
            />

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#c8d1c4]">Gaya Rambut</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {HAIR_STYLES.map((hs) => (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => setAvatar((a) => ({ ...a, hairStyle: hs.id }))}
                    className={`px-2 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      avatar.hairStyle === hs.id
                        ? 'bg-amber-600 text-white'
                        : 'bg-[#141f17] text-[#c8d1c4] hover:bg-[#27392c]'
                    }`}
                  >
                    {hs.label}
                  </button>
                ))}
              </div>
            </div>

            <SwatchRow
              label="Warna Rambut"
              colors={HAIR_COLORS}
              value={avatar.hairColor}
              onChange={(c) => setAvatar((a) => ({ ...a, hairColor: c }))}
            />

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#c8d1c4]">Model Pakaian</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {OUTFIT_STYLES.map((os) => (
                  <button
                    key={os.id}
                    type="button"
                    onClick={() => setAvatar((a) => ({ ...a, outfitStyle: os.id }))}
                    className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      avatar.outfitStyle === os.id
                        ? 'bg-amber-600 text-white'
                        : 'bg-[#141f17] text-[#c8d1c4] hover:bg-[#27392c]'
                    }`}
                  >
                    {os.label}
                  </button>
                ))}
              </div>
            </div>

            <SwatchRow
              label="Warna Baju"
              colors={SHIRT_COLORS}
              value={avatar.shirtColor}
              onChange={(c) => setAvatar((a) => ({ ...a, shirtColor: c }))}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SwatchRow
                label="Warna Celana"
                colors={PANTS_COLORS}
                value={avatar.pantsColor}
                onChange={(c) => setAvatar((a) => ({ ...a, pantsColor: c }))}
              />
              <SwatchRow
                label="Warna Sepatu"
                colors={SHOE_COLORS}
                value={avatar.shoeColor}
                onChange={(c) => setAvatar((a) => ({ ...a, shoeColor: c }))}
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#c8d1c4]">Aksesori</div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {ACCESSORIES.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setAvatar((a) => ({ ...a, accessory: acc.id }))}
                    className={`px-2 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      avatar.accessory === acc.id
                        ? 'bg-amber-600 text-white'
                        : 'bg-[#141f17] text-[#c8d1c4] hover:bg-[#27392c]'
                    }`}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            {avatar.accessory !== 'none' && avatar.accessory !== 'glasses' && (
              <SwatchRow
                label="Warna Aksesori"
                colors={ACC_COLORS}
                value={avatar.accessoryColor}
                onChange={(c) => setAvatar((a) => ({ ...a, accessoryColor: c }))}
              />
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-[#c8d1c4]">
                <span>Tinggi Karakter</span>
                <span className="font-mono-num text-amber-300">
                  {Math.round(avatar.scaleHeight * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.9}
                max={1.15}
                step={0.01}
                value={avatar.scaleHeight}
                onChange={(e) =>
                  setAvatar((a) => ({ ...a, scaleHeight: parseFloat(e.target.value) }))
                }
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#314436] bg-[#18241c]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#c8d1c4] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Karakter'}
          </button>
        </div>
      </div>
    </div>
  );
}
