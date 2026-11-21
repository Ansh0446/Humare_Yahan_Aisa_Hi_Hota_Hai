import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { PageBar, Segment, Stepper, Toggle } from '@/components/gully/shared';
import { Label, PickList } from '@/components/gully/pickers';
import { planInnings } from '@/lib/engine/innings';
import { other, type MatchConfig, type Rules, type Side } from '@/lib/engine/types';
import { resolveFixtures } from '@/lib/engine/tournament';

const search = z.object({ t: z.string().optional(), f: z.string().optional() });
export const Route = createFileRoute('/new-match')({ validateSearch: search, component: NewMatch });

const STEPS = ['Teams', 'Players', 'Overs', 'Rules', 'Toss', 'Openers'];
const OVERS = [2, 3, 5, 6, 8, 10, 12, 15, 20];

const makeId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function NewMatch() {
  const nav = useNavigate();
  const { t: tId, f: fId } = Route.useSearch();
  const st = useAppStore();
  const tournament = st.tournaments.find((t) => t.id === tId);
  const fixture = useMemo(() => (tournament ? resolveFixtures(tournament, st.matches).find((f) => f.id === fId) : undefined), [tournament, fId, st.matches]);

  const [step, setStep] = useState(0);
  const [teamA, setTeamA] = useState(fixture?.teamA ?? '');
  const [teamB, setTeamB] = useState(fixture?.teamB ?? '');
  const [venue, setVenue] = useState('');
  const [size, setSize] = useState(() => {
    const a = st.teams.find((t) => t.name === fixture?.teamA)?.players.length ?? 0;
    return Math.min(15, Math.max(a, 6));
  });
  const [names, setNames] = useState<Record<Side, string[]>>(() => ({
    A: st.teams.find((t) => t.name === fixture?.teamA)?.players ?? [],
    B: st.teams.find((t) => t.name === fixture?.teamB)?.players ?? [],
  }));
  const [captains, setCaptains] = useState<Partial<Record<Side, string>>>({});
  const [keepers, setKeepers] = useState<Partial<Record<Side, string>>>({});
  const [overs, setOvers] = useState(tournament?.overs ?? 5);
  const [rules, setRules] = useState<Rules>(st.settings.defaultRules);
  const [wideRuns, setWideRuns] = useState(st.settings.wideRuns);
  const [nbRuns, setNbRuns] = useState(st.settings.noBallRuns);
  const [caller, setCaller] = useState<Side>('A');
  const [call, setCall] = useState<'Heads' | 'Tails'>('Heads');
  const [flip, setFlip] = useState<{ spinning: boolean; face: string }>({ spinning: false, face: 'H' });
  const [tossWinner, setTossWinner] = useState<Side>('A');
  const [choice, setChoice] = useState<'bat' | 'bowl'>('bat');
  const [striker, setStriker] = useState('');
  const [nonStriker, setNonStriker] = useState('');
  const [bowler, setBowler] = useState('');

  const squad = (s: Side) => Array.from({ length: size }, (_, i) => (names[s][i] ?? '').trim());
  const teamName = (s: Side) => (s === 'A' ? teamA : teamB).trim();
  const battingFirst: Side = choice === 'bat' ? tossWinner : other(tossWinner);

  const errors = (): string | null => {
    if (step === 0) {
      if (!teamName('A') || !teamName('B')) return 'Enter both team names';
      if (teamName('A').toLowerCase() === teamName('B').toLowerCase()) return 'Team names must differ';
    }
    if (step === 1) {
      const all = [...squad('A'), ...squad('B')];
      if (all.some((n) => !n)) return 'Give every player a name';
      const low = all.map((n) => n.toLowerCase());
      if (new Set(low).size !== low.length) return 'Player names must be unique across both teams';
    }
    if (step === 5) {
      if (!striker || !bowler) return 'Pick an opener and a bowler';
      if (!nonStriker && size > 1) return 'Pick the non-striker';
    }
    return null;
  };

  const next = () => {
    const e = errors();
    if (e) return void toast.error(e);
    if (step === 3 && rules.bowlerLimit > overs) setRules({ ...rules, bowlerLimit: 0 });
    setStep(step + 1);
  };

  const buildCfg = (): MatchConfig => ({
    id: makeId(),
    createdAt: Date.now(),
    teamA: teamName('A'),
    teamB: teamName('B'),
    squads: { A: squad('A'), B: squad('B') },
    captains,
    keepers,
    overs,
    rules,
    wideRuns,
    noBallRuns: nbRuns,
    tossWinner,
    tossChoice: choice,
    battingFirst,
    potmMode: st.settings.potmMode,
    tournamentId: tournament?.id,
    fixtureId: fixture?.id,
    venue: venue.trim() || undefined,
    status: 'live',
    superOvers: [],
  });

  const start = () => {
    const e = errors();
    if (e) return void toast.error(e);
    const cfg = buildCfg();
    st.createMatch({ cfg, events: [{ t: 'start', inn: 1, striker, nonStriker: nonStriker || null, bowler }] });
    st.addTeam(cfg.teamA, cfg.squads.A);
    st.addTeam(cfg.teamB, cfg.squads.B);
    cfg.squads.A.concat(cfg.squads.B).forEach((p) => st.addPlayer(p));
    void nav({ to: '/live/$id', params: { id: cfg.id } });
  };

  const doFlip = () => {
    setFlip({ spinning: true, face: '?' });
    setTimeout(() => {
      const heads = Math.random() < 0.5;
      const face = heads ? 'Heads' : 'Tails';
      const won = (call === face ? caller : other(caller)) as Side;
      setFlip({ spinning: false, face });
      setTossWinner(won);
    }, 750);
  };

  const plan = step === 5 ? planInnings(buildCfg(), { A: squad('A'), B: squad('B') }, 1) : null;

  return (
    <>
      <PageBar title="New match" back="/" />
      <div className="step-dots" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <span key={s} className={i <= step ? 'active' : ''} />
        ))}
      </div>
      <h2 className="text-xl font-extrabold mb-4">{STEPS[step]}</h2>

      {step === 0 && (
        <>
          {tournament && fixture && <p className="rule-chip mb-4">{tournament.name} · {fixture.label}</p>}
          {(['A', 'B'] as const).map((s) => (
            <div key={s} className="mb-5">
              <Label>Team {s}</Label>
              <input className="field" placeholder={`Team ${s} name`} value={s === 'A' ? teamA : teamB} onChange={(e) => (s === 'A' ? setTeamA : setTeamB)(e.target.value)} disabled={!!fixture} />
              {!fixture && st.teams.length > 0 && (
                <div className="chip-row mt-2">
                  {st.teams
                    .filter((t) => t.name !== (s === 'A' ? teamB : teamA))
                    .map((t) => (
                      <Button
                        key={t.name}
                        variant="chip"
                        data-active={(s === 'A' ? teamA : teamB) === t.name}
                        onClick={() => {
                          (s === 'A' ? setTeamA : setTeamB)(t.name);
                          setNames((n) => ({ ...n, [s]: t.players }));
                          if (t.players.length > size) setSize(Math.min(15, t.players.length));
                        }}
                      >
                        {t.name}
                      </Button>
                    ))}
                </div>
              )}
            </div>
          ))}
          <Label>Venue (optional)</Label>
          <input className="field" placeholder="Ground / street" value={venue} onChange={(e) => setVenue(e.target.value)} />
        </>
      )}

      {step === 1 && (
        <>
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-bold">Players per side</span>
            <Stepper value={size} onChange={setSize} min={2} max={15} />
          </div>
          <datalist id="pool">
            {st.players.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          {(['A', 'B'] as const).map((s) => (
            <div key={s} className="flat-card mt-4">
              <p className="font-extrabold text-sm mb-3">{teamName(s)}</p>
              {Array.from({ length: size }, (_, i) => (
                <input
                  key={i}
                  list="pool"
                  className="field mb-2"
                  placeholder={`Player ${i + 1}`}
                  aria-label={`${teamName(s)} player ${i + 1}`}
                  value={names[s][i] ?? ''}
                  onChange={(e) =>
                    setNames((n) => {
                      const copy = [...n[s]];
                      while (copy.length <= i) copy.push('');
                      copy[i] = e.target.value;
                      return { ...n, [s]: copy };
                    })
                  }
                />
              ))}
              <Label>Captain</Label>
              <PickList options={squad(s).filter(Boolean)} value={captains[s]} onChange={(v) => setCaptains({ ...captains, [s]: v })} />
              <Label>Wicketkeeper</Label>
              <PickList options={squad(s).filter(Boolean)} value={keepers[s]} onChange={(v) => setKeepers({ ...keepers, [s]: v })} />
            </div>
          ))}
        </>
      )}

      {step === 2 && (
        <>
          <div className="chip-row">
            {OVERS.map((o) => (
              <Button key={o} variant="chip" data-active={overs === o} onClick={() => setOvers(o)}>
                {o}
              </Button>
            ))}
          </div>
          <div className="flat-card mt-6 flex items-center justify-between">
            <span className="text-sm font-bold">Custom overs</span>
            <Stepper value={overs} onChange={setOvers} min={1} max={50} />
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="chip-row mb-2">
            {st.presets.map((p) => (
              <Button key={p.name} variant="chip" onClick={() => setRules({ lastManStands: p.lastManStands, oneTipOneHand: p.oneTipOneHand, bowlerLimit: Math.min(p.bowlerLimit, overs) })}>
                {p.name}
              </Button>
            ))}
          </div>
          <div className="rule-row flex justify-between gap-4">
            <div>
              <p>Last man stands</p>
              <small>The last batsman bats alone; the innings ends only when he is out.</small>
            </div>
            <Toggle label="Last man stands" checked={rules.lastManStands} onChange={(v) => setRules({ ...rules, lastManStands: v })} />
          </div>
          <div className="rule-row flex justify-between gap-4">
            <div>
              <p>One tip, one hand</p>
              <small>A one-handed catch after one bounce is out. Adds the "Caught (1T1H)" option.</small>
            </div>
            <Toggle label="One tip one hand" checked={rules.oneTipOneHand} onChange={(v) => setRules({ ...rules, oneTipOneHand: v })} />
          </div>
          <div className="rule-row flex justify-between gap-4 items-center">
            <div>
              <p>Bowler limit</p>
              <small>{rules.bowlerLimit === 0 ? 'No limit — everyone can bowl.' : `Max ${rules.bowlerLimit} over${rules.bowlerLimit > 1 ? 's' : ''} each.`}</small>
            </div>
            <Stepper value={rules.bowlerLimit} onChange={(v) => setRules({ ...rules, bowlerLimit: v })} min={0} max={overs} />
          </div>
          <div className="rule-row flex justify-between gap-4 items-center">
            <div>
              <p>Wide penalty</p>
              <small>Runs added for a wide.</small>
            </div>
            <Stepper value={wideRuns} onChange={setWideRuns} min={0} max={5} />
          </div>
          <div className="rule-row flex justify-between gap-4 items-center">
            <div>
              <p>No-ball penalty</p>
              <small>Runs added for a no-ball (next ball is a free hit).</small>
            </div>
            <Stepper value={nbRuns} onChange={setNbRuns} min={0} max={5} />
          </div>
        </>
      )}

      {step === 4 && (
        <>
          <button className={`coin ${flip.spinning ? 'flipping' : ''}`} onClick={doFlip} disabled={flip.spinning} aria-label="Flip the coin">
            {flip.spinning ? '' : flip.face === 'Heads' ? 'H' : flip.face === 'Tails' ? 'T' : '₹'}
          </button>
          <Label>Who calls?</Label>
          <div className="chip-row">
            {(['A', 'B'] as const).map((s) => (
              <Button key={s} variant="chip" data-active={caller === s} onClick={() => setCaller(s)}>
                {teamName(s)}
              </Button>
            ))}
          </div>
          <Segment items={['Heads', 'Tails']} value={call} onChange={(v) => setCall(v as 'Heads' | 'Tails')} />
          <Button variant="brand" size="touch" className="w-full" onClick={doFlip} disabled={flip.spinning}>
            {flip.spinning ? 'Flipping…' : 'Flip coin'}
          </Button>
          <Label>Toss won by</Label>
          <div className="chip-row">
            {(['A', 'B'] as const).map((s) => (
              <Button key={s} variant="chip" data-active={tossWinner === s} onClick={() => setTossWinner(s)}>
                {teamName(s)}
              </Button>
            ))}
          </div>
          <Label>Elected to</Label>
          <Segment items={['bat', 'bowl']} value={choice} onChange={(v) => setChoice(v as 'bat' | 'bowl')} />
          <p className="text-xs text-muted-foreground">{teamName(battingFirst)} bat first.</p>
        </>
      )}

      {step === 5 && plan && (
        <>
          <Label>Striker ({teamName(plan.battingSide)})</Label>
          <PickList options={plan.batPool} value={striker} onChange={(v) => { setStriker(v); if (nonStriker === v) setNonStriker(''); }} />
          {size > 1 && (
            <>
              <Label>Non-striker</Label>
              <PickList options={plan.batPool} value={nonStriker} onChange={setNonStriker} disabled={(n) => (n === striker ? 'striker' : null)} />
            </>
          )}
          <Label>Opening bowler ({teamName(plan.bowlingSide)})</Label>
          <PickList options={plan.bowlPool} value={bowler} onChange={setBowler} />
        </>
      )}

      <div className="grid grid-cols-[1fr_2fr] gap-3 mt-8">
        <Button variant="secondary" size="touch" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {step < STEPS.length - 1 ? (
          <Button variant="brand" size="touch" onClick={next}>
            Next
          </Button>
        ) : (
          <Button variant="brand" size="touch" onClick={start}>
            Start match
          </Button>
        )}
      </div>
    </>
  );
}
