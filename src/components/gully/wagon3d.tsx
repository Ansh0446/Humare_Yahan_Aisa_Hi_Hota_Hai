import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { WagonShot } from '@/lib/engine/innings';
import { WAGON_COLORS } from './wagon';

const R = 100;
type V = [number, number, number];

const CSS = `
@keyframes w3-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes w3-pop{from{opacity:0}to{opacity:1}}
.w3-line{stroke-dasharray:1;stroke-dashoffset:1;animation:w3-draw .9s ease-out forwards}
.w3-dot{opacity:0;animation:w3-pop .2s ease-out forwards}
@media (prefers-reduced-motion:reduce){.w3-line{animation:none;stroke-dashoffset:0}.w3-dot{animation:none;opacity:1}}
`;

const VIEWS = {
  Behind: { yaw: 0, pitch: 52 },
  Side: { yaw: 90, pitch: 28 },
  Top: { yaw: 0, pitch: 88 },
} as const;

/** Shot landing spot on the ground (world units). Angle 0 = straight down the ground, clockwise. */
const land = (s: WagonShot): [number, number] => {
  const a = (s.angle * Math.PI) / 180;
  return [Math.sin(a) * s.dist * R, Math.cos(a) * s.dist * R];
};

/** Path of the ball: sixes fly in a high arc, fours skid along the grass with small bounces. */
function flight(s: WagonShot, steps = 30): V[] {
  const [lx, ly] = land(s);
  const pts: V[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = s.runs === 6 ? 4 * (28 + 52 * s.dist) * t * (1 - t) + 1 : 1.2 + 4.5 * Math.abs(Math.sin(t * Math.PI * 3.5)) * (1 - t);
    pts.push([lx * t, ly * t, z]);
  }
  return pts;
}

