import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { PDFDocument, PDFFont, PDFPage, rgb, RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {
  buildMonthGrid,
  CALENDAR_YEAR,
  PASTEL_FRIENDS_MONTHS,
  WEEKDAYS_SUNDAY_START,
} from '../src/utils/calendar2027';
import { DoodleKind, drawColouringDoodle, drawHeart, hex, sparkle } from './vectorDoodles';
import { burnPremiumHaruWatermark, cleanWatermarkTemp } from './watermark';

const ROOT = process.cwd();
const PRIVATE_DIR = path.join(ROOT, 'server', 'private');
const PDF_DIR = path.join(PRIVATE_DIR, 'pdfs');
const PREVIEW_DIR = path.join(PRIVATE_DIR, 'previews');
const FONT_DIR = path.join(ROOT, 'public', 'fonts');

fs.mkdirSync(PDF_DIR, { recursive: true });
fs.mkdirSync(PREVIEW_DIR, { recursive: true });

const W = 595.28; // A4 width pt
const H = 841.89; // A4 height pt
const M = 40;
const CW = W - M * 2;

const C = {
  cream: hex('#FAF5F1'),
  card: hex('#FFFDFB'),
  ink: hex('#3D3028'),
  muted: hex('#6F625A'),
  rose: hex('#D58873'),
  terra: hex('#A9543F'),
  blush: hex('#F3DFD6'),
  sage: hex('#D9D6C8'),
  olive: hex('#5F5C3F'),
  line: hex('#E5D8CF'),
  lilac: hex('#C8B2DA'),
  lilacSoft: hex('#EFE7F6'),
  pinkSoft: hex('#FBEAEF'),
  pinkGing: hex('#F8D7DE'),
  mintSoft: hex('#E7F2EC'),
  skySoft: hex('#E6F0F7'),
  butterSoft: hex('#FCF2DA'),
  peachSoft: hex('#FBE7DA'),
  redTitle: hex('#C8444A'),
  white: rgb(1, 1, 1),
};

interface Fonts {
  serif: PDFFont;
  sans: PDFFont;
  sansB: PDFFont;
  kr: PDFFont;
  krB: PDFFont;
}

const fontBytesCache: Record<string, Uint8Array> = {};
function loadFontBytes(name: string): Uint8Array {
  if (!fontBytesCache[name]) {
    fontBytesCache[name] = new Uint8Array(fs.readFileSync(path.join(FONT_DIR, name)));
  }
  return fontBytesCache[name];
}

async function createHaruDoc(title: string): Promise<{ doc: PDFDocument; f: Fonts }> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(title);
  doc.setAuthor('Haru (하루)');
  doc.setCreator('Haru Studio');
  const f: Fonts = {
    serif: await doc.embedFont(loadFontBytes('NotoSerifDisplay-Bold.ttf'), { subset: false }),
    sans: await doc.embedFont(loadFontBytes('NotoSans-Regular.ttf'), { subset: false }),
    sansB: await doc.embedFont(loadFontBytes('NotoSans-Bold.ttf'), { subset: false }),
    kr: await doc.embedFont(loadFontBytes('NanumGothic-Regular.ttf'), { subset: false }),
    krB: await doc.embedFont(loadFontBytes('NanumGothic-Bold.ttf'), { subset: false }),
  };
  return { doc, f };
}

function centerText(p: PDFPage, txt: string, y: number, size: number, font: PDFFont, color: RGB) {
  const tw = font.widthOfTextAtSize(txt, size);
  p.drawText(txt, { x: (W - tw) / 2, y, size, font, color });
}

