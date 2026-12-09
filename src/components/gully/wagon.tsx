import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { WagonShot } from '@/lib/engine/innings';

/** Colours are fixed (not theme tokens) because they sit on the green field in light and dark mode. */
export const WAGON_COLORS: Record<number, string> = { 1: '#e2e8f0', 2: '#fcd34d', 3: '#f0abfc', 4: '#38bdf8', 6: '#fb7185' };
const colorOf = (runs: number) => WAGON_COLORS[runs] ?? '#e2e8f0';

const C = 160;
const R = 112;
/** Eight 45-degree zones for a right-hand batter. Angle 0 = straight, clockwise (off side on the right). */
const ZONES = ['Straight', 'Cover', 'Point', 'Third man', 'Keeper', 'Fine leg', 'Square leg', 'Mid-wicket'];

export function zoneOf(angle: number, leftHand = false): number {
  const a = ((leftHand ? 360 - angle : angle) % 360 + 360) % 360;
  return Math.round(a / 45) % 8;
}
export const zoneName = (angle: number, leftHand = false) => ZONES[zoneOf(angle, leftHand)]!;

const pt = (angle: number, r: number): [number, number] => {
  const a = (angle * Math.PI) / 180;
  return [C + Math.sin(a) * r, C - Math.cos(a) * r];
};
const wedge = (a0: number, a1: number) => {
  const [x0, y0] = pt(a0, R);
  const [x1, y1] = pt(a1, R);
  return `M${C} ${C} L${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} Z`;
};

const depth = (d: number) => (d < 0.4 ? 'in the ring' : d < 0.8 ? 'mid-field' : 'near the rope');

