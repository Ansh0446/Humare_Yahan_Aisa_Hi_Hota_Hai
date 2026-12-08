import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { GullySheet, Segment, Stepper, Toggle } from '@/components/gully/shared';
import { Label, PickList } from '@/components/gully/pickers';
import { wicketAllowed, type InningsState, type MatchState } from '@/lib/engine/innings';
import type { BallKind, MatchConfig, Wicket, WicketType } from '@/lib/engine/types';

const TYPES: WicketType[] = ['Bowled', 'Caught', 'Caught (1T1H)', 'Caught behind', 'LBW', 'Stumped', 'Run out', 'Hit wicket'];
const NEEDS_FIELDER: WicketType[] = ['Caught', 'Caught (1T1H)', 'Caught behind', 'Stumped', 'Run out'];

export type SheetKind = 'wicket' | 'wd' | 'nb' | 'bye' | 'lb' | 'pen';
const TITLES: Record<SheetKind, string> = { wicket: 'Wicket', wd: 'Wide', nb: 'No ball', bye: 'Byes', lb: 'Leg byes', pen: 'Penalty runs' };

/** One sheet for wickets and for every kind of extra (an extra may also carry a wicket). */
export function BallSheet({
  kind,
  cfg,
  ms,
  st,
  onClose,
  onSubmit,
}: {
  kind: SheetKind;
  cfg: MatchConfig;
  ms: MatchState;
  st: InningsState;
  onClose: () => void;
  onSubmit: (kind: BallKind, runs: number, wicket?: Wicket) => void;
}) {
  const ballKind: BallKind = kind === 'wicket' ? 'run' : kind;
  const [runs, setRuns] = useState(kind === 'bye' || kind === 'lb' ? 1 : kind === 'pen' ? 5 : 0);
  const [withWicket, setWithWicket] = useState(kind === 'wicket');
  const [type, setType] = useState<WicketType | null>(null);
  const [fielder, setFielder] = useState<string | null>(null);
  const [out, setOut] = useState<string | null>(null);

  const types = TYPES.filter((t) => (t !== 'Caught (1T1H)' || cfg.rules.oneTipOneHand) && wicketAllowed(ballKind, t, st.freeHit));
  const fielders = ms.squads[st.bowlingSide].filter((n) => n !== st.striker && n !== st.nonStriker);
  const pickType = (t: WicketType) => {
    setType(t);
    setFielder(null); // the keeper changes often in gully cricket, so it is asked every time
    setOut(null);
  };
  const outName = type === 'Run out' ? out : st.striker;
  const keeperWicket = type === 'Caught behind' || type === 'Stumped';
  const fielderNeeded = type === 'Caught' || type === 'Caught (1T1H)' || keeperWicket;
  const ready = !withWicket || (!!type && !!outName && (!fielderNeeded || !!fielder));
  const maxRuns = kind === 'wd' ? 4 : kind === 'nb' || kind === 'wicket' ? 6 : 4;
  const minRuns = kind === 'bye' || kind === 'lb' ? 1 : 0;

  const submit = () => {
    const wicket: Wicket | undefined = withWicket && type && outName ? { type, out: outName, fielder: NEEDS_FIELDER.includes(type) ? (fielder ?? undefined) : undefined } : undefined;
    onSubmit(ballKind, runs, wicket);
  };

  return (
    <GullySheet open onClose={onClose} title={TITLES[kind]} description={st.freeHit ? 'Free hit — only a run out counts.' : undefined}>
      {kind !== 'wicket' && (
        <>
          <Label>{kind === 'pen' ? 'Penalty runs' : kind === 'wd' ? 'Extra runs run besides the wide' : kind === 'nb' ? 'Runs off the bat' : 'Runs run'}</Label>
          {kind === 'pen' ? (
            <Stepper value={runs} onChange={setRuns} min={1} max={10} />
          ) : (
            <div className="chip-row">
              {Array.from({ length: maxRuns - minRuns + 1 }, (_, i) => i + minRuns).map((r) => (
                <Button key={r} variant="chip" data-active={runs === r} onClick={() => setRuns(r)}>
                  {r}
                </Button>
              ))}
            </div>
          )}
          {kind !== 'pen' && types.length > 0 && (
            <div className="rule-row flex justify-between items-center">
              <p>Wicket on this ball</p>
              <Toggle label="Wicket on this ball" checked={withWicket} onChange={setWithWicket} />
            </div>
          )}
        </>
      )}

      {withWicket && (
        <>
          <Label>How out</Label>
          <PickList options={types} value={type} onChange={(v) => pickType(v as WicketType)} />
          {type === 'Run out' && (
            <>
              <Label>Who is out</Label>
              <PickList options={[st.striker, st.nonStriker].filter((n): n is string => !!n)} value={out} onChange={setOut} />
              {kind === 'wicket' && (
                <>
                  <Label>Runs completed</Label>
                  <div className="chip-row">
                    {[0, 1, 2, 3].map((r) => (
                      <Button key={r} variant="chip" data-active={runs === r} onClick={() => setRuns(r)}>
                        {r}
                      </Button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {type && NEEDS_FIELDER.includes(type) && (
            <>
              <Label>{keeperWicket ? 'Who kept wicket?' : type === 'Run out' ? 'Fielder (optional)' : 'Caught by'}</Label>
              <PickList options={fielders} value={fielder} onChange={setFielder} />
            </>
          )}
        </>
      )}

      <Button variant={withWicket ? 'destructive' : 'brand'} size="touch" className="w-full mt-7" disabled={!ready} onClick={submit}>
        {withWicket ? 'Confirm wicket' : `Add ${TITLES[kind].toLowerCase()}`}
      </Button>
    </GullySheet>
  );
}

export function RetireSheet({ st, onClose, onSubmit }: { st: InningsState; onClose: () => void; onSubmit: (batter: string, kind: 'hurt' | 'out') => void }) {
  const [who, setWho] = useState<string | null>(null);
  const [kind, setKind] = useState<'hurt' | 'out'>('hurt');
  const canHurt = !st.lone;
  return (
    <GullySheet open onClose={onClose} title="Retire batsman">
      <Label>Who retires?</Label>
      <PickList options={[st.striker, st.nonStriker].filter((n): n is string => !!n)} value={who} onChange={setWho} />
      <Label>Type</Label>
      <Segment items={canHurt ? ['hurt', 'out'] : ['out']} value={canHurt ? kind : 'out'} onChange={(v) => setKind(v as 'hurt' | 'out')} />
      <p className="text-xs text-muted-foreground">{(canHurt ? kind : 'out') === 'hurt' ? 'Retired hurt can come back later.' : 'Retired out counts as a wicket.'}</p>
      <Button variant="brand" size="touch" className="w-full mt-6" disabled={!who} onClick={() => who && onSubmit(who, canHurt ? kind : 'out')}>
        Retire
      </Button>
    </GullySheet>
  );
}

export function OversSheet({
  st,
  test = false,
  total = 0,
  usedBefore = 0,
  onClose,
  onSubmit,
}: {
  st: InningsState;
  test?: boolean;
  total?: number;
  poolBalls?: number;
  usedBefore?: number;
  onClose: () => void;
  onSubmit: (o: number) => void;
}) {
  const [o, setO] = useState(test ? total : st.oversLimit);
  const min = test ? Math.max(1, Math.ceil((usedBefore + st.balls) / 6)) : Math.max(1, Math.ceil(st.balls / 6));
  return (
    <GullySheet open onClose={onClose} title={test ? 'Change total overs' : 'Change overs'} description={test ? 'Overs for the whole match, shared by all innings.' : 'Applies to this innings only.'}>
      <div className="flat-card flex items-center justify-between">
        <span className="text-sm font-bold">Overs</span>
        <Stepper value={o} onChange={setO} min={min} max={test ? 500 : 50} />
      </div>
      <Button variant="brand" size="touch" className="w-full mt-6" onClick={() => onSubmit(o)}>
        Save
      </Button>
    </GullySheet>
  );
}

export function SquadSheet({
  cfg,
  ms,
  onClose,
  onAdd,
  onRemove,
  inn,
}: {
  cfg: MatchConfig;
  ms: MatchState;
  inn: InningsState;
  onClose: () => void;
  onAdd: (side: 'A' | 'B', name: string) => void;
  onRemove: (side: 'A' | 'B', name: string) => void;
}) {
  const [name, setName] = useState('');
  const [side, setSide] = useState<'A' | 'B'>(inn.battingSide);
  const used = new Set<string>([...ms.innings.flatMap((i) => [...i.batters.map((b) => b.name), ...i.bowlers.map((b) => b.name)]), ...(inn.striker ? [inn.striker] : []), ...(inn.nonStriker ? [inn.nonStriker] : []), ...(inn.bowler ? [inn.bowler] : [])]);
  const all = new Set([...ms.squads.A, ...ms.squads.B].map((n) => n.toLowerCase()));
  const add = () => {
    const n = name.trim();
    if (!n || all.has(n.toLowerCase())) return;
    onAdd(side, n);
    setName('');
  };
  return (
    <GullySheet open onClose={onClose} title="Edit players" description="Add a late joiner or remove someone who has not played yet.">
      {(['A', 'B'] as const).map((s) => (
        <div key={s} className="mb-4">
          <Label>{s === 'A' ? cfg.teamA : cfg.teamB} ({ms.squads[s].length})</Label>
          <div className="chip-row">
            {ms.squads[s].map((n) => (
              <Button key={n} variant="chip" disabled={used.has(n) || n === cfg.bicchu || ms.squads[s].length <= 2} onClick={() => onRemove(s, n)} title={n === cfg.bicchu ? 'Bicchu plays for both sides' : used.has(n) ? 'Already played' : 'Remove'}>
                {n} ✕
              </Button>
            ))}
          </div>
        </div>
      ))}
      <Label>Add player</Label>
      <Segment items={[cfg.teamA, cfg.teamB]} value={side === 'A' ? cfg.teamA : cfg.teamB} onChange={(v) => setSide(v === cfg.teamA ? 'A' : 'B')} />
      <div className="flex gap-2">
        <input className="field" placeholder="Player name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Button variant="brand" onClick={add}>
          Add
        </Button>
      </div>
    </GullySheet>
  );
}

/** Change the game rules in the middle of a match. They apply to the whole match from now on. */
export function RulesSheet({ cfg, solo, onClose, onSave }: { cfg: MatchConfig; solo: boolean; onClose: () => void; onSave: (patch: Pick<MatchConfig, 'rules' | 'wideRuns' | 'noBallRuns'>) => void }) {
  const [rules, setRules] = useState(cfg.rules);
  const [wide, setWide] = useState(cfg.wideRuns);
  const [nb, setNb] = useState(cfg.noBallRuns);
  const penaltyChanged = wide !== cfg.wideRuns || nb !== cfg.noBallRuns;
  return (
    <GullySheet open onClose={onClose} title="Change game rules" description="Applies from now on. Balls already played keep their result.">
      {!solo && (
        <div className="rule-row flex justify-between gap-4">
          <div>
            <p>Last man stands</p>
            <small>The last batsman bats alone; the innings ends only when he is out.</small>
          </div>
          <Toggle label="Last man stands" checked={rules.lastManStands} onChange={(v) => setRules({ ...rules, lastManStands: v })} />
        </div>
      )}
      <div className="rule-row flex justify-between gap-4">
        <div>
          <p>One tip, one hand</p>
          <small>A one-handed catch after one bounce is out.</small>
        </div>
        <Toggle label="One tip one hand" checked={rules.oneTipOneHand} onChange={(v) => setRules({ ...rules, oneTipOneHand: v })} />
      </div>
      {!solo && (
        <div className="rule-row flex justify-between gap-4 items-center">
          <div>
            <p>Bowler limit</p>
            <small>{rules.bowlerLimit === 0 ? 'No limit — everyone can bowl.' : `Max ${rules.bowlerLimit} over${rules.bowlerLimit > 1 ? 's' : ''} each.`}</small>
          </div>
          <Stepper value={rules.bowlerLimit} onChange={(v) => setRules({ ...rules, bowlerLimit: v })} min={0} max={Math.max(1, cfg.overs)} />
        </div>
      )}
      <div className="rule-row flex justify-between gap-4 items-center">
        <div>
          <p>Wide penalty</p>
          <small>Runs added for a wide.</small>
        </div>
        <Stepper value={wide} onChange={setWide} min={0} max={5} />
      </div>
      <div className="rule-row flex justify-between gap-4 items-center">
        <div>
          <p>No-ball penalty</p>
          <small>Runs added for a no-ball.</small>
        </div>
        <Stepper value={nb} onChange={setNb} min={0} max={5} />
      </div>
      {penaltyChanged && <p className="text-xs text-amber mt-3 leading-relaxed">Wide and no-ball penalties are recalculated for the whole match, so earlier wides and no-balls change too.</p>}
      <Button variant="brand" size="touch" className="w-full mt-5" onClick={() => onSave({ rules, wideRuns: wide, noBallRuns: nb })}>
        Save rules
      </Button>
    </GullySheet>
  );
}
