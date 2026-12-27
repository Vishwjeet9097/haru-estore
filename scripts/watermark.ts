import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const ROOT = process.cwd();
const FONT_DIR = path.join(ROOT, 'public', 'fonts');

/**
 * Generates a refined, cute Korean-stationery-style tiled diagonal watermark overlay
 * matching the Haru cream / rose-terracotta / blush palette.
 *
 * - Soft warm terracotta text (#A9543F at ~18% opacity) with a delicate cream halo
 * - Tiny hand-drawn 4-point sparkles & blush dots between staggered repeats
 * - Still spans the ENTIRE image so screenshots cannot yield a clean unwatermarked copy
 * - Zero ugly black/grey harsh blocks!
 */
function ensureHaruWatermarkTile(): string {
  const tilePath = path.join('/tmp', 'haru_premium_wm_tile.png');
  const serifFont = path.join(FONT_DIR, 'NotoSerifDisplay-Bold.ttf');
  const sansFont = path.join(FONT_DIR, 'NotoSans-Bold.ttf');

  // Staggered 280x190 seamless transparent tile
  execFileSync('convert', [
    '-size', '280x190', 'xc:none',

    // Tiny cute 4-point sparkle top-left (rose terracotta soft)
    '-fill', 'rgba(213,136,115,0.28)',
    '-stroke', 'none',
    '-draw', 'polygon 34,26 37,33 44,36 37,39 34,46 31,39 24,36 31,33',

    // Tiny cute blush dot accent
    '-fill', 'rgba(213,136,115,0.22)',
    '-draw', 'circle 142,20 144.5,20',

    // Tiny cute 4-point sparkle center-right
    '-fill', 'rgba(169,84,63,0.22)',
    '-draw', 'polygon 232,96 234.5,102 240.5,104.5 234.5,107 232,113 229.5,107 223.5,104.5 229.5,102',

    // Tiny blush heart-dot accent lower-left
    '-fill', 'rgba(213,136,115,0.22)',
    '-draw', 'circle 54,158 56.5,158',

    // Primary diagonal brand mark — Row 1 (soft cream halo then airy rose-terracotta)
    '-gravity', 'NorthWest',
    '-font', serifFont,
    '-pointsize', '20',
    '-fill', 'rgba(255,253,251,0.42)',
    '-annotate', '-22x-22+28+78', 'Haru',
    '-fill', 'rgba(169,84,63,0.19)',
    '-annotate', '-22x-22+27+77', 'Haru',

    '-font', sansFont,
    '-pointsize', '9',
    '-fill', 'rgba(255,253,251,0.38)',
    '-annotate', '-22x-22+79+62', '·  PREVIEW',
    '-fill', 'rgba(169,84,63,0.17)',
    '-annotate', '-22x-22+78+61', '·  PREVIEW',

    // Staggered Row 2 — delicate offset repeat
    '-font', serifFont,
    '-pointsize', '18',
    '-fill', 'rgba(255,253,251,0.42)',
    '-annotate', '-22x-22+142+166', '© Haru',
    '-fill', 'rgba(213,136,115,0.22)',
    '-annotate', '-22x-22+141+165', '© Haru',

    '-font', sansFont,
    '-pointsize', '8',
    '-fill', 'rgba(169,84,63,0.17)',
    '-annotate', '-22x-22+208+143', 'SAMPLE',

    tilePath,
  ]);

  return tilePath;
}

/**
 * Burns the boutique Haru pastel watermark + a delicate translucent bottom
 * footer badge directly into the low-res JPEG preview pixels.
 */