export function Wagon3D({ shots }: { shots: WagonShot[] }) {
  const [view, setView] = useState<{ yaw: number; pitch: number }>({ ...VIEWS.Behind });
  const [which, setWhich] = useState<'both' | 4 | 6>('both');
  const [spin, setSpin] = useState(false);
  const [replay, setReplay] = useState(0);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  useEffect(() => {
    if (!spin) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = t - last;
      last = t;
      setView((v) => ({ ...v, yaw: (v.yaw + dt * 0.02) % 360 }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [spin]);

  const all = useMemo(() => shots.filter((s) => s.runs === 4 || s.runs === 6), [shots]);
  const shown = useMemo(() => all.filter((s) => which === 'both' || s.runs === which), [all, which]);
  const sixes = all.filter((s) => s.runs === 6).length;
  const fours = all.length - sixes;
  const far = [...all].sort((a, b) => b.dist - a.dist)[0];

  const yaw = (view.yaw * Math.PI) / 180;
  const pitch = (view.pitch * Math.PI) / 180;
  const W = 320;
  const H = 300;
  const proj = (p: V): [number, number, number] => {
    const [x, y, z] = p;
    const xr = x * Math.cos(yaw) - y * Math.sin(yaw);
    const yr = x * Math.sin(yaw) + y * Math.cos(yaw);
    const depth = yr * Math.cos(pitch) - z * Math.sin(pitch);
    const k = 1.28 / (1 + depth * 0.0016);
    return [W / 2 + xr * k, H / 2 + 14 - (yr * Math.sin(pitch) + z * Math.cos(pitch)) * k, depth];
  };
  const P = (p: V) => proj(p);
  const line = (pts: V[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${P(p)[0].toFixed(1)} ${P(p)[1].toFixed(1)}`).join('');
  const ring = (r: number, z = 0, n = 72): V[] => Array.from({ length: n + 1 }, (_, i) => [Math.sin((i / n) * 2 * Math.PI) * r, Math.cos((i / n) * 2 * Math.PI) * r, z]);

  // stadium wall in segments, far ones behind the field, near ones in front
  const N = 48;
  const WALL_H = 9;
  const segs = Array.from({ length: N }, (_, i) => {
    const a0 = (i / N) * 2 * Math.PI;
    const a1 = ((i + 1) / N) * 2 * Math.PI;
    const r = R * 1.1;
    const q: V[] = [
      [Math.sin(a0) * r, Math.cos(a0) * r, 0],
      [Math.sin(a1) * r, Math.cos(a1) * r, 0],
      [Math.sin(a1) * r, Math.cos(a1) * r, WALL_H],
      [Math.sin(a0) * r, Math.cos(a0) * r, WALL_H],
    ];
    const depth = P([Math.sin((a0 + a1) / 2) * r, Math.cos((a0 + a1) / 2) * r, 0])[2];
    return { i, q, depth };
  }).sort((a, b) => b.depth - a.depth);
  const mid = segs[Math.floor(N / 2)]!.depth;
  const poly = (q: V[]) => q.map((p) => `${P(p)[0].toFixed(1)},${P(p)[1].toFixed(1)}`).join(' ');

  const pitchQuad: V[] = [[-4, -11, 0.2], [4, -11, 0.2], [4, 11, 0.2], [-4, 11, 0.2]];

  return (
    <div className="mx-auto w-full max-w-[360px]">
      <style>{CSS}</style>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none rounded-3xl"
        style={{ touchAction: 'none', cursor: 'grab', background: 'linear-gradient(180deg,#0e2a4f,#1c4f7a 55%,#2a6f66)' }}
        role="img"
        aria-label="3D view of fours and sixes. Drag to rotate."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch };
          setSpin(false);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          setView({ yaw: (d.yaw - (e.clientX - d.x) * 0.5 + 360) % 360, pitch: Math.min(88, Math.max(8, d.pitch + (e.clientY - d.y) * 0.35)) });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {/* far wall */}
        {segs.filter((s) => s.depth >= mid).map((s) => (
          <polygon key={s.i} points={poly(s.q)} fill={s.i % 2 ? '#3a5f8f' : '#2f5382'} stroke="#0e2a4f" strokeWidth=".4" />
        ))}
        {/* outfield */}
        <path d={line(ring(R))} fill="#1f7a45" />
        {[0.85, 0.7, 0.55, 0.4, 0.25].map((f, i) => (
          <path key={f} d={line(ring(R * f))} fill={i % 2 ? '#238a4e' : '#1b6e3e'} />
        ))}
        <path d={line(ring(R * 0.5))} fill="none" stroke="#fff" strokeOpacity=".5" strokeDasharray="3 3" strokeWidth="1" />
        <path d={line(ring(R))} fill="none" stroke="#fff" strokeWidth="2" />
        {/* pitch + stumps */}
        <polygon points={poly(pitchQuad)} fill="#d9b779" stroke="#b8975a" strokeWidth=".6" />
        {[-4, 4].map((y0) => [-1.6, 0, 1.6].map((dx) => {
          const yy = y0 * 2.7;
          const [x1, y1] = P([dx, yy, 0]);
          const [x2, y2] = P([dx, yy, 6]);
          return <line key={`${y0}${dx}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />;
        }))}

        {/* ball paths */}
        <g key={`${which}-${replay}-${shown.length}`}>
          {shown.map((s, i) => {
            const pts = flight(s);
            const c = WAGON_COLORS[s.runs]!;
            const [lx, ly, ] = land(s);
            const [ex, ey] = P([lx, ly, 0]);
            const delay = `${Math.min(i, 24) * 0.06}s`;
            return (
              <g key={i}>
                {s.runs === 6 && <path d={line(pts.map((p): V => [p[0], p[1], 0]))} fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="1.4" />}
                <path d={line(pts)} pathLength={1} className="w3-line" style={{ animationDelay: delay }} fill="none" stroke={c} strokeWidth={s.runs === 6 ? 2.4 : 1.8} strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={ex} cy={ey} r={s.runs === 6 ? 3.6 : 2.8} fill={c} stroke="#0b2a1a" strokeWidth=".8" className="w3-dot" style={{ animationDelay: `${0.8 + Math.min(i, 24) * 0.06}s` }} />
              </g>
            );
          })}
        </g>

        {/* near wall, see-through so the field stays visible */}
        {segs.filter((s) => s.depth < mid).map((s) => (
          <polygon key={s.i} points={poly(s.q)} fill={s.i % 2 ? '#3a5f8f' : '#2f5382'} fillOpacity=".4" stroke="#0e2a4f" strokeOpacity=".4" strokeWidth=".4" />
        ))}
        {all.length === 0 && (
          <text x={W / 2} y={H - 14} textAnchor="middle" fontSize="10" fill="#fff" opacity=".8">
            No fours or sixes placed yet
          </text>
        )}
      </svg>

      <div className="flex justify-center gap-4 text-[11px] mt-2">
        <span className="flex items-center gap-1.5"><i className="inline-block size-2 rounded-full" style={{ background: WAGON_COLORS[6] }} />{sixes} six{sixes === 1 ? '' : 'es'}</span>
        <span className="flex items-center gap-1.5"><i className="inline-block size-2 rounded-full" style={{ background: WAGON_COLORS[4] }} />{fours} four{fours === 1 ? '' : 's'}</span>
        {far && far.runs === 6 && <span className="text-muted-foreground">longest six near {Math.round(far.dist * 100)}% of the ground</span>}
      </div>

      <div className="chip-row justify-center mt-3">
        {(['both', 6, 4] as const).map((w) => (
          <Button key={String(w)} variant="chip" data-active={which === w} onClick={() => setWhich(w)}>
            {w === 'both' ? 'Fours + sixes' : w === 6 ? 'Sixes' : 'Fours'}
          </Button>
        ))}
      </div>
      <div className="chip-row justify-center mt-1">
        {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => (
          <Button key={k} variant="chip" onClick={() => { setSpin(false); setView({ ...VIEWS[k] }); }}>
            {k}
          </Button>
        ))}
        <Button variant="chip" data-active={spin} onClick={() => setSpin((v) => !v)}>
          Spin
        </Button>
        <Button variant="chip" onClick={() => setReplay((n) => n + 1)}>
          Replay
        </Button>
      </div>
      <p className="text-[10px] text-muted-foreground text-center mt-2">Drag to rotate · sixes fly high, fours skid along the grass</p>
    </div>
  );
}
