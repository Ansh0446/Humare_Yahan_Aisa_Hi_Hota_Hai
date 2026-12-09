import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { GullySheet } from '@/components/gully/shared';
import { PlayerAvatar } from '@/components/gully/avatar';
import { oversLabel, type MatchState } from '@/lib/engine/innings';
import { sideName, type MatchConfig, type Side } from '@/lib/engine/types';

type Status = 'Batting' | 'Bowling' | 'Out' | 'Retired' | 'Yet to bat' | '';

/** Read-only look at both squads during scoring: roles plus what each player has done so far. */
export function SquadViewSheet({ open, cfg, ms, onClose }: { open: boolean; cfg: MatchConfig; ms: MatchState; onClose: () => void }) {
  const [side, setSide] = useState<Side>('A');
  const cur = ms.current;
  const sq = ms.squads[side];

  const rows = sq.map((name) => {
    let runs = 0, balls = 0, out = false, retired = false, batted = false;
    let bBalls = 0, bRuns = 0, bWk = 0;
    for (const inn of ms.innings) {
      const b = inn.batters.find((x) => x.name === name);
      if (b) {
        batted = true;
        runs += b.runs;
        balls += b.balls;
        if (b.out) out = true;
        if (b.retired === 'hurt' && inn === cur) retired = true;
      }
      const w = inn.bowlers.find((x) => x.name === name);
      if (w) {
        bBalls += w.balls;
        bRuns += w.runs;
        bWk += w.wickets;
      }
    }
    let status: Status = '';
    if (cur) {
      if (name === cur.striker || name === cur.nonStriker) status = 'Batting';
      else if (name === cur.bowler) status = 'Bowling';
      else if (retired) status = 'Retired';
      else if (out && cur.battingSide === side) status = 'Out';
      else if (cur.battingSide === side && !batted) status = 'Yet to bat';
    }
    return { name, runs, balls, batted, bBalls, bRuns, bWk, status };
  });

  return (
    <GullySheet open={open} onClose={onClose} title="Squads" description="Players, roles and how they are doing in this match.">
      <div className="segmented mb-3">
        {(['A', 'B'] as Side[]).map((s) => (
          <Button key={s} variant="ghost" data-active={side === s} onClick={() => setSide(s)} className="truncate">
            {sideName(cfg, s)}
          </Button>
        ))}
      </div>
      <p className="eyebrow mb-2">
        {sq.length} players{cur ? (cur.battingSide === side ? ' · batting' : ' · bowling') : ''}
      </p>
      <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pb-2">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-3 rounded-2xl bg-secondary/60 px-3 py-2" data-status={r.status}>
            <PlayerAvatar name={r.name} size={34} />
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1.5">
                <strong className="truncate text-sm">{r.name}</strong>
                {cfg.captains[side] === r.name && <span className="rule-chip">C</span>}
                {cfg.keepers[side] === r.name && <span className="rule-chip">WK</span>}
                {cfg.bicchu === r.name && <span className="rule-chip">Bicchu</span>}
              </span>
              <small className="text-[11px] text-muted-foreground">
                {r.batted ? `${r.runs} (${r.balls})` : ''}
                {r.batted && r.bBalls ? ' · ' : ''}
                {r.bBalls ? `${r.bWk}/${r.bRuns} (${oversLabel(r.bBalls)} ov)` : ''}
                {!r.batted && !r.bBalls ? 'Not played yet' : ''}
              </small>
            </span>
            {r.status && (
              <span className={`text-[10px] font-extrabold uppercase ${r.status === 'Batting' || r.status === 'Bowling' ? 'text-emerald' : r.status === 'Out' ? 'text-destructive' : 'text-muted-foreground'}`}>{r.status}</span>
            )}
          </div>
        ))}
      </div>
    </GullySheet>
  );
}
