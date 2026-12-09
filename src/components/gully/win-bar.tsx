import type { WinProb } from '@/lib/engine/winprob';

/** Rounded two-colour bar (three in Test: A / draw / B) with each side's chance. */
export function WinBar({ prob, nameA, nameB }: { prob: WinProb; nameA: string; nameB: string }) {
  const { a, b, draw } = prob;
  return (
    <div className="flex-1 min-w-0" role="img" aria-label={`Win chance: ${nameA} ${a} percent, ${nameB} ${b} percent${draw ? `, draw ${draw} percent` : ''}`}>
      <div className="flex overflow-hidden" style={{ height: 10, borderRadius: 999, background: 'var(--secondary)' }}>
        <div style={{ width: `${a}%`, background: 'var(--emerald)', transition: 'width .5s cubic-bezier(.22,.9,.28,1)' }} />
        {draw > 0 && <div style={{ width: `${draw}%`, background: 'var(--muted-foreground)', opacity: 0.45, transition: 'width .5s' }} />}
        <div style={{ width: `${b}%`, background: 'var(--blue)', transition: 'width .5s cubic-bezier(.22,.9,.28,1)' }} />
      </div>
      <div className="flex justify-between gap-2 mt-1 text-[10px] font-bold tabular-nums">
        <span className="truncate" style={{ color: 'var(--emerald)' }}>{nameA} {a}%</span>
        {draw > 0 && <span className="text-muted-foreground">Draw {draw}%</span>}
        <span className="truncate text-right" style={{ color: 'var(--blue)' }}>{b}% {nameB}</span>
      </div>
    </div>
  );
}
