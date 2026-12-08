import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { cleanName, playerNameError, searchPlayers } from '@/lib/players';
import { GullySheet } from './shared';
import { PlayerAvatar } from './avatar';

/** Red "name not available" line + add button. Used by the picker and the Players page. */
export function AddPlayerRow({ onAdded, placeholder = 'Add a new player' }: { onAdded: (name: string) => void; placeholder?: string }) {
  const st = useAppStore();
  const [name, setName] = useState('');
  const err = playerNameError(name, st.players);
  const add = () => {
    const n = cleanName(name);
    if (!n || err) return;
    st.addPlayer(n);
    setName('');
    onAdded(n);
  };
  return (
    <div>
      <div className="flex gap-2">
        <input className="field" style={{ minHeight: 44 }} placeholder={placeholder} value={name} aria-invalid={!!err} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Button variant="brand" aria-label="Add player" disabled={!cleanName(name) || !!err} onClick={add}>
          <Plus />
        </Button>
      </div>
      {err && <p role="alert" className="text-xs mt-2 text-destructive font-semibold leading-relaxed">{err}</p>}
    </div>
  );
}

/** Pick a saved player (search) or add a new one on the spot. */
export function PlayerPickerSheet({ open, onClose, onPick, exclude = [], title = 'Select player' }: { open: boolean; onClose: () => void; onPick: (name: string) => void; exclude?: string[]; title?: string }) {
  const st = useAppStore();
  const [q, setQ] = useState('');
  const gone = new Set(exclude.map((n) => n.toLowerCase()));
  const list = searchPlayers(st.players, q).filter((p) => !gone.has(p.toLowerCase()));
  const pick = (n: string) => {
    setQ('');
    onPick(n);
  };
  return (
    <GullySheet open={open} onClose={() => { setQ(''); onClose(); }} title={title} description="Search your saved players, or add a new one below.">
      <div className="relative mb-3">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input className="field" style={{ paddingLeft: 36 }} placeholder="Search players" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div style={{ maxHeight: '38dvh', overflowY: 'auto' }}>
        {list.length === 0 && <p className="text-xs text-muted-foreground py-3">{st.players.length ? 'No match. Add them as a new player below.' : 'No saved players yet. Add the first one below.'}</p>}
        {list.map((p) => (
          <button key={p} type="button" className="flex items-center gap-3 py-2 w-full text-left border-t border-border" onClick={() => pick(p)}>
            <PlayerAvatar name={p} size={32} />
            <span className="text-sm font-bold truncate">{p}</span>
          </button>
        ))}
      </div>
      <p className="eyebrow mt-4 mb-2">New player</p>
      <AddPlayerRow onAdded={pick} />
    </GullySheet>
  );
}