function wrapText(txt: string, font: PDFFont, size: number, maxW: number): string[] {
  const words = txt.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) <= maxW) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawFooter(p: PDFPage, f: Fonts, pageNum: number, total: number, label = 'Haru · 하루') {
  p.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.5, color: C.line });
  p.drawText(`${label}  ·  vishuestore.in`, { x: M, y: 26, size: 7.5, font: f.kr, color: C.muted });
  const pg = `${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  p.drawText(pg, { x: W - M - f.sansB.widthOfTextAtSize(pg, 7.5), y: 26, size: 7.5, font: f.sansB, color: C.muted });
}

function drawGinghamBg(p: PDFPage, colorA: RGB, colorB: RGB) {
  p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.white });
  const step = 36;
  for (let x = 0; x < W; x += step * 2) {
    p.drawRectangle({ x, y: 0, width: step, height: H, color: colorA, opacity: 0.35 });
  }
  for (let y = 0; y < H; y += step * 2) {
    p.drawRectangle({ x: 0, y, width: W, height: step, color: colorB, opacity: 0.35 });
  }
}

function drawLineBlock(p: PDFPage, x: number, yTop: number, width: number, rows: number, gap: number, col: RGB = C.line) {
  for (let i = 0; i < rows; i += 1) {
    const y = yTop - i * gap;
    p.drawLine({ start: { x, y }, end: { x: x + width, y }, thickness: 0.6, color: col });
  }
}

// ===========================================================================
// 1. PRODUCT A: Pastel Dreams Cozy Colouring Book (31 pages: Cover + 30 sheets)
// ===========================================================================
const COLOURING_PAGES: Array<{ title: string; kind: DoodleKind; side?: DoodleKind }> = [
  { title: 'Warm Teacup Morning', kind: 'teacup', side: 'flower' },
  { title: 'Little Woodland Mushroom', kind: 'mushroom', side: 'leaf' },
  { title: 'Sleepy Crescent Moon', kind: 'moon', side: 'cloud' },
  { title: 'Smiling Morning Sun', kind: 'sun', side: 'cloud' },
  { title: 'Cloudy Pastel Rainbow', kind: 'rainbow', side: 'heart' },
  { title: 'Sweet Boba Tea Cup', kind: 'boba', side: 'strawberry' },
  { title: 'Sunday Bakery Cupcake', kind: 'cupcake', side: 'heart' },
  { title: 'Sprinkle Ring Donut', kind: 'donut', side: 'teacup' },
  { title: 'Sleepy Paper Cat', kind: 'cat', side: 'moon' },
  { title: 'Little Meadow Bunny', kind: 'bunny', side: 'flower' },
  { title: 'Cozy Teddy Bear', kind: 'bear', side: 'heart' },
  { title: 'Happy Pond Frog', kind: 'frog', side: 'leaf' },
  { title: 'Garden Strawberry', kind: 'strawberry', side: 'flower' },
  { title: 'Blooming Daisy Pot', kind: 'flower', side: 'butterfly' },
  { title: 'Fluffy Afternoon Cloud', kind: 'cloud', side: 'sun' },
  { title: 'Open Journal Book', kind: 'book', side: 'pencil' },
  { title: 'Warm Desk Lamp', kind: 'lamp', side: 'book' },
  { title: 'Buttered Morning Toast', kind: 'toast', side: 'egg' },
  { title: 'Garden Watering Can', kind: 'watering-can', side: 'flower' },
  { title: 'Favourite Sketch Pencil', kind: 'pencil', side: 'book' },
  { title: 'Jar of Quiet Wishes', kind: 'star-jar', side: 'moon' },
  { title: 'Heart Mug & Steam', kind: 'heart-mug', side: 'cupcake' },
  { title: 'Paper Courtyard Lantern', kind: 'lantern', side: 'moon' },
  { title: 'Calm Botanical Leaf', kind: 'leaf', side: 'butterfly' },
  { title: 'Crisp Orchard Apple', kind: 'apple', side: 'leaf' },
  { title: 'Birthday Float Balloon', kind: 'balloon', side: 'cake' },
  { title: 'Rainy Day Umbrella', kind: 'umbrella', side: 'cloud' },
  { title: 'Tiny Cottage House', kind: 'house', side: 'tree' },
  { title: 'Garden Butterfly Friend', kind: 'butterfly', side: 'flower' },
  { title: 'Little Paper Fish', kind: 'fish', side: 'star-jar' },
];

async function buildColouringBookPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('Pastel Dreams Cozy Colouring Book');
  const total = 31;

  // Cover — lilac pastel mood with smiling doodle objects
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hex('#D8C7E8') });
    p.drawRectangle({ x: 26, y: 26, width: W - 52, height: H - 52, color: hex('#D8C7E8'), borderColor: C.white, borderWidth: 3 });
    // Soft arch behind title
    p.drawCircle({ x: W / 2, y: H / 2 + 40, size: 175, color: C.white });
    p.drawRectangle({ x: W / 2 - 175, y: H / 2 - 110, width: 350, height: 150, color: C.white });

    centerText(p, 'HARU  ·  COZY EDITION', H - 88, 10, f.sansB, hex('#6B4D84'));
    centerText(p, 'Pastel Dreams', H / 2 + 60, 44, f.serif, C.ink);
    centerText(p, 'Cozy Colouring Book', H / 2 + 12, 26, f.sansB, hex('#6B4D84'));
    centerText(p, '30 thick-outlined pages for calm colouring', H / 2 - 28, 11.5, f.sans, C.muted);
    centerText(p, 'A4 PRINT-READY  ·  SINGLE-SIDED', H / 2 - 54, 9.5, f.sansB, C.terra);

    drawColouringDoodle(p, 'teacup', 110, H - 150, 46, hex('#F8D7DE'), 2.8);
    drawColouringDoodle(p, 'mushroom', W - 110, H - 150, 46, hex('#FBE7DA'), 2.8);
    drawColouringDoodle(p, 'sun', 110, 145, 48, hex('#FCF2DA'), 2.8);
    drawColouringDoodle(p, 'rainbow', W - 115, 145, 48, hex('#E7F2EC'), 2.8, hex('#D8C7E8'));
    drawColouringDoodle(p, 'frog', W / 2, 130, 42, hex('#CFE6D8'), 2.8);
    sparkle(p, 210, H - 120, 14, C.white, hex('#6B4D84'));
    sparkle(p, W - 210, H - 120, 14, C.white, hex('#6B4D84'));
    sparkle(p, 200, 215, 12, C.white, hex('#6B4D84'));
    sparkle(p, W - 200, 215, 12, C.white, hex('#6B4D84'));
    drawFooter(p, f, 1, total, 'Pastel Dreams Colouring Book');
  }

  // 30 thick-outline colouring pages (pure white interior for markers!)
  COLOURING_PAGES.forEach((pg, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.white });
    p.drawRectangle({ x: 34, y: 58, width: W - 68, height: H - 108, color: C.white, borderColor: C.ink, borderWidth: 2.2 });
    centerText(p, `PAGE ${String(idx + 1).padStart(2, '0')}  ·  HARU COZY COLOURING`, H - 80, 8.5, f.sansB, C.muted);
    centerText(p, pg.title, H - 114, 24, f.serif, C.ink);

    // Big hero doodle centered
    drawColouringDoodle(p, pg.kind, W / 2, H / 2 + 10, 142, C.white, 3.8);

    // Companion mini doodles around margins
    if (pg.side) {
      drawColouringDoodle(p, pg.side, 118, 170, 38, C.white, 2.5);
      drawColouringDoodle(p, pg.side, W - 118, H - 205, 34, C.white, 2.3);
    }
    sparkle(p, 112, H - 220, 18, C.white, C.ink);
    sparkle(p, W - 112, 195, 18, C.white, C.ink);
    drawHeart(p, W / 2 - 140, 130, 18, C.white, C.ink);
    drawHeart(p, W / 2 + 140, 130, 18, C.white, C.ink);
    centerText(p, 'Colour slowly · Try pencils, crayons or pastel markers', 80, 9.5, f.sans, C.muted);
    drawFooter(p, f, idx + 2, total, 'Pastel Dreams Colouring Book');
  });

  return doc.save();
}

// ===========================================================================
// 2. PRODUCT D: My First Korean Words (41 pages: Cover + 40 Hangul word pages)
// ===========================================================================
const KOREAN_WORDS: Array<{ hangul: string; rom: string; en: string; kind: DoodleKind; tint: string }> = [
  { hangul: '사자', rom: 'sa-ja', en: 'Lion', kind: 'lion', tint: '#FCEAD5' },
  { hangul: '딸기', rom: 'ttal-gi', en: 'Strawberry', kind: 'strawberry', tint: '#FBE0E4' },
  { hangul: '꽃', rom: 'kkot', en: 'Flower', kind: 'flower', tint: '#FBEAEF' },
  { hangul: '신발', rom: 'sin-bal', en: 'Shoes', kind: 'shoes', tint: '#E6F0F7' },
  { hangul: '고양이', rom: 'go-yang-i', en: 'Cat', kind: 'cat', tint: '#EFE7F6' },
  { hangul: '토끼', rom: 'to-kki', en: 'Bunny', kind: 'bunny', tint: '#FBEAEF' },
  { hangul: '곰', rom: 'gom', en: 'Bear', kind: 'bear', tint: '#F4EAE2' },
  { hangul: '개구리', rom: 'gae-gu-ri', en: 'Frog', kind: 'frog', tint: '#E7F2EC' },
  { hangul: '해', rom: 'hae', en: 'Sun', kind: 'sun', tint: '#FCF2DA' },
  { hangul: '달', rom: 'dal', en: 'Moon', kind: 'moon', tint: '#EFE7F6' },
  { hangul: '구름', rom: 'gu-reum', en: 'Cloud', kind: 'cloud', tint: '#E6F0F7' },
  { hangul: '무지개', rom: 'mu-ji-gae', en: 'Rainbow', kind: 'rainbow', tint: '#FBEAEF' },
  { hangul: '사과', rom: 'sa-gwa', en: 'Apple', kind: 'apple', tint: '#FBE0E4' },
  { hangul: '차', rom: 'cha', en: 'Tea', kind: 'teacup', tint: '#F4EAE2' },
  { hangul: '빵', rom: 'ppang', en: 'Bread', kind: 'toast', tint: '#FCF2DA' },
  { hangul: '케이크', rom: 'ke-i-keu', en: 'Cake', kind: 'cake', tint: '#FBEAEF' },
  { hangul: '도넛', rom: 'do-neot', en: 'Donut', kind: 'donut', tint: '#FBE7DA' },
  { hangul: '달걀', rom: 'dal-gyal', en: 'Egg', kind: 'egg', tint: '#FCF2DA' },
  { hangul: '버섯', rom: 'beo-seot', en: 'Mushroom', kind: 'mushroom', tint: '#FBE7DA' },
  { hangul: '책', rom: 'chaek', en: 'Book', kind: 'book', tint: '#E7F2EC' },
  { hangul: '연필', rom: 'yeon-pil', en: 'Pencil', kind: 'pencil', tint: '#FCF2DA' },
  { hangul: '집', rom: 'jip', en: 'House', kind: 'house', tint: '#F3DFD6' },
  { hangul: '나무', rom: 'na-mu', en: 'Tree', kind: 'tree', tint: '#E7F2EC' },
  { hangul: '잎', rom: 'ip', en: 'Leaf', kind: 'leaf', tint: '#E7F2EC' },
  { hangul: '나비', rom: 'na-bi', en: 'Butterfly', kind: 'butterfly', tint: '#EFE7F6' },
  { hangul: '새', rom: 'sae', en: 'Bird', kind: 'bird', tint: '#E6F0F7' },
  { hangul: '물고기', rom: 'mul-go-gi', en: 'Fish', kind: 'fish', tint: '#E6F0F7' },
  { hangul: '우산', rom: 'u-san', en: 'Umbrella', kind: 'umbrella', tint: '#E6F0F7' },
  { hangul: '풍선', rom: 'pung-seon', en: 'Balloon', kind: 'balloon', tint: '#FBE0E4' },
  { hangul: '하트', rom: 'ha-teu', en: 'Heart', kind: 'heart', tint: '#FBE0E4' },
  { hangul: '모자', rom: 'mo-ja', en: 'Hat', kind: 'hat', tint: '#F4EAE2' },
  { hangul: '가방', rom: 'ga-bang', en: 'Bag', kind: 'bag', tint: '#FBE7DA' },
  { hangul: '시계', rom: 'si-gye', en: 'Clock', kind: 'clock', tint: '#E6F0F7' },
  { hangul: '등', rom: 'deung', en: 'Lamp', kind: 'lamp', tint: '#FCF2DA' },
  { hangul: '등불', rom: 'deung-bul', en: 'Lantern', kind: 'lantern', tint: '#FBE7DA' },
  { hangul: '컵', rom: 'keop', en: 'Mug', kind: 'heart-mug', tint: '#FBEAEF' },
  { hangul: '병', rom: 'byeong', en: 'Jar', kind: 'star-jar', tint: '#EFE7F6' },
  { hangul: '버블티', rom: 'beo-beul-ti', en: 'Boba Tea', kind: 'boba', tint: '#F4EAE2' },
  { hangul: '컵케이크', rom: 'keop-ke-i-keu', en: 'Cupcake', kind: 'cupcake', tint: '#FBEAEF' },
  { hangul: '물뿌리개', rom: 'mul-ppu-ri-gae', en: 'Watering Can', kind: 'watering-can', tint: '#E7F2EC' },
];

async function buildKoreanWordsPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('My First Korean Words Colouring Book');
  const total = 41;

  // Cover — pink gingham inspired layout with 2x2 preview grid & round 40 badge
  {
    const p = doc.addPage([W, H]);
    drawGinghamBg(p, C.pinkGing, C.pinkSoft);
    centerText(p, 'HARU KIDS LEARNING', H - 72, 10, f.sansB, C.redTitle);
    centerText(p, 'MY FIRST', H - 120, 34, f.sansB, C.redTitle);
    centerText(p, 'KOREAN WORDS', H - 160, 36, f.sansB, C.redTitle);
    centerText(p, 'Colouring Book  ·  한글 단어 색칠놀이', H - 188, 12, f.krB, C.ink);

    // 2x2 sample cards
    const boxW = 212;
    const boxH = 222;
    const gx = 20;
    const gy = 20;
    const sx = (W - (boxW * 2 + gx)) / 2;
    const sy = H - 220 - boxH;
    const samples = [KOREAN_WORDS[0], KOREAN_WORDS[1], KOREAN_WORDS[2], KOREAN_WORDS[3]];
    samples.forEach((w, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = sx + col * (boxW + gx);
      const by = sy - row * (boxH + gy);
      p.drawRectangle({ x: bx, y: by, width: boxW, height: boxH, color: i === 1 || i === 2 ? hex(w.tint) : C.white, borderColor: C.ink, borderWidth: 1.4 });
      p.drawText(w.hangul, { x: bx + (boxW - f.krB.widthOfTextAtSize(w.hangul, 28)) / 2, y: by + boxH - 42, size: 28, font: f.krB, color: C.ink });
      const sub = `${w.rom} · ${w.en}`;
      p.drawText(sub, { x: bx + (boxW - f.sans.widthOfTextAtSize(sub, 10.5)) / 2, y: by + boxH - 60, size: 10.5, font: f.sans, color: C.muted });
      drawColouringDoodle(p, w.kind, bx + boxW / 2, by + 76, 52, i === 1 || i === 2 ? hex(w.tint) : C.white, 2.5);
    });

    // Center round 40 Pages badge
    p.drawCircle({ x: W / 2, y: sy - 10, size: 46, color: C.white, borderColor: C.redTitle, borderWidth: 3 });
    p.drawCircle({ x: W / 2, y: sy - 10, size: 40, color: C.white, borderColor: C.redTitle, borderWidth: 1 });
    centerText(p, '40', sy - 8, 24, f.sansB, C.redTitle);
    centerText(p, 'PAGES', sy - 26, 9, f.sansB, C.redTitle);

    centerText(p, 'Learn Hangul · One word per page · Ages 3–8', 84, 12, f.sansB, C.ink);
    drawFooter(p, f, 1, total, 'My First Korean Words');
  }

  // 40 Word Pages
  KOREAN_WORDS.forEach((w, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.white });
    p.drawRectangle({ x: 34, y: 58, width: W - 68, height: H - 108, color: C.white, borderColor: hex('#E2BAC3'), borderWidth: 2.2 });

    // Top soft strip
    p.drawRectangle({ x: 34, y: H - 208, width: W - 68, height: 158, color: hex(w.tint), opacity: 0.55 });
    centerText(p, `WORD ${String(idx + 1).padStart(2, '0')} OF 40  ·  하루 한글`, H - 82, 9, f.krB, C.terra);
    centerText(p, w.hangul, H - 152, 62, f.krB, C.ink);
    centerText(p, `${w.rom}  ·  ${w.en}`, H - 188, 17, f.sansB, C.terra);

    // Big colouring picture
    drawColouringDoodle(p, w.kind, W / 2, H / 2 - 18, 145, C.white, 3.8);

    // Tracing band at bottom
    p.drawText('Trace the Korean word:', { x: 64, y: 156, size: 10, font: f.sansB, color: C.muted });
    p.drawLine({ start: { x: 64, y: 100 }, end: { x: W - 64, y: 100 }, thickness: 0.9, color: C.line });
    p.drawLine({ start: { x: 64, y: 122 }, end: { x: W - 64, y: 122 }, thickness: 0.5, dashArray: [4, 4], color: C.sage });
    for (let k = 0; k < 4; k += 1) {
      p.drawText(w.hangul, { x: 78 + k * 114, y: 105, size: 28, font: f.kr, color: hex('#DDD5CF') });
    }

    drawFooter(p, f, idx + 2, total, 'My First Korean Words');
  });

  return doc.save();
}

// ===========================================================================
// 3. Alphabet Tracing Workbook (28 pages: Cover + A–Z + Certificate)
// ===========================================================================
const ALPHABET: Array<{ l: string; word: string; kind: DoodleKind }> = [
  { l: 'A', word: 'Apple', kind: 'apple' }, { l: 'B', word: 'Bear', kind: 'bear' },
  { l: 'C', word: 'Cloud', kind: 'cloud' }, { l: 'D', word: 'Donut', kind: 'donut' },
  { l: 'E', word: 'Egg', kind: 'egg' }, { l: 'F', word: 'Flower', kind: 'flower' },
  { l: 'G', word: 'Garden Leaf', kind: 'leaf' }, { l: 'H', word: 'House', kind: 'house' },
  { l: 'I', word: 'Ink Jar', kind: 'star-jar' }, { l: 'J', word: 'Juice Boba', kind: 'boba' },
  { l: 'K', word: 'Kitten', kind: 'cat' }, { l: 'L', word: 'Lion', kind: 'lion' },
  { l: 'M', word: 'Moon', kind: 'moon' }, { l: 'N', word: 'Night Lantern', kind: 'lantern' },
  { l: 'O', word: 'Open Book', kind: 'book' }, { l: 'P', word: 'Pencil', kind: 'pencil' },
  { l: 'Q', word: 'Quiet Mug', kind: 'heart-mug' }, { l: 'R', word: 'Rainbow', kind: 'rainbow' },
  { l: 'S', word: 'Sun', kind: 'sun' }, { l: 'T', word: 'Teacup', kind: 'teacup' },
  { l: 'U', word: 'Umbrella', kind: 'umbrella' }, { l: 'V', word: 'Vanilla Cake', kind: 'cupcake' },
  { l: 'W', word: 'Watering Can', kind: 'watering-can' }, { l: 'X', word: 'Xylophone Bird', kind: 'bird' },
  { l: 'Y', word: 'Yummy Toast', kind: 'toast' }, { l: 'Z', word: 'Zippy Frog', kind: 'frog' },
];

async function buildAlphabetTracingPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('Alphabet Tracing Workbook A–Z');
  const total = 28;
  // Cover
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.skySoft });
    p.drawRectangle({ x: 34, y: 40, width: W - 68, height: H - 80, color: C.card, borderColor: C.sage, borderWidth: 1.5 });
    centerText(p, 'HARU KIDS LEARNING  ·  AGES 3–6', H - 108, 10, f.sansB, C.terra);
    centerText(p, 'Alphabet Tracing', H - 180, 40, f.serif, C.ink);
    centerText(p, 'Workbook (A–Z)', H - 224, 28, f.sansB, C.terra);
    centerText(p, '26 letter practice pages + colouring icons + star certificate', H - 258, 11, f.sans, C.muted);
    drawColouringDoodle(p, 'apple', 170, 390, 62, C.pinkSoft, 2.8);
    drawColouringDoodle(p, 'bear', W / 2, 390, 68, C.butterSoft, 2.8);
    drawColouringDoodle(p, 'cat', W - 170, 390, 62, C.lilacSoft, 2.8);
    drawColouringDoodle(p, 'rainbow', W / 2, 210, 74, C.mintSoft, 2.8);
    centerText(p, 'A4 PRINT-READY  ·  28 PAGES  ·  FAMILY LICENCE', 94, 9.5, f.sansB, C.olive);
    drawFooter(p, f, 1, total, 'Alphabet Tracing Workbook');
  }

  ALPHABET.forEach((it, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.white });
    p.drawRectangle({ x: 34, y: 58, width: W - 68, height: H - 108, color: C.white, borderColor: C.line, borderWidth: 1.8 });
    p.drawText(`LETTER ${idx + 1} OF 26`, { x: 58, y: H - 86, size: 9, font: f.sansB, color: C.terra });
    p.drawText(`${it.l} ${it.l.toLowerCase()}`, { x: 58, y: H - 182, size: 84, font: f.serif, color: C.ink });
    p.drawText(`is for ${it.word}`, { x: 58, y: H - 216, size: 22, font: f.sansB, color: C.terra });
    drawColouringDoodle(p, it.kind, W - 156, H - 172, 74, C.white, 3.2);

    // 4 clean tracing rows
    for (let r = 0; r < 4; r += 1) {
      const yBase = H - 310 - r * 110;
      p.drawLine({ start: { x: 58, y: yBase + 46 }, end: { x: W - 58, y: yBase + 46 }, thickness: 0.9, color: C.ink });
      p.drawLine({ start: { x: 58, y: yBase + 23 }, end: { x: W - 58, y: yBase + 23 }, thickness: 0.6, dashArray: [4, 4], color: C.rose });
      p.drawLine({ start: { x: 58, y: yBase }, end: { x: W - 58, y: yBase }, thickness: 0.9, color: C.ink });
      const guide = r < 2 ? `${it.l}   ${it.l}   ${it.l}   ${it.l}   ${it.l}` : `${it.l.toLowerCase()}   ${it.l.toLowerCase()}   ${it.l.toLowerCase()}   ${it.l.toLowerCase()}   ${it.l.toLowerCase()}`;
      p.drawText(guide, { x: 74, y: yBase + 6, size: 42, font: f.sans, color: r % 2 === 0 ? hex('#C9BEB6') : hex('#E2D9D2') });
    }
    centerText(p, 'Trace slowly with a crayon or pencil · Colour the picture!', 82, 9.5, f.sans, C.muted);
    drawFooter(p, f, idx + 2, total, 'Alphabet Tracing Workbook');
  });

  // Page 28: Certificate
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawRectangle({ x: 38, y: 62, width: W - 76, height: H - 124, color: C.card, borderColor: C.rose, borderWidth: 3 });
    centerText(p, 'HARU CERTIFICATE OF JOY', H - 170, 11, f.sansB, C.terra);
    centerText(p, 'Well Done!', H - 240, 48, f.serif, C.ink);
    centerText(p, 'This celebrates completing all 26 letters from A to Z.', H - 290, 13, f.sans, C.muted);
    p.drawLine({ start: { x: 140, y: 420 }, end: { x: W - 140, y: 420 }, thickness: 1, color: C.ink });
    centerText(p, 'Young Reader’s Name', 396, 10, f.sans, C.muted);
    drawColouringDoodle(p, 'rainbow', W / 2, 250, 74, C.butterSoft, 2.8);
    drawFooter(p, f, total, total, 'Alphabet Tracing Workbook');
  }
  return doc.save();
}

// ===========================================================================
// 4. Maths Fun & Number Tracing Workbook (24 pages)
// ===========================================================================
async function buildMathsFunPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('Maths Fun & Number Tracing Workbook');
  const total = 24;
  // Cover
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.mintSoft });
    p.drawRectangle({ x: 34, y: 40, width: W - 68, height: H - 80, color: C.card, borderColor: C.sage, borderWidth: 1.5 });
    centerText(p, 'HARU KIDS LEARNING  ·  AGES 4–7', H - 108, 10, f.sansB, C.olive);
    centerText(p, 'Maths Fun &', H - 178, 42, f.serif, C.ink);
    centerText(p, 'Number Tracing', H - 224, 34, f.sansB, C.terra);
    centerText(p, 'Numbers 1–20, counting dots & gentle addition puzzles', H - 258, 11, f.sans, C.muted);
    drawColouringDoodle(p, 'star-jar', 175, 380, 62, C.butterSoft, 2.8);
    drawColouringDoodle(p, 'apple', W / 2, 380, 62, C.pinkSoft, 2.8);
    drawColouringDoodle(p, 'flower', W - 175, 380, 62, C.peachSoft, 2.8);
    centerText(p, 'A4 PRINT-READY  ·  24 PAGES  ·  1–20 + PUZZLES', 96, 9.5, f.sansB, C.olive);
    drawFooter(p, f, 1, total, 'Maths Fun Workbook');
  }
  const words = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
  for (let n = 1; n <= 20; n += 1) {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.white });
    p.drawRectangle({ x: 34, y: 58, width: W - 68, height: H - 108, color: C.white, borderColor: C.line, borderWidth: 1.6 });
    p.drawText(`NUMBER ${n} OF 20`, { x: 58, y: H - 88, size: 9, font: f.sansB, color: C.olive });
    p.drawText(String(n), { x: 58, y: H - 190, size: 96, font: f.serif, color: C.ink });
    p.drawText(words[n - 1], { x: 58, y: H - 224, size: 22, font: f.sansB, color: C.terra });

    // Count-and-colour circle grid on right
    const cols = 5;
    for (let i = 0; i < n; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      p.drawCircle({ x: W - 260 + col * 44, y: H - 120 - row * 44, size: 15, color: C.white, borderColor: C.ink, borderWidth: 2 });
    }
    p.drawText('Colour the exact count of dots!', { x: W - 275, y: H - 300, size: 9, font: f.sans, color: C.muted });

    // Tracing lines
    for (let r = 0; r < 4; r += 1) {
      const y = H - 380 - r * 92;
      p.drawLine({ start: { x: 58, y: y + 40 }, end: { x: W - 58, y: y + 40 }, thickness: 0.8, color: C.ink });
      p.drawLine({ start: { x: 58, y: y }, end: { x: W - 58, y }, thickness: 0.8, color: C.ink });
      const rowTxt = Array(6).fill(String(n)).join('     ');
      p.drawText(rowTxt, { x: 74, y: y + 7, size: 34, font: f.sans, color: hex('#CFC6BF') });
    }
    drawFooter(p, f, n + 1, total, 'Maths Fun Workbook');
  }
  // 3 playful addition puzzle sheets
  const puzzles = [
    ['1 + 1 = ___', '2 + 1 = ___', '1 + 3 = ___', '2 + 2 = ___', '3 + 2 = ___', '4 + 1 = ___'],
    ['5 + 1 = ___', '3 + 3 = ___', '4 + 2 = ___', '5 + 2 = ___', '4 + 3 = ___', '6 + 2 = ___'],
    ['5 + 5 = ___', '7 + 2 = ___', '6 + 4 = ___', '8 + 1 = ___', '9 + 1 = ___', '10 + 2 = ___'],
  ];
  puzzles.forEach((set, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    centerText(p, `GENTLE ADDITION PUZZLE  ${idx + 1}`, H - 90, 10, f.sansB, C.olive);
    centerText(p, 'Count & Add', H - 134, 34, f.serif, C.ink);
    set.forEach((q, qi) => {
      const y = H - 220 - qi * 88;
      p.drawRectangle({ x: 64, y: y - 16, width: W - 128, height: 62, color: C.card, borderColor: C.line, borderWidth: 1 });
      p.drawText(q, { x: 96, y: y + 6, size: 24, font: f.sansB, color: C.ink });
      drawHeart(p, W - 110, y + 14, 14, C.white, C.rose);
    });
    drawFooter(p, f, 22 + idx, total, 'Maths Fun Workbook');
  });
  return doc.save();
}

// ===========================================================================
// 5. Good Habits Workbook for Kids (20 pages)
// ===========================================================================
async function buildGoodHabitsPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('Good Habits Workbook for Kids');
  const total = 20;
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.peachSoft });
    p.drawRectangle({ x: 34, y: 40, width: W - 68, height: H - 80, color: C.card, borderColor: C.rose, borderWidth: 1.5 });
    centerText(p, 'HARU KIDS LEARNING  ·  AGES 4–10', H - 108, 10, f.sansB, C.terra);
    centerText(p, 'Good Habits', H - 180, 42, f.serif, C.ink);
    centerText(p, 'Workbook for Kids', H - 224, 28, f.sansB, C.terra);
    centerText(p, 'Kind routines, weekly star charts & screen-free badges', H - 258, 11, f.sans, C.muted);
    drawColouringDoodle(p, 'sun', 175, 380, 58, C.butterSoft, 2.8);
    drawColouringDoodle(p, 'bunny', W / 2, 380, 62, C.pinkSoft, 2.8);
    drawColouringDoodle(p, 'moon', W - 175, 380, 58, C.lilacSoft, 2.8);
    drawFooter(p, f, 1, total, 'Good Habits Workbook');
  }
  const sections = [
    { t: 'Sunny Morning Routine', items: ['Wake up & smile', 'Brush teeth & wash face', 'Drink warm water', 'Make my bed', 'Eat a gentle breakfast', 'Pack my school bag'] },
    { t: 'Peaceful Bedtime Routine', items: ['Tidy toys & desk', 'Bath & comfy pyjamas', 'Brush teeth', 'Read 10 minutes', 'Say one happy thank-you', 'Lights off on time'] },
    { t: 'Kindness Challenge', items: ['Say please & thank you', 'Share a snack or toy', 'Help set the table', 'Draw a card for someone', 'Water a home plant', 'Smile at a neighbour'] },
    { t: 'Screen-Free Fun List', items: ['Colour one Haru page', 'Build a pillow fort', 'Listen to birds outside', 'Read a picture book', 'Play a board game', 'Help bake something'] },
  ];
  // 4 routine pages + 12 weekly star tracker pages + 3 reward badge pages = 19 pages + 1 cover = 20!
  sections.forEach((sec, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    centerText(p, sec.t, H - 110, 32, f.serif, C.ink);
    centerText(p, 'Tick or colour a star each day you try this kindly!', H - 138, 11, f.sans, C.muted);
    sec.items.forEach((it, i) => {
      const y = H - 210 - i * 82;
      p.drawRectangle({ x: M, y: y - 16, width: CW, height: 60, color: C.card, borderColor: C.line, borderWidth: 1 });
      p.drawText(it, { x: M + 20, y: y + 10, size: 14, font: f.sansB, color: C.ink });
      for (let d = 0; d < 7; d += 1) {
        p.drawCircle({ x: W - M - 24 - (6 - d) * 32, y: y + 14, size: 10, color: C.white, borderColor: C.rose, borderWidth: 1.2 });
      }
    });
    drawFooter(p, f, idx + 2, total, 'Good Habits Workbook');
  });
  for (let w = 1; w <= 12; w += 1) {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.white });
    centerText(p, `WEEKLY STAR CHART  ·  WEEK ${w}`, H - 90, 9.5, f.sansB, C.terra);
    centerText(p, `My Lovely Week #${w}`, H - 128, 30, f.serif, C.ink);
    const habits = ['Brush teeth twice', 'Read 15 mins', 'Drink water', 'Tidy room', 'Kind words', 'Bed on time'];
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    days.forEach((d, di) => {
      p.drawText(d, { x: 220 + di * 48, y: H - 190, size: 9.5, font: f.sansB, color: C.muted });
    });
    habits.forEach((hb, hi) => {
      const y = H - 240 - hi * 66;
      p.drawRectangle({ x: M, y: y - 18, width: CW, height: 52, color: hi % 2 === 0 ? C.cream : C.white, borderColor: C.line, borderWidth: 0.8 });
      p.drawText(hb, { x: M + 14, y: y + 2, size: 11.5, font: f.sansB, color: C.ink });
      for (let di = 0; di < 7; di += 1) {
        sparkle(p, 230 + di * 48, y + 8, 12, C.white, C.rose);
      }
    });
    p.drawText('This week I am proud of:', { x: M, y: 182, size: 11, font: f.sansB, color: C.ink });
    drawLineBlock(p, M, 152, CW, 4, 24);
    drawFooter(p, f, 5 + w, total, 'Good Habits Workbook');
  }
  const rewards = ['Reading Star Coupon', 'Pick Dinner Night Coupon', 'Extra Storytime Coupon'];
  rewards.forEach((rw, i) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.butterSoft });
    p.drawRectangle({ x: 56, y: 190, width: W - 112, height: 420, color: C.card, borderColor: C.rose, borderWidth: 3 });
    centerText(p, 'HAPPY REWARD BADGE', 540, 11, f.sansB, C.terra);
    centerText(p, rw, 480, 28, f.serif, C.ink);
    drawColouringDoodle(p, i === 0 ? 'book' : i === 1 ? 'cupcake' : 'moon', W / 2, 340, 68, C.pinkSoft, 2.8);
    centerText(p, 'Earned with 10 coloured habit stars!', 230, 11.5, f.sans, C.muted);
    drawFooter(p, f, 18 + i, total, 'Good Habits Workbook');
  });
  return doc.save();
}

