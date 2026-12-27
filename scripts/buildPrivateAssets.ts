import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {
  buildMonthGrid,
  CALENDAR_YEAR,
  PASTEL_FRIENDS_MONTHS,
  WEEKDAYS_SUNDAY_START,
} from '../src/utils/calendar2027';
import { burnPremiumHaruWatermark, cleanWatermarkTemp } from './watermark';

const ROOT = process.cwd();
const PRIVATE_DIR = path.join(ROOT, 'server', 'private');
const PDF_DIR = path.join(PRIVATE_DIR, 'pdfs');
const PREVIEW_DIR = path.join(PRIVATE_DIR, 'previews');
const MASCOT_DIR = path.join(PRIVATE_DIR, 'assets', 'calendar-2027');
const FONT_DIR = path.join(ROOT, 'public', 'fonts');

fs.mkdirSync(PDF_DIR, { recursive: true });
fs.mkdirSync(PREVIEW_DIR, { recursive: true });

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  return rgb(
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255
  );
}

function loadFont(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(FONT_DIR, name)));
}

async function buildCalendarPdf(size: 'A4' | 'US_LETTER'): Promise<Uint8Array> {
  const width = size === 'A4' ? 595.28 : 612;
  const height = size === 'A4' ? 841.89 : 792;
  const sizeLabel = size === 'A4' ? 'A4 (210 x 297 mm)' : 'US Letter (8.5 x 11 in)';

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`2027 Pastel Friends Calendar (${sizeLabel})`);
  doc.setAuthor('Haru (하루)');
  doc.setCreator('Haru Private Vault');

  const serifBold = await doc.embedFont(loadFont('NotoSerifDisplay-Bold.ttf'), { subset: true });
  const sansReg = await doc.embedFont(loadFont('NotoSans-Regular.ttf'), { subset: true });
  const sansBold = await doc.embedFont(loadFont('NotoSans-Bold.ttf'), { subset: true });
  const krReg = await doc.embedFont(loadFont('NanumGothic-Regular.ttf'), { subset: true });
  const krBold = await doc.embedFont(loadFont('NanumGothic-Bold.ttf'), { subset: true });

  const mascotImgs = await Promise.all(
    PASTEL_FRIENDS_MONTHS.map(async (m) => {
      const p = path.join(MASCOT_DIR, `month-${String(m.month).padStart(2, '0')}.png`);
      return doc.embedPng(new Uint8Array(fs.readFileSync(p)));
    })
  );

  const cream = hexToRgb('#FAF5F1');
  const card = hexToRgb('#FFFDFB');
  const ink = hexToRgb('#3D3028');
  const muted = hexToRgb('#6F625A');
  const rose = hexToRgb('#D58873');
  const terracotta = hexToRgb('#A9543F');
  const line = hexToRgb('#E5D8CF');
  const sage = hexToRgb('#D9D6C8');

  const marginX = 36;
  const contentW = width - marginX * 2;
  const totalPages = 14;

  const drawCentered = (
    page: ReturnType<PDFDocument['addPage']>,
    img: (typeof mascotImgs)[number],
    bx: number,
    by: number,
    bw: number,
    bh: number
  ) => {
    const ar = img.width / img.height;
    let dw = bw;
    let dh = bw / ar;
    if (dh > bh) {
      dh = bh;
      dw = bh * ar;
    }
    page.drawImage(img, { x: bx + (bw - dw) / 2, y: by + (bh - dh) / 2, width: dw, height: dh });
  };

  // Page 1: Cover
  {
    const p = doc.addPage([width, height]);
    p.drawRectangle({ x: 0, y: 0, width, height, color: cream });
    p.drawCircle({ x: width - 35, y: height - 35, size: 150, color: hexToRgb('#F5DFDA'), opacity: 0.72 });
    p.drawCircle({ x: 42, y: 80, size: 125, color: hexToRgb('#DFEBE2'), opacity: 0.72 });
    p.drawCircle({ x: width - 90, y: 55, size: 95, color: hexToRgb('#F8EDD4'), opacity: 0.75 });

    const eye = `HARU  ·  PRINTABLE PDF  ·  ${CALENDAR_YEAR}`;
    const ew = sansBold.widthOfTextAtSize(eye, 9.5);
    p.drawRectangle({ x: (width - ew) / 2 - 14, y: height - 78, width: ew + 28, height: 22, color: card, borderColor: rose, borderWidth: 0.9 });
    p.drawText(eye, { x: (width - ew) / 2, y: height - 70.5, size: 9.5, font: sansBold, color: terracotta });

    const yr = String(CALENDAR_YEAR);
    const yrSize = size === 'A4' ? 92 : 84;
    p.drawText(yr, { x: (width - sansBold.widthOfTextAtSize(yr, yrSize)) / 2, y: height - 178, size: yrSize, font: sansBold, color: ink });

    const title = 'Pastel Friends Calendar';
    const tSize = size === 'A4' ? 30 : 28;
    p.drawText(title, { x: (width - serifBold.widthOfTextAtSize(title, tSize)) / 2, y: height - 220, size: tSize, font: serifBold, color: terracotta });

    const kr = '하루 · 2027년 파스텔 친구들 달력';
    p.drawText(kr, { x: (width - krBold.widthOfTextAtSize(kr, 12)) / 2, y: height - 246, size: 12, font: krBold, color: muted });

    const frameY = size === 'A4' ? 148 : 132;
    const frameH = size === 'A4' ? 408 : 374;
    p.drawRectangle({ x: marginX, y: frameY, width: contentW, height: frameH, color: card, borderColor: line, borderWidth: 1 });
    const cols = 4;
    const rows = 3;
    const pad = 16;
    const gap = 10;
    const cw = (contentW - pad * 2 - gap * (cols - 1)) / cols;
    const ch = (frameH - pad * 2 - gap * (rows - 1)) / rows;

    PASTEL_FRIENDS_MONTHS.forEach((m, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = marginX + pad + col * (cw + gap);
      const cy = frameY + frameH - pad - (row + 1) * ch - row * gap;
      p.drawRectangle({ x: cx, y: cy, width: cw, height: ch, color: hexToRgb(m.softHex), borderColor: line, borderWidth: 0.6 });
      drawCentered(p, mascotImgs[i], cx + 8, cy + 26, cw - 16, ch - 34);
      const ml = `${m.shortName.toUpperCase()}  ${m.korean}`;
      p.drawText(ml, { x: cx + (cw - krBold.widthOfTextAtSize(ml, 8.5)) / 2, y: cy + 10, size: 8.5, font: krBold, color: hexToRgb(m.accentHex) });
    });

    const spec = '14 Pages  ·  Year at a Glance + 12 Monthly Planners  ·  Notes & Goals';
    p.drawText(spec, { x: (width - sansReg.widthOfTextAtSize(spec, 9.5)) / 2, y: 102, size: 9.5, font: sansReg, color: ink });
    const badge = `${sizeLabel.toUpperCase()}  ·  SUNDAY START  ·  PRINT AT 100%`;
    const bw = sansBold.widthOfTextAtSize(badge, 8.5);
    p.drawRectangle({ x: (width - bw) / 2 - 14, y: 66, width: bw + 28, height: 22, color: hexToRgb('#F3DFD6'), borderColor: rose, borderWidth: 0.75 });
    p.drawText(badge, { x: (width - bw) / 2, y: 74, size: 8.5, font: sansBold, color: terracotta });
  }

  // Page 2: Year at a Glance
  {
    const p = doc.addPage([width, height]);
    p.drawRectangle({ x: 0, y: 0, width, height, color: cream });
    p.drawText(`YEAR AT A GLANCE  ·  ${CALENDAR_YEAR}`, { x: marginX, y: height - 48, size: 8.5, font: sansBold, color: terracotta });
    p.drawText(`${CALENDAR_YEAR} Overview`, { x: marginX, y: height - 80, size: 28, font: serifBold, color: ink });
    p.drawText('하루 · 12개월 한눈에 보기  (Sunday start · exact 365-day calendar)', { x: marginX, y: height - 98, size: 9, font: krReg, color: muted });

    const gridTop = height - 118;
    const availH = gridTop - 62;
    const cols = 3;
    const rows = 4;
    const gx = 12;
    const gy = 12;
    const cw = (contentW - gx * 2) / cols;
    const ch = (availH - gy * 3) / rows;

    PASTEL_FRIENDS_MONTHS.forEach((m, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = marginX + col * (cw + gx);
      const y = gridTop - (row + 1) * ch - row * gy;
      p.drawRectangle({ x, y, width: cw, height: ch, color: card, borderColor: line, borderWidth: 0.7 });
      p.drawRectangle({ x: x + 0.5, y: y + ch - 22, width: cw - 1, height: 21.5, color: hexToRgb(m.softHex) });
      p.drawText(m.name, { x: x + 9, y: y + ch - 14.5, size: 10, font: serifBold, color: hexToRgb(m.accentHex) });
      p.drawText(m.korean, { x: x + cw - krBold.widthOfTextAtSize(m.korean, 8) - 9, y: y + ch - 14, size: 8, font: krBold, color: muted });

      const innerW = cw - 16;
      const colW = innerW / 7;
      const dowY = y + ch - 35;
      ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((d, di) => {
        p.drawText(d, {
          x: x + 8 + di * colW + (colW - sansBold.widthOfTextAtSize(d, 6.2)) / 2,
          y: dowY,
          size: 6.2,
          font: sansBold,
          color: di === 0 ? rose : di === 6 ? hexToRgb('#6D8EA0') : muted,
        });
      });

      const weeks = buildMonthGrid(CALENDAR_YEAR, m.monthIndex);
      const step = (ch - 52) / 6;
      weeks.forEach((wk, wi) => {
        wk.forEach((cell, ci) => {
          if (cell.day === null) return;
          const ds = String(cell.day);
          p.drawText(ds, {
            x: x + 8 + ci * colW + (colW - sansReg.widthOfTextAtSize(ds, 6.8)) / 2,
            y: dowY - 12 - wi * step,
            size: 6.8,
            font: ci === 0 || ci === 6 ? sansBold : sansReg,
            color: ci === 0 ? terracotta : ci === 6 ? hexToRgb('#5D8AA8') : ink,
          });
        });
      });
    });

    p.drawText(`02 / ${totalPages}`, { x: width - marginX - sansBold.widthOfTextAtSize(`02 / ${totalPages}`, 7.5), y: 26, size: 7.5, font: sansBold, color: muted });
  }

  // Pages 3-14: Jan–Dec 2027
  PASTEL_FRIENDS_MONTHS.forEach((m, idx) => {
    const p = doc.addPage([width, height]);
    const pageNum = idx + 3;
    p.drawRectangle({ x: 0, y: 0, width, height, color: cream });
    p.drawCircle({ x: width - 92, y: height - 86, size: 56, color: hexToRgb(m.softHex), opacity: 0.95 });

    const eye = `${CALENDAR_YEAR}  ·  MONTH ${String(m.month).padStart(2, '0')}  ·  ${m.korean}`;
    p.drawRectangle({ x: marginX, y: height - 52, width: krBold.widthOfTextAtSize(eye, 8.5) + 18, height: 18, color: hexToRgb(m.softHex) });
    p.drawText(eye, { x: marginX + 9, y: height - 46, size: 8.5, font: krBold, color: hexToRgb(m.accentHex) });

    p.drawText(m.name, { x: marginX, y: height - 96, size: 38, font: serifBold, color: hexToRgb(m.accentHex) });
    p.drawText(`${m.subtitle}  ·  ${m.friendName}`, { x: marginX, y: height - 116, size: 9.5, font: sansReg, color: muted });

    drawCentered(p, mascotImgs[idx], width - marginX - 112, height - 134, 108, 96);

    const weeks = buildMonthGrid(CALENDAR_YEAR, m.monthIndex);
    const gridTop = height - 160;
    const notesH = size === 'A4' ? 148 : 132;
    const gridBottom = 56 + notesH + 20;
    const colW = contentW / 7;
    const rowH = (gridTop - gridBottom) / weeks.length;

    WEEKDAYS_SUNDAY_START.forEach((wd, ci) => {
      p.drawText(wd, {
        x: marginX + ci * colW + (colW - sansBold.widthOfTextAtSize(wd, 8)) / 2,
        y: gridTop + 10,
        size: 8,
        font: sansBold,
        color: ci === 0 ? terracotta : ci === 6 ? hexToRgb('#5D8AA8') : muted,
      });
    });

    weeks.forEach((wk, ri) => {
      wk.forEach((cell, ci) => {
        const cx = marginX + ci * colW + 2;
        const cy = gridTop - (ri + 1) * rowH + 2;
        const cw = colW - 4;
        const ch = rowH - 4;
        if (cell.day === null) {
          p.drawRectangle({ x: cx, y: cy, width: cw, height: ch, color: hexToRgb('#F4EDE6'), borderColor: hexToRgb('#EDE3DA'), borderWidth: 0.4 });
          return;
        }
        const bg = ci === 0 ? hexToRgb(m.weekendSunHex) : ci === 6 ? hexToRgb(m.weekendSatHex) : card;
        p.drawRectangle({ x: cx, y: cy, width: cw, height: ch, color: bg, borderColor: line, borderWidth: 0.7 });
        if (cell.day === 1) {
          p.drawCircle({ x: cx + 13, y: cy + ch - 13, size: 9, color: hexToRgb(m.accentHex) });
          p.drawText('1', { x: cx + 13 - sansBold.widthOfTextAtSize('1', 8.5) / 2, y: cy + ch - 16, size: 8.5, font: sansBold, color: hexToRgb('#FFFFFF') });
        } else {
          p.drawText(String(cell.day), { x: cx + 7, y: cy + ch - 15, size: 9.5, font: sansBold, color: ci === 0 ? terracotta : ci === 6 ? hexToRgb('#5D8AA8') : ink });
        }
      });
    });

    const boxGap = 12;
    const nw = contentW * 0.62 - boxGap / 2;
    const gw = contentW * 0.38 - boxGap / 2;
    const boxY = 56;
    p.drawRectangle({ x: marginX, y: boxY, width: nw, height: notesH, color: hexToRgb(m.softHex), borderColor: line, borderWidth: 0.75 });
    p.drawText('Notes  ·  메모', { x: marginX + 12, y: boxY + notesH - 19, size: 10, font: krBold, color: hexToRgb(m.accentHex) });
    for (let li = 1; li <= 5; li += 1) {
      const ly = boxY + notesH - 24 - li * ((notesH - 38) / 5) + 6;
      p.drawLine({ start: { x: marginX + 12, y: ly }, end: { x: marginX + nw - 12, y: ly }, thickness: 0.55, color: sage });
    }

    const gx = marginX + nw + boxGap;
    p.drawRectangle({ x: gx, y: boxY, width: gw, height: notesH, color: card, borderColor: line, borderWidth: 0.75 });
    p.drawText('Goals  ·  목표', { x: gx + 12, y: boxY + notesH - 19, size: 10, font: krBold, color: hexToRgb(m.accentHex) });
    for (let gi = 0; gi < 5; gi += 1) {
      const gy = boxY + notesH - 38 - gi * ((notesH - 36) / 5);
      p.drawCircle({ x: gx + 17, y: gy + 2, size: 4.5, borderColor: hexToRgb(m.accentHex), borderWidth: 0.85, color: card });
      p.drawLine({ start: { x: gx + 28, y: gy - 1 }, end: { x: gx + gw - 12, y: gy - 1 }, thickness: 0.55, color: sage });
    }

    const pt = `${String(pageNum).padStart(2, '0')} / ${totalPages}`;
    p.drawText(pt, { x: width - marginX - sansBold.widthOfTextAtSize(pt, 7.5), y: 26, size: 7.5, font: sansBold, color: muted });
  });

  return doc.save();
}

