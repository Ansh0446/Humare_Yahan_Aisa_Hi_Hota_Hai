import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Hand } from '@/components/gully/hand';
import { PageBar, Segment, Stepper } from '@/components/gully/shared';
import { useAppStore } from '@/lib/store';
import { playSound, unlockSound, preloadSounds } from '@/lib/sound';
import { compPick, type HcLevel } from '@/lib/games/hand-cricket-ai';
import { addBall, hcResult, inningsOver, newInnings, resolveBall, type HcBall, type HcInnings, type HcMode, type HcRules } from '@/lib/games/hand-cricket';

export const Route = createFileRoute('/games/hand-cricket')({ component: HandCricket });

type Phase = 'setup' | 'play' | 'break' | 'done';
interface Reveal {
  user: number;
  comp: number;
  ball: HcBall;
}

const CSS = `
@keyframes hc-pump-up{0%,100%{transform:translateY(0)}50%{transform:translateY(-26px)}}
@keyframes hc-pump-down{0%,100%{transform:translateY(0)}50%{transform:translateY(26px)}}
@keyframes hc-pop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}
.hc-pump-up{animation:hc-pump-up .3s ease-in-out 3}
.hc-pump-down{animation:hc-pump-down .3s ease-in-out 3}
.hc-pop{animation:hc-pop .35s ease-out both}
@media (prefers-reduced-motion:reduce){.hc-pump-up,.hc-pump-down,.hc-pop{animation:none}}
`;

