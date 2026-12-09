import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, ArrowRight, ChevronRight, Search, Minus, Plus, X, Trophy, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { BallItem, WagonShot } from '@/lib/engine/innings';
import type { MatchView } from '@/lib/hooks';
import { formatLabel, isSolo, sideName } from '@/lib/engine/types';
import { SoloBoard } from './solo-board';
import { LogoImage } from './crests';
import { useAppStore } from '@/lib/store';

export function Logo() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <svg viewBox="0 0 36 40" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
          <path d="M7 14v21m7-21v21m7-16v16M5 12h12M5 17h12M22 5l8 5-4 7-8-5z" />
          <circle cx="29" cy="29" r="3" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span>
        Gully<span className="text-primary">Score</span>
        <span className="text-primary text-sm">.</span>
      </span>
    </span>
  );
}

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function TeamAvatar({ name, tone = '' }: { name: string; tone?: string }) {
  const logo = useAppStore((s) => s.teams.find((t) => t.name === name)?.logo);
  if (logo) return <span className="team-avatar" style={{ background: 'transparent' }}><LogoImage value={logo} size={32} /></span>;
  return <span className={`team-avatar ${tone}`}>{initials(name)}</span>;
}

type SectionTo = '/matches' | '/stats' | '/tournaments';
export function Section({ title, to, label = 'View all' }: { title: string; to?: SectionTo; label?: string }) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {to && (
        <Link to={to} className="section-link">
          {label}
          <ChevronRight />
        </Link>
      )}
    </div>
  );
}

export type BackTo = '/' | '/more' | '/matches' | '/stats' | '/tournaments';
export function PageBar({ title, back = '/', right }: { title: string; back?: BackTo; right?: ReactNode }) {
  return (
    <div className="page-bar">
      <Button asChild variant="ghost" size="icon">
        <Link to={back} aria-label="Go back">
          <ArrowLeft />
        </Link>
      </Button>
      <h1>{title}</h1>
      <span className="flex justify-end">{right}</span>
    </div>
  );
}

