/** Original cartoon hand showing 1-10 on a single hand: 1-5 raise fingers, 6-10 use the thumb (10 = fist). */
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
const FX: number[] = [24, 38, 52, 66];
const FH: number[] = [44, 52, 44, 34];
const SKIN = '#fcd9c4';
const LINE = '#3b3a63';

export function Hand({ n, size = 120, className = '' }: { n: number; size?: number; className?: string }) {
  const open = OPEN[n] ?? [];
  const sw = 2.6;
  return (
    <svg viewBox="-10 0 110 130" width={size * 1.1} height={size * 1.3} className={className} aria-label={n ? `${n}` : 'fist'} role="img">
      <rect x="26" y="102" width="48" height="28" rx="6" fill="#dce9fb" stroke={LINE} strokeWidth={sw} />
      {open.includes(0) && <rect x="6" y="66" width="14" height="38" rx="7" fill={SKIN} stroke={LINE} strokeWidth={sw} transform="rotate(-28 14 100)" />}
      {[1, 2, 3, 4].map((f) => open.includes(f) && <rect key={f} x={FX[f - 1]!} y={64 - FH[f - 1]!} width="12" height={FH[f - 1]! + 10} rx="6" fill={SKIN} stroke={LINE} strokeWidth={sw} />)}
      <rect x="20" y="58" width="60" height="52" rx="16" fill={SKIN} stroke={LINE} strokeWidth={sw} />
      {[1, 2, 3, 4].map((f) =>
        open.includes(f) ? (
          <path key={f} d={`M${FX[f - 1]! + 1} 66 h10`} stroke={LINE} strokeWidth="1.2" opacity=".25" />
        ) : (
          <g key={f}>
            <circle cx={FX[f - 1]! + 6} cy="62" r="7.5" fill={SKIN} stroke={LINE} strokeWidth={sw} />
            <path d={`M${FX[f - 1]! + 2} 66 q4 4 8 0`} fill="none" stroke={LINE} strokeWidth="1.4" opacity=".4" />
          </g>
        ),
      )}
      {!open.includes(0) && <ellipse cx="42" cy="88" rx="18" ry="8" transform="rotate(-8 42 88)" fill={SKIN} stroke={LINE} strokeWidth={sw} />}
    </svg>
  );
}
