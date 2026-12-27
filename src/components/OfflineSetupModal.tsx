import { useState } from 'react';
import { Bot, Dices, Layers, Play, User as UserIcon, Users, X } from 'lucide-react';
import { BOARD_THEMES } from '../lib/boardConfig';
import {
  AccessoryType,
  BoardThemeId,
  BOT_PRESETS,
  CharacterAvatar,
  HairStyle,
  OfflineSlotConfig,
  OutfitStyle,
  PLAYER_BADGE_COLORS,
} from '../types/game';

interface OfflineSetupModalProps {
  initialThemeId: BoardThemeId;
  player1Name: string;
  player1Avatar: CharacterAvatar;
  onStartMatch: (themeId: BoardThemeId, slots: OfflineSlotConfig[]) => void;
  onClose: () => void;
}

const SHIRT_PALETTE = ['#c2410c', '#0284c7', '#be185d', '#0f766e', '#b45309', '#4338ca', '#3f6212'];
const SKIN_PALETTE = ['#f6d5b8', '#e8b991', '#d9a074', '#c68642', '#9b6030'];
const HAIR_STYLES: HairStyle[] = ['short', 'spiky', 'curly', 'bun', 'ponytail'];
const OUTFITS: OutfitStyle[] = ['explorer', 'batik', 'royal', 'sport'];
const ACCESSORIES: AccessoryType[] = ['cap', 'crown', 'headband', 'sunhat', 'glasses', 'backpack', 'none'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function OfflineSetupModal({
  initialThemeId,
  player1Name,
  player1Avatar,
  onStartMatch,
  onClose,
}: OfflineSetupModalProps) {
  const [selectedTheme, setSelectedTheme] = useState<BoardThemeId>(initialThemeId);
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);

  const [slots, setSlots] = useState<OfflineSlotConfig[]>(() => [
    {
      id: 'offline_p1',
      displayName: player1Name || 'Player 1',
      isBot: false,
      badgeColor: PLAYER_BADGE_COLORS[0],
      avatar: player1Avatar,
    },
    {
      id: 'offline_p2',
      displayName: 'Player 2',
      isBot: false,
      badgeColor: PLAYER_BADGE_COLORS[1],
      avatar: { ...BOT_PRESETS[0].avatar },
    },
    {
      id: 'offline_p3',
      displayName: 'Player 3',
      isBot: false,
      badgeColor: PLAYER_BADGE_COLORS[2],
      avatar: { ...BOT_PRESETS[1].avatar },
    },
    {
      id: 'offline_p4',
      displayName: 'Player 4',
      isBot: false,
      badgeColor: PLAYER_BADGE_COLORS[3],
      avatar: { ...BOT_PRESETS[2].avatar },
    },
  ]);

  const updateSlot = (idx: number, patch: Partial<OfflineSlotConfig>) => {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const cycleShirtColor = (idx: number) => {
    setSlots((prev) =>
      prev.map((s, i) => {
        if (i !== idx) return s;
        const cur = SHIRT_PALETTE.indexOf(s.avatar.shirtColor);
        const nextHex = SHIRT_PALETTE[(cur + 1) % SHIRT_PALETTE.length];
        return { ...s, badgeColor: nextHex, avatar: { ...s.avatar, shirtColor: nextHex } };
      })
    );
  };

  const randomizeSlotLook = (idx: number) => {
    setSlots((prev) =>
      prev.map((s, i) => {
        if (i !== idx) return s;
        const nextShirt = pick(SHIRT_PALETTE);
        return {
          ...s,
          badgeColor: nextShirt,
          avatar: {
            ...s.avatar,
            skinColor: pick(SKIN_PALETTE),
            hairStyle: pick(HAIR_STYLES),
            shirtColor: nextShirt,
            outfitStyle: pick(OUTFITS),
            accessory: pick(ACCESSORIES),
          },
        };
      })
    );
  };

  const handleStart = () => {
    const active = slots.slice(0, playerCount).map((s, idx) => ({
      ...s,
      displayName: s.displayName.trim() || `Player ${idx + 1}`,
    }));
    onStartMatch(selectedTheme, active);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#1d2b21] border border-[#3a4f3f] rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#314436]">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#f7f2e8]">
                Main Offline &amp; Pilih Papan
              </h2>
              <p className="text-xs text-[#b0bda9]">
                Atur model papan, susunan ular tangga, dan main bergantian bersama teman di satu perangkat.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#b8c4b2] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Tutup pengaturan offline"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 1. Board Model & Snakes/Ladders Layout */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#f4efe6]">
              <Layers className="w-4 h-4 text-amber-400" />
              Pilih Model Papan &amp; Susunan Ular Tangga
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {BOARD_THEMES.map((theme) => {
                const active = selectedTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSelectedTheme(theme.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-2.5 ${
                      active
                        ? 'bg-[#283c2d] border-amber-500 ring-1 ring-amber-500/50'
                        : 'bg-[#152018] border-[#314436] hover:border-[#4b6752]'
                    }`}
                  >
                    {/* Miniature checkerboard theme swatch */}
                    <div className="grid grid-cols-4 grid-rows-2 h-10 rounded-lg overflow-hidden border border-black/30">
                      {Array.from({ length: 8 }).map((_, cellIdx) => {
                        const isDark = (Math.floor(cellIdx / 4) + (cellIdx % 4)) % 2 === 1;
                        return (
                          <div
                            key={cellIdx}
                            style={{
                              backgroundColor: isDark ? theme.swatchDark : theme.swatchLight,
                            }}
                          />
                        );
                      })}
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#f7f2e8] truncate">
                          {theme.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#a7b6a1] mt-0.5 leading-snug">
                        {theme.subtitle}
                      </div>
                      <div className="text-[11px] font-mono-num text-amber-300 mt-1.5">
                        {theme.snakes.length} ular · {theme.ladders.length} tangga · {theme.difficulty}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#314436]" />

          {/* 2. Player Count & Slots */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-semibold text-[#f4efe6]">
                Jumlah Pemain (1 Perangkat)
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#141f17] rounded-lg border border-[#314436]">
                {([2, 3, 4] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setPlayerCount(cnt)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      playerCount === cnt
                        ? 'bg-amber-600 text-white'
                        : 'text-[#b5c2b0] hover:text-white'
                    }`}
                  >
                    {cnt} Pemain
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {slots.slice(0, playerCount).map((slot, idx) => (
                <div
                  key={slot.id}
                  className="p-3.5 rounded-xl bg-[#152018] border border-[#314436] flex flex-col gap-3"
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => cycleShirtColor(idx)}
                      style={{ backgroundColor: slot.badgeColor }}
                      className="w-7 h-7 rounded-md shrink-0 border border-white/25 cursor-pointer hover:scale-105 transition-transform"
                      title="Klik untuk ganti warna bidak"
                      aria-label={`Ganti warna Player ${idx + 1}`}
                    />
                    <input
                      type="text"
                      maxLength={24}
                      value={slot.displayName}
                      onChange={(e) => updateSlot(idx, { displayName: e.target.value })}
                      placeholder={`Player ${idx + 1}`}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#1d2b21] border border-[#3a4f3f] text-sm font-medium text-[#f4efe6] focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => randomizeSlotLook(idx)}
                      className="p-2 rounded-lg bg-[#233428] hover:bg-[#2f4535] text-[#cbd5c8] hover:text-amber-300 transition-colors cursor-pointer shrink-0"
                      title="Acak tampilan karakter"
                      aria-label={`Acak tampilan Player ${idx + 1}`}
                    >
                      <Dices className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#9eb098]">
                      Player {idx + 1} · {slot.avatar.outfitStyle}
                    </span>
                    <div className="flex items-center gap-1 p-0.5 bg-[#1d2b21] rounded-lg">
                      <button
                        type="button"
                        onClick={() => updateSlot(idx, { isBot: false })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                          !slot.isBot
                            ? 'bg-emerald-700 text-white'
                            : 'text-[#9eb098] hover:text-white'
                        }`}
                      >
                        <UserIcon className="w-3 h-3" />
                        Teman
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSlot(idx, { isBot: true })}
                        disabled={idx === 0}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer disabled:opacity-35 ${
                          slot.isBot
                            ? 'bg-amber-600 text-white'
                            : 'text-[#9eb098] hover:text-white'
                        }`}
                      >
                        <Bot className="w-3 h-3" />
                        Bot
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#314436] bg-[#18241c]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#c8d1c4] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleStart}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Mulai Bermain ({playerCount} Pemain)
          </button>
        </div>
      </div>
    </div>
  );
}