async function buildFreebieSamplerPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const serifBold = await doc.embedFont(loadFont('NotoSerifDisplay-Bold.ttf'), { subset: true });
  const sansReg = await doc.embedFont(loadFont('NotoSans-Regular.ttf'), { subset: true });
  const sansBold = await doc.embedFont(loadFont('NotoSans-Bold.ttf'), { subset: true });
  const krReg = await doc.embedFont(loadFont('NanumGothic-Regular.ttf'), { subset: true });

  const width = 595.28;
  const height = 841.89;
  const cream = hexToRgb('#FAF5F1');
  const card = hexToRgb('#FFFDFB');
  const ink = hexToRgb('#3D3028');
  const muted = hexToRgb('#6F625A');
  const terracotta = hexToRgb('#A9543F');
  const rose = hexToRgb('#D58873');
  const line = hexToRgb('#E5D8CF');

  // Stamp visible © Haru & website on every page of free download!
  const stampFreeFooter = (p: ReturnType<PDFDocument['addPage']>, num: number, total: number) => {
    p.drawLine({ start: { x: 40, y: 46 }, end: { x: width - 40, y: 46 }, thickness: 0.6, color: line });
    p.drawText('© Haru (하루)  ·  vishuestore.in  ·  Free Personal-Use Sampler (Do not resell)', {
      x: 40,
      y: 28,
      size: 8.5,
      font: krReg,
      color: terracotta,
    });
    const pg = `Page ${num} of ${total}`;
    p.drawText(pg, { x: width - 40 - sansBold.widthOfTextAtSize(pg, 8), y: 28, size: 8, font: sansBold, color: muted });
  };

  // Page 1: Gentle Start Checklist
  {
    const p = doc.addPage([width, height]);
    p.drawRectangle({ x: 0, y: 0, width, height, color: cream });
    p.drawText('© HARU  ·  FREE SAMPLER  ·  2027', { x: 48, y: height - 58, size: 9, font: sansBold, color: terracotta });
    p.drawText('2027 Gentle Start Sheet', { x: 48, y: height - 102, size: 32, font: serifBold, color: ink });
    p.drawText('Pick 3 soft priorities, plan your calm corner & enjoy a slower start.', { x: 48, y: height - 126, size: 11, font: sansReg, color: muted });

    p.drawRectangle({ x: 48, y: 120, width: width - 96, height: height - 275, color: card, borderColor: line, borderWidth: 0.9 });
    const items = [
      'Choose 3 gentle themes for 2027',
      'Print January calendar card at 100% scale',
      'Create a quiet morning tea & reading corner',
      'Pick one screen-free Sunday afternoon ritual',
      'Write a note to your future December self',
      'Sort desk stationery & keep only favourites',
    ];
    items.forEach((it, idx) => {
      const y = height - 205 - idx * 54;
      p.drawCircle({ x: 80, y: y + 4, size: 7, borderColor: rose, borderWidth: 1.2, color: card });
      p.drawText(it, { x: 100, y, size: 12, font: sansReg, color: ink });
      p.drawLine({ start: { x: 100, y: y - 14 }, end: { x: width - 76, y: y - 14 }, thickness: 0.5, color: line });
    });

    p.drawText('More printables at https://vishuestore.in', { x: 48, y: 80, size: 10, font: sansBold, color: terracotta });
    stampFreeFooter(p, 1, 2);
  }

  // Page 2: Mini January 2027 Preview (calculated in code!)
  {
    const p = doc.addPage([width, height]);
    p.drawRectangle({ x: 0, y: 0, width, height, color: cream });
    p.drawText('© HARU  ·  BONUS JANUARY 2027 CARD', { x: 48, y: height - 58, size: 9, font: sansBold, color: terracotta });
    p.drawText('January 2027', { x: 48, y: height - 102, size: 32, font: serifBold, color: ink });
    p.drawText('1월 · Sunday start · Code-calculated dates', { x: 48, y: height - 124, size: 10, font: krReg, color: muted });

    const weeks = buildMonthGrid(CALENDAR_YEAR, 0);
    const gridTop = height - 165;
    const cw = (width - 96) / 7;
    const rh = 72;
    WEEKDAYS_SUNDAY_START.forEach((wd, ci) => {
      p.drawText(wd, { x: 48 + ci * cw + 14, y: gridTop + 10, size: 8.5, font: sansBold, color: ci === 0 ? terracotta : muted });
    });
    weeks.forEach((wk, ri) => {
      wk.forEach((cell, ci) => {
        const cx = 48 + ci * cw + 2;
        const cy = gridTop - (ri + 1) * rh + 2;
        p.drawRectangle({ x: cx, y: cy, width: cw - 4, height: rh - 4, color: cell.day ? card : hexToRgb('#F4EDE6'), borderColor: line, borderWidth: 0.7 });
        if (cell.day) {
          p.drawText(String(cell.day), { x: cx + 7, y: cy + rh - 20, size: 10, font: sansBold, color: ci === 0 ? terracotta : ink });
        }
      });
    });

    p.drawText('Love this layout? Explore the full 14-page 2027 Pastel Friends Calendar at vishuestore.in', {
      x: 48,
      y: 80,
      size: 10,
      font: sansReg,
      color: muted,
    });
    stampFreeFooter(p, 2, 2);
  }

  return doc.save();
}

