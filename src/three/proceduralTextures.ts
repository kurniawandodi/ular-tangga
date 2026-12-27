import * as THREE from 'three';
import { getBoardTheme } from '../lib/boardConfig';
import { BoardThemeDef, OutfitStyle, SnakeDef } from '../types/game';
import { BOARD_SIZE } from './boardConfigShim';

export interface SnakeTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const SNAKE_PALETTES: Record<
  SnakeDef['palette'],
  { base: string; pattern: string; belly: string; rim: string; style: 'diamond' | 'band' | 'hood' | 'rings' | 'hex' }
> = {
  cobra: { base: '#3d3326', pattern: '#c8a256', belly: '#e4d5aa', rim: '#1a150f', style: 'hood' },
  python: { base: '#5c4628', pattern: '#271a0d', belly: '#dfd3b2', rim: '#c4a46b', style: 'diamond' },
  emerald: { base: '#155e3b', pattern: '#a7f3d0', belly: '#d1fae5', rim: '#0b3822', style: 'diamond' },
  coral: { base: '#b91c1c', pattern: '#18181b', belly: '#fef08a', rim: '#facc15', style: 'rings' },
  gold: { base: '#92400e', pattern: '#f59e0b', belly: '#fef3c7', rim: '#451a03', style: 'hex' },
  jade: { base: '#0f766e', pattern: '#042f2e', belly: '#ccfbf1', rim: '#5eead4', style: 'band' },
  viper: { base: '#3f6212', pattern: '#d9f99d', belly: '#ecfccb', rim: '#1a2e05', style: 'diamond' },
};

/**
 * Generates high-resolution realistic snake scale albedo + bump + roughness textures.
 */
export function createSnakeTextures(
  paletteKey: SnakeDef['palette'],
  maxAnisotropy: number
): SnakeTextureSet {
  const pal = SNAKE_PALETTES[paletteKey];
  const width = 512;
  const height = 256;

  // Color canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d')!;

  // Bump canvas (grayscale height of scales)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Roughness canvas (darker = shinier scale crests, brighter = matte seams)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base fill
  cCtx.fillStyle = pal.base;
  cCtx.fillRect(0, 0, width, height);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, width, height);
  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, width, height);

  // Macro markings along the snake body (u = along body, v = around circumference)
  if (pal.style === 'rings') {
    for (let x = 0; x < width; x += 64) {
      cCtx.fillStyle = pal.pattern;
      cCtx.fillRect(x, 0, 26, height);
      cCtx.fillStyle = pal.rim;
      cCtx.fillRect(x + 26, 0, 8, height);
      cCtx.fillRect(x - 6, 0, 6, height);
    }
  } else if (pal.style === 'diamond') {
    for (let x = 0; x < width; x += 64) {
      cCtx.fillStyle = pal.rim;
      cCtx.beginPath();
      cCtx.moveTo(x + 32, height * 0.22);
      cCtx.lineTo(x + 60, height * 0.5);
      cCtx.lineTo(x + 32, height * 0.78);
      cCtx.lineTo(x + 4, height * 0.5);
      cCtx.closePath();
      cCtx.fill();

      cCtx.fillStyle = pal.pattern;
      cCtx.beginPath();
      cCtx.moveTo(x + 32, height * 0.28);
      cCtx.lineTo(x + 53, height * 0.5);
      cCtx.lineTo(x + 32, height * 0.72);
      cCtx.lineTo(x + 11, height * 0.5);
      cCtx.closePath();
      cCtx.fill();
    }
  } else if (pal.style === 'band' || pal.style === 'hood') {
    for (let x = 0; x < width; x += 48) {
      cCtx.fillStyle = pal.pattern;
      cCtx.globalAlpha = 0.65;
      cCtx.fillRect(x + 6, height * 0.1, 14, height * 0.8);
      cCtx.fillStyle = pal.rim;
      cCtx.globalAlpha = 0.45;
      cCtx.fillRect(x + 20, height * 0.12, 6, height * 0.76);
    }
    cCtx.globalAlpha = 1;
  } else if (pal.style === 'hex') {
    for (let x = 0; x < width; x += 42) {
      for (let y = 24; y < height - 24; y += 42) {
        cCtx.fillStyle = pal.pattern;
        cCtx.globalAlpha = 0.75;
        cCtx.beginPath();
        cCtx.arc(x + ((y / 42) % 2) * 20, y, 13, 0, Math.PI * 2);
        cCtx.fill();
      }
    }
    cCtx.globalAlpha = 1;
  }

  // Pale ventral belly strip along top/bottom V seam
  const bellyGradTop = cCtx.createLinearGradient(0, 0, 0, height * 0.24);
  bellyGradTop.addColorStop(0, pal.belly);
  bellyGradTop.addColorStop(1, 'rgba(0,0,0,0)');
  cCtx.fillStyle = bellyGradTop;
  cCtx.fillRect(0, 0, width, height * 0.24);

  const bellyGradBot = cCtx.createLinearGradient(0, height * 0.76, 0, height);
  bellyGradBot.addColorStop(0, 'rgba(0,0,0,0)');
  bellyGradBot.addColorStop(1, pal.belly);
  cCtx.fillStyle = bellyGradBot;
  cCtx.fillRect(0, height * 0.76, width, height * 0.24);

  // Overlapping dorsal scale grid drawn on color, bump, and roughness
  const rows = 24;
  const cols = 48;
  const sw = width / cols;
  const sh = height / rows;

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const cx = (c + (r % 2 === 0 ? 0 : 0.5)) * sw;
      const cy = r * sh;

      // Subtle shadow rim in color map
      cCtx.strokeStyle = 'rgba(0,0,0,0.34)';
      cCtx.lineWidth = 1.2;
      cCtx.beginPath();
      cCtx.ellipse(cx, cy, sw * 0.54, sh * 0.52, 0, 0, Math.PI * 2);
      cCtx.stroke();

      // Highlight sheen on dorsal scale crest
      cCtx.fillStyle = 'rgba(255,255,255,0.08)';
      cCtx.beginPath();
      cCtx.ellipse(cx - sw * 0.1, cy - sh * 0.1, sw * 0.26, sh * 0.22, 0, 0, Math.PI * 2);
      cCtx.fill();

      // Bump height dome
      const bGrad = bCtx.createRadialGradient(cx, cy, 0.5, cx, cy, sw * 0.62);
      bGrad.addColorStop(0, '#ffffff');
      bGrad.addColorStop(0.68, '#9a9a9a');
      bGrad.addColorStop(1, '#181818');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.ellipse(cx, cy, sw * 0.55, sh * 0.54, 0, 0, Math.PI * 2);
      bCtx.fill();

      // Roughness: smooth glossy scale crest (dark ~65), rougher seam (light ~185)
      const rGrad = rCtx.createRadialGradient(cx, cy, 0.5, cx, cy, sw * 0.62);
      rGrad.addColorStop(0, '#444444');
      rGrad.addColorStop(0.72, '#6d6d6d');
      rGrad.addColorStop(1, '#d2d2d2');
      rCtx.fillStyle = rGrad;
      rCtx.beginPath();
      rCtx.ellipse(cx, cy, sw * 0.55, sh * 0.54, 0, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.5, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.5, 1);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3.5, 1);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates crisp carved temple stone 10x10 board tile texture (albedo + bump).
 */
