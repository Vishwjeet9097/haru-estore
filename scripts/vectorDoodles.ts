import { PDFPage, rgb, RGB } from 'pdf-lib';

/**
 * Reusable original vector line-art illustrations for Haru printable colouring books,
 * Korean vocabulary pages, alphabet phonics cards, and decorative stationery headers.
 * Every stroke is drawn fresh in code (thick rounded outlines on pure white backgrounds
 * for clean home printing with markers, crayons, or coloured pencils).
 */

export function hex(h: string): RGB {
  const c = h.replace('#', '');
  return rgb(
    parseInt(c.slice(0, 2), 16) / 255,
    parseInt(c.slice(2, 4), 16) / 255,
    parseInt(c.slice(4, 6), 16) / 255
  );
}

const INK = hex('#2C221D');
const WHITE = rgb(1, 1, 1);

function smile(p: PDFPage, cx: number, cy: number, r: number, t = 2.4, col: RGB = INK) {
  // Cute two dot eyes + soft U mouth (polygonal arc)
  p.drawCircle({ x: cx - r * 0.9, y: cy + r * 0.35, size: Math.max(2, r * 0.22), color: col });
  p.drawCircle({ x: cx + r * 0.9, y: cy + r * 0.35, size: Math.max(2, r * 0.22), color: col });
  const segs = 10;
  for (let i = 0; i < segs; i += 1) {
    const a1 = Math.PI + (Math.PI * i) / segs;
    const a2 = Math.PI + (Math.PI * (i + 1)) / segs;
    p.drawLine({
      start: { x: cx + Math.cos(a1) * r * 0.45, y: cy - r * 0.1 + Math.sin(a1) * r * 0.35 },
      end: { x: cx + Math.cos(a2) * r * 0.45, y: cy - r * 0.1 + Math.sin(a2) * r * 0.35 },
      thickness: t,
      color: col,
    });
  }
}

function sparkle(p: PDFPage, cx: number, cy: number, s: number, fill: RGB = WHITE, stroke: RGB = INK) {
  // 4-point diamond star
  const pts = [
    [cx, cy + s],
    [cx + s * 0.32, cy + s * 0.32],
    [cx + s, cy],
    [cx + s * 0.32, cy - s * 0.32],
    [cx, cy - s],
    [cx - s * 0.32, cy - s * 0.32],
    [cx - s, cy],
    [cx - s * 0.32, cy + s * 0.32],
  ];
  const d = `M ${pts.map((pt) => `${pt[0].toFixed(1)} ${pt[1].toFixed(1)}`).join(' L ')} Z`;
  p.drawSvgPath(d, { x: 0, y: 0, color: fill, borderColor: stroke, borderWidth: 1.8 });
}

function drawHeart(p: PDFPage, cx: number, cy: number, s: number, fill: RGB = WHITE, stroke: RGB = INK) {
  p.drawCircle({ x: cx - s * 0.42, y: cy + s * 0.25, size: s * 0.48, color: fill, borderColor: stroke, borderWidth: 2 });
  p.drawCircle({ x: cx + s * 0.42, y: cy + s * 0.25, size: s * 0.48, color: fill, borderColor: stroke, borderWidth: 2 });
  const tri = `M ${(cx - s * 0.85).toFixed(1)} ${(cy + s * 0.05).toFixed(1)} L ${cx.toFixed(1)} ${(cy - s * 0.95).toFixed(1)} L ${(cx + s * 0.85).toFixed(1)} ${(cy + s * 0.05).toFixed(1)} Z`;
  p.drawSvgPath(tri, { x: 0, y: 0, color: fill });
  p.drawLine({ start: { x: cx - s * 0.82, y: cy + s * 0.05 }, end: { x: cx, y: cy - s * 0.95 }, thickness: 2, color: stroke });
  p.drawLine({ start: { x: cx + s * 0.82, y: cy + s * 0.05 }, end: { x: cx, y: cy - s * 0.95 }, thickness: 2, color: stroke });
}

export type DoodleKind =
  | 'teacup' | 'mushroom' | 'moon' | 'sun' | 'rainbow' | 'boba' | 'cupcake' | 'donut'
  | 'cat' | 'bunny' | 'bear' | 'frog' | 'strawberry' | 'flower' | 'cloud' | 'book'
  | 'lamp' | 'toast' | 'watering-can' | 'pencil' | 'star-jar' | 'heart-mug' | 'lantern'
  | 'leaf' | 'apple' | 'balloon' | 'umbrella' | 'house' | 'cake' | 'butterfly'
  | 'lion' | 'shoes' | 'fish' | 'bird' | 'tree' | 'heart' | 'hat' | 'bag' | 'clock' | 'egg';