// ===========================================================================
// 6–8. Calendars (Animal Poster, Bunny Monthly, Academic 2027-28, Minimal Desk)
// ===========================================================================
async function buildCalendarCollectionPdf(
  title: string,
  subtitle: string,
  accentHex: string,
  softHex: string,
  startYear: number,
  startMonthIdx: number, // 0 = Jan, 3 = Apr
  isPosterFirst = false
): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc(title);
  const accent = hex(accentHex);
  const soft = hex(softHex);
  const total = 14;
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const seq = Array.from({ length: 12 }, (_, i) => {
    const totalM = startMonthIdx + i;
    return { y: startYear + Math.floor(totalM / 12), m: totalM % 12 };
  });
  const doodles: DoodleKind[] = ['cat', 'bear', 'bunny', 'bird', 'flower', 'sun', 'strawberry', 'fish', 'leaf', 'lantern', 'mushroom', 'cloud'];

  // Page 1: Cover
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawCircle({ x: W - 60, y: H - 70, size: 150, color: soft });
    p.drawCircle({ x: 70, y: 120, size: 120, color: C.blush });
    centerText(p, 'HARU  ·  PRINTABLE CALENDAR', H - 110, 9.5, f.sansB, accent);
    centerText(p, title, H - 168, 32, f.serif, C.ink);
    centerText(p, subtitle, H - 200, 12, f.sans, C.muted);
    drawColouringDoodle(p, doodles[startMonthIdx % 12], W / 2, H / 2 - 20, 115, soft, 3.2);
    centerText(p, '14 Pages  ·  Year at a Glance + 12 Monthly Sheets  ·  Exact Dates', 110, 10, f.sansB, accent);
    drawFooter(p, f, 1, total, title);
  }

  // Page 2: Year at a Glance
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: isPosterFirst ? soft : C.cream });
    centerText(p, isPosterFirst ? 'FULL YEAR WALL POSTER' : 'YEAR AT A GLANCE', H - 56, 9, f.sansB, accent);
    centerText(p, title, H - 88, 24, f.serif, C.ink);
    const cols = 3;
    const rows = 4;
    const gx = 10;
    const gy = 10;
    const cw = (CW - gx * 2) / cols;
    const ch = (H - 170 - gy * 3) / rows;
    seq.forEach((slot, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = M + col * (cw + gx);
      const y = H - 114 - (row + 1) * ch - row * gy;
      p.drawRectangle({ x, y, width: cw, height: ch, color: C.card, borderColor: C.line, borderWidth: 0.7 });
      p.drawRectangle({ x, y: y + ch - 20, width: cw, height: 20, color: soft });
      p.drawText(`${monthNames[slot.m]} ${slot.y}`, { x: x + 8, y: y + ch - 13, size: 8.5, font: f.serif, color: accent });
      const weeks = buildMonthGrid(slot.y, slot.m);
      const inner = cw - 12;
      const colW = inner / 7;
      ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((d, di) => {
        p.drawText(d, { x: x + 6 + di * colW + 4, y: y + ch - 32, size: 5.8, font: f.sansB, color: di === 0 ? C.terra : C.muted });
      });
      weeks.forEach((wk, wi) => {
        wk.forEach((cell, ci) => {
          if (!cell.day) return;
          p.drawText(String(cell.day), {
            x: x + 6 + ci * colW + 3,
            y: y + ch - 46 - wi * ((ch - 50) / 6),
            size: 6.4,
            font: ci === 0 ? f.sansB : f.sans,
            color: ci === 0 ? C.terra : C.ink,
          });
        });
      });
    });
    drawFooter(p, f, 2, total, title);
  }

  // Pages 3–14: 12 monthly sheets
  seq.forEach((slot, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawText(`${slot.y}  ·  MONTH ${String(idx + 1).padStart(2, '0')}`, { x: M, y: H - 56, size: 8.5, font: f.sansB, color: accent });
    p.drawText(monthNames[slot.m], { x: M, y: H - 98, size: 36, font: f.serif, color: accent });
    p.drawText(`${slot.m + 1}월  ·  Exact Sunday-start calendar`, { x: M, y: H - 118, size: 9.5, font: f.kr, color: C.muted });
    drawColouringDoodle(p, doodles[(slot.m) % 12], W - M - 48, H - 84, 38, soft, 2.2);

    const weeks = buildMonthGrid(slot.y, slot.m);
    const gridTop = H - 156;
    const notesH = 148;
    const colW = CW / 7;
    const rowH = (gridTop - (58 + notesH + 20)) / weeks.length;
    WEEKDAYS_SUNDAY_START.forEach((wd, ci) => {
      p.drawText(wd, { x: M + ci * colW + (colW - f.sansB.widthOfTextAtSize(wd, 8)) / 2, y: gridTop + 10, size: 8, font: f.sansB, color: ci === 0 ? C.terra : C.muted });
    });
    weeks.forEach((wk, ri) => {
      wk.forEach((cell, ci) => {
        const cx = M + ci * colW + 2;
        const cy = gridTop - (ri + 1) * rowH + 2;
        p.drawRectangle({ x: cx, y: cy, width: colW - 4, height: rowH - 4, color: cell.day ? (ci === 0 ? C.pinkSoft : C.card) : hex('#F4EDE6'), borderColor: C.line, borderWidth: 0.7 });
        if (cell.day) {
          p.drawText(String(cell.day), { x: cx + 7, y: cy + rowH - 18, size: 9.5, font: f.sansB, color: ci === 0 ? C.terra : C.ink });
        }
      });
    });

    p.drawRectangle({ x: M, y: 58, width: CW * 0.6 - 6, height: notesH, color: soft, borderColor: C.line, borderWidth: 0.7 });
    p.drawText('Notes  ·  메모', { x: M + 12, y: 58 + notesH - 20, size: 10, font: f.krB, color: accent });
    drawLineBlock(p, M + 12, 58 + notesH - 44, CW * 0.6 - 30, 5, 22);

    const gx = M + CW * 0.6 + 6;
    const gw = CW * 0.4 - 6;
    p.drawRectangle({ x: gx, y: 58, width: gw, height: notesH, color: C.card, borderColor: C.line, borderWidth: 0.7 });
    p.drawText('Goals  ·  목표', { x: gx + 12, y: 58 + notesH - 20, size: 10, font: f.krB, color: accent });
    for (let gi = 0; gi < 5; gi += 1) {
      const gy = 58 + notesH - 42 - gi * 22;
      p.drawCircle({ x: gx + 18, y: gy + 2, size: 4, color: C.white, borderColor: accent, borderWidth: 0.9 });
      p.drawLine({ start: { x: gx + 28, y: gy - 1 }, end: { x: gx + gw - 12, y: gy - 1 }, thickness: 0.5, color: C.sage });
    }
    drawFooter(p, f, idx + 3, total, title);
  });

  return doc.save();
}