export function createBoardTexture(
  maxAnisotropy: number,
  theme: BoardThemeDef = getBoardTheme()
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 2048;
  const tilePx = size / BOARD_SIZE;

  const snakeByHead = new Map(theme.snakes.map((s) => [s.headSquare, s]));
  const ladderByFrom = new Map(theme.ladders.map((l) => [l.fromSquare, l]));

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Background grout
  ctx.fillStyle = theme.groutColor;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);

  const warmTiles = theme.tileLightColors;
  const mossTiles = theme.tileDarkColors;

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      // Bottom row is square 1..10
      const boardRowFromBottom = BOARD_SIZE - 1 - row;
      const colInRow = boardRowFromBottom % 2 === 0 ? col : BOARD_SIZE - 1 - col;
      const num = boardRowFromBottom * BOARD_SIZE + colInRow + 1;

      const x = col * tilePx;
      const y = row * tilePx;
      const pad = 6;
      const isDark = (row + col) % 2 === 1;
      const isStart = num === 1;
      const isFinish = num === 100;
      const isSnakeHead = snakeByHead.has(num);
      const isLadderBase = ladderByFrom.has(num);

      // Tile fill color
      let baseColor = isDark
        ? mossTiles[(row * 7 + col * 3) % mossTiles.length]
        : warmTiles[(row * 5 + col * 11) % warmTiles.length];

      if (isStart) baseColor = theme.startTileColor;
      if (isFinish) baseColor = theme.finishTileColor;

      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, tilePx - pad * 2, tilePx - pad * 2, 10);
      ctx.fill();

      // Subtle inner stone bevel highlight
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x + pad + 4, y + pad + 4, tilePx - pad * 2 - 8, tilePx - pad * 2 - 8, 8);
      ctx.stroke();

      // Subtle stone grain speckles
      for (let i = 0; i < 45; i++) {
        const sx = x + pad + Math.random() * (tilePx - pad * 2);
        const sy = y + pad + Math.random() * (tilePx - pad * 2);
        ctx.fillStyle =
          Math.random() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(sx, sy, 3 + Math.random() * 5, 3 + Math.random() * 5);
      }

      // Bump bevel
      bCtx.fillStyle = '#cfcfcf';
      bCtx.beginPath();
      bCtx.roundRect(x + pad, y + pad, tilePx - pad * 2, tilePx - pad * 2, 10);
      bCtx.fill();
      bCtx.strokeStyle = '#606060';
      bCtx.lineWidth = 6;
      bCtx.stroke();

      // Corner warning ring on snake head square
      if (isSnakeHead) {
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.88)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(x + tilePx / 2, y + tilePx / 2, tilePx * 0.36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(185, 28, 28, 0.18)';
        ctx.fill();
      } else if (isLadderBase) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.82)';
        ctx.lineWidth = 6;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(x + tilePx / 2, y + tilePx / 2, tilePx * 0.36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (isFinish) {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(x + tilePx / 2, y + tilePx / 2, tilePx * 0.39, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Square number typography
      ctx.font = isFinish || isStart ? 'bold 54px Georgia, serif' : 'bold 46px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = isDark || isStart || isFinish ? theme.textOnDark : theme.textOnLight;
      ctx.fillText(String(num), x + 22, y + 18);

      if (isStart) {
        ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef3c7';
        ctx.fillText('MULAI', x + tilePx / 2, y + tilePx - 52);
      } else if (isFinish) {
        ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef3c7';
        ctx.fillText('JUARA', x + tilePx / 2, y + tilePx - 52);
      } else if (isSnakeHead) {
        const s = snakeByHead.get(num)!;
        ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = isDark || theme.id === 'kawah_vulkanik' ? '#fecaca' : '#991b1b';
        ctx.fillText(`→ ${s.tailSquare}`, x + tilePx - 20, y + tilePx - 40);
      } else if (isLadderBase) {
        const l = ladderByFrom.get(num)!;
        ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = isDark || theme.id === 'kawah_vulkanik' ? '#fde68a' : '#92400e';
        ctx.fillText(`↗ ${l.toSquare}`, x + tilePx - 20, y + tilePx - 40);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates procedural shirt texture for outfits (batik, sport, royal, explorer).
 */
export function createOutfitTexture(baseHex: string, style: OutfitStyle): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (style === 'batik') {
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.52)';
    ctx.lineWidth = 4;
    for (let y = 0; y < size; y += 32) {
      for (let x = 0; x < size; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 3);
        ctx.lineTo(x + 29, y + 16);
        ctx.lineTo(x + 16, y + 29);
        ctx.lineTo(x + 3, y + 16);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = 'rgba(253, 230, 138, 0.35)';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'sport') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(size * 0.42, 0, size * 0.16, size);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, size * 0.25, size, 16);
    ctx.fillRect(0, size * 0.34, size, 8);
  } else if (style === 'royal') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.fillRect(size * 0.44, 0, size * 0.12, size);
    ctx.fillRect(0, size * 0.82, size, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.35, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Explorer pockets & strap
    ctx.fillStyle = 'rgba(41, 30, 20, 0.45)';
    ctx.fillRect(size * 0.18, 0, 18, size);
    ctx.fillRect(size * 0.75, 0, 18, size);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(size * 0.26, size * 0.48, 42, 34);
    ctx.fillRect(size * 0.58, size * 0.48, 42, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates wooden teak / bamboo grain texture for board frame & ladders.
 */
export function createWoodTexture(base: string, grain: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = grain;
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * 256;
    ctx.globalAlpha = 0.2 + Math.random() * 0.35;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i) * 8, 170, y - Math.cos(i) * 8, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates soft radial ground contact shadow texture.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 14, 10, 0.58)');
  grad.addColorStop(0.55, 'rgba(10, 14, 10, 0.24)');
  grad.addColorStop(1, 'rgba(10, 14, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates crisp dice face texture with pips.
 */
export function createDiceFaceTexture(value: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Ivory carved surface
  ctx.fillStyle = '#f5eedc';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#c5b493';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  const pipPositions: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.28, 0.28], [0.72, 0.72]],
    3: [[0.28, 0.28], [0.5, 0.5], [0.72, 0.72]],
    4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
    5: [[0.28, 0.28], [0.72, 0.28], [0.5, 0.5], [0.28, 0.72], [0.72, 0.72]],
    6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]],
  };

  ctx.fillStyle = value === 1 || value === 6 ? '#b91c1c' : '#1f1916';
  for (const [px, py] of pipPositions[value] || []) {
    ctx.beginPath();
    ctx.arc(px * size, py * size, value === 1 ? 30 : 22, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates lush jungle stone courtyard floor texture for surrounding terrain.
 */
export function createJungleGroundTexture(
  maxAnisotropy: number,
  baseColor = '#253322',
  accentColor = '#364f2f'
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 22;
    ctx.globalAlpha = 0.16 + Math.random() * 0.25;
    ctx.fillStyle = Math.random() > 0.45 ? accentColor : 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
