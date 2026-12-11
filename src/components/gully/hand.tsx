/**
 * Original illustrated hand (back of the hand, shaded skin, nails, knuckles, cuff) showing 1-10 on ONE hand:
 * 1-5 raise fingers, 6-10 use the thumb (10 = closed fist).
 */
const OPEN: Record<number, number[]> = {
  // 0 thumb, 1 index, 2 middle, 3 ring, 4 pinky
  0: [],
  1: [1],
  2: [1, 2],
  3: [1, 2, 3],
  4: [1, 2, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0],
  7: [0, 1],
  8: [0, 1, 2],
  9: [0, 1, 2, 3],
  10: [],
};
const FX: number[] = [23, 37, 51, 64.5];
const FW: number[] = [13, 13.5, 13, 11.5];
const FH: number[] = [46, 54, 47, 37];
const EDGE = '#a8664a';
const CREASE = '#b9775a';

function Finger({ i, open }: { i: number; open: boolean }) {
  const x = FX[i]!;
  const w = FW[i]!;
  const h = FH[i]!;
  if (!open) {
    // curled finger seen from the back: a rounded knuckle block lying over the palm
    return (
      <g>
        <rect x={x} y={52} width={w} height={20} rx={w / 2} fill="url(#hc-skin-v)" stroke={EDGE} strokeWidth="1.3" />
        <path d={`M${x + 2.5} 62 q${w / 2 - 2.5} 3 ${w - 5} 0`} fill="none" stroke={CREASE} strokeWidth="1" strokeLinecap="round" />
        <ellipse cx={x + w * 0.38} cy={57} rx={w * 0.22} ry="2.4" fill="#fff" opacity=".28" />
      </g>
    );
  }
  const top = 56 - h;
  return (
    <g>
      <rect x={x} y={top} width={w} height={h + 14} rx={w / 2} fill="url(#hc-skin-h)" stroke={EDGE} strokeWidth="1.3" />
      {/* joints */}
      <path d={`M${x + 2.5} ${top + h * 0.46} q${w / 2 - 2.5} 2 ${w - 5} 0`} fill="none" stroke={CREASE} strokeWidth="1" strokeLinecap="round" />
      <path d={`M${x + 2.5} ${top + h * 0.74} q${w / 2 - 2.5} 2 ${w - 5} 0`} fill="none" stroke={CREASE} strokeWidth="1" strokeLinecap="round" />
      {/* nail */}
      <rect x={x + w * 0.2} y={top + 2.2} width={w * 0.6} height={w * 0.62} rx={w * 0.28} fill="#fde6dc" stroke="#d99a82" strokeWidth=".8" />
      <ellipse cx={x + w * 0.38} cy={top + 4.4} rx={w * 0.12} ry="1.4" fill="#fff" opacity=".8" />
      {/* soft highlight along the finger */}
      <rect x={x + w * 0.2} y={top + w * 0.9} width={w * 0.14} height={h * 0.9} rx="1.5" fill="#fff" opacity=".18" />
    </g>
  );
}

export function Hand({ n, size = 120, className = '' }: { n: number; size?: number; className?: string }) {
  const open = OPEN[n] ?? [];
  const thumbOut = open.includes(0);
  return (
    <svg viewBox="-12 0 112 132" width={size * 1.04} height={size * 1.3} className={className} aria-label={n ? `${n}` : 'fist'} role="img" style={{ filter: 'drop-shadow(0 3px 3px rgba(40,30,60,.28))', overflow: 'visible' }}>
      <defs>
        <linearGradient id="hc-skin-h" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#efb48f" />
          <stop offset=".45" stopColor="#fbd8c0" />
          <stop offset="1" stopColor="#e9a984" />
        </linearGradient>
        <linearGradient id="hc-skin-v" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fddcc6" />
          <stop offset="1" stopColor="#eaaa86" />
        </linearGradient>
        <linearGradient id="hc-back" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f6c8aa" />
          <stop offset=".55" stopColor="#fbd6bd" />
          <stop offset="1" stopColor="#e8a782" />
        </linearGradient>
        <linearGradient id="hc-cuff" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#c9dbf5" />
          <stop offset=".5" stopColor="#f2f7ff" />
          <stop offset="1" stopColor="#b8cdee" />
        </linearGradient>
      </defs>

      {/* sleeve */}
      <path d="M27 108 H73 L76 132 H24 Z" fill="url(#hc-cuff)" stroke="#6a86b8" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M27 116 H73" stroke="#6a86b8" strokeWidth="1" opacity=".5" />

      {/* thumb (behind the palm when out) */}
      {thumbOut && (
        <g transform="rotate(-34 21 98)">
          <rect x="6" y="62" width="15" height="46" rx="7.5" fill="url(#hc-skin-h)" stroke={EDGE} strokeWidth="1.3" />
          <path d="M8.5 86 q5 2.5 10 0" fill="none" stroke={CREASE} strokeWidth="1" strokeLinecap="round" />
          <rect x="8.4" y="64.4" width="10.2" height="9.4" rx="4.4" fill="#fde6dc" stroke="#d99a82" strokeWidth=".8" />
          <ellipse cx="11.6" cy="67.2" rx="1.7" ry="1.3" fill="#fff" opacity=".8" />
        </g>
      )}

      {/* extended fingers sit behind the back of the hand */}
      {[0, 1, 2, 3].map((i) => open.includes(i + 1) && <Finger key={i} i={i} open />)}

      {/* back of the hand */}
      <path d="M29 112 C24 98 18 84 18.5 68 C19 56 25 50 36 50 H64 C75 50 81 56 81.5 68 C82 84 76 98 71 112 Z" fill="url(#hc-back)" stroke={EDGE} strokeWidth="1.5" strokeLinejoin="round" />
      {/* tendons and shading */}
      {[34, 44, 55, 66].map((x, k) => (
        <path key={x} d={`M${x} 62 q${(k - 1.5) * -0.8} 22 ${(k - 1.5) * 1.6} 46`} fill="none" stroke={CREASE} strokeWidth=".9" opacity=".3" strokeLinecap="round" />
      ))}
      <path d="M27 76 C26 88 30 100 33 110" fill="none" stroke="#fff" strokeWidth="3" opacity=".16" strokeLinecap="round" />

      {/* curled fingers lie over the knuckles */}
      {[0, 1, 2, 3].map((i) => !open.includes(i + 1) && <Finger key={i} i={i} open={false} />)}

      {/* tucked thumb: the base of the thumb on the near side */}
      {!thumbOut && (
        <g>
          <path d="M18.8 74 C11 76 8.5 90 15 99 C19 104 25 100 26 94 C27 86 25 78 18.8 74 Z" fill="url(#hc-skin-h)" stroke={EDGE} strokeWidth="1.3" />
          <path d="M14 86 q4 2 8 0" fill="none" stroke={CREASE} strokeWidth="1" strokeLinecap="round" />
        </g>
      )}
      {thumbOut && <ellipse cx="25" cy="94" rx="6" ry="9" fill="url(#hc-back)" opacity=".95" />}

      {/* cuff on top of the wrist */}
      <path d="M27 104 H73 L74.5 112 H25.5 Z" fill="url(#hc-cuff)" stroke="#6a86b8" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}
