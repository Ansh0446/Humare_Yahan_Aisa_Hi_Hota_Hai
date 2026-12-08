import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { Home, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { econ, num } from '@/lib/hooks';
import { PageBar } from '@/components/gully/shared';
import { PhotoButton } from '@/components/gully/avatar';
import { AccountCard } from '@/components/gully/account';
import { buildCareer } from '@/lib/engine/stats';
import { oversLabel } from '@/lib/engine/innings';
import { isNameTaken } from '@/lib/players';

export const Route = createFileRoute('/profile')({ component: Profile });

function Cell({ v, l }: { v: string | number; l: string }) {
  return (
    <div className="text-center">
      <strong className="block text-lg">{v}</strong>
      <span className="text-[9px] text-muted-foreground">{l}</span>
    </div>
  );
}

function Profile() {
  const st = useAppStore();
  const name = st.settings.userName.trim();
  const photo = st.settings.userPhoto;
  const career = useMemo(() => buildCareer(st.matches.filter((m) => m.cfg.status === 'completed')), [st.matches]);
  const mine = Object.entries(career).find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1];
  const isPlayer = isNameTaken(name, st.players);

  return (
    <>
      <PageBar title="Profile" back="/" />
      <div className="glass rounded-3xl p-5 text-center">
        <div className="flex justify-center">
          <PhotoButton name={name || 'Me'} size={92} value={photo || undefined} onChange={(u) => st.setSettings({ userPhoto: u ?? '' })} />
        </div>
        <p className="text-xl font-extrabold mt-3">{name || 'Your name'}</p>
        <p className="text-[11px] text-muted-foreground">{name ? 'Your player record is built from your name in matches' : 'Add your name below to see your stats'}</p>
        {mine && (
          <div className="grid grid-cols-4 gap-2 mt-5 border-t border-border pt-4">
            <Cell v={mine.matches} l="Matches" />
            <Cell v={mine.runs} l="Runs" />
            <Cell v={mine.wickets} l="Wickets" />
            <Cell v={mine.mvpAwards} l="POTM" />
          </div>
        )}
      </div>

      <p className="eyebrow mt-6 mb-2">Edit profile & backup</p>
      <AccountCard />

      {name && !mine && (
        <div className="flat-card mt-4">
          <p className="text-sm font-bold">No stats yet</p>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            {isPlayer ? `"${name}" is in your players list. Play a finished match with this exact name and your record shows up here.` : `Add yourself to the players list as "${name}", then pick that name in matches.`}
          </p>
          {!isPlayer && (
            <Button variant="secondary" className="w-full mt-3" onClick={() => st.addPlayer(name)}>
              <UserPlus /> Add me as a player
            </Button>
          )}
        </div>
      )}

      {mine && (
        <>
          <div className="flat-card mt-4">
            <p className="eyebrow mb-3">Batting</p>
            <div className="grid grid-cols-4 gap-2">
              <Cell v={mine.runs} l="Runs" />
              <Cell v={`${mine.hs}${mine.hsNotOut ? '*' : ''}`} l="High score" />
              <Cell v={num(mine.avg)} l="Average" />
              <Cell v={num(mine.sr, 1)} l="Strike rate" />
              <Cell v={mine.fours} l="Fours" />
              <Cell v={mine.sixes} l="Sixes" />
              <Cell v={`${mine.fifties}/${mine.hundreds}`} l="50s / 100s" />
              <Cell v={mine.ducks} l="Ducks" />
            </div>
          </div>
          <div className="flat-card mt-3">
            <p className="eyebrow mb-3">Bowling & fielding</p>
            <div className="grid grid-cols-4 gap-2">
              <Cell v={oversLabel(mine.bBalls)} l="Overs" />
              <Cell v={mine.wickets} l="Wickets" />
              <Cell v={mine.bBalls ? `${mine.bestW}/${mine.bestR}` : '—'} l="Best" />
              <Cell v={econ(mine.bRuns, mine.bBalls)} l="Economy" />
              <Cell v={mine.maidens} l="Maidens" />
              <Cell v={mine.catches} l="Catches" />
              <Cell v={mine.runouts} l="Run outs" />
              <Cell v={mine.stumpings} l="Stumpings" />
            </div>
          </div>
          {mine.form.length > 0 && (
            <div className="flat-card mt-3">
              <p className="eyebrow mb-3">Recent form</p>
              <div className="flex gap-2 flex-wrap">
                {mine.form.slice(-10).map((f) => (
                  <Link key={f.matchId} to="/match/$id" params={{ id: f.matchId }} className="ball-chip" style={{ minWidth: 40 }}>
                    {f.runs}{f.out ? '' : '*'}
                  </Link>
                ))}
              </div>
            </div>
          )}
          <Link to="/stats/player/$name" params={{ name: mine.name }} className="section-link block text-center mt-3">
            Full player record
          </Link>
        </>
      )}

      <Button asChild variant="secondary" size="touch" className="w-full mt-6">
        <Link to="/">
          <Home /> Back to home
        </Link>
      </Button>
    </>
  );
}
