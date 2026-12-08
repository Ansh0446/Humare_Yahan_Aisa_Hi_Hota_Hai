import { rankSolo, soloRows } from '@/lib/engine/result';
import type { MatchState } from '@/lib/engine/innings';
import type { MatchConfig } from '@/lib/engine/types';
import { PlayerAvatar } from './avatar';

/** Ranking table for a solo match: most runs first (same runs: fewer balls). */
export function SoloBoard({ cfg, ms, limit, live = false }: { cfg: MatchConfig; ms: MatchState; limit?: number; live?: boolean }) {
  const rows = rankSolo(soloRows(cfg, ms));
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <div>
      {shown.map((r, i) => (
        <div key={r.name} className="flex items-center justify-between py-1.5 gap-3">
          <span className="flex items-center gap-2 min-w-0 text-sm font-bold">
            <span className="text-[10px] text-muted-foreground w-4">{i + 1}</span>
            <PlayerAvatar name={r.name} size={24} />
            <span className="truncate">{r.name}</span>
            {r.wickets > 0 && <span className="text-[10px] font-normal text-muted-foreground">{r.wickets}w</span>}
          </span>
          <span className="tabular-nums text-sm">
            {r.state === 'waiting' ? <span className="text-[10px] text-muted-foreground">{live ? 'yet to bat' : '—'}</span> : <><strong>{r.runs}</strong> <span className="text-[10px] text-muted-foreground">({r.balls}){r.out ? '' : r.state === 'done' ? ' *' : ''}</span></>}
          </span>
        </div>
      ))}
      {limit && rows.length > limit && <p className="text-[10px] text-muted-foreground mt-1">+{rows.length - limit} more</p>}
    </div>
  );
}
