import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { useMatchView, useRecord } from '@/lib/hooks';
import { BallChip, Empty, GullySheet, PageBar } from '@/components/gully/shared';
import { Label } from '@/components/gully/pickers';
import { replay, type BallItem } from '@/lib/engine/innings';
import type { BallEv, BallKind, Ev } from '@/lib/engine/types';

export const Route = createFileRoute('/matches/$id/edit')({ component: EditMatch });

const KINDS: { k: BallKind; l: string }[] = [
  { k: 'run', l: 'Runs' },
  { k: 'wd', l: 'Wide' },
  { k: 'nb', l: 'No ball' },
  { k: 'bye', l: 'Bye' },
  { k: 'lb', l: 'Leg bye' },
  { k: 'pen', l: 'Penalty' },
];

function EditMatch() {
  const { id } = Route.useParams();
  const nav = useNavigate();
  const rec = useRecord(id);
  const view = useMatchView(rec);
  const store = useAppStore();
  const [sel, setSel] = useState<{ evIndex: number; item: BallItem } | null>(null);
  const [kind, setKind] = useState<BallKind>('run');
  const [runs, setRuns] = useState(0);
  const [clearW, setClearW] = useState(false);

  if (!rec || !view) return <Empty title="Match not found" />;

  // pair each ball event with its timeline item (same order within an innings)
  const rows = view.ms.innings.map((st) => {
    const idxs = rec.events.map((e, i) => (e.t === 'ball' && e.inn === st.inn ? i : -1)).filter((i) => i >= 0);
    return { st, balls: st.timeline.map((item, n) => ({ item, evIndex: idxs[n] ?? -1 })).filter((b) => b.evIndex >= 0) };
  });

  const apply = (events: Ev[]) => {
    try {
      replay(rec.cfg, events);
    } catch {
      toast.error('That edit breaks the innings');
      return;
    }
    store.setEvents(id, events, true);
    toast.success('Match updated');
    setSel(null);
  };

  const open = (evIndex: number, item: BallItem) => {
    const e = rec.events[evIndex] as BallEv;
    setSel({ evIndex, item });
    setKind(e.kind);
    setRuns(e.runs);
    setClearW(false);
  };
  const save = () => {
    if (!sel) return;
    const events = [...rec.events];
    const e = events[sel.evIndex] as BallEv;
    events[sel.evIndex] = { ...e, kind, runs, wicket: clearW ? undefined : e.wicket };
    apply(events);
  };
  const remove = () => {
    if (!sel) return;
    apply(rec.events.filter((_, i) => i !== sel.evIndex));
  };

  return (
    <>
      <PageBar title="Edit score" back="/matches" />
      <p className="rule-chip mb-4">Tap a ball to change its runs or type, or delete it. Totals, scorecard and stats update automatically.</p>
      {rec.cfg.status === 'completed' && (
        <Button variant="secondary" className="w-full mb-4" onClick={() => { store.patchCfg(id, { status: 'live', completedAt: undefined, noResult: undefined }); void nav({ to: '/live/$id', params: { id } }); }}>
          Reopen match for scoring
        </Button>
      )}
      {rows.map(({ st, balls }) => (
        <div key={st.inn} className="flat-card mb-4">
          <p className="font-bold text-sm mb-3">
            {st.isSuper ? 'Super over' : `Innings ${st.inn}`} · {st.runs}/{st.wickets}
          </p>
          {Array.from(new Set(balls.map((b) => b.item.over))).map((o) => (
            <div key={o} className="mb-3">
              <p className="text-[10px] text-muted-foreground mb-1">Over {o + 1}</p>
              <div className="flex flex-wrap gap-2">
                {balls
                  .filter((b) => b.item.over === o)
                  .map((b) => (
                    <button key={b.evIndex} onClick={() => open(b.evIndex, b.item)} aria-label={`Edit ball ${b.item.label}`}>
                      <BallChip b={b.item} />
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      ))}
      <Button asChild variant="secondary" className="w-full">
        <Link to="/match/$id" params={{ id }}>
          Back to scorecard
        </Link>
      </Button>

      <GullySheet open={!!sel} onClose={() => setSel(null)} title="Edit ball" description={sel ? `${sel.item.batter} vs ${sel.item.bowler}` : undefined}>
        <Label>Type</Label>
        <div className="chip-row">
          {KINDS.map((x) => (
            <Button key={x.k} variant="chip" data-active={kind === x.k} onClick={() => setKind(x.k)}>
              {x.l}
            </Button>
          ))}
        </div>
        <Label>Runs</Label>
        <div className="chip-row">
          {[0, 1, 2, 3, 4, 5, 6].map((r) => (
            <Button key={r} variant="chip" data-active={runs === r} onClick={() => setRuns(r)}>
              {r}
            </Button>
          ))}
        </div>
        {sel?.item.wicket && (
          <Button variant="chip" className="mt-4" data-active={clearW} onClick={() => setClearW(!clearW)}>
            {clearW ? 'Wicket will be removed' : 'Remove the wicket'}
          </Button>
        )}
        <div className="grid grid-cols-2 gap-3 mt-7">
          <Button variant="destructive" size="touch" onClick={remove}>
            Delete ball
          </Button>
          <Button variant="brand" size="touch" onClick={save}>
            Save
          </Button>
        </div>
      </GullySheet>
    </>
  );
}