// ===========================================================================
// 9. PRODUCT C: 2027 Yearly Planner (22 pages)
// ===========================================================================
async function buildYearlyPlannerPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('2027 Yearly Planner');
  const total = 22;
  // Cover — dusty pink & beige poster vibe
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hex('#F4EAE2') });
    p.drawCircle({ x: W - 60, y: H - 80, size: 160, color: hex('#EBD3CE') });
    p.drawCircle({ x: 60, y: 120, size: 130, color: hex('#E9DED4') });
    centerText(p, 'PLAN  ·  ORGANIZE  ·  ACHIEVE', H - 104, 10, f.sansB, C.terra);
    centerText(p, 'YEARLY PLANNER', H - 170, 38, f.serif, C.ink);
    centerText(p, '2027', H - 228, 52, f.sansB, C.terra);
    p.drawRectangle({ x: 118, y: 200, width: W - 236, height: 340, color: C.card, borderColor: C.rose, borderWidth: 1.5 });
    centerText(p, 'Goals · Productivity', 470, 14, f.serif, C.ink);
    centerText(p, '12 Monthly Spreads', 440, 12, f.sans, C.muted);
    centerText(p, 'Weekly & Daily Layouts', 416, 12, f.sans, C.muted);
    centerText(p, 'Habit Trackers & Notes', 392, 12, f.sans, C.muted);
    drawColouringDoodle(p, 'leaf', W / 2, 290, 56, C.blush, 2.2);
    centerText(p, 'Your Year, Your Gentle Plan  ·  22 Printable Pages', 120, 11, f.sansB, C.muted);
    drawFooter(p, f, 1, total, '2027 Yearly Planner');
  }
  // Goals, Productivity, Vision, Quarterly Reset, Monthly Overview, Habit Summary (6 pages)
  const sections: Array<{ eye: string; title: string; blocks: string[] }> = [
    { eye: 'YEARLY GOALS', title: 'My 2027 Life Goals', blocks: ['Personal Growth', 'Health & Rest', 'Career & Study', 'Finances & Savings', 'Family & Friends', 'Creative Joy'] },
    { eye: 'PRODUCTIVITY', title: 'Focus & Top Priorities', blocks: ['Top 5 Annual Priorities', 'Projects to Finish', 'Books to Read', 'Places to Visit'] },
    { eye: 'WEEKLY SPREAD', title: 'Weekly Horizon Layout', blocks: ['Monday – Wednesday', 'Thursday – Sunday', 'Top Priorities', 'Gentle Notes'] },
    { eye: 'DAILY SPREAD', title: 'One Quiet Day Layout', blocks: ['Top 3 Things Today', 'Morning / Afternoon / Evening', 'Water & Rest Check', 'Evening Gratitude'] },
    { eye: 'HABIT TRACKER', title: '31-Day Habit Grid', blocks: ['Morning Stretch', 'Read 15 Minutes', 'Drink 8 Glasses', 'Journal Reflection'] },
    { eye: 'QUARTERLY RESET', title: 'Review & Celebrate', blocks: ['What Felt Good', 'Lessons Learned', 'Letting Go Of', 'Next Quarter Focus'] },
  ];
  sections.forEach((sec, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawText(sec.eye, { x: M, y: H - 62, size: 9, font: f.sansB, color: C.terra });
    p.drawText(sec.title, { x: M, y: H - 98, size: 28, font: f.serif, color: C.ink });
    const cols = 2;
    const rows = Math.ceil(sec.blocks.length / cols);
    const gap = 16;
    const bw = (CW - gap) / cols;
    const bh = (H - 190 - gap * (rows - 1)) / rows;
    sec.blocks.forEach((b, bi) => {
      const col = bi % cols;
      const row = Math.floor(bi / cols);
      const x = M + col * (bw + gap);
      const y = H - 134 - (row + 1) * bh - row * gap;
      p.drawRectangle({ x, y, width: bw, height: bh, color: C.card, borderColor: C.line, borderWidth: 0.9 });
      p.drawText(b, { x: x + 14, y: y + bh - 24, size: 12, font: f.sansB, color: C.terra });
      drawLineBlock(p, x + 14, y + bh - 48, bw - 28, Math.max(3, Math.floor((bh - 64) / 24)), 24);
    });
    drawFooter(p, f, idx + 2, total, '2027 Yearly Planner');
  });
  // 12 Monthly planning pages
  PASTEL_FRIENDS_MONTHS.forEach((m, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawText(`2027  ·  MONTH ${String(m.month).padStart(2, '0')}  ·  ${m.korean}`, { x: M, y: H - 60, size: 9, font: f.krB, color: C.terra });
    p.drawText(`${m.name} Planning`, { x: M, y: H - 96, size: 30, font: f.serif, color: C.ink });
    // Mini grid + Goals + Habits
    const weeks = buildMonthGrid(2027, m.monthIndex);
    const colW = CW / 7;
    const rowH = 54;
    const gTop = H - 138;
    WEEKDAYS_SUNDAY_START.forEach((wd, ci) => p.drawText(wd, { x: M + ci * colW + 16, y: gTop + 8, size: 8, font: f.sansB, color: ci === 0 ? C.terra : C.muted }));
    weeks.forEach((wk, ri) => wk.forEach((cell, ci) => {
      const cx = M + ci * colW + 2;
      const cy = gTop - (ri + 1) * rowH + 2;
      p.drawRectangle({ x: cx, y: cy, width: colW - 4, height: rowH - 4, color: cell.day ? C.card : hex('#F4EDE6'), borderColor: C.line, borderWidth: 0.7 });
      if (cell.day) p.drawText(String(cell.day), { x: cx + 6, y: cy + rowH - 17, size: 9, font: f.sansB, color: ci === 0 ? C.terra : C.ink });
    }));
    const lowY = 66;
    const lowH = gTop - weeks.length * rowH - lowY - 22;
    p.drawRectangle({ x: M, y: lowY, width: CW / 2 - 8, height: lowH, color: C.card, borderColor: C.line, borderWidth: 0.8 });
    p.drawText('Top Goals & Dates', { x: M + 12, y: lowY + lowH - 22, size: 11, font: f.sansB, color: C.terra });
    drawLineBlock(p, M + 12, lowY + lowH - 46, CW / 2 - 32, Math.max(3, Math.floor((lowH - 56) / 24)), 24);
    p.drawRectangle({ x: M + CW / 2 + 8, y: lowY, width: CW / 2 - 8, height: lowH, color: C.blush, borderColor: C.line, borderWidth: 0.8 });
    p.drawText('Monthly Notes', { x: M + CW / 2 + 20, y: lowY + lowH - 22, size: 11, font: f.sansB, color: C.terra });
    drawLineBlock(p, M + CW / 2 + 20, lowY + lowH - 46, CW / 2 - 32, Math.max(3, Math.floor((lowH - 56) / 24)), 24);
    drawFooter(p, f, idx + 8, total, '2027 Yearly Planner');
  });
  // 3 Bonus reflection / notes pages -> total 22
  ['Year in Review', 'Favourite Memories', 'Dot-Grid Notes'].forEach((t, i) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawText(t, { x: M, y: H - 90, size: 28, font: f.serif, color: C.ink });
    if (i === 2) {
      for (let x = M + 12; x < W - M; x += 22) {
        for (let y = 76; y < H - 120; y += 22) {
          p.drawCircle({ x, y, size: 0.9, color: C.sage });
        }
      }
    } else {
      drawLineBlock(p, M, H - 140, CW, 22, 27);
    }
    drawFooter(p, f, 20 + i, total, '2027 Yearly Planner');
  });
  return doc.save();
}