export function drawColouringDoodle(
  p: PDFPage,
  kind: DoodleKind,
  cx: number,
  cy: number,
  size: number,
  accent: RGB = WHITE,
  strokeWidth = 3.2,
  bgColor: RGB = WHITE
) {
  const sw = strokeWidth;
  const fill = accent;

  switch (kind) {
    case 'teacup':
    case 'heart-mug': {
      // Handle
      p.drawCircle({ x: cx + size * 0.56, y: cy - size * 0.04, size: size * 0.28, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.56, y: cy - size * 0.04, size: size * 0.14, color: WHITE, borderColor: INK, borderWidth: sw * 0.7 });
      // Saucer
      p.drawEllipse({ x: cx, y: cy - size * 0.58, xScale: size * 0.85, yScale: size * 0.16, color: fill, borderColor: INK, borderWidth: sw });
      // Cup body
      p.drawRectangle({ x: cx - size * 0.55, y: cy - size * 0.48, width: size * 1.1, height: size * 0.78, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy + size * 0.3, xScale: size * 0.55, yScale: size * 0.14, color: WHITE, borderColor: INK, borderWidth: sw });
      // Steam curls
      for (const ox of [-0.24, 0, 0.24]) {
        p.drawLine({ start: { x: cx + ox * size, y: cy + size * 0.52 }, end: { x: cx + (ox + 0.06) * size, y: cy + size * 0.74 }, thickness: sw * 0.7, color: INK });
        p.drawLine({ start: { x: cx + (ox + 0.06) * size, y: cy + size * 0.74 }, end: { x: cx + ox * size, y: cy + size * 0.94 }, thickness: sw * 0.7, color: INK });
      }
      if (kind === 'heart-mug') {
        drawHeart(p, cx, cy - size * 0.08, size * 0.2, WHITE, INK);
      } else {
        smile(p, cx, cy - size * 0.1, size * 0.18, sw * 0.8);
      }
      break;
    }

    case 'mushroom': {
      // Stem
      p.drawRectangle({ x: cx - size * 0.28, y: cy - size * 0.72, width: size * 0.56, height: size * 0.65, color: WHITE, borderColor: INK, borderWidth: sw });
      // Cap dome
      p.drawEllipse({ x: cx, y: cy + size * 0.05, xScale: size * 0.76, yScale: size * 0.58, color: fill, borderColor: INK, borderWidth: sw });
      // Flat underside cut
      p.drawRectangle({ x: cx - size * 0.72, y: cy - size * 0.16, width: size * 1.44, height: size * 0.18, color: WHITE, borderColor: INK, borderWidth: sw });
      // Dots
      p.drawCircle({ x: cx - size * 0.36, y: cy + size * 0.18, size: size * 0.14, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      p.drawCircle({ x: cx + size * 0.34, y: cy + size * 0.22, size: size * 0.12, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      p.drawCircle({ x: cx + size * 0.02, y: cy + size * 0.4, size: size * 0.13, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      smile(p, cx, cy - size * 0.42, size * 0.13, sw * 0.75);
      // Ground grass
      p.drawEllipse({ x: cx - size * 0.48, y: cy - size * 0.74, xScale: size * 0.28, yScale: size * 0.08, color: WHITE, borderColor: INK, borderWidth: sw * 0.7 });
      p.drawEllipse({ x: cx + size * 0.48, y: cy - size * 0.74, xScale: size * 0.28, yScale: size * 0.08, color: WHITE, borderColor: INK, borderWidth: sw * 0.7 });
      break;
    }

    case 'moon': {
      p.drawCircle({ x: cx, y: cy, size: size * 0.72, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.28, y: cy + size * 0.16, size: size * 0.56, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx - size * 0.22, y: cy - size * 0.2, size: size * 0.1, color: WHITE, borderColor: INK, borderWidth: sw * 0.7 });
      p.drawCircle({ x: cx - size * 0.4, y: cy + size * 0.18, size: size * 0.07, color: WHITE, borderColor: INK, borderWidth: sw * 0.7 });
      smile(p, cx - size * 0.2, cy - size * 0.05, size * 0.14, sw * 0.75);
      sparkle(p, cx + size * 0.52, cy + size * 0.5, size * 0.18, WHITE, INK);
      sparkle(p, cx + size * 0.62, cy - size * 0.25, size * 0.12, WHITE, INK);
      break;
    }

    case 'sun': {
      for (let i = 0; i < 12; i += 1) {
        const a = (Math.PI * 2 * i) / 12;
        p.drawLine({
          start: { x: cx + Math.cos(a) * size * 0.62, y: cy + Math.sin(a) * size * 0.62 },
          end: { x: cx + Math.cos(a) * size * 0.92, y: cy + Math.sin(a) * size * 0.92 },
          thickness: sw * 1.1,
          color: INK,
        });
      }
      p.drawCircle({ x: cx, y: cy, size: size * 0.5, color: fill, borderColor: INK, borderWidth: sw });
      smile(p, cx, cy - size * 0.04, size * 0.22, sw * 0.85);
      break;
    }

    case 'rainbow': {
      const radii = [0.85, 0.68, 0.51, 0.34];
      radii.forEach((r) => {
        p.drawCircle({ x: cx, y: cy - size * 0.25, size: size * r, color: WHITE, borderColor: INK, borderWidth: sw });
      });
      p.drawRectangle({ x: cx - size * 0.95, y: cy - size * 1.2, width: size * 1.9, height: size * 0.95, color: bgColor });
      // Clouds at both feet
      for (const side of [-1, 1]) {
        const clx = cx + side * size * 0.62;
        const cly = cy - size * 0.26;
        p.drawCircle({ x: clx - size * 0.2, y: cly, size: size * 0.22, color: fill, borderColor: INK, borderWidth: sw });
        p.drawCircle({ x: clx + size * 0.2, y: cly, size: size * 0.2, color: fill, borderColor: INK, borderWidth: sw });
        p.drawCircle({ x: clx, y: cly + size * 0.14, size: size * 0.24, color: fill, borderColor: INK, borderWidth: sw });
        smile(p, clx, cly + size * 0.02, size * 0.09, sw * 0.65);
      }
      break;
    }

    case 'boba': {
      // Straw
      p.drawRectangle({ x: cx + size * 0.08, y: cy + size * 0.36, width: size * 0.14, height: size * 0.62, color: WHITE, borderColor: INK, borderWidth: sw });
      // Lid
      p.drawEllipse({ x: cx, y: cy + size * 0.42, xScale: size * 0.54, yScale: size * 0.22, color: WHITE, borderColor: INK, borderWidth: sw });
      // Cup
      const cup = `M ${(cx - size * 0.5).toFixed(1)} ${(cy + size * 0.4).toFixed(1)} L ${(cx + size * 0.5).toFixed(1)} ${(cy + size * 0.4).toFixed(1)} L ${(cx + size * 0.36).toFixed(1)} ${(cy - size * 0.68).toFixed(1)} L ${(cx - size * 0.36).toFixed(1)} ${(cy - size * 0.68).toFixed(1)} Z`;
      p.drawSvgPath(cup, { x: 0, y: 0, color: fill, borderColor: INK, borderWidth: sw });
      // Pearls
      [-0.22, -0.07, 0.08, 0.22, -0.14, 0.01, 0.15].forEach((ox, i) => {
        p.drawCircle({ x: cx + ox * size, y: cy - size * (i < 4 ? 0.56 : 0.42), size: size * 0.08, color: WHITE, borderColor: INK, borderWidth: sw * 0.75 });
      });
      smile(p, cx, cy - size * 0.02, size * 0.16, sw * 0.8);
      break;
    }

    case 'cupcake':
    case 'cake': {
      // Wrapper
      const wrap = `M ${(cx - size * 0.52).toFixed(1)} ${(cy - size * 0.02).toFixed(1)} L ${(cx + size * 0.52).toFixed(1)} ${(cy - size * 0.02).toFixed(1)} L ${(cx + size * 0.38).toFixed(1)} ${(cy - size * 0.64).toFixed(1)} L ${(cx - size * 0.38).toFixed(1)} ${(cy - size * 0.64).toFixed(1)} Z`;
      p.drawSvgPath(wrap, { x: 0, y: 0, color: fill, borderColor: INK, borderWidth: sw });
      for (const ox of [-0.2, 0, 0.2]) {
        p.drawLine({ start: { x: cx + ox * size, y: cy - size * 0.04 }, end: { x: cx + ox * 0.72 * size, y: cy - size * 0.62 }, thickness: sw * 0.6, color: INK });
      }
      // Frosting tiers
      p.drawEllipse({ x: cx, y: cy + size * 0.1, xScale: size * 0.58, yScale: size * 0.24, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy + size * 0.32, xScale: size * 0.42, yScale: size * 0.2, color: WHITE, borderColor: INK, borderWidth: sw });
      // Cherry
      p.drawCircle({ x: cx, y: cy + size * 0.58, size: size * 0.14, color: fill, borderColor: INK, borderWidth: sw });
      p.drawLine({ start: { x: cx, y: cy + size * 0.72 }, end: { x: cx + size * 0.16, y: cy + size * 0.9 }, thickness: sw * 0.7, color: INK });
      smile(p, cx, cy - size * 0.32, size * 0.14, sw * 0.75);
      break;
    }

    case 'donut': {
      p.drawCircle({ x: cx, y: cy, size: size * 0.72, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx, y: cy, size: size * 0.26, color: WHITE, borderColor: INK, borderWidth: sw });
      // Sprinkles
      const spr = [[-0.4, 0.36], [0.42, 0.3], [-0.45, -0.2], [0.44, -0.22], [0, 0.52], [0, -0.5]];
      spr.forEach(([ox, oy], i) => {
        p.drawLine({
          start: { x: cx + ox * size, y: cy + oy * size },
          end: { x: cx + (ox + (i % 2 === 0 ? 0.1 : -0.09)) * size, y: cy + (oy + 0.08) * size },
          thickness: sw * 1.1,
          color: INK,
        });
      });
      smile(p, cx, cy + size * 0.04, size * 0.11, sw * 0.7);
      break;
    }

    case 'cat':
    case 'lion': {
      if (kind === 'lion') {
        for (let i = 0; i < 12; i += 1) {
          const a = (Math.PI * 2 * i) / 12;
          p.drawCircle({ x: cx + Math.cos(a) * size * 0.56, y: cy + Math.sin(a) * size * 0.56, size: size * 0.26, color: fill, borderColor: INK, borderWidth: sw * 0.85 });
        }
      }
      // Ears
      const lEar = `M ${(cx - size * 0.44).toFixed(1)} ${(cy + size * 0.24).toFixed(1)} L ${(cx - size * 0.5).toFixed(1)} ${(cy + size * 0.74).toFixed(1)} L ${(cx - size * 0.1).toFixed(1)} ${(cy + size * 0.46).toFixed(1)} Z`;
      const rEar = `M ${(cx + size * 0.44).toFixed(1)} ${(cy + size * 0.24).toFixed(1)} L ${(cx + size * 0.5).toFixed(1)} ${(cy + size * 0.74).toFixed(1)} L ${(cx + size * 0.1).toFixed(1)} ${(cy + size * 0.46).toFixed(1)} Z`;
      p.drawSvgPath(lEar, { x: 0, y: 0, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawSvgPath(rEar, { x: 0, y: 0, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy, xScale: size * 0.58, yScale: size * 0.48, color: WHITE, borderColor: INK, borderWidth: sw });
      // Whiskers
      for (const side of [-1, 1]) {
        p.drawLine({ start: { x: cx + side * size * 0.34, y: cy - size * 0.04 }, end: { x: cx + side * size * 0.72, y: cy + size * 0.06 }, thickness: sw * 0.7, color: INK });
        p.drawLine({ start: { x: cx + side * size * 0.34, y: cy - size * 0.14 }, end: { x: cx + side * size * 0.7, y: cy - size * 0.22 }, thickness: sw * 0.7, color: INK });
      }
      smile(p, cx, cy - size * 0.06, size * 0.18, sw * 0.8);
      break;
    }

    case 'bunny': {
      p.drawEllipse({ x: cx - size * 0.22, y: cy + size * 0.56, xScale: size * 0.17, yScale: size * 0.44, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx + size * 0.22, y: cy + size * 0.56, xScale: size * 0.17, yScale: size * 0.44, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy - size * 0.08, xScale: size * 0.58, yScale: size * 0.48, color: WHITE, borderColor: INK, borderWidth: sw });
      // Cheeks
      p.drawCircle({ x: cx - size * 0.3, y: cy - size * 0.16, size: size * 0.08, color: WHITE, borderColor: INK, borderWidth: sw * 0.55 });
      p.drawCircle({ x: cx + size * 0.3, y: cy - size * 0.16, size: size * 0.08, color: WHITE, borderColor: INK, borderWidth: sw * 0.55 });
      smile(p, cx, cy - size * 0.1, size * 0.17, sw * 0.8);
      break;
    }

    case 'bear': {
      p.drawCircle({ x: cx - size * 0.46, y: cy + size * 0.38, size: size * 0.24, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.46, y: cy + size * 0.38, size: size * 0.24, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy - size * 0.04, xScale: size * 0.62, yScale: size * 0.52, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy - size * 0.18, xScale: size * 0.24, yScale: size * 0.18, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      p.drawCircle({ x: cx, y: cy - size * 0.12, size: size * 0.06, color: INK });
      smile(p, cx, cy - size * 0.06, size * 0.18, sw * 0.8);
      break;
    }

    case 'frog': {
      p.drawCircle({ x: cx - size * 0.38, y: cy + size * 0.34, size: size * 0.24, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.38, y: cy + size * 0.34, size: size * 0.24, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy - size * 0.1, xScale: size * 0.66, yScale: size * 0.48, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx - size * 0.38, y: cy + size * 0.34, size: size * 0.08, color: INK });
      p.drawCircle({ x: cx + size * 0.38, y: cy + size * 0.34, size: size * 0.08, color: INK });
      p.drawEllipse({ x: cx - size * 0.34, y: cy - size * 0.16, xScale: size * 0.12, yScale: size * 0.08, color: WHITE, borderColor: INK, borderWidth: sw * 0.6 });
      p.drawEllipse({ x: cx + size * 0.34, y: cy - size * 0.16, xScale: size * 0.12, yScale: size * 0.08, color: WHITE, borderColor: INK, borderWidth: sw * 0.6 });
      smile(p, cx, cy - size * 0.16, size * 0.22, sw * 0.8);
      break;
    }

    case 'strawberry': {
      p.drawEllipse({ x: cx, y: cy - size * 0.06, xScale: size * 0.56, yScale: size * 0.64, color: fill, borderColor: INK, borderWidth: sw });
      // Leaves crown
      for (const ox of [-0.34, 0, 0.34]) {
        p.drawEllipse({ x: cx + ox * size, y: cy + size * 0.56, xScale: size * 0.24, yScale: size * 0.14, color: WHITE, borderColor: INK, borderWidth: sw * 0.85 });
      }
      // Seeds
      [[-0.25, 0.1], [0.25, 0.1], [0, -0.35], [-0.28, -0.25], [0.28, -0.25]].forEach(([ox, oy]) => {
        p.drawEllipse({ x: cx + ox * size, y: cy + oy * size, xScale: size * 0.04, yScale: size * 0.07, color: WHITE, borderColor: INK, borderWidth: sw * 0.65 });
      });
      smile(p, cx, cy - size * 0.05, size * 0.16, sw * 0.75);
      break;
    }

    case 'flower': {
      p.drawLine({ start: { x: cx, y: cy - size * 0.2 }, end: { x: cx, y: cy - size * 0.92 }, thickness: sw * 1.1, color: INK });
      p.drawEllipse({ x: cx - size * 0.26, y: cy - size * 0.68, xScale: size * 0.26, yScale: size * 0.12, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      p.drawEllipse({ x: cx + size * 0.26, y: cy - size * 0.68, xScale: size * 0.26, yScale: size * 0.12, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI * 2 * i) / 6;
        p.drawCircle({ x: cx + Math.cos(a) * size * 0.42, y: cy + size * 0.18 + Math.sin(a) * size * 0.42, size: size * 0.28, color: fill, borderColor: INK, borderWidth: sw });
      }
      p.drawCircle({ x: cx, y: cy + size * 0.18, size: size * 0.3, color: WHITE, borderColor: INK, borderWidth: sw });
      smile(p, cx, cy + size * 0.15, size * 0.14, sw * 0.75);
      break;
    }

    case 'cloud': {
      p.drawCircle({ x: cx - size * 0.4, y: cy, size: size * 0.34, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.4, y: cy, size: size * 0.32, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx - size * 0.08, y: cy + size * 0.26, size: size * 0.4, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.44, y: cy - size * 0.34, width: size * 0.88, height: size * 0.36, color: fill });
      p.drawLine({ start: { x: cx - size * 0.44, y: cy - size * 0.34 }, end: { x: cx + size * 0.44, y: cy - size * 0.34 }, thickness: sw, color: INK });
      smile(p, cx, cy - size * 0.04, size * 0.18, sw * 0.8);
      break;
    }

    case 'book': {
      p.drawRectangle({ x: cx - size * 0.7, y: cy - size * 0.48, width: size * 0.7, height: size * 0.96, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx, y: cy - size * 0.48, width: size * 0.7, height: size * 0.96, color: WHITE, borderColor: INK, borderWidth: sw });
      for (let i = 0; i < 4; i += 1) {
        const y = cy + size * 0.28 - i * size * 0.2;
        p.drawLine({ start: { x: cx + size * 0.12, y }, end: { x: cx + size * 0.56, y }, thickness: sw * 0.65, color: INK });
      }
      drawHeart(p, cx - size * 0.35, cy, size * 0.2, WHITE, INK);
      break;
    }

    case 'house': {
      p.drawRectangle({ x: cx - size * 0.58, y: cy - size * 0.62, width: size * 1.16, height: size * 0.8, color: WHITE, borderColor: INK, borderWidth: sw });
      const roof = `M ${(cx - size * 0.78).toFixed(1)} ${(cy + size * 0.16).toFixed(1)} L ${cx.toFixed(1)} ${(cy + size * 0.84).toFixed(1)} L ${(cx + size * 0.78).toFixed(1)} ${(cy + size * 0.16).toFixed(1)} Z`;
      p.drawSvgPath(roof, { x: 0, y: 0, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.18, y: cy - size * 0.62, width: size * 0.36, height: size * 0.48, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx - size * 0.38, y: cy - size * 0.12, size: size * 0.13, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      p.drawCircle({ x: cx + size * 0.38, y: cy - size * 0.12, size: size * 0.13, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      break;
    }

    case 'apple': {
      p.drawCircle({ x: cx - size * 0.24, y: cy - size * 0.04, size: size * 0.46, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.24, y: cy - size * 0.04, size: size * 0.46, color: fill, borderColor: INK, borderWidth: sw });
      p.drawLine({ start: { x: cx, y: cy + size * 0.36 }, end: { x: cx + size * 0.06, y: cy + size * 0.72 }, thickness: sw * 1.1, color: INK });
      p.drawEllipse({ x: cx + size * 0.28, y: cy + size * 0.58, xScale: size * 0.24, yScale: size * 0.12, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      smile(p, cx, cy - size * 0.08, size * 0.16, sw * 0.75);
      break;
    }

    case 'balloon': {
      p.drawLine({ start: { x: cx, y: cy - size * 0.34 }, end: { x: cx - size * 0.08, y: cy - size * 0.92 }, thickness: sw * 0.85, color: INK });
      p.drawEllipse({ x: cx, y: cy + size * 0.22, xScale: size * 0.48, yScale: size * 0.6, color: fill, borderColor: INK, borderWidth: sw });
      smile(p, cx, cy + size * 0.18, size * 0.16, sw * 0.75);
      break;
    }

    case 'umbrella': {
      p.drawLine({ start: { x: cx, y: cy + size * 0.72 }, end: { x: cx, y: cy - size * 0.7 }, thickness: sw * 1.1, color: INK });
      p.drawEllipse({ x: cx, y: cy + size * 0.06, xScale: size * 0.78, yScale: size * 0.54, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.82, y: cy - size * 0.5, width: size * 1.64, height: size * 0.52, color: WHITE });
      p.drawLine({ start: { x: cx - size * 0.78, y: cy + size * 0.02 }, end: { x: cx + size * 0.78, y: cy + size * 0.02 }, thickness: sw, color: INK });
      p.drawLine({ start: { x: cx, y: cy + size * 0.02 }, end: { x: cx, y: cy - size * 0.72 }, thickness: sw * 1.1, color: INK });
      p.drawCircle({ x: cx + size * 0.14, y: cy - size * 0.72, size: size * 0.14, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      break;
    }

    case 'butterfly': {
      p.drawEllipse({ x: cx - size * 0.4, y: cy + size * 0.22, xScale: size * 0.36, yScale: size * 0.28, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx + size * 0.4, y: cy + size * 0.22, xScale: size * 0.36, yScale: size * 0.28, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx - size * 0.32, y: cy - size * 0.22, xScale: size * 0.28, yScale: size * 0.22, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx + size * 0.32, y: cy - size * 0.22, xScale: size * 0.28, yScale: size * 0.22, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy, xScale: size * 0.12, yScale: size * 0.44, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawLine({ start: { x: cx - size * 0.06, y: cy + size * 0.4 }, end: { x: cx - size * 0.24, y: cy + size * 0.66 }, thickness: sw * 0.75, color: INK });
      p.drawLine({ start: { x: cx + size * 0.06, y: cy + size * 0.4 }, end: { x: cx + size * 0.24, y: cy + size * 0.66 }, thickness: sw * 0.75, color: INK });
      break;
    }

    case 'fish': {
      const tail = `M ${(cx - size * 0.45).toFixed(1)} ${cy.toFixed(1)} L ${(cx - size * 0.88).toFixed(1)} ${(cy + size * 0.42).toFixed(1)} L ${(cx - size * 0.88).toFixed(1)} ${(cy - size * 0.42).toFixed(1)} Z`;
      p.drawSvgPath(tail, { x: 0, y: 0, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx + size * 0.06, y: cy, xScale: size * 0.62, yScale: size * 0.4, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.38, y: cy + size * 0.1, size: size * 0.09, color: WHITE, borderColor: INK, borderWidth: sw * 0.75 });
      p.drawCircle({ x: cx + size * 0.4, y: cy + size * 0.1, size: size * 0.04, color: INK });
      p.drawCircle({ x: cx + size * 0.82, y: cy + size * 0.28, size: size * 0.1, color: WHITE, borderColor: INK, borderWidth: sw * 0.65 });
      p.drawCircle({ x: cx + size * 0.94, y: cy + size * 0.5, size: size * 0.06, color: WHITE, borderColor: INK, borderWidth: sw * 0.65 });
      break;
    }

    case 'star-jar': {
      p.drawRectangle({ x: cx - size * 0.34, y: cy + size * 0.48, width: size * 0.68, height: size * 0.2, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.52, y: cy - size * 0.64, width: size * 1.04, height: size * 1.12, color: WHITE, borderColor: INK, borderWidth: sw });
      sparkle(p, cx - size * 0.2, cy + size * 0.1, size * 0.2, fill, INK);
      sparkle(p, cx + size * 0.22, cy - size * 0.24, size * 0.18, WHITE, INK);
      sparkle(p, cx - size * 0.16, cy - size * 0.38, size * 0.14, fill, INK);
      break;
    }

    case 'lamp': {
      const shade = `M ${(cx - size * 0.34).toFixed(1)} ${(cy + size * 0.68).toFixed(1)} L ${(cx + size * 0.34).toFixed(1)} ${(cy + size * 0.68).toFixed(1)} L ${(cx + size * 0.64).toFixed(1)} ${(cy + size * 0.06).toFixed(1)} L ${(cx - size * 0.64).toFixed(1)} ${(cy + size * 0.06).toFixed(1)} Z`;
      p.drawSvgPath(shade, { x: 0, y: 0, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.1, y: cy - size * 0.54, width: size * 0.2, height: size * 0.6, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy - size * 0.58, xScale: size * 0.42, yScale: size * 0.12, color: fill, borderColor: INK, borderWidth: sw });
      break;
    }

    case 'toast': {
      p.drawEllipse({ x: cx - size * 0.24, y: cy + size * 0.46, xScale: size * 0.34, yScale: size * 0.22, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx + size * 0.24, y: cy + size * 0.46, xScale: size * 0.34, yScale: size * 0.22, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.56, y: cy - size * 0.58, width: size * 1.12, height: size * 1.04, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.16, y: cy + size * 0.12, width: size * 0.32, height: size * 0.22, color: WHITE, borderColor: INK, borderWidth: sw * 0.75 });
      smile(p, cx, cy - size * 0.18, size * 0.18, sw * 0.8);
      break;
    }

    case 'lantern': {
      p.drawLine({ start: { x: cx, y: cy + size * 0.84 }, end: { x: cx, y: cy + size * 0.58 }, thickness: sw, color: INK });
      p.drawRectangle({ x: cx - size * 0.3, y: cy + size * 0.48, width: size * 0.6, height: size * 0.12, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy, xScale: size * 0.52, yScale: size * 0.48, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy, xScale: size * 0.26, yScale: size * 0.48, color: WHITE, borderColor: INK, borderWidth: sw * 0.65 });
      p.drawRectangle({ x: cx - size * 0.28, y: cy - size * 0.58, width: size * 0.56, height: size * 0.12, color: fill, borderColor: INK, borderWidth: sw });
      p.drawLine({ start: { x: cx, y: cy - size * 0.58 }, end: { x: cx, y: cy - size * 0.84 }, thickness: sw * 0.85, color: INK });
      break;
    }

    case 'watering-can': {
      p.drawEllipse({ x: cx + size * 0.58, y: cy + size * 0.1, xScale: size * 0.22, yScale: size * 0.34, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.38, y: cy - size * 0.44, width: size * 0.84, height: size * 0.78, color: fill, borderColor: INK, borderWidth: sw });
      p.drawLine({ start: { x: cx - size * 0.38, y: cy - size * 0.2 }, end: { x: cx - size * 0.84, y: cy + size * 0.28 }, thickness: sw * 1.4, color: INK });
      p.drawCircle({ x: cx - size * 0.88, y: cy + size * 0.32, size: size * 0.12, color: WHITE, borderColor: INK, borderWidth: sw });
      smile(p, cx + size * 0.04, cy - size * 0.06, size * 0.15, sw * 0.75);
      break;
    }

    case 'pencil': {
      p.drawRectangle({ x: cx - size * 0.62, y: cy - size * 0.16, width: size * 1.02, height: size * 0.34, color: fill, borderColor: INK, borderWidth: sw });
      const tip = `M ${(cx + size * 0.4).toFixed(1)} ${(cy + size * 0.18).toFixed(1)} L ${(cx + size * 0.82).toFixed(1)} ${(cy + size * 0.01).toFixed(1)} L ${(cx + size * 0.4).toFixed(1)} ${(cy - size * 0.16).toFixed(1)} Z`;
      p.drawSvgPath(tip, { x: 0, y: 0, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.78, y: cy - size * 0.16, width: size * 0.16, height: size * 0.34, color: WHITE, borderColor: INK, borderWidth: sw });
      break;
    }

    case 'leaf':
    case 'tree': {
      if (kind === 'tree') {
        p.drawRectangle({ x: cx - size * 0.16, y: cy - size * 0.74, width: size * 0.32, height: size * 0.56, color: WHITE, borderColor: INK, borderWidth: sw });
        p.drawCircle({ x: cx - size * 0.32, y: cy + size * 0.04, size: size * 0.34, color: fill, borderColor: INK, borderWidth: sw });
        p.drawCircle({ x: cx + size * 0.32, y: cy + size * 0.04, size: size * 0.34, color: fill, borderColor: INK, borderWidth: sw });
        p.drawCircle({ x: cx, y: cy + size * 0.36, size: size * 0.4, color: fill, borderColor: INK, borderWidth: sw });
      } else {
        p.drawEllipse({ x: cx, y: cy, xScale: size * 0.46, yScale: size * 0.72, color: fill, borderColor: INK, borderWidth: sw });
        p.drawLine({ start: { x: cx, y: cy - size * 0.84 }, end: { x: cx, y: cy + size * 0.56 }, thickness: sw * 0.9, color: INK });
        p.drawLine({ start: { x: cx, y: cy + size * 0.12 }, end: { x: cx - size * 0.24, y: cy + size * 0.32 }, thickness: sw * 0.7, color: INK });
        p.drawLine({ start: { x: cx, y: cy - size * 0.12 }, end: { x: cx + size * 0.24, y: cy + size * 0.1 }, thickness: sw * 0.7, color: INK });
      }
      break;
    }

    case 'shoes': {
      p.drawRectangle({ x: cx - size * 0.72, y: cy - size * 0.26, width: size * 1.44, height: size * 0.22, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx + size * 0.18, y: cy + size * 0.02, xScale: size * 0.52, yScale: size * 0.28, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.62, y: cy - size * 0.04, width: size * 0.52, height: size * 0.42, color: fill, borderColor: INK, borderWidth: sw });
      break;
    }

    case 'bird': {
      p.drawEllipse({ x: cx, y: cy, xScale: size * 0.56, yScale: size * 0.42, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx - size * 0.12, y: cy - size * 0.04, xScale: size * 0.28, yScale: size * 0.18, color: WHITE, borderColor: INK, borderWidth: sw * 0.8 });
      const beak = `M ${(cx + size * 0.5).toFixed(1)} ${(cy + size * 0.12).toFixed(1)} L ${(cx + size * 0.78).toFixed(1)} ${(cy + size * 0.02).toFixed(1)} L ${(cx + size * 0.5).toFixed(1)} ${(cy - size * 0.1).toFixed(1)} Z`;
      p.drawSvgPath(beak, { x: 0, y: 0, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.26, y: cy + size * 0.16, size: size * 0.06, color: INK });
      break;
    }

    case 'hat': {
      p.drawEllipse({ x: cx, y: cy - size * 0.22, xScale: size * 0.82, yScale: size * 0.18, color: fill, borderColor: INK, borderWidth: sw });
      p.drawEllipse({ x: cx, y: cy + size * 0.12, xScale: size * 0.46, yScale: size * 0.42, color: fill, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.46, y: cy - size * 0.18, width: size * 0.92, height: size * 0.16, color: WHITE, borderColor: INK, borderWidth: sw * 0.85 });
      break;
    }

    case 'bag': {
      p.drawCircle({ x: cx, y: cy + size * 0.36, size: size * 0.26, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawRectangle({ x: cx - size * 0.52, y: cy - size * 0.56, width: size * 1.04, height: size * 0.86, color: fill, borderColor: INK, borderWidth: sw });
      smile(p, cx, cy - size * 0.16, size * 0.16, sw * 0.75);
      break;
    }

    case 'clock': {
      p.drawCircle({ x: cx - size * 0.42, y: cy + size * 0.48, size: size * 0.2, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx + size * 0.42, y: cy + size * 0.48, size: size * 0.2, color: fill, borderColor: INK, borderWidth: sw });
      p.drawCircle({ x: cx, y: cy, size: size * 0.58, color: WHITE, borderColor: INK, borderWidth: sw });
      p.drawLine({ start: { x: cx, y: cy }, end: { x: cx, y: cy + size * 0.36 }, thickness: sw, color: INK });
      p.drawLine({ start: { x: cx, y: cy }, end: { x: cx + size * 0.26, y: cy - size * 0.06 }, thickness: sw, color: INK });
      p.drawCircle({ x: cx, y: cy, size: size * 0.06, color: INK });
      break;
    }

    case 'egg': {
      p.drawEllipse({ x: cx, y: cy, xScale: size * 0.52, yScale: size * 0.66, color: fill, borderColor: INK, borderWidth: sw });
      smile(p, cx, cy - size * 0.04, size * 0.15, sw * 0.75);
      break;
    }

    case 'heart':
    default: {
      drawHeart(p, cx, cy, size * 0.72, fill, INK);
      sparkle(p, cx + size * 0.58, cy + size * 0.48, size * 0.18, WHITE, INK);
      sparkle(p, cx - size * 0.56, cy - size * 0.4, size * 0.14, WHITE, INK);
      break;
    }
  }
}

export { sparkle, drawHeart, smile };
