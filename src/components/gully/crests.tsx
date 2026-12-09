import type { ReactNode } from 'react';

/**
 * 20 original team crests, drawn here (not copies of any real club or board logo).
 * A team's logo is stored as `crest:<id>:<#rrggbb>` or as an uploaded image (data URL).
 */
const SHIELD = 'M32 3 L58 11 V30 C58 45 47 56 32 61 C17 56 6 45 6 30 V11 Z';
const HEX = 'M32 3 L57 17.5 V46.5 L32 61 L7 46.5 V17.5 Z';
const DIAMOND = 'M32 2 L61 32 L32 62 L3 32 Z';

type Base = 'shield' | 'circle' | 'hex' | 'diamond';
interface Def {
  id: string;
  name: string;
  base: Base;
  /** emblem drawn in the contrast colour `ink`; `col` is the crest colour (for cut-outs) */
  art: (ink: string, col: string) => ReactNode;
}

const starPoints = (cx: number, cy: number, ro: number, ri: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? ri : ro;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

const rays = (ink: string) =>
  Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return <line key={i} x1={32 + 14 * Math.cos(a)} y1={32 + 14 * Math.sin(a)} x2={32 + 21 * Math.cos(a)} y2={32 + 21 * Math.sin(a)} stroke={ink} strokeWidth="3.4" strokeLinecap="round" />;
  });

export const CRESTS: Def[] = [
  { id: 'bolt', name: 'Bolt', base: 'shield', art: (k) => <path d="M37 12 L20 35 H30 L26 52 L45 27 H34 Z" fill={k} /> },
  { id: 'star', name: 'Star', base: 'circle', art: (k) => <polygon points={starPoints(32, 33, 19, 8)} fill={k} /> },
  { id: 'crown', name: 'Crown', base: 'shield', art: (k) => (<><path d="M16 40 L14 20 L24 29 L32 15 L40 29 L50 20 L48 40 Z" fill={k} /><rect x="16" y="43" width="32" height="5" rx="2" fill={k} /></>) },
  { id: 'wings', name: 'Wings', base: 'circle', art: (k) => (<><path d="M30 31 C22 19 12 21 8 24 C14 26 15 30 14 34 C19 32 22 36 22 40 C26 36 28 38 30 45 Z" fill={k} /><path d="M34 31 C42 19 52 21 56 24 C50 26 49 30 50 34 C45 32 42 36 42 40 C38 36 36 38 34 45 Z" fill={k} /></>) },
  { id: 'flame', name: 'Flame', base: 'shield', art: (k) => <path d="M32 10 C34 22 46 26 44 40 C43 50 37 54 32 54 C26 54 20 50 20 40 C20 33 25 31 26 24 C29 27 30 30 31 32 C33 24 31 17 32 10 Z" fill={k} /> },
  { id: 'sun', name: 'Sun', base: 'circle', art: (k) => (<><circle cx="32" cy="32" r="9" fill={k} />{rays(k)}</>) },
  { id: 'peaks', name: 'Peaks', base: 'hex', art: (k) => <path d="M12 47 L26 22 L34 34 L40 26 L53 47 Z" fill={k} /> },
  { id: 'waves', name: 'Waves', base: 'circle', art: (k) => (<g fill="none" stroke={k} strokeWidth="4.2" strokeLinecap="round"><path d="M14 24 q6 -8 12 0 t12 0 t12 0" /><path d="M14 34 q6 -8 12 0 t12 0 t12 0" /><path d="M14 44 q6 -8 12 0 t12 0 t12 0" /></g>) },
  { id: 'gem', name: 'Gem', base: 'diamond', art: (k, c) => (<><path d="M20 27 L32 15 L44 27 L32 51 Z" fill={k} /><path d="M20 27 H44 M32 15 L26 27 L32 51 M32 15 L38 27 L32 51" fill="none" stroke={c} strokeWidth="1.6" /></>) },
  { id: 'bats', name: 'Bats', base: 'shield', art: (k) => ['45', '-45'].map((r) => (<g key={r} transform={`rotate(${r} 32 32)`}><rect x="28" y="9" width="8" height="30" rx="3.5" fill={k} /><rect x="30.5" y="39" width="3" height="13" rx="1.5" fill={k} /></g>)) },
  { id: 'ball', name: 'Ball', base: 'circle', art: (k, c) => (<><circle cx="32" cy="32" r="16" fill={k} /><path d="M23 21 Q33 32 23 43 M41 21 Q31 32 41 43" fill="none" stroke={c} strokeWidth="2.2" strokeDasharray="3 2.4" /></>) },
  { id: 'stumps', name: 'Stumps', base: 'shield', art: (k) => (<><rect x="21" y="21" width="4.4" height="30" rx="1.5" fill={k} /><rect x="29.8" y="21" width="4.4" height="30" rx="1.5" fill={k} /><rect x="38.6" y="21" width="4.4" height="30" rx="1.5" fill={k} /><rect x="21" y="15" width="11" height="3.6" rx="1.5" fill={k} /><rect x="32" y="15" width="11" height="3.6" rx="1.5" fill={k} /></>) },
  { id: 'claws', name: 'Claws', base: 'shield', art: (k) => [0, 10, 20].map((dx) => <path key={dx} d={`M${15 + dx} 14 L${21 + dx} 14 L${29 + dx - 4} 50 L${24 + dx - 4} 50 Z`} fill={k} />) },
  { id: 'chevrons', name: 'Chevrons', base: 'shield', art: (k) => [0, 10, 20].map((dy) => <path key={dy} d={`M16 ${20 + dy} L32 ${10 + dy} L48 ${20 + dy} L48 ${26 + dy} L32 ${16 + dy} L16 ${26 + dy} Z`} fill={k} />) },
  { id: 'hawk', name: 'Hawk', base: 'shield', art: (k) => <path d="M8 22 L28 28 L32 13 L36 28 L56 22 L44 36 L32 56 L20 36 Z" fill={k} /> },
  { id: 'twister', name: 'Twister', base: 'circle', art: (k) => ([[32, 16], [26, 24], [20, 32], [14, 40], [8, 48]] as [number, number][]).map(([w, y], i) => <rect key={i} x={32 - w / 2} y={y - 2} width={w} height="5.4" rx="2.7" fill={k} />) },
  { id: 'comet', name: 'Comet', base: 'hex', art: (k) => (<><circle cx="40" cy="24" r="8.5" fill={k} /><path d="M35 29 L11 51 L19 53 L44 31 Z" fill={k} opacity=".85" /><path d="M31 31 L18 44" stroke={k} strokeWidth="2" opacity=".6" /></>) },
  { id: 'arrow', name: 'Arrow', base: 'shield', art: (k) => <path d="M32 12 L49 31 H38.5 V52 H25.5 V31 H15 Z" fill={k} /> },
  { id: 'stripes', name: 'Stripes', base: 'shield', art: (k) => (<g stroke={k} strokeWidth="5" strokeLinecap="round"><path d="M16 20 L28 30" /><path d="M28 14 L46 32" /><path d="M20 36 L34 48" /><path d="M38 38 L48 46" /></g>) },
  { id: 'target', name: 'Target', base: 'circle', art: (k) => (<><circle cx="32" cy="32" r="18" fill="none" stroke={k} strokeWidth="4" /><circle cx="32" cy="32" r="9" fill="none" stroke={k} strokeWidth="4" /><circle cx="32" cy="32" r="3" fill={k} /></>) },
];