// ===========================================================================
// 10–13. Structured Planners (Daily & Weekly, Slow Week, Budget, Student)
// ===========================================================================
async function buildStructuredWorkbookPdf(
  title: string,
  subtitle: string,
  accentHex: string,
  softHex: string,
  pageTemplates: Array<{ heading: string; sub: string; boxes: string[] }>
): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc(title);
  const accent = hex(accentHex);
  const soft = hex(softHex);
  const total = pageTemplates.length + 1;
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: soft });
    p.drawRectangle({ x: 38, y: 46, width: W - 76, height: H - 92, color: C.card, borderColor: C.line, borderWidth: 1.5 });
    centerText(p, 'HARU DIGITAL STATIONERY', H - 116, 10, f.sansB, accent);
    centerText(p, title, H - 180, 32, f.serif, C.ink);
    centerText(p, subtitle, H - 216, 12, f.sans, C.muted);
    drawColouringDoodle(p, 'book', W / 2, 360, 74, soft, 2.8);
    centerText(p, `${total} Printable Pages  ·  A4 Size  ·  Personal Use`, 108, 10, f.sansB, accent);
    drawFooter(p, f, 1, total, title);
  }
  pageTemplates.forEach((pt, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawText(pt.sub, { x: M, y: H - 62, size: 9, font: f.sansB, color: accent });
    p.drawText(pt.heading, { x: M, y: H - 98, size: 26, font: f.serif, color: C.ink });
    const cols = pt.boxes.length >= 4 ? 2 : 1;
    const rows = Math.ceil(pt.boxes.length / cols);
    const gap = 14;
    const bw = (CW - (cols - 1) * gap) / cols;
    const bh = (H - 190 - (rows - 1) * gap) / rows;
    pt.boxes.forEach((b, bi) => {
      const col = bi % cols;
      const row = Math.floor(bi / cols);
      const x = M + col * (bw + gap);
      const y = H - 132 - (row + 1) * bh - row * gap;
      p.drawRectangle({ x, y, width: bw, height: bh, color: C.card, borderColor: C.line, borderWidth: 0.9 });
      p.drawText(b, { x: x + 14, y: y + bh - 24, size: 11.5, font: f.sansB, color: accent });
      drawLineBlock(p, x + 14, y + bh - 48, bw - 28, Math.max(2, Math.floor((bh - 60) / 24)), 24);
    });
    drawFooter(p, f, idx + 2, total, title);
  });
  return doc.save();
}

