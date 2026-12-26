import fs from 'node:fs';
import zlib from 'node:zlib';
import { PDFDocument } from 'pdf-lib';

export interface ExtractedPdfInfo {
  pageCount: number;
  title: string;
  author: string;
  subject: string;
  keywords: string;
  textExcerpt: string;
  sizeBytes: number;
}

function unescapePdfLiteral(raw: string): string {
  return raw
    .replace(/\\n/g, ' ')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\([0-7]{1,3})/g, (_, oct: string) => {
      const code = parseInt(oct, 8);
      return code >= 32 && code <= 126 ? String.fromCharCode(code) : ' ';
    });
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length < 2) return '';
  const even = clean.length % 2 === 0 ? clean : `${clean}0`;
  const bytes = Buffer.from(even, 'hex');
  // Handle UTF-16BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      const code = (bytes[i] << 8) | bytes[i + 1];
      if (code >= 32 && code <= 126) out += String.fromCharCode(code);
      else out += ' ';
    }
    return out;
  }
  return bytes.toString('latin1');
}

function extractTextFromContentStream(content: string): string[] {
  const chunks: string[] = [];
  const btBlocks = content.match(/BT[\s\S]*?ET/g) || [];
  for (const block of btBlocks) {
    // Match (text) Tj
    const tjMatches = block.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
    for (const m of tjMatches) {
      const cleaned = unescapePdfLiteral(m[1]).replace(/\s+/g, ' ').trim();
      if (cleaned.length > 1) chunks.push(cleaned);
    }
    // Match <hex> Tj (used by pdf-lib, Canva, Figma, etc.)
    const tjHexMatches = block.matchAll(/<([0-9a-fA-F\s]+)>\s*Tj/g);
    for (const m of tjHexMatches) {
      const cleaned = decodePdfHexString(m[1]).replace(/\s+/g, ' ').trim();
      if (cleaned.length > 1) chunks.push(cleaned);
    }
    // Match [(a) -10 <hex>] TJ
    const tjArrayMatches = block.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
    for (const m of tjArrayMatches) {
      const inner = Array.from(
        m[1].matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9a-fA-F\s]+)>/g)
      )
        .map((x) => (x[1] !== undefined ? unescapePdfLiteral(x[1]) : decodePdfHexString(x[2] || '')))
        .join('');
      const cleaned = inner.replace(/\s+/g, ' ').trim();
      if (cleaned.length > 1) chunks.push(cleaned);
    }
  }
  return chunks;
}

function extractTextFromPdfBuffer(buf: Buffer, maxChars = 4000): string {
  const collected: string[] = [];
  let totalLen = 0;
  const binary = buf.toString('latin1');
  const streamRegex = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  let scanned = 0;

  while ((match = streamRegex.exec(binary)) !== null && scanned < 45 && totalLen < maxChars) {
    scanned++;
    const start = match.index + match[0].length;
    const end = binary.indexOf('endstream', start);
    if (end === -1 || end - start > 1_500_000) continue;

    let rawSlice = buf.subarray(start, end);
    // Trim trailing CRLF before endstream
    while (rawSlice.length > 0 && (rawSlice[rawSlice.length - 1] === 10 || rawSlice[rawSlice.length - 1] === 13)) {
      rawSlice = rawSlice.subarray(0, rawSlice.length - 1);
    }

    const headerStart = Math.max(0, match.index - 220);
    const dictHeader = binary.slice(headerStart, match.index);
    let decodedText = '';

    if (dictHeader.includes('/FlateDecode')) {
      try {
        decodedText = zlib.inflateSync(rawSlice).toString('latin1');
      } catch {
        continue;
      }
    } else {
      decodedText = rawSlice.toString('latin1');
    }

    if (!decodedText.includes('BT') || !decodedText.includes('ET')) continue;

    const pieces = extractTextFromContentStream(decodedText);
    for (const p of pieces) {
      // Keep readable printable ASCII/punctuation text only
      const printable = p.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
      if (printable.length < 2) continue;
      if (!/[a-zA-Z]{2,}/.test(printable)) continue;
      collected.push(printable);
      totalLen += printable.length + 1;
      if (totalLen >= maxChars) break;
    }
  }

  return collected.join(' ').slice(0, maxChars).trim();
}

export async function extractPdfMetadataAndText(filePath: string): Promise<ExtractedPdfInfo> {
  const stat = fs.statSync(filePath);
  const buf = fs.readFileSync(filePath);
  let pageCount = 1;
  let title = '';
  let author = '';
  let subject = '';
  let keywords = '';

  try {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    pageCount = Math.max(1, doc.getPageCount());
    title = doc.getTitle() || '';
    author = doc.getAuthor() || '';
    subject = doc.getSubject() || '';
    keywords = doc.getKeywords() || '';
  } catch {
    // Fallback quick page count scan if PDF uses unsupported cross-ref features
    const latin = buf.toString('latin1');
    const matches = latin.match(/\/Type\s*\/Page[^s]/g);
    pageCount = Math.max(1, matches ? matches.length : 1);
  }

  const textExcerpt = extractTextFromPdfBuffer(buf);
  return {
    pageCount,
    title: title.trim(),
    author: author.trim(),
    subject: subject.trim(),
    keywords: keywords.trim(),
    textExcerpt,
    sizeBytes: stat.size,
  };
}