export const CREST_COLORS = ['#e11d48', '#f97316', '#facc15', '#84cc16', '#10b981', '#14b8a6', '#0ea5e9', '#2563eb', '#4f46e5', '#9333ea', '#db2777', '#0f172a'];

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

export function Crest({ id, color, size = 36 }: { id: string; color: string; size?: number }) {
  const def = CRESTS.find((c) => c.id === id) ?? CRESTS[0]!;
  const ink = lum(color) > 0.62 ? '#111827' : '#ffffff';
  const stroke = 'rgba(0,0,0,.28)';
  const base =
    def.base === 'circle' ? <circle cx="32" cy="32" r="29" fill={color} stroke={stroke} strokeWidth="2" /> : <path d={def.base === 'shield' ? SHIELD : def.base === 'hex' ? HEX : DIAMOND} fill={color} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${def.name} crest`}>
      {base}
      {def.art(ink, color)}
    </svg>
  );
}

export const makeCrest = (id: string, color: string) => `crest:${id}:${color}`;
export function parseCrest(v: string | undefined | null): { id: string; color: string } | null {
  const m = /^crest:([a-z]+):(#[0-9a-fA-F]{6})$/.exec(v ?? '');
  return m ? { id: m[1]!, color: m[2]! } : null;
}

/** A team's logo at any size: a crest, an uploaded image, or nothing (caller shows initials). */
export function LogoImage({ value, size }: { value: string; size: number }) {
  const c = parseCrest(value);
  if (c) return <Crest id={c.id} color={c.color} size={size} />;
  return <img src={value} alt="" width={size} height={size} style={{ width: size, height: size, objectFit: 'contain', borderRadius: 8 }} />;
}