// ===========================================================================
// 14–17. Original Illustrated E-books (Stories, Recipes, Calm Living, Study)
// ===========================================================================
async function buildEbookPdf(
  title: string,
  subtitle: string,
  accentHex: string,
  softHex: string,
  chapters: Array<{ heading: string; meta: string; body: string[]; callout: string; doodle: DoodleKind }>
): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc(title);
  const accent = hex(accentHex);
  const soft = hex(softHex);
  const total = chapters.length + 2; // Cover + TOC + chapters

  // Cover
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: soft });
    p.drawRectangle({ x: 42, y: 52, width: W - 84, height: H - 104, color: C.card, borderColor: accent, borderWidth: 1.8 });
    centerText(p, 'HARU ILLUSTRATED E-BOOK', H - 122, 10, f.sansB, accent);
    centerText(p, title, H - 188, 30, f.serif, C.ink);
    centerText(p, subtitle, H - 224, 12, f.sans, C.muted);
    drawColouringDoodle(p, chapters[0].doodle, W / 2, 380, 82, soft, 2.8);
    centerText(p, `${chapters.length} Illustrated Chapters  ·  ${total} Pages`, 112, 10, f.sansB, accent);
    drawFooter(p, f, 1, total, title);
  }
  // Table of Contents
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawText('CONTENTS', { x: M, y: H - 72, size: 10, font: f.sansB, color: accent });
    p.drawText('Inside this Edition', { x: M, y: H - 110, size: 30, font: f.serif, color: C.ink });
    chapters.forEach((ch, idx) => {
      const y = H - 170 - idx * 42;
      if (y < 76) return;
      p.drawText(`${String(idx + 1).padStart(2, '0')}.  ${ch.heading}`, { x: M, y, size: 12, font: f.sansB, color: C.ink });
      p.drawText(`p. ${idx + 3}`, { x: W - M - 36, y, size: 11, font: f.sans, color: C.muted });
      p.drawLine({ start: { x: M, y: y - 10 }, end: { x: W - M, y: y - 10 }, thickness: 0.4, color: C.line });
    });
    drawFooter(p, f, 2, total, title);
  }
  // Chapter pages
  chapters.forEach((ch, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawRectangle({ x: M, y: H - 208, width: CW, height: 146, color: soft, borderColor: C.line, borderWidth: 0.7 });
    p.drawText(ch.meta, { x: M + 20, y: H - 96, size: 9, font: f.sansB, color: accent });
    p.drawText(ch.heading, { x: M + 20, y: H - 134, size: 22, font: f.serif, color: C.ink });
    drawColouringDoodle(p, ch.doodle, W - M - 72, H - 135, 42, C.white, 2.2);

    let y = H - 252;
    ch.body.forEach((para) => {
      const lines = wrapText(para, f.sans, 12, CW - 12);
      lines.forEach((ln) => {
        p.drawText(ln, { x: M + 6, y, size: 12, font: f.sans, color: C.ink });
        y -= 20;
      });
      y -= 14;
    });

    // Bottom callout card
    p.drawRectangle({ x: M, y: 78, width: CW, height: 92, color: C.card, borderColor: accent, borderWidth: 1 });
    p.drawText('NOTE FROM HARU', { x: M + 18, y: 146, size: 8.5, font: f.sansB, color: accent });
    const cLines = wrapText(ch.callout, f.sans, 11, CW - 36);
    cLines.forEach((ln, li) => p.drawText(ln, { x: M + 18, y: 124 - li * 17, size: 11, font: f.sans, color: C.muted }));

    drawFooter(p, f, idx + 3, total, title);
  });
  return doc.save();
}

// ===========================================================================
// 18. Habit Garden Tracker (14 pages) + Reading Log (14) + Stickers (6)
// ===========================================================================
async function buildHabitGardenPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('Habit Garden Tracker Sheets');
  const total = 14;
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.mintSoft });
    centerText(p, 'HARU PRINTABLES', H - 130, 10, f.sansB, C.olive);
    centerText(p, 'Habit Garden', H - 196, 40, f.serif, C.ink);
    centerText(p, '12 monthly sheets where every tiny check grows a leaf', H - 232, 12, f.sans, C.muted);
    drawColouringDoodle(p, 'watering-can', W / 2, 380, 78, C.card, 2.8);
    drawFooter(p, f, 1, total, 'Habit Garden Tracker');
  }
  PASTEL_FRIENDS_MONTHS.forEach((m, idx) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawText(`HABIT GARDEN  ·  ${m.korean}`, { x: M, y: H - 62, size: 9, font: f.krB, color: C.olive });
    p.drawText(m.name, { x: M, y: H - 98, size: 30, font: f.serif, color: C.ink });
    const habits = ['Morning water', 'Read 15 minutes', 'Short walk / stretch', 'Tidy desk 5 min', 'Screen-free wind down', 'Journal 3 lines'];
    habits.forEach((hb, hi) => {
      const y = H - 160 - hi * 86;
      p.drawRectangle({ x: M, y: y - 42, width: CW, height: 70, color: C.card, borderColor: C.line, borderWidth: 0.8 });
      p.drawText(hb, { x: M + 14, y: y + 8, size: 11.5, font: f.sansB, color: C.ink });
      for (let d = 1; d <= 31; d += 1) {
        const cx = M + 16 + ((d - 1) % 16) * 30;
        const cy = y - 14 - Math.floor((d - 1) / 16) * 20;
        p.drawCircle({ x: cx, y: cy, size: 7.5, color: C.white, borderColor: C.sage, borderWidth: 1 });
        p.drawText(String(d), { x: cx - 3.5, y: cy - 2.5, size: 5.5, font: f.sans, color: C.muted });
      }
    });
    drawFooter(p, f, idx + 2, total, 'Habit Garden Tracker');
  });
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    centerText(p, 'Annual Consistency Reflection', H - 110, 28, f.serif, C.ink);
    drawLineBlock(p, M, H - 165, CW, 20, 28);
    drawFooter(p, f, total, total, 'Habit Garden Tracker');
  }
  return doc.save();
}