export function Ground({ shots = [], onPick, runs = 4 }: { shots?: WagonShot[]; onPick?: (angle: number, dist: number) => void; runs?: number }) {
  const [lh, setLh] = useState(false);
  const [marker, setMarker] = useState<{ angle: number; dist: number } | null>(null);
  const down = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);

  const counts = useMemo(() => {
    const c = Array<number>(8).fill(0);
    for (const s of shots) c[zoneOf(s.angle, lh)]! += 1;
    return c;
  }, [shots, lh]);
  const maxC = Math.max(1, ...counts);
  const total = shots.length;

  const place = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const k = 320 / rect.width;
    const dx = (e.clientX - rect.left) * k - C;
    const dy = (e.clientY - rect.top) * k - C;
    let angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const dist = Math.min(1, Math.hypot(dx, dy) / R);
    setMarker({ angle: Math.round(angle), dist: Math.max(0.15, Number(dist.toFixed(2))) });
  };

  const mark = marker ? pt(marker.angle, marker.dist * R) : null;

  return (
    <div className="mx-auto w-full max-w-[340px]">
      <svg
        ref={svgRef}
        viewBox="0 0 320 320"
        className="w-full select-none"
        style={{ touchAction: onPick ? 'none' : 'auto', cursor: onPick ? 'crosshair' : 'default' }}
        role={onPick ? 'application' : 'img'}
        aria-label={onPick ? 'Tap or drag to place where the shot went' : 'Wagon wheel'}
        onPointerDown={(e) => {
          if (!onPick) return;
          down.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          place(e);
        }}
        onPointerMove={(e) => down.current && place(e)}
        onPointerUp={() => (down.current = false)}
        onPointerCancel={() => (down.current = false)}
      >
        <defs>
          <radialGradient id="wg-grass" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#2f9e5c" />
            <stop offset="1" stopColor="#1f7a45" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r={R + 16} fill="#0f2b1c" opacity=".12" />
        <circle cx={C} cy={C} r={R + 3} fill="#e8f3ec" />
        <circle cx={C} cy={C} r={R} fill="url(#wg-grass)" />
        {[0.84, 0.68, 0.52, 0.36, 0.2].map((f, i) => (
          <circle key={f} cx={C} cy={C} r={R * f} fill="none" stroke="#fff" strokeOpacity={i % 2 ? 0.05 : 0.0} strokeWidth={R * 0.16} />
        ))}
        {/* heat by zone */}
        {!onPick &&
          counts.map((n, i) => {
            const centre = lh ? (360 - i * 45) % 360 : i * 45;
            return n ? <path key={i} d={wedge(centre - 22.5, centre + 22.5)} fill="#fff" fillOpacity={0.05 + 0.3 * (n / maxC)} /> : null;
          })}
        {/* zone dividers */}
        {Array.from({ length: 8 }, (_, i) => {
          const [x, y] = pt(22.5 + i * 45, R);
          return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="#fff" strokeOpacity=".16" strokeWidth="1" />;
        })}
        <circle cx={C} cy={C} r={R * 0.5} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" strokeDasharray="4 4" />
        <circle cx={C} cy={C} r={R} fill="none" stroke="#fff" strokeWidth="2.4" />
        {/* pitch */}
        <rect x={C - 8} y={C - 30} width="16" height="60" rx="2" fill="#d9b779" stroke="#b8975a" strokeWidth=".8" />
        <line x1={C - 11} x2={C + 11} y1={C - 20} y2={C - 20} stroke="#fff" strokeWidth="1" />
        <line x1={C - 11} x2={C + 11} y1={C + 20} y2={C + 20} stroke="#fff" strokeWidth="1" />
        {[-3, 0, 3].map((dx) => (
          <g key={dx}>
            <line x1={C + dx} x2={C + dx} y1={C - 30} y2={C - 26} stroke="#fff" strokeWidth="1.3" />
            <line x1={C + dx} x2={C + dx} y1={C + 26} y2={C + 30} stroke="#fff" strokeWidth="1.3" />
          </g>
        ))}
        {/* shots */}
        {shots.map((s, i) => {
          const [x, y] = pt(s.angle, s.dist * R);
          return (
            <g key={i} opacity=".95">
              <line x1={C} y1={C} x2={x} y2={y} stroke={colorOf(s.runs)} strokeWidth={s.runs === 6 ? 3 : 2} strokeLinecap="round" />
              <circle cx={x} cy={y} r={s.runs >= 4 ? 4 : 3} fill={colorOf(s.runs)} stroke="#0b2a1a" strokeWidth="1" />
            </g>
          );
        })}
        {/* picker marker */}
        {mark && marker && (
          <g>
            <line x1={C} y1={C} x2={mark[0]} y2={mark[1]} stroke={colorOf(runs)} strokeWidth="3" strokeLinecap="round" />
            <circle cx={mark[0]} cy={mark[1]} r="9" fill={colorOf(runs)} fillOpacity=".35" />
            <circle cx={mark[0]} cy={mark[1]} r="4.5" fill={colorOf(runs)} stroke="#0b2a1a" strokeWidth="1.2" />
          </g>
        )}
        <circle cx={C} cy={C} r="3.2" fill="#0b2a1a" />
        {/* zone labels */}
        {ZONES.map((_, i) => {
          const centre = lh ? (360 - i * 45) % 360 : i * 45;
          const [x, y] = pt(centre, R + 15);
          const n = counts[i]!;
          const name = ZONES[i]!;
          return (
            <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="8.5" fontWeight="700" fill="currentColor" opacity=".72">
              {name}
              {!onPick && total > 0 && n > 0 && (
                <tspan x={x} dy="10" fontSize="8" fill="currentColor" opacity=".9">
                  {Math.round((n / total) * 100)}%
                </tspan>
              )}
            </text>
          );
        })}
      </svg>

      {onPick ? (
        <div className="mt-1 text-center">
          <p className="text-xs font-bold h-5">{marker ? `${zoneName(marker.angle, lh)} · ${depth(marker.dist)}` : 'Tap or drag to place the shot'}</p>
          <Button variant="brand" className="w-full mt-2" disabled={!marker} onClick={() => marker && onPick(marker.angle, marker.dist)}>
            Save shot
          </Button>
        </div>
      ) : (
        <div className="flex justify-center gap-3 text-[10px] mt-1 flex-wrap">
          {[1, 2, 3, 4, 6].map((r) => (
            <span key={r} className="flex items-center gap-1 text-muted-foreground">
              <i className="inline-block size-2 rounded-full" style={{ background: colorOf(r) }} />
              {r === 4 ? 'four' : r === 6 ? 'six' : r}
            </span>
          ))}
        </div>
      )}
      <div className="flex justify-center gap-2 mt-2">
        <Button variant="chip" data-active={!lh} onClick={() => setLh(false)}>
          Right-hand
        </Button>
        <Button variant="chip" data-active={lh} onClick={() => setLh(true)}>
          Left-hand
        </Button>
      </div>
    </div>
  );
}
