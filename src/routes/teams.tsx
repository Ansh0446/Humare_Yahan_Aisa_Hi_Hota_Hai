import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { ConfirmSheet, Empty, PageBar, TeamAvatar } from '@/components/gully/shared';
import { LogoButton } from '@/components/gully/logo-picker';
import { PlayerAvatar } from '@/components/gully/avatar';

export const Route = createFileRoute('/teams')({ component: Teams });

function Teams() {
  const st = useAppStore();
  const [name, setName] = useState('');
  const [adding, setAdding] = useState<Record<string, string>>({});
  const [del, setDel] = useState<string | null>(null);

  return (
    <>
      <PageBar title="Teams" back="/more" />
      <div className="flex gap-2 mb-5">
        <input className="field" placeholder="New team name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) { st.addTeam(name); setName(''); } }} />
        <Button variant="brand" aria-label="Add team" onClick={() => { st.addTeam(name); setName(''); }}>
          <Plus />
        </Button>
      </div>
      {st.teams.length === 0 && <Empty title="No saved teams" text="Teams you play with are saved automatically." action={<span />} />}
      {st.teams.map((t) => (
        <div key={t.name} className="flat-card mb-3">
          <div className="flex items-center justify-between mb-3">
            <span className="flex items-center gap-2 font-extrabold text-sm">
              <LogoButton name={t.name} value={t.logo} onChange={(v) => st.setTeamLogo(t.name, v)} size={40} /> {t.name}
            </span>
            <Button variant="ghost" size="icon" aria-label={`Delete ${t.name}`} onClick={() => setDel(t.name)}>
              <Trash2 />
            </Button>
          </div>
          <div className="chip-row">
            {t.players.map((p) => (
              <Button key={p} variant="chip" onClick={() => st.setTeamPlayers(t.name, t.players.filter((x) => x !== p))} aria-label={`Remove ${p}`}>
                <PlayerAvatar name={p} size={18} bare />
                {p} <X size={11} />
              </Button>
            ))}
          </div>
          <div className="flex gap-2 mt-3">
            <input
              className="field"
              style={{ minHeight: 40 }}
              list="pool-all"
              placeholder="Add player"
              value={adding[t.name] ?? ''}
              onChange={(e) => setAdding({ ...adding, [t.name]: e.target.value })}
              onKeyDown={(e) => {
                const v = (adding[t.name] ?? '').trim();
                if (e.key === 'Enter' && v && !t.players.includes(v)) {
                  st.setTeamPlayers(t.name, [...t.players, v]);
                  setAdding({ ...adding, [t.name]: '' });
                }
              }}
            />
          </div>
        </div>
      ))}
      <datalist id="pool-all">
        {st.players.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      <ConfirmSheet open={!!del} onClose={() => setDel(null)} title="Delete team?" text="Only the saved team is removed. Past matches keep their scorecards." confirmLabel="Delete" onConfirm={() => { if (del) st.removeTeam(del); setDel(null); }} />
    </>
  );
}