function HandCricket() {
  const soundOn = useAppStore((s) => s.settings.sound !== false);
  const [phase, setPhase] = useState<Phase>('setup');
  const [rules, setRules] = useState<HcRules>({ mode: 'normal', wickets: 2, overs: 2 });
  const [userFirst, setUserFirst] = useState(true);
  const [level, setLevel] = useState<HcLevel>('medium');
  const habits = useRef<{ bat: number[]; bowl: number[] }>({ bat: [], bowl: [] });
  const [inns, setInns] = useState<[HcInnings, HcInnings]>([newInnings(), newInnings()]);
  const [idx, setIdx] = useState<0 | 1>(0);
  const [shaking, setShaking] = useState(false);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [lastPick, setLastPick] = useState<number | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    preloadSounds();
    return () => timers.current.forEach(clearTimeout);
  }, []);
  const later = (fn: () => void, ms: number) => void timers.current.push(window.setTimeout(fn, ms));
  const sfx = (n: Parameters<typeof playSound>[0]) => soundOn && playSound(n);

  const userBats = (idx === 0) === userFirst;
  const cur = inns[idx];
  const target = idx === 1 ? inns[0].runs + 1 : undefined;
  const totalBalls = rules.overs * 6;

  const start = () => {
    unlockSound();
    habits.current = { bat: [], bowl: [] };
    setInns([newInnings(), newInnings()]);
    setIdx(0);
    setReveal(null);
    setPhase('play');
  };

  const pick = (n: number) => {
    if (shaking || reveal) return;
    unlockSound();
    setLastPick(n);
    setShaking(true);
    later(() => {
      const c = compPick({
        level,
        mode: rules.mode,
        role: userBats ? 'bowl' : 'bat',
        history: userBats ? habits.current.bat : habits.current.bowl,
        wicketsLeft: rules.wickets - cur.wickets,
        need: target !== undefined && !userBats ? target - cur.runs : undefined,
        ballsLeft: totalBalls - cur.balls,
      });
      (userBats ? habits.current.bat : habits.current.bowl).push(n);
      const bat = userBats ? n : c;
      const bowl = userBats ? c : n;
      const ball = resolveBall(rules.mode, bat, bowl);
      setShaking(false);
      setReveal({ user: n, comp: c, ball });
      if (ball.out) sfx('wicket');
      else if (ball.runs >= 6) sfx('six');
      later(() => {
        const next = addBall(cur, bat, bowl, rules.mode);
        const ni: [HcInnings, HcInnings] = idx === 0 ? [next, inns[1]] : [inns[0], next];
        setInns(ni);
        setReveal(null);
        if (inningsOver(next, rules, target)) {
          if (idx === 0) setPhase('break');
          else {
            const res = hcResult(ni[0], ni[1], userFirst);
            if (res === 'user') sfx('win');
            setPhase('done');
          }
        }
      }, 1300);
    }, 1000);
  };

  const startChase = () => {
    setIdx(1);
    setPhase('play');
  };

  if (phase === 'setup') {
    return (
      <>
        <style>{CSS}</style>
        <PageBar title="Hand Cricket" back="/" />
        <div className="flat-card">
          <p className="eyebrow mb-2">Mode</p>
          <Segment items={['Normal', 'Multiply']} value={rules.mode === 'normal' ? 'Normal' : 'Multiply'} onChange={(v) => setRules({ ...rules, mode: v === 'Normal' ? 'normal' : 'multiply' })} />
          <p className="text-xs text-muted-foreground mt-2">
            {rules.mode === 'normal' ? 'Show 1–10. Your number = your runs. Same number as the other hand = OUT.' : 'Same number = runs multiply. One number above or below = OUT. Anything else = your number in runs.'}
          </p>
        </div>
        <div className="flat-card mt-3 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-bold">Wickets</span>
            <Stepper value={rules.wickets} min={1} max={10} onChange={(v) => setRules({ ...rules, wickets: v })} />
          </div>
          <div className="flex items-center justify-between">
            <span className="font-bold">Overs</span>
            <Stepper value={rules.overs} min={1} max={10} onChange={(v) => setRules({ ...rules, overs: v })} />
          </div>
          <div>
            <p className="eyebrow mb-2">Computer level</p>
            <Segment items={['Easy', 'Medium', 'Hard']} value={level[0]!.toUpperCase() + level.slice(1)} onChange={(v) => setLevel(v.toLowerCase() as HcLevel)} />
          </div>
          <div>
            <p className="eyebrow mb-2">Who bats first</p>
            <Segment items={['You', 'Computer']} value={userFirst ? 'You' : 'Computer'} onChange={(v) => setUserFirst(v === 'You')} />
          </div>
        </div>
        <Button variant="brand" className="w-full mt-4" onClick={start}>
          Play
        </Button>
      </>
    );
  }

  if (phase === 'done') {
    const res = hcResult(inns[0], inns[1], userFirst);
    const you = userFirst ? inns[0] : inns[1];
    const comp = userFirst ? inns[1] : inns[0];
    return (
      <>
        <PageBar title="Hand Cricket" back="/" />
        <div className="flat-card text-center">
          <p className="eyebrow">Result</p>
          <h1 className="text-3xl font-extrabold mt-1">{res === 'user' ? 'You won!' : res === 'comp' ? 'Computer won' : 'Tied'}</h1>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <div className="rounded-2xl bg-secondary p-3">
              <small className="text-muted-foreground">You</small>
              <p className="text-2xl font-extrabold">{you.runs}/{you.wickets}</p>
            </div>
            <div className="rounded-2xl bg-secondary p-3">
              <small className="text-muted-foreground">Computer</small>
              <p className="text-2xl font-extrabold">{comp.runs}/{comp.wickets}</p>
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <Button variant="brand" className="flex-1" onClick={() => setPhase('setup')}>
              Play again
            </Button>
            <Button asChild variant="secondary" className="flex-1">
              <Link to="/">Home</Link>
            </Button>
          </div>
        </div>
      </>
    );
  }

  if (phase === 'break') {
    return (
      <>
        <PageBar title="Hand Cricket" back="/" />
        <div className="flat-card text-center">
          <p className="eyebrow">Innings over</p>
          <h1 className="text-3xl font-extrabold mt-1">
            {userFirst ? 'You' : 'Computer'}: {inns[0].runs}/{inns[0].wickets}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {userFirst ? 'Computer needs' : 'You need'} <strong>{inns[0].runs + 1}</strong> in {totalBalls} balls
          </p>
          <Button variant="brand" className="w-full mt-4" onClick={startChase}>
            Start chase
          </Button>
        </div>
      </>
    );
  }

  const shown = shaking ? 0 : reveal ? undefined : null;
  const compHand = shown === 0 ? 0 : reveal ? reveal.comp : 0;
  const userHand = shown === 0 ? 0 : reveal ? reveal.user : 0;
  const need = target !== undefined ? target - cur.runs : null;

  return (
    <>
      <style>{CSS}</style>
      <PageBar title="Hand Cricket" back="/" />
      <div className="flat-card">
        <div className="flex items-end justify-between">
          <div>
            <p className="eyebrow">{userBats ? 'You are batting' : 'Computer is batting — you bowl'}</p>
            <p className="score-number">
              {cur.runs}/{cur.wickets}
            </p>
          </div>
          <div className="text-right">
            <p className="font-bold">
              {cur.balls}/{totalBalls} balls
            </p>
            <small className="text-muted-foreground">{rules.wickets - cur.wickets} wkt left</small>
          </div>
        </div>
        {need !== null && (
          <p className="text-xs font-bold text-emerald mt-2">
            Need {Math.max(0, need)} off {totalBalls - cur.balls}
          </p>
        )}
      </div>

      <div className="flat-card mt-3 relative overflow-hidden" style={{ minHeight: 360 }}>
        <p className="eyebrow text-center">Computer</p>
        <div className="flex justify-center">
          <div className={shaking ? 'hc-pump-down' : reveal ? 'hc-pop' : ''}>
            <div style={{ transform: 'rotate(180deg)' }}>
              <Hand n={compHand} size={110} />
            </div>
          </div>
        </div>
        <div className="h-9 flex items-center justify-center">
          {reveal && (
            <span className={`hc-pop font-extrabold text-lg ${reveal.ball.out ? 'text-destructive' : 'text-emerald'}`}>
              {reveal.ball.out ? 'OUT!' : reveal.ball.multiplied ? `×  ${reveal.user} × ${reveal.comp} = ${reveal.ball.runs}` : `+${reveal.ball.runs}`}
            </span>
          )}
          {shaking && <span className="text-muted-foreground font-bold">1 · 2 · 3…</span>}
        </div>
        <div className="flex justify-center">
          <div className={shaking ? 'hc-pump-up' : reveal ? 'hc-pop' : ''}>
            <Hand n={userHand} size={110} />
          </div>
        </div>
        <p className="eyebrow text-center">You{lastPick && reveal ? ` · ${reveal.user}` : ''}</p>
      </div>

      <div className="flex gap-1.5 mt-3 min-h-7">
        {cur.log.slice(-8).map((b, i) => (
          <span key={i} className={`px-2 py-1 rounded-full text-xs font-extrabold ${b.ball.out ? 'bg-destructive text-white' : 'bg-secondary'}`}>
            {b.ball.out ? 'W' : b.ball.runs}
          </span>
        ))}
      </div>

      <p className="eyebrow mt-2 mb-2">{userBats ? 'Pick your number' : 'Pick your bowling number'}</p>
      <div className="grid grid-cols-5 gap-2 pb-6">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <Button key={n} variant="secondary" disabled={shaking || !!reveal} onClick={() => pick(n)} className="h-16 flex-col gap-0 p-1">
            <Hand n={n} size={26} />
            <strong className="text-sm leading-none">{n}</strong>
          </Button>
        ))}
      </div>
    </>
  );
}
