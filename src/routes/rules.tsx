import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { PageBar, Stepper, Toggle } from '@/components/gully/shared';
import { Label } from '@/components/gully/pickers';
import type { Rules } from '@/lib/engine/types';

export const Route = createFileRoute('/rules')({ component: RulesPage });

function RulesPage() {
  const st = useAppStore();
  const r = st.settings.defaultRules;
  const [name, setName] = useState('');
  const set = (patch: Partial<Rules>) => st.setSettings({ defaultRules: { ...r, ...patch } });

  return (
    <>
      <PageBar title="Gully rules" back="/more" />
      <p className="text-xs text-muted-foreground mb-2">These are the defaults for every new match. You can still change them per match.</p>
      <div className="rule-row flex justify-between gap-4">
        <div>
          <p>Last man stands</p>
          <small>The last batsman bats alone; the innings ends only when he is out.</small>
        </div>
        <Toggle label="Last man stands" checked={r.lastManStands} onChange={(v) => set({ lastManStands: v })} />
      </div>
      <div className="rule-row flex justify-between gap-4">
        <div>
          <p>One tip, one hand</p>
          <small>A one-handed catch after one bounce is out.</small>
        </div>
        <Toggle label="One tip one hand" checked={r.oneTipOneHand} onChange={(v) => set({ oneTipOneHand: v })} />
      </div>
      <div className="rule-row flex justify-between gap-4 items-center">
        <div>
          <p>Bowler limit</p>
          <small>{r.bowlerLimit === 0 ? 'No limit — everyone can bowl.' : `Max ${r.bowlerLimit} over(s) each.`}</small>
        </div>
        <Stepper value={r.bowlerLimit} onChange={(v) => set({ bowlerLimit: v })} min={0} max={10} />
      </div>

      <Label>Presets</Label>
      {st.presets.map((p) => (
        <div key={p.name} className="rule-row flex justify-between items-center gap-3">
          <div>
            <p>{p.name}</p>
            <small>
              {[p.lastManStands && 'Last man stands', p.oneTipOneHand && 'One tip one hand', p.bowlerLimit ? `${p.bowlerLimit} ov limit` : 'No bowler limit'].filter(Boolean).join(' · ')}
            </small>
          </div>
          <div className="flex gap-1">
            <Button variant="secondary" size="sm" onClick={() => st.setSettings({ defaultRules: { lastManStands: p.lastManStands, oneTipOneHand: p.oneTipOneHand, bowlerLimit: p.bowlerLimit } })}>
              Use
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} onClick={() => st.removePreset(p.name)}>
              <Trash2 />
            </Button>
          </div>
        </div>
      ))}
      <div className="flex gap-2 mt-4">
        <input className="field" placeholder="Save current rules as…" value={name} onChange={(e) => setName(e.target.value)} />
        <Button
          variant="brand"
          onClick={() => {
            if (!name.trim()) return void toast.error('Name the preset');
            st.addPreset({ name: name.trim(), ...r });
            setName('');
            toast.success('Preset saved');
          }}
        >
          Save
        </Button>
      </div>
    </>
  );
}