async function buildReadingLogPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('Cozy Reading Log & Book Tracker');
  const total = 14;
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hex('#F4EAE2') });
    centerText(p, 'HARU PRINTABLES', H - 130, 10, f.sansB, C.terra);
    centerText(p, 'Cozy Reading Log', H - 196, 38, f.serif, C.ink);
    centerText(p, 'Bookshelf to colour, 5-star reviews & TBR tracker', H - 232, 12, f.sans, C.muted);
    drawColouringDoodle(p, 'book', W / 2, 380, 78, C.blush, 2.8);
    drawFooter(p, f, 1, total, 'Cozy Reading Log');
  }
  // Bookshelf colouring page
  {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.white });
    centerText(p, 'My 2027 Bookshelf', H - 90, 28, f.serif, C.ink);
    centerText(p, 'Write each title on a spine & colour when finished!', H - 116, 10.5, f.sans, C.muted);
    for (let s = 0; s < 4; s += 1) {
      const y = H - 270 - s * 145;
      p.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 3, color: C.ink });
      for (let b = 0; b < 10; b += 1) {
        const bh = 86 + ((b * 17 + s * 13) % 32);
        p.drawRectangle({ x: M + 18 + b * 48, y: y + 2, width: 38, height: bh, color: C.white, borderColor: C.ink, borderWidth: 1.5 });
      }
    }
    drawFooter(p, f, 2, total, 'Cozy Reading Log');
  }
  // 12 Book review log sheets (2 reviews per page = 24 books!)
  for (let i = 1; i <= 12; i += 1) {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
    p.drawText(`READING REVIEW SHEET  ${i}`, { x: M, y: H - 62, size: 9, font: f.sansB, color: C.terra });
    [0, 1].forEach((slot) => {
      const yTop = H - 104 - slot * 346;
      p.drawRectangle({ x: M, y: yTop - 306, width: CW, height: 306, color: C.card, borderColor: C.line, borderWidth: 1 });
      p.drawText('Book Title:', { x: M + 18, y: yTop - 32, size: 10.5, font: f.sansB, color: C.terra });
      p.drawLine({ start: { x: M + 90, y: yTop - 34 }, end: { x: W - M - 18, y: yTop - 34 }, thickness: 0.7, color: C.sage });
      p.drawText('Author:', { x: M + 18, y: yTop - 62, size: 10.5, font: f.sansB, color: C.muted });
      p.drawLine({ start: { x: M + 74, y: yTop - 64 }, end: { x: W - M - 18, y: yTop - 64 }, thickness: 0.7, color: C.sage });
      p.drawText('Rating:', { x: M + 18, y: yTop - 94, size: 10.5, font: f.sansB, color: C.muted });
      for (let st = 0; st < 5; st += 1) sparkle(p, M + 84 + st * 28, yTop - 90, 9, C.white, C.rose);
      p.drawText('Favourite quote & gentle thoughts:', { x: M + 18, y: yTop - 128, size: 10, font: f.sansB, color: C.muted });
      drawLineBlock(p, M + 18, yTop - 154, CW - 36, 6, 24);
    });
    drawFooter(p, f, i + 2, total, 'Cozy Reading Log');
  }
  return doc.save();
}

async function buildStickerPackPdf(): Promise<Uint8Array> {
  const { doc, f } = await createHaruDoc('Seoul Cafe Pastel Sticker Pack');
  const total = 4;
  const sets: Array<{ name: string; items: DoodleKind[]; tint: string }> = [
    { name: 'Morning Café Sheet', items: ['teacup', 'boba', 'cupcake', 'donut', 'toast', 'heart-mug', 'egg', 'apple', 'strawberry'], tint: '#FBEAEF' },
    { name: 'Cozy Desk Sheet', items: ['book', 'pencil', 'lamp', 'clock', 'star-jar', 'bag', 'lantern', 'heart', 'house'], tint: '#EFE7F6' },
    { name: 'Pastel Friends Sheet', items: ['cat', 'bunny', 'bear', 'frog', 'bird', 'butterfly', 'fish', 'lion', 'balloon'], tint: '#E7F2EC' },
    { name: 'Weather & Garden Sheet', items: ['sun', 'moon', 'cloud', 'rainbow', 'flower', 'mushroom', 'leaf', 'tree', 'umbrella'], tint: '#FCF2DA' },
  ];
  sets.forEach((s, si) => {
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.white });
    centerText(p, 'HARU CUT-READY STICKER SHEET', H - 62, 9, f.sansB, C.terra);
    centerText(p, s.name, H - 96, 26, f.serif, C.ink);
    s.items.forEach((k, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = M + 84 + col * 172;
      const cy = H - 220 - row * 205;
      p.drawCircle({ x: cx, y: cy, size: 70, color: hex(s.tint), borderColor: C.sage, borderWidth: 1.4, borderDashArray: [5, 4] });
      drawColouringDoodle(p, k, cx, cy, 40, C.white, 2.5);
    });
    drawFooter(p, f, si + 1, total, 'Seoul Café Sticker Pack');
  });
  return doc.save();
}

// ===========================================================================
// Server-Burned Low-Res Diagonal Watermark Preview Generator (from REAL PDFs!)
// ===========================================================================
function generateWatermarkedPreviewsFromPdf(slug: string, pdfPath: string, maxPages = 3) {
  const outDir = path.join(PREVIEW_DIR, slug);
  fs.mkdirSync(outDir, { recursive: true });
  const tmpPrefix = path.join('/tmp', `prev_${slug}`);
  for (let p = 1; p <= maxPages; p += 1) {
    const rawPng = `${tmpPrefix}_${p}.png`;
    const outJpg = path.join(outDir, `${p}.jpg`);
    try {
      execFileSync('gs', [
        '-dQUIET', '-dNOPAUSE', '-dBATCH', '-dSAFER',
        '-sDEVICE=png16m', '-r84',
        `-dFirstPage=${p}`, `-dLastPage=${p}`,
        `-sOutputFile=${rawPng}`,
        pdfPath,
      ]);
      if (!fs.existsSync(rawPng)) continue;
      burnPremiumHaruWatermark(rawPng, outJpg, 480);
      fs.unlinkSync(rawPng);
    } catch {
      // Skip if PDF has fewer pages than maxPages
    }
  }
}

