import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { searchPlayers } from '@/lib/players';
import { ConfirmSheet, Empty, PageBar } from '@/components/gully/shared';
import { PhotoButton } from '@/components/gully/avatar';
import { AddPlayerRow } from '@/components/gully/player-picker';

export const Route = createFileRoute('/players')({ component: Players });

function Players() {
  const st = useAppStore();
  const [q, setQ] = useState('');
  const [del, setDel] = useState<string | null>(null);
  const list = searchPlayers(st.players, q);
  return (
    <>
      <PageBar title="Players" back="/more" />
      <p className="text-xs text-muted-foreground mb-3 leading-relaxed">Everyone who has played or been added. New names are saved here automatically and can be picked in a new match. Tap a player to see their record.</p>
      <AddPlayerRow onAdded={() => setQ('')} />
      <p className="eyebrow mt-6 mb-2">All players ({st.players.length})</p>
      {st.players.length > 6 && (
        <div className="relative mb-3">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input className="field" style={{ paddingLeft: 36 }} placeholder="Search players" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}
      {st.players.length === 0 ? (
        <Empty title="No players yet" text="Add a player above, or just start a match." action={<span />} />
      ) : (
        <div className="flat-card">
          {list.length === 0 && <p className="text-xs text-muted-foreground">No player found.</p>}
          {list.map((p, i) => (
            <div key={p} className={`flex items-center gap-3 py-2 ${i ? 'border-t border-border' : ''}`}>
              <PhotoButton name={p} size={38} />
              <Link to="/stats/player/$name" params={{ name: p }} className="flex-1 flex items-center gap-1 text-sm font-bold min-w-0">
                <span className="truncate">{p}</span>
                <ChevronRight size={14} className="text-muted-foreground shrink-0" />
              </Link>
              <Button variant="ghost" size="icon" aria-label={`Remove ${p}`} onClick={() => setDel(p)}>
                <X />
              </Button>
            </div>
          ))}
        </div>
      )}
      <ConfirmSheet open={!!del} onClose={() => setDel(null)} title="Remove player?" text="Only the saved name is removed. Past matches keep their scorecards and records." confirmLabel="Remove" onConfirm={() => { if (del) st.removePlayer(del); setDel(null); }} />
    </>
  );
}