export function SearchField({ value, onChange, placeholder = 'Search…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="search-field">
      <Search />
      <input className="field" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

export function Segment({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="segmented">
      {items.map((item) => (
        <Button key={item} variant="ghost" data-active={value === item} onClick={() => onChange(item)}>
          {item}
        </Button>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 30 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="stepper">
      <Button variant="secondary" aria-label="Decrease" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus />
      </Button>
      <strong>{value}</strong>
      <Button variant="secondary" aria-label="Increase" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus />
      </Button>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Button variant="ghost" className="toggle" role="switch" aria-checked={checked} aria-label={label} data-active={checked} onClick={() => onChange(!checked)}>
      <span />
    </Button>
  );
}

export function GullySheet({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string | undefined;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="gully-sheet glass" aria-describedby={undefined}>
          <div className="sheet-handle" />
          <div className="flex items-center justify-between gap-3 mb-4">
            <Dialog.Title className="text-xl font-extrabold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          {description && <p className="text-xs text-muted-foreground mb-5">{description}</p>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmSheet({
  open,
  onClose,
  title,
  text,
  confirmLabel,
  onConfirm,
  danger = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  danger?: boolean;
}) {
  return (
    <GullySheet open={open} onClose={onClose} title={title}>
      <p className="text-sm text-muted-foreground mb-6">{text}</p>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="touch" onClick={onClose}>
          Cancel
        </Button>
        <Button variant={danger ? 'destructive' : 'brand'} size="touch" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </GullySheet>
  );
}

export function Empty({
  title = 'Nothing here yet',
  text = 'Your next game starts a new story.',
  action,
}: {
  title?: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <Inbox size={35} />
      <h3 className="font-bold text-sm">{title}</h3>
      <p className="text-xs text-muted-foreground mt-2">{text}</p>
      {action ?? (
        <Button asChild variant="brand" className="mt-5">
          <Link to="/new-match">
            New match
            <ArrowRight />
          </Link>
        </Button>
      )}
    </div>
  );
}

export function Skeletons({ n = 2 }: { n?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}

/** Shows skeletons briefly on first mount so lists feel alive, then the content. */
export function LoadingList({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setLoading(false), 250);
    return () => clearTimeout(id);
  }, []);
  return loading ? <Skeletons /> : <>{children}</>;
}

export const ballClass = (b: Pick<BallItem, 'label' | 'wicket' | 'legal' | 'kind'>) =>
  b.wicket ? 'wicket' : b.label === '0' ? 'dot' : b.label === '4' ? 'four' : b.label === '6' ? 'six' : !b.legal || b.kind === 'pen' ? 'extra' : '';

export function BallChip({ b }: { b: BallItem }) {
  return <span className={cn('ball-chip', ballClass(b))}>{b.label === '0' ? '•' : b.label}</span>;
}

export function MatchCard({ view, small = false }: { view: MatchView; small?: boolean }) {
  const { rec, score, result, live } = view;
  const cfg = rec.cfg;
  const body = (
    <>
      <div className="flex justify-between items-center mb-4">
        <span className="text-[9px] text-muted-foreground">
          {new Date(cfg.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · {formatLabel(cfg)}
          {cfg.tournamentId ? ' · Tournament' : ''}
        </span>
        {live ? (
          <span className="live-badge">LIVE</span>
        ) : (
          <span className="text-[8px] text-muted-foreground uppercase tracking-wider">{cfg.edited ? 'Edited' : 'Completed'}</span>
        )}
      </div>
      {isSolo(cfg) && <SoloBoard cfg={cfg} ms={view.ms} limit={3} live={live} />}
      {(isSolo(cfg) ? [] : (['A', 'B'] as const)).map((s) => (
        <div key={s} className={cn('grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center', s === 'A' ? 'mb-3' : '')}>
          <div className="flex items-center gap-2 min-w-0">
            <TeamAvatar name={sideName(cfg, s)} tone={s === 'B' ? 'blue' : ''} />
            <span className="text-xs font-bold truncate">{sideName(cfg, s)}</span>
          </div>
          <strong className={cn('text-base', score[s].inn ? '' : 'text-[10px] text-muted-foreground')}>
            {score[s].text}
            {score[s].overs && <span className="text-[9px] font-normal text-muted-foreground ml-1">({score[s].overs})</span>}
          </strong>
        </div>
      ))}
      <div className="border-t border-border mt-4 pt-3 text-[10px] text-emerald flex gap-1.5 items-center">
        <Trophy size={12} />
        <span className="truncate">{live ? view.summary : result.text}</span>
      </div>
    </>
  );
  const cls = cn('flat-card block', small && 'match-small');
  return live ? (
    <Link className={cls} to="/live/$id" params={{ id: cfg.id }}>
      {body}
    </Link>
  ) : (
    <Link className={cls} to="/match/$id" params={{ id: cfg.id }}>
      {body}
    </Link>
  );
}

export interface WormSeries {
  name: string;
  cls: 'l1' | 'l2';
  /** cumulative runs at the end of each over, starting with 0 */
  points: number[];
  /** over numbers (1-based) in which a wicket fell */
  wickets: number[];
}

export function Worm({ series }: { series: WormSeries[] }) {
  const W = 330;
  const H = 120;
  const maxX = Math.max(1, ...series.map((s) => s.points.length - 1));
  const maxY = Math.max(10, ...series.flatMap((s) => s.points));
  const x = (i: number) => 14 + (i / maxX) * (W - 28);
  const y = (v: number) => H - 12 - (v / maxY) * (H - 28);
  return (
    <svg className="worm" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Run progression by over">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} className="grid" x1={14} x2={W - 14} y1={y(maxY * f)} y2={y(maxY * f)} />
      ))}
      {series.map((s) => (
        <g key={s.name}>
          <polyline className={s.cls} points={s.points.map((p, i) => `${x(i)},${y(p)}`).join(' ')} />
          {s.wickets.map((o, i) => {
            const idx = Math.min(o, s.points.length - 1);
            return <circle key={i} cx={x(idx)} cy={y(s.points[idx] ?? 0)} r={3.5} fill="var(--destructive)" />;
          })}
        </g>
      ))}
      <text x={14} y={H - 1}>
        0
      </text>
      <text x={W - 14} y={H - 1} textAnchor="end">
        {maxX} ov
      </text>
      <text x={W - 14} y={10} textAnchor="end">
        {maxY} runs
      </text>
    </svg>
  );
}

const SHOT_COLORS: Record<number, string> = { 1: 'var(--muted-foreground)', 2: 'var(--amber)', 3: 'var(--violet)', 4: 'var(--blue)', 6: 'var(--emerald)' };

/** Ground view. Angle 0 = straight down the ground (up); clockwise. */
export function Ground({ shots = [], onPick }: { shots?: WagonShot[]; onPick?: (angle: number, dist: number) => void }) {
  const [picked, setPicked] = useState<{ angle: number; dist: number } | null>(null);
  const C = 120;
  const pt = (angle: number, dist: number): [number, number] => {
    const r = (angle * Math.PI) / 180;
    return [C + Math.sin(r) * dist * (C - 6), C - Math.cos(r) * dist * (C - 6)];
  };
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onPick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - rect.left - rect.width / 2;
    const dy = e.clientY - rect.top - rect.height / 2;
    let angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const dist = Math.min(1, Math.hypot(dx, dy) / (rect.width / 2));
    setPicked({ angle, dist });
    onPick(Math.round(angle), Math.max(0.15, Number(dist.toFixed(2))));
  };
  const lines = picked ? [{ batter: '', runs: 4, angle: picked.angle, dist: picked.dist }] : shots;
  return (
    <div
      className={cn('ground', onPick && 'tap')}
      role={onPick ? 'button' : 'img'}
      tabIndex={onPick ? 0 : undefined}
      aria-label={onPick ? 'Tap where the shot went' : 'Wagon wheel'}
      onClick={click}
      onKeyDown={(e) => {
        if (onPick && (e.key === 'Enter' || e.key === ' ')) {
          setPicked({ angle: 45, dist: 0.7 });
          onPick(45, 0.7);
        }
      }}
    >
      <svg viewBox="0 0 240 240">
        {lines.map((s, i) => {
          const [px, py] = pt(s.angle, s.dist);
          return <line key={i} x1={C} y1={C} x2={px} y2={py} stroke={SHOT_COLORS[s.runs] ?? 'var(--emerald)'} strokeWidth={2.5} strokeLinecap="round" opacity={0.9} />;
        })}
      </svg>
    </div>
  );
}

export function BarRow({ label, value, max, right, tone = '', lead }: { label: string; value: number; max: number; right: ReactNode; tone?: string; lead?: ReactNode }) {
  return (
    <div className="mb-5">
      <div className="flex justify-between text-[10px] mb-2">
        <span className="flex items-center gap-1.5 min-w-0">
          {lead}
          <span className="truncate">{label}</span>
        </span>
        <strong>{right}</strong>
      </div>
      <div className={cn('bar-track', tone)}>
        <div style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%` }} />
      </div>
    </div>
  );
}
