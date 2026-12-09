import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { ChevronRight, MoreVertical, Undo2, ArrowLeftRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { useMatchView, useRecord } from '@/lib/hooks';
import { BallChip, ConfirmSheet, Empty, Ground, GullySheet, PageBar } from '@/components/gully/shared';
import { Label, PickList } from '@/components/gully/pickers';
import { testTarget, type MatchState, availableBatters, bowlerStatus, getBat, getBowl, oversLabel, planInnings, crr } from '@/lib/engine/innings';
import { playSound, preloadSounds, soundForBall, winDecided } from '@/lib/sound';
import { WinBar } from '@/components/gully/win-bar';
import { winProbability } from '@/lib/engine/winprob';
import { isSolo, isTest, sideName, type BallKind, type Ev, type Wicket } from '@/lib/engine/types';
import { poolLeft, rankSolo, sideTotal, soloRows } from '@/lib/engine/result';
import { SquadViewSheet } from './squad-view';
import { BallSheet, OversSheet, RetireSheet, RulesSheet, SquadSheet, type SheetKind } from './live-sheets';
import { cn } from '@/lib/utils';
import { PlayerAvatar } from '@/components/gully/avatar';

type Sheet = SheetKind | 'retire' | 'overs' | 'squad' | 'squads' | 'rules' | 'bowler' | 'menu' | 'shot' | 'abandon' | 'end' | 'declare' | null;

const testTargetFor = (ms: MatchState) => testTarget(ms.byInn, 4) ?? 0;

export function LivePage({ id }: { id: string }) {
  const nav = useNavigate();
  const rec = useRecord(id);
  const view = useMatchView(rec);
  const store = useAppStore();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [dismissed, setDismissed] = useState('');
  const [pickA, setPickA] = useState<string | null>(null);
  const [pickB, setPickB] = useState<string | null>(null);
  const [pickBowl, setPickBowl] = useState<string | null>(null);
  const [shotAt, setShotAt] = useState(-1);
  const eventCount = () => useAppStore.getState().matches.find((m) => m.cfg.id === id)?.events.length ?? -1;
  const soundOn = useAppStore((s) => s.settings.sound !== false);
  // an abandoned match that was reopened for scoring is live again, so the old 'No result' flag must not stick
  const staleNoResult = !!rec && rec.cfg.status === 'live' && !!rec.cfg.noResult;
  useEffect(() => {
    if (staleNoResult) store.patchCfg(id, { noResult: undefined });
  }, [staleNoResult, id]);
  useEffect(() => {
    if (soundOn) preloadSounds();
  }, [soundOn]);
  // celebration when THIS session's last ball decides the match (queued after any ball sound, never on top of it)
  const doneNow = view?.result.done ?? false;
  const prevDone = useRef(doneNow);
  useEffect(() => {
    if (doneNow && !prevDone.current && soundOn && view && view.result.winner !== 'tie' && !rec?.cfg.noResult) playSound('win');
    prevDone.current = doneNow;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneNow]);

  if (!rec || !view) return <Empty title="Match not found" text="It may have been deleted." />;
  if (rec.cfg.status === 'completed') return <Navigate to="/match/$id" params={{ id }} replace />;
  const { cfg } = rec;
  const { ms, result } = view;
  const cur = ms.current;
  if (!cur) return <Empty title="Match not started" />;

  const d = (...evs: Ev[]) => {
    store.dispatch(id, ...evs);
    // only a newly recorded ball makes a sound; undo and edits never do
    if (soundOn) {
      // the ball that wins the match plays ONLY the celebration, no six / wicket / run-out clip
      const after = useAppStore.getState().matches.find((m) => m.cfg.id === id);
      if (evs.some((e) => e.t === 'ball') && after && winDecided(after.cfg, after.events)) playSound('win');
      else for (const e of evs) { if (e.t === 'ball') { const n = soundForBall(e); if (n) playSound(n); } else if (e.t === 'swap') playSound('swap'); }
    }
  };
  const test = isTest(cfg);
  const solo = isSolo(cfg);
  const soloN = cfg.squads.A.length;
  const turnBatter = cur.batters[0]?.name ?? cfg.squads.A[cur.inn - 1] ?? '';
  const ballsLeft = Math.max(0, cur.maxBalls - cur.balls);
  const need = cur.target !== undefined ? Math.max(0, cur.target - cur.runs) : null;
  const prob = winProbability(cfg, ms);
  const soloBest = solo ? rankSolo(soloRows(cfg, ms)).find((r) => r.state !== 'waiting' && r.name !== turnBatter) : undefined;
  const rrr = need !== null && ballsLeft > 0 ? (need / ballsLeft) * 6 : 0;
  const bowl = cur.bowler ? getBowl(cur, cur.bowler) : undefined;
  const part = cur.part;

  // what forces the scorer to act
  const nextInn = cur.inn + 1;
  const tieSO = result.winner === 'tie' && result.superOverAvailable;
  const soConfigured = cfg.superOvers.length > Math.floor((nextInn - 3) / 2);
  const needNext = cur.finished && !ms.byInn[nextInn] && (solo ? cur.inn < soloN : test ? !result.done : cur.inn % 2 === 1 || (tieSO && soConfigured));
  const finishedFinal = cur.finished && !needNext;
  const forced: 'next' | 'final' | 'batter' | 'bowler' | null = needNext ? 'next' : finishedFinal ? 'final' : cur.needBatter ? 'batter' : cur.needBowler ? 'bowler' : null;
  const forcedKey = `${cur.inn}-${cur.balls}-${cur.wickets}-${forced}`;
  // the shot sheet always comes first: a six off the last ball asks where it went, then the finish prompt follows
  const showForced = forced !== null && dismissed !== forcedKey && sheet !== 'shot';
  const locked = forced !== null;

  const ball = (kind: BallKind, runs: number, wicket?: Wicket) => {
    d({ t: 'ball', inn: cur.inn, kind, runs, wicket });
    setShotAt(eventCount());
    setSheet((kind === 'run' || kind === 'nb') && !wicket && (runs === 4 || runs === 6) && store.settings.askShot ? 'shot' : null);
    if (wicket) navigator.vibrate?.(60);
  };

  const finishMatch = () => {
    store.completeMatch(id);
    void nav({ to: '/match/$id', params: { id }, replace: true });
  };

  const plan = needNext ? planInnings(cfg, ms.squads, nextInn) : null;
  const startNext = () => {
    const first = solo ? plan?.batPool[0] : pickA;
    if (!plan || !first || !pickBowl) return;
    d({ t: 'start', inn: nextInn, striker: first, nonStriker: solo ? null : pickB, bowler: pickBowl });
    setPickA(null);
    setPickB(null);
    setPickBowl(null);
  };
  const needTwo = (plan?.batPool.length ?? 0) > 1;

  const bowlers = cur.isSuper ? planInnings(cfg, ms.squads, cur.inn).bowlPool : ms.squads[cur.bowlingSide];
  const status = (n: string) => {
    if (n === cur.striker || n === cur.nonStriker) return 'batting'; // a bicchu at the crease cannot bowl
    const s = bowlerStatus(cfg, cur, n, ms.squads);
    return s === 'limit' ? 'limit' : s === 'consecutive' ? 'bowled last' : null;
  };
  const batterChip = (n: string | null, strike: boolean) => {
    if (!n) return null;
    const b = getBat(cur, n);
    return (
      <div className="flex items-center justify-between py-1">
        <span className="flex items-center gap-2 text-sm font-bold min-w-0">
          <span className={cn('rounded-full', strike && 'ring-2 ring-primary')}>
            <PlayerAvatar name={n} size={30} />
          </span>
          <span className="truncate">{n}{strike ? '*' : ''}</span>
        </span>
        <span className="text-sm tabular-nums">
          <strong>{b?.runs ?? 0}</strong> <span className="text-[10px] text-muted-foreground">({b?.balls ?? 0}) · {b?.fours ?? 0}×4 {b?.sixes ?? 0}×6</span>
        </span>
      </div>
    );
  };

  return (
    <>
      <PageBar
        title={solo ? `${turnBatter}'s turn` : `${sideName(cfg, cur.battingSide)} batting`}
        back="/"
        right={
          <Button variant="ghost" size="icon" aria-label="Match menu" onClick={() => setSheet('menu')}>
            <MoreVertical />
          </Button>
        }
      />

      {result.done && !forced && (
        <Button variant="brand" className="w-full mb-3" onClick={finishMatch}>
          {result.text} — finish match
        </Button>
      )}

      <div className="glass scoring-score rounded-3xl">
        <p className="eyebrow mb-2">{solo ? `Solo · Turn ${cur.inn} of ${soloN}` : cur.isSuper ? 'Super over' : test ? `Test · Innings ${cur.inn} of 4` : `Innings ${cur.inn}`} {solo ? '' : ' · '}{!solo && (
            <button type="button" className="underline decoration-dotted underline-offset-2" onClick={() => setSheet('squads')}>
              {cfg.teamA} v {cfg.teamB} ›
            </button>
          )}</p>
        <p className="big-score number-tick" key={`${cur.runs}-${cur.wickets}`}>
          {cur.runs}
          <span>/{cur.wickets}</span>
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {test ? `${oversLabel(cur.balls)} overs this innings · ${oversLabel(poolLeft(ms))} of ${cfg.overs} left in match` : `${oversLabel(cur.balls)} / ${cur.oversLimit} overs`}
        </p>
        {test && cur.target === undefined && cur.inn > 1 && (
          <p className="text-xs font-bold mt-1">
            {(() => {
              const mine = sideTotal(ms, cur.battingSide);
              const theirs = sideTotal(ms, cur.bowlingSide);
              return mine === theirs ? 'Scores level' : mine > theirs ? `${sideName(cfg, cur.battingSide)} lead by ${mine - theirs}` : `${sideName(cfg, cur.battingSide)} trail by ${theirs - mine}`;
            })()}
          </p>
        )}
        <div className="score-metrics">
          <div>
            <strong>{crr(cur.runs, cur.balls).toFixed(2)}</strong>
            <small>CRR</small>
          </div>
          {need !== null ? (
            <>
              <div>
                <strong>{cur.target}</strong>
                <small>Target</small>
              </div>
              <div>
                <strong>{rrr.toFixed(2)}</strong>
                <small>RRR</small>
              </div>
              <div>
                <strong>{ballsLeft}</strong>
                <small>Balls left</small>
              </div>
            </>
          ) : (
            <div>
              <strong>{ballsLeft}</strong>
              <small>Balls left</small>
            </div>
          )}
        </div>
        {need !== null && (
          <div className="flex items-center gap-3 mt-3">
            <p className="text-xs font-bold text-emerald shrink-0">{need > 0 ? `Need ${need} off ${ballsLeft}` : 'Target reached'}</p>
            {prob && <WinBar prob={prob} nameA={sideName(cfg, 'A')} nameB={sideName(cfg, 'B')} />}
          </div>
        )}
      </div>

      <div className="chip-row mt-3">
        {cur.freeHit && <span className="rule-chip font-extrabold">FREE HIT</span>}
        {cur.lone && !solo && <span className="rule-chip">Last man stands</span>}
        {cfg.rules.oneTipOneHand && <span className="rule-chip">1 tip 1 hand</span>}
        {cfg.rules.bowlerLimit > 0 && !cur.isSuper && <span className="rule-chip">Bowler limit {cfg.rules.bowlerLimit}</span>}
      </div>

      {solo && (
        <div className="flat-card mt-3">
          <p className="eyebrow mb-2">Scores so far</p>
          {soloBest && (
            <p className="text-xs font-bold text-emerald mb-2">
              {cur.runs > soloBest.runs ? `${turnBatter} leads` : `${soloBest.name} leads with ${soloBest.runs} · ${turnBatter} needs ${soloBest.runs - cur.runs + 1} to lead`}
            </p>
          )}
          {soloRows(cfg, ms).map((r) => (
            <div key={r.name} className={cn('flex justify-between text-xs py-1', r.state === 'batting' && 'font-extrabold')}>
              <span>{r.turn}. {r.name}{r.state === 'batting' ? ' *' : ''}</span>
              <span className="tabular-nums">{r.state === 'waiting' ? 'yet to bat' : `${r.runs} (${r.balls})${r.state === 'done' && r.out ? ' out' : ''}`}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flat-card mt-3">
        {batterChip(cur.striker, true)}
        {batterChip(cur.nonStriker, false)}
        {part && (
          <p className="text-[10px] text-muted-foreground border-t border-border pt-2 mt-1">
            Partnership {part.runs} ({part.balls})
          </p>
        )}
        <div className="flex items-center justify-between border-t border-border pt-3 mt-2">
          <span className="flex items-center gap-2 text-xs font-bold min-w-0">
            {cur.bowler && <PlayerAvatar name={cur.bowler} size={24} />}
            <span className="truncate">{cur.bowler ?? '—'}</span>
          </span>
          <span className="text-xs tabular-nums text-muted-foreground">
            {bowl ? `${oversLabel(bowl.balls)}-${bowl.maidens}-${bowl.runs}-${bowl.wickets}` : '0.0-0-0-0'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 mb-1">
        <p className="eyebrow">This over</p>
        <Link to="/match/$id" params={{ id }} className="section-link">
          Scorecard <ChevronRight />
        </Link>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 min-h-[34px]">
        {cur.currentOver.length ? cur.currentOver.map((b) => <BallChip key={b.n} b={b} />) : <span className="text-xs text-muted-foreground">New over</span>}
      </div>

      <div className={cn('glass scoring-pad', locked && 'opacity-60 pointer-events-none')}>
        <div className="run-grid">
          {[0, 1, 2, 3, 4, 6].map((r) => (
            <Button key={r} variant="score" className={r === 4 ? 'boundary-four' : r === 6 ? 'boundary-six' : ''} onClick={() => ball('run', r)}>
              {r === 0 ? '•' : r}
            </Button>
          ))}
        </div>
        <div className="extras-grid">
          {([['wd', 'Wide'], ['nb', 'No ball'], ['bye', 'Bye'], ['lb', 'Leg bye'], ['pen', 'Penalty']] as const).map(([k, l]) => (
            <Button key={k} variant="score" onClick={() => setSheet(k)}>
              {l}
            </Button>
          ))}
        </div>
        <div className={cn('grid gap-2 touch-row', test ? 'grid-cols-4' : 'grid-cols-3')}>
          <Button variant="secondary" size="touch" onClick={() => { store.undo(id); setSheet((x) => (x === 'shot' ? null : x)); toast('Last ball undone'); }}>
            <Undo2 /> Undo
          </Button>
          <Button variant="secondary" size="touch" disabled={cur.lone || !cur.nonStriker} onClick={() => d({ t: 'swap', inn: cur.inn })}>
            <ArrowLeftRight /> Swap
          </Button>
          <Button variant="destructive" size="touch" onClick={() => setSheet('wicket')}>
            Wicket
          </Button>
          {test && (
            <Button variant="secondary" size="touch" disabled={cur.inn === 4} onClick={() => setSheet('declare')}>
              Declare
            </Button>
          )}
        </div>
      </div>
      {locked && !showForced && sheet !== 'shot' && (
        <Button variant="brand" className="w-full mt-3" onClick={() => setDismissed('')}>
          {forced === 'batter' ? 'Pick next batsman' : forced === 'bowler' ? 'Pick next bowler' : forced === 'next' ? 'Start next innings' : 'Finish match'}
        </Button>
      )}

      {(sheet === 'wicket' || sheet === 'wd' || sheet === 'nb' || sheet === 'bye' || sheet === 'lb' || sheet === 'pen') && (
        <BallSheet kind={sheet} cfg={cfg} ms={ms} st={cur} onClose={() => setSheet(null)} onSubmit={(k, r, w) => ball(k, r, w)} />
      )}
      {sheet === 'retire' && (
        <RetireSheet
          st={cur}
          onClose={() => setSheet(null)}
          onSubmit={(batter, kind) => {
            d({ t: 'retire', inn: cur.inn, batter, kind });
            setSheet(null);
          }}
        />
      )}
      {sheet === 'overs' && (
        <OversSheet st={cur} test={test} total={cfg.overs} poolBalls={ms.pool} usedBefore={ms.pool - cur.maxBalls} onClose={() => setSheet(null)} onSubmit={(o) => { d({ t: 'setOvers', inn: cur.inn, overs: o }); setSheet(null); }} />
      )}
      {sheet === 'rules' && (
        <RulesSheet cfg={cfg} solo={solo} onClose={() => setSheet(null)} onSave={(patch) => { store.patchCfg(id, patch); setSheet(null); toast.success('Rules updated'); }} />
      )}
      {sheet === 'squad' && (
        <SquadSheet
          cfg={cfg}
          ms={ms}
          inn={cur}
          onClose={() => setSheet(null)}
          onAdd={(side, name) => { d({ t: 'squad', inn: cur.inn, side, name, op: 'add' }); store.addPlayer(name); }}
          onRemove={(side, name) => d({ t: 'squad', inn: cur.inn, side, name, op: 'remove' })}
        />
      )}

      <GullySheet open={sheet === 'shot' && !showForced} onClose={() => setSheet(null)} title="Where did it go?" description="Tap the ground to place the shot — it feeds the wagon wheel.">
        <Ground runs={(() => { const b = cur.timeline.at(-1); return b ? (b.kind === 'nb' ? b.total - 1 : b.total) : 4; })()} onPick={(angle, dist) => { if (eventCount() === shotAt) store.annotateLastBall(id, angle, dist); setTimeout(() => setSheet(null), 250); }} />
        <Button variant="secondary" size="touch" className="w-full" onClick={() => setSheet(null)}>
          Skip
        </Button>
      </GullySheet>

      <SquadViewSheet open={sheet === 'squads'} cfg={cfg} ms={ms} onClose={() => setSheet(null)} />

      <GullySheet open={sheet === 'bowler'} onClose={() => setSheet(null)} title="Change bowler" description="Swap the bowler mid-over, for example if one is injured.">
        <PickList options={bowlers} value={cur.bowler} onChange={(n) => { d({ t: 'newBowler', inn: cur.inn, name: n }); setSheet(null); }} disabled={(n) => (n === cur.bowler ? null : n === cur.striker || n === cur.nonStriker ? 'batting' : bowlerStatus(cfg, cur, n, ms.squads) === 'limit' ? 'limit' : null)} />
      </GullySheet>

      <GullySheet open={sheet === 'menu'} onClose={() => setSheet(null)} title="Match options">
        <div className="sheet-list">
          <Button variant="ghost" onClick={() => setSheet('bowler')}>Change bowler</Button>
          {!solo && <Button variant="ghost" onClick={() => setSheet('retire')}>Retire batsman</Button>}
          <Button variant="ghost" onClick={() => setSheet('rules')}>Change game rules</Button>
          <Button variant="ghost" onClick={() => setSheet('overs')}>{test ? 'Change total overs' : 'Change overs'}</Button>
          {!solo && <Button variant="ghost" onClick={() => setSheet('squad')}>Edit players</Button>}
          <Button variant="ghost" onClick={() => setSheet('end')}>End innings now</Button>
          <Button variant="ghost" className="text-destructive" onClick={() => setSheet('abandon')}>Abandon match (no result)</Button>
        </div>
      </GullySheet>

      <ConfirmSheet open={sheet === 'declare'} onClose={() => setSheet(null)} title="Declare innings?" text={`${sideName(cfg, cur.battingSide)} close at ${cur.runs}/${cur.wickets} after ${oversLabel(cur.balls)} overs. The other side bats next.`} confirmLabel="Declare" danger={false} onConfirm={() => { d({ t: 'declare', inn: cur.inn }); setSheet(null); }} />
      <ConfirmSheet open={sheet === 'end'} onClose={() => setSheet(null)} title="End this innings?" text="The innings closes with the current score." confirmLabel="End innings" onConfirm={() => { d({ t: 'end', inn: cur.inn }); setSheet(null); }} />
      <ConfirmSheet open={sheet === 'abandon'} onClose={() => setSheet(null)} title="Abandon match?" text="It is saved as 'No result' and stays in your history." confirmLabel="Abandon" onConfirm={() => { store.patchCfg(id, { noResult: true }); finishMatch(); }} />

      {/* forced sheets */}
      <GullySheet open={showForced && forced === 'batter'} onClose={() => setDismissed(forcedKey)} title="Next batsman" description={cur.wickets > 0 ? `${cur.fow.at(-1)?.player ?? 'Batsman'} is out. Who comes in?` : undefined}>
        <PickList
          options={availableBatters(cfg, cur, ms.squads)}
          value={null}
          onChange={(name) => d({ t: 'newBatter', inn: cur.inn, name })}
          disabled={(n) => (n === cur.bowler ? 'bowling' : null)}
        />
      </GullySheet>

      <GullySheet open={showForced && forced === 'bowler'} onClose={() => setDismissed(forcedKey)} title="End of over" description={`${oversLabel(cur.balls)} overs · ${cur.runs}/${cur.wickets}. Pick the next bowler.`}>
        <PickList options={bowlers} value={null} onChange={(name) => d({ t: 'newBowler', inn: cur.inn, name })} disabled={status} />
      </GullySheet>

      <GullySheet
        open={showForced && forced === 'next'}
        onClose={() => setDismissed(forcedKey)}
        title={solo ? `${turnBatter}: ${cur.runs} (${cur.balls})` : test ? `Innings ${cur.inn} ${cur.finishReason === 'declared' ? 'declared' : 'over'}` : cur.inn === 1 ? 'Innings break' : 'Super over'}
        description={
          solo
            ? `Turn over${cur.wickets ? ' (out)' : ''}. ${plan?.batPool[0] ?? ''} bats next. Pick the bowler.`
            : test
            ? `${sideName(cfg, cur.battingSide)} ${cur.runs}/${cur.wickets}. ${oversLabel(poolLeft(ms))} overs left in the match.${nextInn === 4 ? ` ${sideName(cfg, plan?.battingSide ?? cur.bowlingSide)} need ${testTargetFor(ms)} to win.` : ''}`
            : `${sideName(cfg, cur.battingSide)} ${cur.runs}/${cur.wickets}. ${sideName(cfg, plan?.battingSide ?? cur.bowlingSide)} need ${cur.runs + 1} to win.`
        }
      >
        {plan && (
          <>
            {!solo && <Label>Striker</Label>}
            {!solo && <PickList options={plan.batPool} value={pickA} onChange={(v) => { setPickA(v); if (pickB === v) setPickB(null); }} disabled={(n) => (n === pickBowl ? 'bowling' : null)} />}
            {needTwo && !solo && (
              <>
                <Label>Non-striker</Label>
                <PickList options={plan.batPool} value={pickB} onChange={setPickB} disabled={(n) => (n === pickA ? 'striker' : n === pickBowl ? 'bowling' : null)} />
              </>
            )}
            <Label>Opening bowler</Label>
            <PickList options={plan.bowlPool} value={pickBowl} onChange={setPickBowl} disabled={(n) => (n === pickA || n === pickB ? 'batting' : null)} />
            <Button variant="brand" size="touch" className="w-full mt-6" disabled={(!solo && !pickA) || !pickBowl || (needTwo && !solo && !pickB)} onClick={startNext}>
              {solo ? `Start ${plan.batPool[0]}'s turn` : `Start innings ${nextInn}`}
            </Button>
          </>
        )}
      </GullySheet>

      <GullySheet open={showForced && forced === 'final'} onClose={() => setDismissed(forcedKey)} title={result.text || 'Innings over'}>
        {tieSO && (
          <p className="text-sm text-muted-foreground mb-4">Scores are level. Settle it with a super over?</p>
        )}
        <div className="grid gap-3">
          {tieSO && (
            <Button variant="brand" size="touch" onClick={() => void nav({ to: '/super-over/$id', params: { id } })}>
              Play super over
            </Button>
          )}
          <Button variant={tieSO ? 'secondary' : 'brand'} size="touch" onClick={finishMatch}>
            {tieSO ? 'Keep it a tie' : 'Finish match'}
          </Button>
          <Button variant="ghost" onClick={() => { store.undo(id); setDismissed(''); setSheet((x) => (x === 'shot' ? null : x)); }}>
            <Undo2 /> Undo last ball
          </Button>
        </div>
      </GullySheet>
    </>
  );
}