export function burnPremiumHaruWatermark(inputPath: string, outputPath: string, maxWidth = 480) {
  const wmTile = ensureHaruWatermarkTile();
  const sansFont = path.join(FONT_DIR, 'NotoSans-Bold.ttf');

  // Step 1: Resize & composite tiled soft diagonal motif
  const stagePath = path.join('/tmp', `wm_stage_${process.pid}_${Math.random().toString(36).slice(2, 6)}.png`);
  execFileSync('convert', [
    inputPath,
    '-resize', `${maxWidth}x>`,
    '-alpha', 'remove',
    '-background', '#FAF5F1',
    '(', '-clone', '0', '-fill', 'none', '-draw', 'color 0,0 reset', '-tile', wmTile, '-draw', 'color 0,0 reset', ')',
    '-composite',
    stagePath,
  ]);

  // Query resized dimensions so the bottom ribbon & border frame scale harmoniously
  const dims = execFileSync('identify', ['-format', '%w %h', stagePath], { encoding: 'utf8' }).trim().split(' ');
  const iw = Number(dims[0]) || maxWidth;
  const ih = Number(dims[1]) || Math.round(maxWidth * 1.4);

  const ribbonH = Math.max(24, Math.round(ih * 0.044));
  const pillW = Math.min(iw - 24, 240);
  const pillX1 = Math.round((iw - pillW) / 2);
  const pillX2 = pillX1 + pillW;
  const pillY2 = ih - 10;
  const pillY1 = pillY2 - ribbonH;

  // Step 2: Add soft blush hairline inner border + cute cream pill badge at bottom
  execFileSync('convert', [
    stagePath,
    // Subtle rounded-feel inner pastel border frame
    '-stroke', 'rgba(213,136,115,0.28)',
    '-strokewidth', '1',
    '-fill', 'none',
    '-draw', `rectangle 6,6 ${iw - 7},${ih - 7}`,

    // Cute cream frosted pill stamp centered at bottom
    '-fill', 'rgba(255,253,251,0.88)',
    '-stroke', 'rgba(213,136,115,0.52)',
    '-strokewidth', '1',
    '-draw', `roundrectangle ${pillX1},${pillY1} ${pillX2},${pillY2} ${Math.round(ribbonH / 2)},${Math.round(ribbonH / 2)}`,

    // Small sparkles inside pill left & right
    '-stroke', 'none',
    '-fill', 'rgba(213,136,115,0.85)',
    '-draw', `polygon ${pillX1 + 14},${pillY1 + ribbonH / 2 - 4} ${pillX1 + 15.5},${pillY1 + ribbonH / 2 - 1.5} ${pillX1 + 18},${pillY1 + ribbonH / 2} ${pillX1 + 15.5},${pillY1 + ribbonH / 2 + 1.5} ${pillX1 + 14},${pillY1 + ribbonH / 2 + 4} ${pillX1 + 12.5},${pillY1 + ribbonH / 2 + 1.5} ${pillX1 + 10},${pillY1 + ribbonH / 2} ${pillX1 + 12.5},${pillY1 + ribbonH / 2 - 1.5}`,
    '-draw', `polygon ${pillX2 - 14},${pillY1 + ribbonH / 2 - 4} ${pillX2 - 12.5},${pillY1 + ribbonH / 2 - 1.5} ${pillX2 - 10},${pillY1 + ribbonH / 2} ${pillX2 - 12.5},${pillY1 + ribbonH / 2 + 1.5} ${pillX2 - 14},${pillY1 + ribbonH / 2 + 4} ${pillX2 - 15.5},${pillY1 + ribbonH / 2 + 1.5} ${pillX2 - 18},${pillY1 + ribbonH / 2} ${pillX2 - 15.5},${pillY1 + ribbonH / 2 - 1.5}`,

    // Pill typography (single balanced line so spacing stays crisp)
    '-gravity', 'South',
    '-font', sansFont,
    '-pointsize', '9',
    '-fill', '#A9543F',
    '-annotate', '+0+16', '© Haru  ·  Preview  ·  vishuestore.in',

    '-quality', '76',
    '-strip',
    outputPath,
  ]);

  if (fs.existsSync(stagePath)) fs.unlinkSync(stagePath);
}

export function cleanWatermarkTemp() {
  const tilePath = path.join('/tmp', 'haru_premium_wm_tile.png');
  if (fs.existsSync(tilePath)) fs.unlinkSync(tilePath);
}
