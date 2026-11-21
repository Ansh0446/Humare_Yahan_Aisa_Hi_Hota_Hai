import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { useMatchView, useRecord } from '@/lib/hooks';
import { Empty, PageBar, Segment } from '@/components/gully/shared';
import { Label, PickList } from '@/components/gully/pickers';
import { other, sideName, type Side } from '@/lib/engine/types';

export const Route = createFileRoute('/super-over/$id')({ component: SuperOver });

function SuperOver() {
  const { id } = Route.useParams();
  const nav = useNavigate();
  const rec = useRecord(id);
  const view = useMatchView(rec);
  const store = useAppStore();
  const [first, setFirst] = useState<Side>('B');
  const [trio, setTrio] = useState<Record<Side, string[]>>({ A: [], B: [] });
  const [bowler, setBowler] = useState<Record<Side, string>>({ A: '', B: '' });
  const [striker, setStriker] = useState('');
  const [nonStriker, setNonStriker] = useState('');

  if (!rec || !view) return <Empty title="Match not found" />;
  const { cfg, events } = rec;
  const { ms } = view;
  const name = (s: Side) => sideName(cfg, s);
  const round = Math.floor(Math.max(0, (ms.current?.inn ?? 2) - 2) / 2);
  const squad = ms.squads;
  const toggle = (s: Side, n: string) =>
    setTrio((t) => ({ ...t, [s]: t[s].includes(n) ? t[s].filter((x) => x !== n) : t[s].length < 3 ? [...t[s], n] : t[s] }));
  const bat = first;
  const bowl = other(first);
  const size = (s: Side) => Math.min(3, squad[s].length);

  const start = () => {
    for (const s of ['A', 'B'] as const) {
      if (trio[s].length !== size(s)) return void toast.error(`Pick ${size(s)} batters for ${name(s)}`);
    }
    // bowler[X] bowls to the other side's batters
    if (!bowler[bowl] || !bowler[bat]) return void toast.error('Pick a bowler for each side');
    if (!striker || (trio[bat].length > 1 && !nonStriker)) return void toast.error('Pick the opening batters');
    const superOvers = [...cfg.superOvers.slice(0, round), { first, trio, bowler }];
    store.patchCfg(id, { superOvers });
    store.dispatch(id, { t: 'start', inn: 3 + 2 * round, striker, nonStriker: trio[bat].length > 1 ? nonStriker : null, bowler: bowler[bowl] });
    void nav({ to: '/live/$id', params: { id }, replace: true });
  };
  void events;

  return (
    <>
      <PageBar title="Super over" back="/" />
      <p className="rule-chip mb-4">One over each, three batters, two wickets ends the innings. {round > 0 ? `Round ${round + 1}.` : ''}</p>
      <Label>Who bats first?</Label>
      <Segment items={[name('A'), name('B')]} value={name(first)} onChange={(v) => { setFirst(v === name('A') ? 'A' : 'B'); setStriker(''); setNonStriker(''); }} />
      {(['A', 'B'] as const).map((s) => (
        <div key={s} className="flat-card mt-4">
          <p className="font-extrabold text-sm">{name(s)}</p>
          <Label>Batters ({trio[s].length}/{size(s)})</Label>
          <div className="chip-row">
            {squad[s].map((n) => (
              <Button key={n} variant="chip" data-active={trio[s].includes(n)} onClick={() => toggle(s, n)}>
                {n}
              </Button>
            ))}
          </div>
          <Label>Bowler (bowls to {name(other(s))})</Label>
          <PickList options={squad[s]} value={bowler[s]} onChange={(v) => setBowler({ ...bowler, [s]: v })} />
        </div>
      ))}
      <Label>Opening batters ({name(bat)})</Label>
      <PickList options={trio[bat]} value={striker} onChange={(v) => { setStriker(v); if (nonStriker === v) setNonStriker(''); }} empty="Pick the batters first" />
      {trio[bat].length > 1 && <PickList options={trio[bat]} value={nonStriker} onChange={setNonStriker} disabled={(n) => (n === striker ? 'striker' : null)} />}
      <Button variant="brand" size="touch" className="w-full mt-7" onClick={start}>
        Start super over
      </Button>
    </>
  );
}
