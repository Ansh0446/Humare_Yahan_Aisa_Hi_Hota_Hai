import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { matchView } from '@/lib/hooks';
import { ConfirmSheet, Empty, MatchCard, SearchField } from '@/components/gully/shared';

export const Route = createFileRoute('/matches/')({ component: Matches });

const FILTERS = ['All', 'Live', 'Completed', 'Tournament'];

function Matches() {
  const matches = useAppStore((s) => s.matches);
  const del = useAppStore((s) => s.deleteMatch);
  const [q, setQ] = useState('');
  const [f, setF] = useState('All');
  const [target, setTarget] = useState<string | null>(null);

  const views = useMemo(() => matches.map(matchView), [matches]);
  const list = views.filter((v) => {
    const c = v.rec.cfg;
    if (q && !`${c.teamA} ${c.teamB} ${c.venue ?? ''}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (f === 'Live') return v.live;
    if (f === 'Completed') return !v.live;
    if (f === 'Tournament') return !!c.tournamentId;
    return true;
  });

  return (
    <>
      <div className="page-heading">
        <h1>Matches</h1>
      </div>
      <SearchField value={q} onChange={setQ} placeholder="Search team or venue" />
      <div className="chip-row mb-4">
        {FILTERS.map((x) => (
          <Button key={x} variant="chip" data-active={f === x} onClick={() => setF(x)}>
            {x}
          </Button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty title={matches.length ? 'No matches found' : 'No matches yet'} text="Start a match and it will show up here." />
      ) : (
        <div className="space-y-3">
          {list.map((v) => (
            <div key={v.rec.cfg.id} className="relative">
              <MatchCard view={v} />
              <Button variant="ghost" size="icon" className="absolute right-2 bottom-2 text-muted-foreground" aria-label="Delete match" onClick={() => setTarget(v.rec.cfg.id)}>
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>
      )}
      <ConfirmSheet
        open={!!target}
        onClose={() => setTarget(null)}
        title="Delete this match?"
        text="Its scorecard and stats contributions are removed. This cannot be undone (export a backup first if unsure)."
        confirmLabel="Delete"
        onConfirm={() => {
          if (target) del(target);
          setTarget(null);
        }}
      />
    </>
  );
}
