import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { PageBar, Segment, Stepper, Toggle } from '@/components/gully/shared';
import { PhotoButton } from '@/components/gully/avatar';
import { PlayerPickerSheet } from '@/components/gully/player-picker';
import { LogoButton } from '@/components/gully/logo-picker';
import { Label, PickList } from '@/components/gully/pickers';
import { planInnings } from '@/lib/engine/innings';
import { other, type MatchConfig, type Rules, type Side } from '@/lib/engine/types';
import { resolveFixtures } from '@/lib/engine/tournament';
import { coordsLabel, getPosition, mapLink, placeName, type Geo } from '@/lib/location';
import { ChevronDown, LocateFixed, MapPin, Map as MapIcon, X } from 'lucide-react';
import { MapPicker } from '@/components/gully/map-picker';

const search = z.object({ t: z.string().optional(), f: z.string().optional() });
export const Route = createFileRoute('/new-match')({ validateSearch: search, component: NewMatch });

const STEPS = ['Teams', 'Players', 'Overs', 'Rules', 'Toss', 'Openers'];
const SOLO_STEPS = ['Setup', 'Players', 'Overs', 'Rules', 'Bowler'];
const OVERS = [2, 3, 5, 6, 8, 10, 12, 15, 20];
const TEST_OVERS = [30, 40, 50, 60, 80, 100];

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
  const [geo, setGeo] = useState<Geo | null>(null);
  const [locating, setLocating] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const venueRef = useRef('');
  const autoVenue = useRef(''); // last venue text we filled in ourselves
  venueRef.current = venue;
  const [size, setSize] = useState(() => {
    const a = st.teams.find((t) => t.name === fixture?.teamA)?.players.length ?? 0;
    return Math.min(15, Math.max(a, 6));
  });
  const [names, setNames] = useState<Record<Side, string[]>>(() => ({
    A: st.teams.find((t) => t.name === fixture?.teamA)?.players ?? [],
    B: st.teams.find((t) => t.name === fixture?.teamB)?.players ?? [],
  }));
  const [bicchu, setBicchu] = useState('');
  const [logos, setLogos] = useState<Record<Side, string | undefined>>({ A: undefined, B: undefined });
  /** Slot-roll shuffle: slots before `settled` show their final name, the rest flicker through names. */
  const [roll, setRoll] = useState<{ settled: number; tmp: string[]; final: string[] } | null>(null);
  const [picking, setPicking] = useState<{ side: Side | 'bicchu'; i: number } | null>(null);
  const [slotPhotos, setSlotPhotos] = useState<Record<Side, (string | null | undefined)[]>>({ A: [], B: [] });
  const [captains, setCaptains] = useState<Partial<Record<Side, string>>>({});
  const [format, setFormat] = useState<'limited' | 'test' | 'solo'>('limited');
  const test = format === 'test' && !tournament;
  const solo = format === 'solo' && !tournament;
  const steps = solo ? SOLO_STEPS : STEPS;
  const kind = (solo ? ['teams', 'players', 'overs', 'rules', 'openers'] : ['teams', 'players', 'overs', 'rules', 'toss', 'openers'])[step]!;
  const [overs, setOvers] = useState(tournament?.overs ?? 5);
  const pickFormat = (f: 'limited' | 'test' | 'solo') => {
    if (f === format) return;
    setFormat(f);
    setOvers(f === 'test' ? 50 : f === 'solo' ? 2 : 5);
    setRules(f === 'test' || f === 'solo' ? { ...st.settings.defaultRules, bowlerLimit: 0, lastManStands: false } : st.settings.defaultRules);
    if (f === 'solo') setBicchu('');
    if (f === 'solo' && size > 8) setSize(8);
  };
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

  const own = (s: Side) => Array.from({ length: size }, (_, i) => ((solo ? names.A : names[s])[i] ?? '').trim());
  /** The bicchu (common player) is listed in both squads so he bats and fields for whoever needs him. */
  const squad = (s: Side) => (bicchu && !solo ? [...own(s), bicchu] : own(s));
  const teamName = (s: Side) => (s === 'A' ? teamA : teamB).trim();
  const battingFirst: Side = choice === 'bat' ? tossWinner : other(tossWinner);

  const errors = (): string | null => {
    if (kind === 'teams' && !solo) {
      if (!teamName('A') || !teamName('B')) return 'Enter both team names';
      if (teamName('A').toLowerCase() === teamName('B').toLowerCase()) return 'Team names must differ';
    }
    if (kind === 'players') {
      const all = solo ? own('A') : [...own('A'), ...own('B'), ...(bicchu ? [bicchu] : [])];
      if (all.some((n) => !n)) return 'Pick a player for every slot';
      const low = all.map((n) => n.toLowerCase());
      if (new Set(low).size !== low.length) return 'Player names must be unique across both teams';
    }
    if (kind === 'openers') {
      if (solo) return bowler ? null : 'Pick the bowler';
      if (!striker || !bowler) return 'Pick an opener and a bowler';
      if (!nonStriker && squad(battingFirst).length > 1) return 'Pick the non-striker';
    }
    return null;
  };

  const next = () => {
    const e = errors();
    if (e) return void toast.error(e);
    if (kind === 'rules' && rules.bowlerLimit > overs) setRules({ ...rules, bowlerLimit: 0 });
    setStep(step + 1);
  };

  const buildCfg = (): MatchConfig => ({
    id: makeId(),
    createdAt: Date.now(),
    teamA: solo ? 'Solo' : teamName('A'),
    teamB: solo ? `${size} players` : teamName('B'),
    squads: { A: squad('A'), B: squad('B') },
    bicchu: bicchu || undefined,
    captains,
    keepers: {},
    overs,
    format: test ? 'test' : solo ? 'solo' : undefined,
    rules,
    wideRuns,
    noBallRuns: nbRuns,
    tossWinner: solo ? 'A' : tossWinner,
    tossChoice: solo ? 'bat' : choice,
    battingFirst: solo ? 'A' : battingFirst,
    potmMode: st.settings.potmMode,
    tournamentId: tournament?.id,
    fixtureId: fixture?.id,
    venue: venue.trim() || (geo ? coordsLabel(geo) : undefined),
    venueGeo: geo ?? undefined,
    status: 'live',
    superOvers: [],
  });

  const start = () => {
    const e = errors();
    if (e) return void toast.error(e);
    const cfg = buildCfg();
    // photos picked in this form are saved under each player's final name
    (['A', 'B'] as const).forEach((s) =>
      cfg.squads[s].forEach((p, i) => {
        const ph = slotPhotos[s][i];
        if (ph) st.setPhoto(p, ph);
      }),
    );
    st.createMatch({ cfg, events: [{ t: 'start', inn: 1, striker: solo ? own('A')[0]! : striker, nonStriker: solo ? null : nonStriker || null, bowler }] });
    if (!solo) {
      st.addTeam(cfg.teamA, own('A'), logos.A);
      st.addTeam(cfg.teamB, own('B'), logos.B);
    }
    cfg.squads.A.concat(cfg.squads.B).forEach((p) => st.addPlayer(p));
    void nav({ to: '/live/$id', params: { id: cfg.id } });
  };

  /** Pins a position and fills the venue text (coordinates first, then the place name when internet allows). Never overwrites text the user typed. */
  const applyGeo = async (g: Geo): Promise<boolean> => {
    setGeo(g);
    const coords = coordsLabel(g);
    if (!venueRef.current.trim() || venueRef.current === autoVenue.current) {
      setVenue(coords);
      autoVenue.current = coords;
      venueRef.current = coords;
    }
    const name = await placeName(g);
    if (name && venueRef.current === coords && autoVenue.current === coords) {
      setVenue(name);
      autoVenue.current = name;
    }
    return !!name;
  };

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const named = await applyGeo(await getPosition());
      toast.success(named ? 'Location added' : 'Location saved (place name needs internet)');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not get your location');
    }
    setLocating(false);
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

  const plan = kind === 'openers' ? planInnings(buildCfg(), { A: squad('A'), B: squad('B') }, 1) : null;

  return (
    <>
      <PageBar title="New match" back="/" />
      <div className="step-dots" aria-label={`Step ${step + 1} of ${steps.length}`}>
        {steps.map((s, i) => (
          <span key={s} className={i <= step ? 'active' : ''} />
        ))}
      </div>
      <h2 className="text-xl font-extrabold mb-4">{steps[step]}</h2>

      {kind === 'teams' && (
        <>
          {tournament && fixture && <p className="rule-chip mb-4">{tournament.name} · {fixture.label}</p>}
          {!tournament && (
            <div className="mb-5">
              <Label>Format</Label>
              <Segment items={['T20 / limited overs', 'Test', 'Solo']} value={test ? 'Test' : solo ? 'Solo' : 'T20 / limited overs'} onChange={(v) => pickFormat(v === 'Test' ? 'test' : v === 'Solo' ? 'solo' : 'limited')} />
              {solo && <p className="text-xs text-muted-foreground mt-2 leading-relaxed">No teams. Players bat one by one in the order you set, each alone. A turn ends when the overs are done or the batter is out. Everyone else bowls and fields. Most runs wins (same runs: fewer balls).</p>}
              {test && <p className="text-xs text-muted-foreground mt-2 leading-relaxed">Up to 4 innings. Total overs are shared by the whole match. Batting sides can declare. Chase it down to win, otherwise the higher total wins if all out, and it is a draw if overs run out.</p>}
            </div>
          )}
          {(solo ? [] : (['A', 'B'] as const)).map((s) => (
            <div key={s} className="mb-5">
              <Label>Team {s}</Label>
              <div className="flex gap-2 items-center">
                <LogoButton name={s === 'A' ? teamA : teamB} value={logos[s] ?? st.teams.find((t) => t.name === (s === 'A' ? teamA : teamB))?.logo} onChange={(v) => setLogos((l) => ({ ...l, [s]: v ?? undefined }))} />
                <input className="field" placeholder={`Team ${s} name`} value={s === 'A' ? teamA : teamB} onChange={(e) => (s === 'A' ? setTeamA : setTeamB)(e.target.value)} disabled={!!fixture} />
              </div>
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
                          setLogos((l) => ({ ...l, [s]: undefined }));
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
          <Button variant="secondary" className="w-full mt-2" onClick={useMyLocation} disabled={locating}>
            <LocateFixed /> {locating ? 'Getting location…' : 'Use my current location'}
          </Button>
          <Button variant="secondary" className="w-full mt-2" onClick={() => setMapOpen(true)}>
            <MapIcon /> {geo ? 'Adjust pin on map' : 'Pick on map'}
          </Button>
          <MapPicker
            open={mapOpen}
            onClose={() => setMapOpen(false)}
            initial={geo}
            onDone={(g) => {
              setMapOpen(false);
              void applyGeo(g);
            }}
          />
          {geo && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
              <MapPin size={13} className="text-emerald shrink-0" />
              <a href={mapLink(geo)} target="_blank" rel="noreferrer" className="text-primary underline">
                Pinned at {coordsLabel(geo)}
              </a>
              <button type="button" aria-label="Remove pinned location" className="ml-auto" onClick={() => setGeo(null)}>
                <X size={14} />
              </button>
            </p>
          )}
        </>
      )}

      {kind === 'players' && (
        <>
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-bold">{solo ? 'Players' : 'Players per side'}</span>
            <Stepper value={size} onChange={setSize} min={solo ? 2 : bicchu ? 1 : 2} max={solo ? 8 : 15} />
          </div>
          {solo && (
            <Button
              variant="secondary"
              className="w-full mb-1"
              onClick={() => {
                if (roll) return;
                const cur = own('A').filter(Boolean);
                const next = [...cur].sort(() => Math.random() - 0.5);
                const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
                const done = () => {
                  setNames((m) => ({ ...m, A: [...next, ...m.A.slice(cur.length)].slice(0, size) }));
                  setSlotPhotos((p) => ({ ...p, A: [] }));
                  setRoll(null);
                };
                if (reduce) return done();
                const tick = () => setRoll((r) => (r ? { ...r, tmp: cur.map(() => cur[Math.floor(Math.random() * cur.length)]!) } : r));
                setRoll({ settled: 0, tmp: cur.map(() => cur[0]!), final: next });
                const iv = setInterval(tick, 60);
                cur.forEach((_, i) => setTimeout(() => setRoll((r) => (r ? { ...r, settled: i + 1 } : r)), 650 + i * 160));
                setTimeout(() => { clearInterval(iv); done(); }, 650 + cur.length * 160 + 250);
              }}
              disabled={own('A').filter(Boolean).length < 2}
            >
              Shuffle batting order
            </Button>
          )}
          {(solo ? (['A'] as const) : (['A', 'B'] as const)).map((s) => (
            <div key={s} className="flat-card mt-4">
              <p className="font-extrabold text-sm mb-3">{solo ? 'Batting order' : teamName(s)}</p>
              {Array.from({ length: size }, (_, i) => (
                <div key={i} className="flex items-center gap-2 mb-2">
                  <PhotoButton
                    name={(names[s][i] ?? '').trim()}
                    size={40}
                    value={slotPhotos[s][i] === null ? undefined : (slotPhotos[s][i] ?? st.photos[(names[s][i] ?? '').trim()])}
                    onChange={(url) =>
                      setSlotPhotos((p) => {
                        const copy = [...p[s]];
                        copy[i] = url;
                        return { ...p, [s]: copy };
                      })
                    }
                  />
                  <button
                    type="button"
                    className="field flex items-center justify-between text-left"
                    aria-label={solo ? `Batting ${i + 1}` : `${teamName(s)} player ${i + 1}`}
                    onClick={() => setPicking({ side: s, i })}
                  >
                    <span
                      className={names[s][i]?.trim() ? 'font-bold truncate' : 'text-muted-foreground'}
                      style={solo && roll && i >= roll.settled && i < roll.tmp.length ? { filter: 'blur(1.2px)', opacity: 0.75, transition: 'none' } : undefined}
                    >
                      {solo && roll && i < roll.tmp.length ? `${i + 1}. ${i < roll.settled ? roll.final[i] : roll.tmp[i]}` : names[s][i]?.trim() ? `${solo ? `${i + 1}. ` : ''}${names[s][i]!.trim()}` : `Select player ${i + 1}`}
                    </span>
                    <ChevronDown size={16} className="text-muted-foreground shrink-0" />
                  </button>
                  {names[s][i]?.trim() && (
                    <Button variant="secondary" aria-label={`Remove ${names[s][i]}`} onClick={() => setNames((m) => { const copy = [...m[s]]; copy[i] = ''; return { ...m, [s]: copy }; })}>
                      <X />
                    </Button>
                  )}
                </div>
              ))}
              {!solo && (
                <>
                  <Label>Captain</Label>
                  <PickList options={own(s).filter(Boolean)} value={captains[s]} onChange={(v) => setCaptains({ ...captains, [s]: v })} />
                </>
              )}
            </div>
          ))}
          {!solo && (
          <div className="flat-card mt-4">
            <p className="font-extrabold text-sm">Bicchu (optional)</p>
            <p className="text-xs text-muted-foreground mt-1 mb-3 leading-relaxed">One common player who bats and fields for whichever team needs him. Odd number of players? Make the extra one the bicchu.</p>
            <div className="flex items-center gap-2">
              <button type="button" className="field flex items-center justify-between text-left" aria-label="Bicchu" onClick={() => setPicking({ side: 'bicchu', i: 0 })}>
                <span className={bicchu ? 'font-bold truncate' : 'text-muted-foreground'}>{bicchu || 'Select bicchu'}</span>
                <ChevronDown size={16} className="text-muted-foreground shrink-0" />
              </button>
              {bicchu && (
                <Button variant="secondary" aria-label="Remove bicchu" onClick={() => { setBicchu(''); if (size < 2) setSize(2); }}>
                  <X />
                </Button>
              )}
            </div>
          </div>
          )}
          <PlayerPickerSheet
            open={!!picking}
            onClose={() => setPicking(null)}
            title={picking?.side === 'bicchu' ? 'Select bicchu' : 'Select player'}
            exclude={[...own('A'), ...own('B'), bicchu].filter((n) => n && n !== (picking ? (picking.side === 'bicchu' ? bicchu : (names[picking.side][picking.i] ?? '').trim()) : ''))}
            onPick={(n) => {
              if (!picking) return;
              if (picking.side === 'bicchu') setBicchu(n);
              else {
                const { side, i } = picking;
                setNames((m) => {
                  const copy = [...m[side]];
                  while (copy.length <= i) copy.push('');
                  copy[i] = n;
                  return { ...m, [side]: copy };
                });
              }
              setPicking(null);
            }}
          />
        </>
      )}

      {kind === 'overs' && (
        <>
          {test && <p className="text-sm text-muted-foreground mb-3">Total overs for the whole match (all innings together).</p>}
          <div className="chip-row">
            {(test ? TEST_OVERS : OVERS).map((o) => (
              <Button key={o} variant="chip" data-active={overs === o} onClick={() => setOvers(o)}>
                {o}
              </Button>
            ))}
          </div>
          <div className="flat-card mt-6 flex items-center justify-between">
            <span className="text-sm font-bold">{test ? 'Custom total overs' : 'Custom overs'}</span>
            <Stepper value={overs} onChange={setOvers} min={test ? 4 : 1} max={test ? 500 : 50} />
          </div>
        </>
      )}

      {kind === 'rules' && (
        <>
          <div className="chip-row mb-2" hidden={solo}>
            {st.presets.map((p) => (
              <Button key={p.name} variant="chip" onClick={() => setRules({ lastManStands: p.lastManStands, oneTipOneHand: p.oneTipOneHand, bowlerLimit: Math.min(p.bowlerLimit, overs) })}>
                {p.name}
              </Button>
            ))}
          </div>
          <div className="rule-row flex justify-between gap-4" hidden={solo}>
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
          <div className="rule-row flex justify-between gap-4 items-center" hidden={solo}>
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

      {kind === 'toss' && (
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

      {kind === 'openers' && plan && (
        <>
          {solo && <p className="text-sm text-muted-foreground">{plan.batPool[0]} bats first, alone. Who bowls the first over?</p>}
          {!solo && <Label>Striker ({teamName(plan.battingSide)})</Label>}
          {!solo && <PickList options={plan.batPool} value={striker} onChange={(v) => { setStriker(v); if (nonStriker === v) setNonStriker(''); }} disabled={(n) => (n === bowler ? 'bowling' : null)} />}
          {!solo && plan.batPool.length > 1 && (
            <>
              <Label>Non-striker</Label>
              <PickList options={plan.batPool} value={nonStriker} onChange={setNonStriker} disabled={(n) => (n === striker ? 'striker' : n === bowler ? 'bowling' : null)} />
            </>
          )}
          <Label>{solo ? 'Opening bowler' : `Opening bowler (${teamName(plan.bowlingSide)})`}</Label>
          <PickList options={plan.bowlPool} value={bowler} onChange={setBowler} disabled={(n) => (n === striker || n === nonStriker ? 'batting' : null)} />
        </>
      )}

      <div className="grid grid-cols-[1fr_2fr] gap-3 mt-8">
        <Button variant="secondary" size="touch" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {step < steps.length - 1 ? (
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