async function run() {
  const jobs: Array<{ slug: string; build: () => Promise<Uint8Array>; skipPreview?: boolean }> = [
    // Kids Learning (4)
    { slug: 'korean-hangul-coloring-workbook', build: buildKoreanWordsPdf },
    { slug: 'alphabet-tracing-workbook', build: buildAlphabetTracingPdf },
    { slug: 'sunny-numbers-writing-practice-pack', build: buildMathsFunPdf },
    { slug: 'good-habits-kids-workbook', build: buildGoodHabitsPdf },

    // 2027 Calendars (4 new; Pastel Friends A4/US already built!)
    {
      slug: 'cozy-animal-friends-2027-year-calendar',
      build: () => buildCalendarCollectionPdf('Cozy Animal 2027 Calendar', 'Full-year poster overview + 12 gentle monthly sheets', '#9E6248', '#F4EAE2', 2027, 0, true),
    },
    {
      slug: 'pastel-bunny-2027-desk-calendar',
      build: () => buildCalendarCollectionPdf('2027 Pastel Bunny Calendar', '12 linen monthly planners with Notes & Goals', '#B8727E', '#FBEAEF', 2027, 0, false),
    },
    {
      slug: 'academic-2027-28-calendar',
      build: () => buildCalendarCollectionPdf('Academic Calendar 2027–28', 'April 2027 – March 2028 Indian school year planner', '#5F5C3F', '#E7F2EC', 2027, 3, false),
    },
    {
      slug: 'soft-morning-minimal-2027-set',
      build: () => buildCalendarCollectionPdf('Soft Morning Minimal 2027', 'Calm terracotta & cream monthly desk cards', '#A9543F', '#F3DFD6', 2027, 0, false),
    },

    // Planners (5)
    { slug: '2027-yearly-planner', build: buildYearlyPlannerPdf },
    {
      slug: 'one-quiet-day-daily-planner',
      build: () => buildStructuredWorkbookPdf(
        'Daily & Weekly Calm Planner',
        'Undated daily blocks, priorities & soft weekly resets',
        '#A9543F', '#F3E7E0',
        Array.from({ length: 17 }, (_, i) => ({
          sub: i % 2 === 0 ? 'DAILY FOCUS SHEET' : 'WEEKLY HORIZON',
          heading: i % 2 === 0 ? `One Quiet Day #${Math.floor(i / 2) + 1}` : `Calm Week #${Math.floor(i / 2) + 1}`,
          boxes: i % 2 === 0
            ? ['Top 3 Priorities', 'Morning & Afternoon Blocks', 'Water & Rest Checks', 'Evening Note & Gratitude']
            : ['Monday – Thursday', 'Friday – Sunday', 'Weekly Goals', 'Meals & Shopping Notes'],
        }))
      ),
    },
    {
      slug: 'slow-week-horizon-planner',
      build: () => buildStructuredWorkbookPdf(
        'Slow Week Horizon Planner',
        '16 undated horizontal weekly spreads for calm balance',
        '#5F5C3F', '#E9E6DC',
        Array.from({ length: 15 }, (_, i) => ({
          sub: 'WEEKLY PLANNING',
          heading: `Slow Week #${i + 1}`,
          boxes: ['Mon – Wed', 'Thu – Sun', 'Meals & Errands', 'Weekend Rest Plan'],
        }))
      ),
    },
    {
      slug: 'gentle-home-budget-planner',
      build: () => buildStructuredWorkbookPdf(
        'Gentle Home Budget Planner',
        'Monthly INR expense logs, bills & savings jars',
        '#8A5E4B', '#F4EAE2',
        PASTEL_FRIENDS_MONTHS.map((m) => ({
          sub: `BUDGET 2027  ·  ${m.korean}`,
          heading: `${m.name} Money Log (₹ INR)`,
          boxes: ['Income Sources', 'Essential Bills', 'Groceries & Home', 'Savings & Festival Jar'],
        })).concat([{ sub: 'ANNUAL SUMMARY', heading: '2027 Savings Reflection', boxes: ['Biggest Wins', 'Goals Met', 'Next Year Notes'] }])
      ),
    },
    {
      slug: 'little-lamp-study-maths-planner',
      build: () => buildStructuredWorkbookPdf(
        'Student Study Planner',
        'Exam countdowns, Pomodoro logs & chapter progress bars',
        '#A9543F', '#F5E9E2',
        Array.from({ length: 17 }, (_, i) => ({
          sub: i % 3 === 0 ? 'REVISION TRACKER' : 'POMODORO FOCUS LOG',
          heading: i % 3 === 0 ? `Chapter Progress #${Math.floor(i / 3) + 1}` : `Study Session Sheet #${i}`,
          boxes: ['Subject & Chapter', '25-Min Focus Blocks', 'Key Questions to Review', 'Confidence Reflection'],
        }))
      ),
    },

    // E-books (4)
    {
      slug: 'tales-from-the-paper-window-ebook',
      build: () => buildEbookPdf(
        'Tales from the Paper Window',
        '12 gentle illustrated bedtime stories for quiet evenings',
        '#A9543F', '#F6E4DA',
        [
          ['The Sparrow Who Collected Stamps', 'cat'], ['Rainy Sunday Cinnamon Toast', 'toast'],
          ['The Sleepy Stationery Shopkeeper', 'lamp'], ['A Tiny Umbrella for Ladybug', 'umbrella'],
          ['Moonlight Tea on the Balcony', 'moon'], ['The Lost Pastel Button', 'bunny'],
          ['Paper Boats in Puddle Lane', 'fish'], ['Grandma’s Warm Garden Bench', 'flower'],
          ['Clouds Shaped Like Pillows', 'cloud'], ['The Quiet Library Bear', 'bear'],
          ['A Jar of Fireflies & Wishes', 'star-jar'], ['Goodnight, Little Lantern', 'lantern'],
        ].map(([h, d], i) => ({
          heading: h,
          meta: `STORY ${String(i + 1).padStart(2, '0')} OF 12  ·  3 MIN READ ALOUD`,
          doodle: d as DoodleKind,
          body: [
            `Once upon a calm evening, beside a window painted soft cream and blush, a gentle story waited to begin. In our little corner of the world, "${h}" reminds children that small kindnesses make the brightest days.`,
            `There was no rush in this quiet street. Soft footsteps sounded on warm tiles, tea steam curled gently upward, and every small friend helped another before the lamps turned golden.`,
            `As the sky drifted into lavender dusk, everyone tucked their favourite paper notes beside their pillow and whispered thank you for one small lovely moment today.`,
          ],
          callout: 'Bedtime prompt: What was one tiny, peaceful moment that made you smile today?',
        }))
      ),
    },
    {
      slug: 'warm-kitchen-sunday-notes-ebook',
      build: () => buildEbookPdf(
        'Warm Kitchen Easy Recipes',
        '12 comforting café teas, toasts & Indian-kitchen snacks',
        '#5F5C3F', '#EDEAE0',
        [
          ['Honey Ginger Citron Tea', 'teacup'], ['Soft Cinnamon Milk Toast', 'toast'],
          ['Brown Sugar Boba Milk', 'boba'], ['Cardamom Masala Chai Latte', 'heart-mug'],
          ['Fresh Strawberry Cream Sandwich', 'strawberry'], ['Warm Mushroom Garlic Toast', 'mushroom'],
          ['Sweet Corn Butter Cup', 'cupcake'], ['Honey Lemon Morning Water', 'sun'],
          ['Baked Apple Oat Bowl', 'apple'], ['Vanilla Mug Cake for Two', 'cake'],
          ['Spiced Peanut Chikki Bites', 'star-jar'], ['Mint Cucumber Cool Sip', 'leaf'],
        ].map(([h, d], i) => ({
          heading: h,
          meta: `RECIPE CARD ${String(i + 1).padStart(2, '0')}  ·  10–15 MINS`,
          doodle: d as DoodleKind,
          body: [
            `Ingredients: Fresh pantry staples you already keep in an Indian or café kitchen—warm milk or filtered water, gentle spices, natural honey or jaggery, and one bright fresh garnish.`,
            `Method: 1) Warm your favourite mug or pan over a low flame. 2) Combine the aromatic base slowly and let the kitchen fill with a comforting scent. 3) Pour, garnish softly, and enjoy unhurried beside a window.`,
            `Serving idea: Pair with an undated Haru daily sheet and five quiet morning minutes before starting work.`,
          ],
          callout: 'Swap tip: Use oat or almond milk, jaggery powder, or cinnamon sticks to match your home pantry.',
        }))
      ),
    },
    {
      slug: 'slow-morning-desk-guide-ebook',
      build: () => buildEbookPdf(
        'Calm Living: Slow Desk Guide',
        '10 gentle chapters on peaceful mornings & paper planning',
        '#A9543F', '#EFE8DF',
        [
          ['Why One Quiet Day Matters', 'sun'], ['Clearing Visual Noise', 'lamp'],
          ['Picking Warm Matte Paper', 'book'], ['Five-Minute Morning Tea Ritual', 'teacup'],
          ['Planning Three Things Gently', 'pencil'], ['Screen-Free Sunday Afternoons', 'cloud'],
          ['Cozy Study Corners for Families', 'house'], ['Building Kind Evening Resets', 'moon'],
          ['Seasonal Desk Refreshes', 'flower'], ['Keeping a Paper Memory Jar', 'star-jar'],
        ].map(([h, d], i) => ({
          heading: h,
          meta: `CHAPTER ${String(i + 1).padStart(2, '0')} OF 10  ·  CALM LIVING`,
          doodle: d as DoodleKind,
          body: [
            `The Korean word 하루 (haru) means a single day—not a frantic checklist, but a gentle stretch of sunlight, meals, rest, and small work worth keeping.`,
            `When we trade bright notifications for warm matte paper and one favourite pen, our minds slow down naturally. Begin by clearing everything off your desk except a notebook, a cup, and natural light.`,
            `Small repeatable rhythms always last longer than intense once-a-year makeovers. Try just five peaceful minutes tomorrow morning.`,
          ],
          callout: 'Mini habit: Put your phone across the room for the first 15 minutes after waking.',
        }))
      ),
    },
    {
      slug: 'gentle-study-habits-ebook',
      build: () => buildEbookPdf(
        'Gentle Study Habits E-book',
        '10 calm, science-friendly guides for teens & adult learners',
        '#5F5C3F', '#E7F2EC',
        [
          ['Focus Without Burnout', 'clock'], ['25/5 Pomodoro Rhythm', 'lamp'],
          ['Active Recall in Plain Words', 'book'], ['Colour-Coded Summary Cards', 'pencil'],
          ['Spaced Revision Calendars', 'leaf'], ['Calm Exam-Week Evenings', 'moon'],
          ['Hydration, Snacks & Sleep', 'teacup'], ['Breaking Big Chapters Down', 'house'],
          ['Asking Kindly for Help', 'heart'], ['Celebrating Effort Not Just Scores', 'rainbow'],
        ].map(([h, d], i) => ({
          heading: h,
          meta: `GUIDE ${String(i + 1).padStart(2, '0')} OF 10  ·  STUDY CALM`,
          doodle: d as DoodleKind,
          body: [
            `Studying well never requires punishing late nights. Your brain stores information best during steady, rested sessions followed by honest pauses and full sleep.`,
            `Close your textbook and write three bullet points from memory—this single active-recall habit strengthens understanding far faster than highlighting every sentence twice.`,
            `Pair this e-book with the Haru Student Study Planner to map chapters calmly across your week.`,
          ],
          callout: 'Quick reset: Stand up, stretch shoulders, drink water, and look out a window for 60 seconds.',
        }))
      ),
    },

    // Printables (5 paid)
    { slug: 'pastel-dreams-cozy-colouring-book', build: buildColouringBookPdf },
    { slug: 'gentle-habit-garden-tracker', build: buildHabitGardenPdf },
    { slug: 'reading-log-printable-pack', build: buildReadingLogPdf },
    {
      slug: 'little-sunshine-gratitude-journal',
      build: () => buildStructuredWorkbookPdf(
        'Little Sunshine Gratitude Pad',
        '14 morning & evening guided reflection spreads',
        '#D58873', '#F4EAE1',
        Array.from({ length: 15 }, (_, i) => ({
          sub: i === 14 ? 'KINDNESS NOTE' : `REFLECTION SPREAD  ${String(i + 1).padStart(2, '0')}`,
          heading: i === 14 ? 'A Note to Myself' : 'Morning & Evening Gratitude',
          boxes: i === 14
            ? ['Things I am proud of this month', 'Gentle wishes ahead']
            : ['One small joy this morning', 'Someone I appreciate today', 'A worry I can set down tonight', 'One gentle wish for tomorrow'],
        }))
      ),
    },
    { slug: 'seoul-cafe-pastel-sticker-pack', build: buildStickerPackPdf },
  ];

  console.log(`Building ${jobs.length} complete original Haru PDFs + watermarked previews...`);
  for (const job of jobs) {
    const outPath = path.join(PDF_DIR, `${job.slug}.pdf`);
    const bytes = await job.build();
    fs.writeFileSync(outPath, bytes);
    const kb = Math.round(bytes.length / 1024);
    const tmpDoc = await PDFDocument.load(bytes);
    console.log(`  OK  ${job.slug}.pdf (${tmpDoc.getPageCount()} pages, ${kb} KB)`);

    if (!job.skipPreview) {
      generateWatermarkedPreviewsFromPdf(job.slug, outPath, 3);
    }
  }

  // Clean temp watermark tile
  cleanWatermarkTemp();

  console.log('ALL DONE! Total PDFs in private vault:', fs.readdirSync(PDF_DIR).length);
  console.log('Total watermarked preview folders:', fs.readdirSync(PREVIEW_DIR).length);
}

run().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
