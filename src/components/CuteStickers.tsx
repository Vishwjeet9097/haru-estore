import type { CSSProperties } from 'react';

export type CuteStickerKind =
  | 'bear'
  | 'panda'
  | 'fox'
  | 'cat'
  | 'dog'
  | 'butterfly'
  | 'bunny'
  | 'flower'
  | 'bow'
  | 'sticky-note'
  | 'planner'
  | 'pencil'
  | 'sparkle';

interface CuteStickerProps {
  kind: CuteStickerKind;
  className?: string;
  size?: number;
  style?: CSSProperties;
  fluttering?: boolean;
  label?: string;
}

/**
 * Cohesive original Korean stationery (dakku) die-cut SVG sticker set.
 * Rounded minimal shapes, rosy cheeks, thick white sticker border, soft shadow.
 */
export function CuteSticker({
  kind,
  className = '',
  size = 48,
  style,
  fluttering = false,
  label,
}: CuteStickerProps) {
  const ariaProps = label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none drop-shadow-[0_4px_6px_rgba(61,48,40,0.14)] ${className}`}
      style={style}
      {...ariaProps}
    >
      {kind === 'bear' && (
        <g>
          {/* Die-cut white backing */}
          <circle cx="23" cy="24" r="14" fill="#FFFFFF" />
          <circle cx="57" cy="24" r="14" fill="#FFFFFF" />
          <ellipse cx="40" cy="45" rx="30" ry="26" fill="#FFFFFF" />
          {/* Ears */}
          <circle cx="23" cy="24" r="9.5" fill="#C99672" stroke="#5A4032" strokeWidth="2.4" />
          <circle cx="57" cy="24" r="9.5" fill="#C99672" stroke="#5A4032" strokeWidth="2.4" />
          <circle cx="23" cy="24.5" r="5" fill="#F0C7B5" />
          <circle cx="57" cy="24.5" r="5" fill="#F0C7B5" />
          {/* Head */}
          <ellipse cx="40" cy="45" rx="24.5" ry="20.5" fill="#D4A37E" stroke="#5A4032" strokeWidth="2.4" />
          {/* Cream muzzle */}
          <ellipse cx="40" cy="50.5" rx="10" ry="7.2" fill="#FFF3E6" />
          {/* Cheeks */}
          <ellipse cx="24" cy="48.5" rx="4.6" ry="3" fill="#F1A79B" opacity="0.72" />
          <ellipse cx="56" cy="48.5" rx="4.6" ry="3" fill="#F1A79B" opacity="0.72" />
          {/* Eyes */}
          <circle cx="30.5" cy="42.5" r="2.7" fill="#3D2C24" />
          <circle cx="49.5" cy="42.5" r="2.7" fill="#3D2C24" />
          <circle cx="31.3" cy="41.6" r="0.9" fill="#FFFFFF" />
          <circle cx="50.3" cy="41.6" r="0.9" fill="#FFFFFF" />
          {/* Nose & mouth */}
          <ellipse cx="40" cy="47.5" rx="3" ry="2.2" fill="#4A352B" />
          <path
            d="M36.5 51.8C37.6 53.5 39.2 53.5 40 52.1C40.8 53.5 42.4 53.5 43.5 51.8"
            stroke="#4A352B"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {kind === 'panda' && (
        <g>
          {/* Die-cut white backing */}
          <circle cx="22" cy="24" r="13.5" fill="#FFFFFF" />
          <circle cx="58" cy="24" r="13.5" fill="#FFFFFF" />
          <ellipse cx="40" cy="46" rx="30.5" ry="25.5" fill="#FFFFFF" />
          {/* Ears */}
          <circle cx="22" cy="24" r="9.2" fill="#433A37" stroke="#302724" strokeWidth="2.2" />
          <circle cx="58" cy="24" r="9.2" fill="#433A37" stroke="#302724" strokeWidth="2.2" />
          {/* Head */}
          <ellipse cx="40" cy="46" rx="25" ry="20.5" fill="#FFFDFB" stroke="#3D3028" strokeWidth="2.4" />
          {/* Cute eye patches */}
          <ellipse cx="29.5" cy="43.5" rx="7" ry="5.6" transform="rotate(-12 29.5 43.5)" fill="#433A37" />
          <ellipse cx="50.5" cy="43.5" rx="7" ry="5.6" transform="rotate(12 50.5 43.5)" fill="#433A37" />
          {/* Shiny eyes */}
          <circle cx="30.2" cy="43" r="2.4" fill="#FFFFFF" />
          <circle cx="49.8" cy="43" r="2.4" fill="#FFFFFF" />
          <circle cx="30.6" cy="43.2" r="1.4" fill="#2A211E" />
          <circle cx="49.4" cy="43.2" r="1.4" fill="#2A211E" />
          {/* Rosy cheeks */}
          <ellipse cx="22" cy="51" rx="4.5" ry="2.8" fill="#F4AEA8" opacity="0.78" />
          <ellipse cx="58" cy="51" rx="4.5" ry="2.8" fill="#F4AEA8" opacity="0.78" />
          {/* Nose & happy smile */}
          <ellipse cx="40" cy="49" rx="2.9" ry="2.1" fill="#3D3028" />
          <path
            d="M36.8 52.8C38 54.4 39.3 54.3 40 52.9C40.7 54.3 42 54.4 43.2 52.8"
            stroke="#3D3028"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Tiny bamboo leaf accent */}
          <path
            d="M52 21C55.5 16.5 61 16 64 17C61 20.5 57.5 22.8 52 21Z"
            fill="#95B58B"
            stroke="#4B6644"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
      )}

      {kind === 'fox' && (
        <g>
          {/* Die-cut white backing */}
          <path
            d="M16 42L21 15C21.6 12.2 25 11.4 26.8 13.5L35 23.5C38.3 22.6 41.7 22.6 45 23.5L53.2 13.5C55 11.4 58.4 12.2 59 15L64 42C66.2 54.5 56.2 66.5 40 66.5C23.8 66.5 13.8 54.5 16 42Z"
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth="10"
            strokeLinejoin="round"
          />
          {/* Ears */}
          <path d="M22.5 34L23.5 17.5C23.7 15.8 25.8 15.3 26.9 16.6L35 26.5Z" fill="#E18758" stroke="#5A3928" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M57.5 34L56.5 17.5C56.3 15.8 54.2 15.3 53.1 16.6L45 26.5Z" fill="#E18758" stroke="#5A3928" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M25.5 29L26 20.8L31.2 27Z" fill="#FFF3E8" />
          <path d="M54.5 29L54 20.8L48.8 27Z" fill="#FFF3E8" />
          {/* Fox face */}
          <path
            d="M16.8 46.5C16.8 34.5 26.8 25.5 40 25.5C53.2 25.5 63.2 34.5 63.2 46.5C63.2 56.8 53 63.8 40 63.8C27 63.8 16.8 56.8 16.8 46.5Z"
            fill="#E79363"
            stroke="#5A3928"
            strokeWidth="2.3"
          />
          {/* Soft cream cheek mask */}
          <path
            d="M17.8 48.5C24.5 43.5 33 46.2 40 53.2C47 46.2 55.5 43.5 62.2 48.5C60.5 57.2 51.6 62.6 40 62.6C28.4 62.6 19.5 57.2 17.8 48.5Z"
            fill="#FFF7EF"
          />
          {/* Blush */}
          <ellipse cx="25.5" cy="52.5" rx="4.2" ry="2.6" fill="#F2ACA0" opacity="0.72" />
          <ellipse cx="54.5" cy="52.5" rx="4.2" ry="2.6" fill="#F2ACA0" opacity="0.72" />
          {/* Eyes */}
          <path d="M27.5 43.5C28.8 41.2 31.8 41.2 33 43.5" stroke="#472E22" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M47 43.5C48.2 41.2 51.2 41.2 52.5 43.5" stroke="#472E22" strokeWidth="2.4" strokeLinecap="round" />
          {/* Nose & smile */}
          <ellipse cx="40" cy="51.2" rx="3" ry="2.1" fill="#472E22" />
          <path d="M37 54.6C38 56 39.2 56 40 54.7C40.8 56 42 56 43 54.6" stroke="#472E22" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {kind === 'cat' && (
        <g>
          {/* Die-cut white backing */}
          <path
            d="M17 44L19.5 19C19.8 16.2 23.2 15.2 25 17.2L34 26.8C38 25.8 42 25.8 46 26.8L55 17.2C56.8 15.2 60.2 16.2 60.5 19L63 44C64.2 57.5 54 66.5 40 66.5C26 66.5 15.8 57.5 17 44Z"
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth="10"
            strokeLinejoin="round"
          />
          {/* Ears */}
          <path d="M21 37L22 21.5C22.2 19.6 24.4 19 25.6 20.4L34.5 29.5Z" fill="#F8E2C8" stroke="#5A4539" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M59 37L58 21.5C57.8 19.6 55.6 19 54.4 20.4L45.5 29.5Z" fill="#F8E2C8" stroke="#5A4539" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M24.2 31.8L24.8 24.4L30.2 29.8Z" fill="#F2B8B0" />
          <path d="M55.8 31.8L55.2 24.4L49.8 29.8Z" fill="#F2B8B0" />
          {/* Head */}
          <ellipse cx="40" cy="46.5" rx="23.5" ry="19" fill="#FBEADB" stroke="#5A4539" strokeWidth="2.3" />
          {/* Forehead tabby stripes */}
          <path d="M36 29.5V34" stroke="#CE9B7A" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M40 28.5V34.8" stroke="#CE9B7A" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M44 29.5V34" stroke="#CE9B7A" strokeWidth="2.4" strokeLinecap="round" />
          {/* Eyes */}
          <circle cx="30.5" cy="45.5" r="2.6" fill="#3D2E26" />
          <circle cx="49.5" cy="45.5" r="2.6" fill="#3D2E26" />
          <circle cx="31.2" cy="44.7" r="0.85" fill="#FFFFFF" />
          <circle cx="50.2" cy="44.7" r="0.85" fill="#FFFFFF" />
          {/* Cheeks */}
          <ellipse cx="24" cy="51.2" rx="4.2" ry="2.5" fill="#F3AEA6" opacity="0.78" />
          <ellipse cx="56" cy="51.2" rx="4.2" ry="2.5" fill="#F3AEA6" opacity="0.78" />
          {/* Whiskers */}
          <path d="M18.5 47.5L13 46.2" stroke="#7A6254" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M18.5 51.2L13 52" stroke="#7A6254" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M61.5 47.5L67 46.2" stroke="#7A6254" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M61.5 51.2L67 52" stroke="#7A6254" strokeWidth="1.7" strokeLinecap="round" />
          {/* Nose & kitty mouth */}
          <path d="M38.2 49.2H41.8L40 51.2L38.2 49.2Z" fill="#E39792" />
          <path d="M36.2 52.8C37.4 54.4 39.2 54.2 40 52.2C40.8 54.2 42.6 54.4 43.8 52.8" stroke="#5A4539" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {kind === 'dog' && (
        <g>
          {/* Die-cut white backing */}
          <ellipse cx="18.5" cy="43" rx="11.5" ry="18" transform="rotate(14 18.5 43)" fill="#FFFFFF" />
          <ellipse cx="61.5" cy="43" rx="11.5" ry="18" transform="rotate(-14 61.5 43)" fill="#FFFFFF" />
          <ellipse cx="40" cy="44" rx="28" ry="25" fill="#FFFFFF" />
          {/* Floppy puppy ears */}
          <ellipse cx="19" cy="42.5" rx="7.6" ry="14" transform="rotate(14 19 42.5)" fill="#BA8B63" stroke="#4D3729" strokeWidth="2.3" />
          <ellipse cx="61" cy="42.5" rx="7.6" ry="14" transform="rotate(-14 61 42.5)" fill="#BA8B63" stroke="#4D3729" strokeWidth="2.3" />
          {/* Rounded head */}
          <ellipse cx="40" cy="43.5" rx="22.5" ry="20" fill="#F2D7B6" stroke="#4D3729" strokeWidth="2.3" />
          {/* Spot over left eye */}
          <ellipse cx="29.5" cy="39" rx="7.2" ry="6.2" fill="#C9986D" opacity="0.6" />
          {/* Eyebrows */}
          <path d="M27.5 34.5C29 33.4 31 33.4 32 34.2" stroke="#6B4D38" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M48 34.2C49 33.4 51 33.4 52.5 34.5" stroke="#6B4D38" strokeWidth="1.8" strokeLinecap="round" />
          {/* Eyes */}
          <circle cx="30.5" cy="41.5" r="2.7" fill="#3B2B22" />
          <circle cx="49.5" cy="41.5" r="2.7" fill="#3B2B22" />
          <circle cx="31.3" cy="40.7" r="0.9" fill="#FFFFFF" />
          <circle cx="50.3" cy="40.7" r="0.9" fill="#FFFFFF" />
          {/* Cheeks */}
          <ellipse cx="24" cy="48.2" rx="4.2" ry="2.6" fill="#F1A79B" opacity="0.72" />
          <ellipse cx="56" cy="48.2" rx="4.2" ry="2.6" fill="#F1A79B" opacity="0.72" />
          {/* Snout */}
          <ellipse cx="40" cy="49.8" rx="9" ry="6.5" fill="#FFF9F2" />
          <ellipse cx="40" cy="47.2" rx="3.5" ry="2.5" fill="#463127" />
          {/* Little happy tongue */}
          <path d="M38.2 52.2C38.2 55.2 41.8 55.2 41.8 52.2Z" fill="#EC8B88" />
          <path d="M36 51.2C37.2 52.8 39 52.8 40 51.1C41 52.8 42.8 52.8 44 51.2" stroke="#463127" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {kind === 'butterfly' && (
        <g className={fluttering ? 'butterfly-flutter-active' : 'butterfly-idle-gentle'}>
          {/* Die-cut white backing */}
          <path
            d="M40 34C35 16 12 16 13 33C14 43 24 46 31 45C22 48 18 57 25 63C31 68 38 61 40 53C42 61 49 68 55 63C62 57 58 48 49 45C56 46 66 43 67 33C68 16 45 16 40 34Z"
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth="10"
            strokeLinejoin="round"
          />
          {/* Left wings */}
          <g className="butterfly-wing-left">
            <path
              d="M39 39C35 21 15 20 17 34C18.5 42.5 27 45 36.5 44"
              fill="#F8D7D0"
              stroke="#5E463B"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M38.5 44.5C27 46 21 53.5 27 59.5C32 64.2 38.5 58 39.5 50"
              fill="#F7E5B8"
              stroke="#5E463B"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <circle cx="27" cy="34" r="3.4" fill="#FFFDFB" opacity="0.82" />
            <circle cx="31.5" cy="53" r="2.3" fill="#FFFDFB" opacity="0.85" />
          </g>
          {/* Right wings */}
          <g className="butterfly-wing-right">
            <path
              d="M41 39C45 21 65 20 63 34C61.5 42.5 53 45 43.5 44"
              fill="#F8D7D0"
              stroke="#5E463B"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M41.5 44.5C53 46 59 53.5 53 59.5C48 64.2 41.5 58 40.5 50"
              fill="#F7E5B8"
              stroke="#5E463B"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <circle cx="53" cy="34" r="3.4" fill="#FFFDFB" opacity="0.82" />
            <circle cx="48.5" cy="53" r="2.3" fill="#FFFDFB" opacity="0.85" />
          </g>
          {/* Antennae */}
          <path d="M38.5 32C36.5 25 34 22.5 32 22.5" stroke="#5E463B" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M41.5 32C43.5 25 46 22.5 48 22.5" stroke="#5E463B" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="31.8" cy="22.4" r="1.6" fill="#E39384" />
          <circle cx="48.2" cy="22.4" r="1.6" fill="#E39384" />
          {/* Body */}
          <rect x="37.2" y="31.5" width="5.6" height="22" rx="2.8" fill="#5E463B" />
        </g>
      )}

      {kind === 'bunny' && (
        <g>
          {/* Die-cut white backing */}
          <ellipse cx="29" cy="22" rx="10" ry="18" transform="rotate(-10 29 22)" fill="#FFFFFF" />
          <ellipse cx="51" cy="22" rx="10" ry="18" transform="rotate(10 51 22)" fill="#FFFFFF" />
          <ellipse cx="40" cy="48" rx="29" ry="23.5" fill="#FFFFFF" />
          {/* Ears */}
          <ellipse cx="29" cy="22" rx="6.8" ry="14" transform="rotate(-10 29 22)" fill="#FFFDFB" stroke="#5A4032" strokeWidth="2.4" />
          <ellipse cx="51" cy="22" rx="6.8" ry="14" transform="rotate(10 51 22)" fill="#FFFDFB" stroke="#5A4032" strokeWidth="2.4" />
          <ellipse cx="29" cy="22.5" rx="3.4" ry="8.5" transform="rotate(-10 29 22.5)" fill="#F3C6BE" />
          <ellipse cx="51" cy="22.5" rx="3.4" ry="8.5" transform="rotate(10 51 22.5)" fill="#F3C6BE" />
          {/* Head */}
          <ellipse cx="40" cy="48" rx="23.5" ry="18.5" fill="#FFFDFB" stroke="#5A4032" strokeWidth="2.4" />
          {/* Cheeks */}
          <ellipse cx="24.5" cy="51.5" rx="4.6" ry="2.8" fill="#F1A79B" opacity="0.72" />
          <ellipse cx="55.5" cy="51.5" rx="4.6" ry="2.8" fill="#F1A79B" opacity="0.72" />
          {/* Closed happy eyes */}
          <path d="M27.5 46.5C29 44.2 31.8 44.2 33.3 46.5" stroke="#3D2C24" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M46.7 46.5C48.2 44.2 51 44.2 52.5 46.5" stroke="#3D2C24" strokeWidth="2.2" strokeLinecap="round" />
          {/* Nose & mouth */}
          <ellipse cx="40" cy="49.5" rx="2.4" ry="1.8" fill="#E39384" />
          <path d="M36.8 53C38 54.5 39.2 54.5 40 53.2C40.8 54.5 42 54.5 43.2 53" stroke="#5A4032" strokeWidth="1.9" strokeLinecap="round" />
        </g>
      )}

      {kind === 'flower' && (
        <g>
          {/* Die-cut white backing */}
          <circle cx="40" cy="22" r="16" fill="#FFFFFF" />
          <circle cx="57" cy="34" r="16" fill="#FFFFFF" />
          <circle cx="50" cy="54" r="16" fill="#FFFFFF" />
          <circle cx="30" cy="54" r="16" fill="#FFFFFF" />
          <circle cx="23" cy="34" r="16" fill="#FFFFFF" />
          {/* Petals */}
          <circle cx="40" cy="22" r="12" fill="#F8D7D0" stroke="#5A4032" strokeWidth="2.2" />
          <circle cx="57" cy="34" r="12" fill="#F8D7D0" stroke="#5A4032" strokeWidth="2.2" />
          <circle cx="50" cy="54" r="12" fill="#F8D7D0" stroke="#5A4032" strokeWidth="2.2" />
          <circle cx="30" cy="54" r="12" fill="#F8D7D0" stroke="#5A4032" strokeWidth="2.2" />
          <circle cx="23" cy="34" r="12" fill="#F8D7D0" stroke="#5A4032" strokeWidth="2.2" />
          {/* Warm sun center */}
          <circle cx="40" cy="40" r="13.5" fill="#F6E3B8" stroke="#5A4032" strokeWidth="2.2" />
          <ellipse cx="32.5" cy="42.5" rx="2.8" ry="1.8" fill="#F1A79B" opacity="0.72" />
          <ellipse cx="47.5" cy="42.5" rx="2.8" ry="1.8" fill="#F1A79B" opacity="0.72" />
          <path d="M34 38.8C35 37.2 36.8 37.2 37.8 38.8" stroke="#5A4032" strokeWidth="2" strokeLinecap="round" />
          <path d="M42.2 38.8C43.2 37.2 45 37.2 46 38.8" stroke="#5A4032" strokeWidth="2" strokeLinecap="round" />
          <path d="M37.5 43.2C38.8 44.6 41.2 44.6 42.5 43.2" stroke="#5A4032" strokeWidth="1.9" strokeLinecap="round" />
        </g>
      )}

      {kind === 'bow' && (
        <g>
          {/* Die-cut white backing */}
          <path
            d="M40 32C28 16 10 20 12 37C13.5 48 27 50 35 45L26 62L38 56L40 48L42 56L54 62L45 45C53 50 66.5 48 68 37C70 20 52 16 40 32Z"
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth="10"
            strokeLinejoin="round"
          />
          {/* Ribbon tails */}
          <path d="M36 43L27 59L35 55L40 45" fill="#E89D8B" stroke="#5A4032" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M44 43L53 59L45 55L40 45" fill="#E89D8B" stroke="#5A4032" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Bow loops */}
          <path d="M38 38C28 21 13 24 15 37C16.5 46 29 47 38 41Z" fill="#F3DFD6" stroke="#5A4032" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M42 38C52 21 67 24 65 37C63.5 46 51 47 42 41Z" fill="#F3DFD6" stroke="#5A4032" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M23 36C27 35 31 36.5 34 38.5" stroke="#D58873" strokeWidth="2" strokeLinecap="round" />
          <path d="M57 36C53 35 49 36.5 46 38.5" stroke="#D58873" strokeWidth="2" strokeLinecap="round" />
          {/* Knot */}
          <ellipse cx="40" cy="39.5" rx="6.5" ry="6" fill="#E89D8B" stroke="#5A4032" strokeWidth="2.3" />
        </g>
      )}

      {kind === 'sticky-note' && (
        <g>
          {/* Die-cut white backing */}
          <rect x="13" y="13" width="54" height="54" rx="12" transform="rotate(-4 40 40)" fill="#FFFFFF" />
          {/* Note body */}
          <g transform="rotate(-4 40 40)">
            <rect x="17" y="18" width="46" height="44" rx="8" fill="#F6E3B8" stroke="#5A4032" strokeWidth="2.3" />
            <path d="M51 62L63 50H55C52.8 50 51 51.8 51 54V62Z" fill="#E9D19B" stroke="#5A4032" strokeWidth="2" strokeLinejoin="round" />
            {/* Washi tape top */}
            <rect x="29" y="13" width="22" height="9" rx="2" fill="#F3DFD6" stroke="#5A4032" strokeWidth="1.8" />
            {/* Lines */}
            <line x1="25" y1="33" x2="55" y2="33" stroke="#C5AD7E" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="25" y1="41" x2="50" y2="41" stroke="#C5AD7E" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="25" y1="49" x2="43" y2="49" stroke="#C5AD7E" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </g>
      )}

      {kind === 'planner' && (
        <g>
          {/* Die-cut white backing */}
          <rect x="14" y="11" width="52" height="58" rx="12" fill="#FFFFFF" />
          {/* Book cover */}
          <rect x="19" y="16" width="42" height="48" rx="7" fill="#FFFDFB" stroke="#5A4032" strokeWidth="2.4" />
          {/* Top header bar */}
          <path d="M19 23C19 19.1 22.1 16 26 16H54C57.9 16 61 19.1 61 23V28H19V23Z" fill="#D58873" stroke="#5A4032" strokeWidth="2.2" />
          {/* Rings */}
          <circle cx="29" cy="16" r="3" fill="#FFFDFB" stroke="#5A4032" strokeWidth="2" />
          <circle cx="40" cy="16" r="3" fill="#FFFDFB" stroke="#5A4032" strokeWidth="2" />
          <circle cx="51" cy="16" r="3" fill="#FFFDFB" stroke="#5A4032" strokeWidth="2" />
          {/* Grid boxes */}
          <rect x="25" y="34" width="8" height="7" rx="2" fill="#F3DFD6" />
          <rect x="36" y="34" width="8" height="7" rx="2" fill="#F6E3B8" />
          <rect x="47" y="34" width="8" height="7" rx="2" fill="#D9D6C8" />
          <rect x="25" y="44" width="8" height="7" rx="2" fill="#D9D6C8" />
          <rect x="36" y="44" width="8" height="7" rx="2" fill="#F3DFD6" />
          <rect x="47" y="44" width="8" height="7" rx="2" fill="#F6E3B8" />
          {/* Smile accent */}
          <path d="M36 56.5C37.8 58.3 42.2 58.3 44 56.5" stroke="#5A4032" strokeWidth="1.9" strokeLinecap="round" />
        </g>
      )}

      {kind === 'pencil' && (
        <g>
          {/* Die-cut white backing */}
          <g transform="rotate(-38 40 40)">
            <rect x="29" y="6" width="22" height="68" rx="11" fill="#FFFFFF" />
            {/* Eraser */}
            <rect x="32.5" y="10" width="15" height="10" rx="4" fill="#F1A79B" stroke="#5A4032" strokeWidth="2.2" />
            {/* Ferrule */}
            <rect x="32.5" y="18" width="15" height="7" rx="1.5" fill="#D9D6C8" stroke="#5A4032" strokeWidth="2.2" />
            {/* Body */}
            <rect x="32.5" y="25" width="15" height="31" fill="#F6E3B8" stroke="#5A4032" strokeWidth="2.2" />
            <line x1="37.5" y1="25" x2="37.5" y2="56" stroke="#D9BC82" strokeWidth="1.5" />
            <line x1="42.5" y1="25" x2="42.5" y2="56" stroke="#D9BC82" strokeWidth="1.5" />
            {/* Tip */}
            <path d="M32.5 56L40 69L47.5 56Z" fill="#FFF3E6" stroke="#5A4032" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M37.5 64.5L40 69L42.5 64.5Z" fill="#5A4032" />
          </g>
        </g>
      )}

      {kind === 'sparkle' && (
        <g>
          <path
            d="M40 12C41.8 29 47 34.2 64 36C47 37.8 41.8 43 40 60C38.2 43 33 37.8 16 36C33 34.2 38.2 29 40 12Z"
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth="9"
            strokeLinejoin="round"
          />
          <path
            d="M40 14C41.8 29.5 46.5 34.2 62 36C46.5 37.8 41.8 42.5 40 58C38.2 42.5 33.5 37.8 18 36C33.5 34.2 38.2 29.5 40 14Z"
            fill="#F6E3B8"
            stroke="#5A4032"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="58" cy="18" r="4" fill="#F8D7D0" stroke="#5A4032" strokeWidth="1.6" />
          <circle cx="22" cy="58" r="3" fill="#D9D6C8" stroke="#5A4032" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

interface WashiTapeStripProps {
  pattern?: 'striped' | 'dotted';
  tone?: 'soft-1' | 'soft-2' | 'soft-3' | 'soft-4';
  className?: string;
}

/**
 * Translucent Korean stationery washi tape strip bound to semantic theme variables.
 */
export function WashiTapeStrip({
  pattern = 'striped',
  tone = 'soft-3',
  className = '',
}: WashiTapeStripProps) {
  const baseColor = `var(--theme-${tone})`;
  const backgroundImage =
    pattern === 'striped'
      ? `repeating-linear-gradient(-45deg, transparent 0px, transparent 5px, rgba(255, 255, 255, 0.48) 5px, rgba(255, 255, 255, 0.48) 9px)`
      : `radial-gradient(rgba(255, 255, 255, 0.72) 1.5px, transparent 1.6px)`;

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none block h-4 rounded-[2px] opacity-90 shadow-[0_1px_2px_rgba(61,48,40,0.09)] ${className}`}
      style={{
        backgroundColor: baseColor,
        backgroundImage,
        backgroundSize: pattern === 'dotted' ? '7px 7px' : undefined,
      }}
    />
  );
}