/**
 * Burns a dense diagonal "HARU © Preview" watermark pattern directly into
 * a LOW-RESOLUTION JPEG preview on the server. No CSS overlay!
 */
function burnDiagonalWatermark(inputPath: string, outputPath: string, maxWidth = 480) {
  burnPremiumHaruWatermark(inputPath, outputPath, maxWidth);
}

function buildCalendarWatermarkedPreviews() {
  const outDir = path.join(PREVIEW_DIR, '2027-pastel-friends-calendar');
  fs.mkdirSync(outDir, { recursive: true });
  const srcBase = path.join(ROOT, 'src', 'assets', 'images');

  // Render clean low-res preview canvases directly from private assets
  // (Only 3 preview pages out of 14: Cover, Year at a Glance, January!)
  const page1Temp = path.join('/tmp', 'cal_p1.png');
  const page2Temp = path.join('/tmp', 'cal_p2.png');
  const page3Temp = path.join('/tmp', 'cal_p3.png');

  // Page 1: Cover preview composed from Haru brand + private mascot grid
  execFileSync('convert', [
    '-size', '480x680', 'xc:#FAF5F1',
    '-fill', '#F5DFDA', '-draw', 'circle 430,50 430,170',
    '-fill', '#DFEBE2', '-draw', 'circle 50,630 50,730',
    '-fill', '#3D3028', '-font', path.join(FONT_DIR, 'NotoSans-Bold.ttf'), '-pointsize', '64',
    '-gravity', 'North', '-annotate', '+0+58', '2027',
    '-fill', '#A9543F', '-font', path.join(FONT_DIR, 'NotoSerifDisplay-Bold.ttf'), '-pointsize', '26',
    '-annotate', '+0+136', 'Pastel Friends Calendar',
    '-fill', '#6F625A', '-font', path.join(FONT_DIR, 'NotoSans-Regular.ttf'), '-pointsize', '12',
    '-annotate', '+0+176', '14 Pages  ·  A4 + US Letter  ·  Sunday Start',
    '(', path.join(MASCOT_DIR, 'month-01.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+44+220', '-composite',
    '(', path.join(MASCOT_DIR, 'month-02.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+181+220', '-composite',
    '(', path.join(MASCOT_DIR, 'month-03.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+318+220', '-composite',
    '(', path.join(MASCOT_DIR, 'month-04.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+44+336', '-composite',
    '(', path.join(MASCOT_DIR, 'month-05.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+181+336', '-composite',
    '(', path.join(MASCOT_DIR, 'month-06.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+318+336', '-composite',
    '(', path.join(MASCOT_DIR, 'month-07.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+44+452', '-composite',
    '(', path.join(MASCOT_DIR, 'month-08.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+181+452', '-composite',
    '(', path.join(MASCOT_DIR, 'month-09.png'), '-resize', '118x96', ')', '-gravity', 'NorthWest', '-geometry', '+318+452', '-composite',
    '-fill', '#6F625A', '-font', path.join(FONT_DIR, 'NotoSans-Regular.ttf'), '-pointsize', '11',
    '-gravity', 'South', '-annotate', '+0+48', 'Haru  ·  Sample Preview (Page 1 of 14)',
    page1Temp,
  ]);
  burnDiagonalWatermark(page1Temp, path.join(outDir, '1.jpg'), 480);

  // Page 2: Year at a Glance preview (using original Haru animal calendar asset)
  burnDiagonalWatermark(
    path.join(srcBase, 'haru_2027_animal_calendar_1798214032812.jpg'),
    path.join(outDir, '2.jpg'),
    460
  );

  // Page 3: January 2027 sample planner preview with real calculated dates!
  const janWeeks = buildMonthGrid(2027, 0);
  const drawArgs: string[] = [
    '-size', '480x680', 'xc:#FAF5F1',
    '-fill', '#E9F2F7', '-draw', 'circle 395,88 395,148',
    '-fill', '#6D8EA0', '-font', path.join(FONT_DIR, 'NotoSerifDisplay-Bold.ttf'), '-pointsize', '38',
    '-gravity', 'NorthWest', '-annotate', '+30+46', 'January 2027',
    '-fill', '#6F625A', '-font', path.join(FONT_DIR, 'NotoSans-Regular.ttf'), '-pointsize', '11',
    '-annotate', '+32+94', 'Quiet snow & warm beginnings  ·  Milo',
  ];
  const colW = 60;
  WEEKDAYS_SUNDAY_START.forEach((wd, ci) => {
    drawArgs.push(
      '-fill', ci === 0 ? '#A9543F' : ci === 6 ? '#5D8AA8' : '#6F625A',
      '-font', path.join(FONT_DIR, 'NotoSans-Bold.ttf'), '-pointsize', '9',
      '-annotate', `+${42 + ci * colW}+142`, wd
    );
  });
  janWeeks.forEach((wk, ri) => {
    wk.forEach((cell, ci) => {
      const x1 = 30 + ci * colW;
      const y1 = 158 + ri * 56;
      const bg = cell.day === null ? '#F4EDE6' : ci === 0 ? '#FBECEE' : ci === 6 ? '#EDF4FA' : '#FFFDFB';
      drawArgs.push('-fill', bg, '-stroke', '#E5D8CF', '-strokewidth', '1', '-draw', `rectangle ${x1},${y1} ${x1 + colW - 4},${y1 + 52}`);
      if (cell.day !== null) {
        drawArgs.push(
          '-stroke', 'none',
          '-fill', ci === 0 ? '#A9543F' : ci === 6 ? '#5D8AA8' : '#3D3028',
          '-font', path.join(FONT_DIR, 'NotoSans-Bold.ttf'), '-pointsize', '11',
          '-annotate', `+${x1 + 7}+${y1 + 18}`, String(cell.day)
        );
      }
    });
  });
  drawArgs.push(
    '-stroke', '#E5D8CF', '-fill', '#E9F2F7', '-draw', 'rectangle 30,518 282,630',
    '-fill', '#FFFDFB', '-draw', 'rectangle 294,518 446,630',
    '-stroke', 'none', '-fill', '#6D8EA0', '-font', path.join(FONT_DIR, 'NotoSans-Bold.ttf'), '-pointsize', '11',
    '-annotate', '+42+538', 'Notes',
    '-annotate', '+306+538', 'Goals',
    '(', path.join(MASCOT_DIR, 'month-01.png'), '-resize', '92x82', ')', '-gravity', 'NorthWest', '-geometry', '+350+38', '-composite',
    page3Temp
  );
  execFileSync('convert', drawArgs);
  burnDiagonalWatermark(page3Temp, path.join(outDir, '3.jpg'), 480);

  // Also generate watermarked previews for other sample products
  const otherPreviews: Array<{ slug: string; files: string[] }> = [
    {
      slug: 'korean-hangul-coloring-workbook',
      files: ['haru_korean_coloring_cover_1798214030602.jpg', 'haru_coloring_inside_spread_1798214030954.jpg'],
    },
    {
      slug: 'pastel-dreams-cozy-colouring-book',
      files: ['haru_kawaii_colouring_flatlay_1798214030473.jpg', 'haru_coloring_inside_spread_1798214030954.jpg'],
    },
    {
      slug: 'pastel-bunny-2027-desk-calendar',
      files: ['haru_2027_bunny_desk_calendar_1798214032661.jpg'],
    },
    {
      slug: 'cozy-animal-2027-year-calendar',
      files: ['haru_2027_animal_calendar_1798214032812.jpg'],
    },
  ];

  otherPreviews.forEach(({ slug, files }) => {
    const dir = path.join(PREVIEW_DIR, slug);
    fs.mkdirSync(dir, { recursive: true });
    files.forEach((file, idx) => {
      burnDiagonalWatermark(path.join(srcBase, file), path.join(dir, `${idx + 1}.jpg`), 480);
    });
  });

  // Clean up /tmp helpers
  [page1Temp, page2Temp, page3Temp].forEach((f) => {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  });
  cleanWatermarkTemp();
}

(async () => {
  console.log('Generating private vault PDFs...');
  const a4 = await buildCalendarPdf('A4');
  fs.writeFileSync(path.join(PDF_DIR, '2027-pastel-friends-calendar-a4.pdf'), a4);

  const letter = await buildCalendarPdf('US_LETTER');
  fs.writeFileSync(path.join(PDF_DIR, '2027-pastel-friends-calendar-us-letter.pdf'), letter);

  const freebie = await buildFreebieSamplerPdf();
  fs.writeFileSync(path.join(PDF_DIR, 'free-2027-gentle-start-sampler.pdf'), freebie);

  console.log('Burning low-res diagonal "HARU © Preview" watermarks into preview JPEGs...');
  buildCalendarWatermarkedPreviews();

  console.log('DONE!');
  console.log('Private PDFs:', fs.readdirSync(PDF_DIR));
  console.log('Preview folders:', fs.readdirSync(PREVIEW_DIR));
})();
