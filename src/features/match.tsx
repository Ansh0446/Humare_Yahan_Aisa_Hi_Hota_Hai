import { useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Download, Image as ImageIcon, Pencil, Play, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { econ, fmtDateTime, sr, useMatchView, useRecord } from '@/lib/hooks';
import { BarRow, Empty, Ground, GullySheet, PageBar, Segment, TeamAvatar, Worm, type WormSeries } from '@/components/gully/shared';
import { allPartnerships, extrasTotal, oversLabel, type InningsState } from '@/lib/engine/innings';
import { playerOfMatch, rankMvp } from '@/lib/engine/stats';
import { Wagon3D } from '@/components/gully/wagon3d';
import { isSolo, isTest, matchTitle, sideName } from '@/lib/engine/types';
import { SoloBoard } from '@/components/gully/solo-board';
import { downloadMatchPdf } from '@/lib/pdf';
import { shareNode } from '@/lib/share';
import { mapLink } from '@/lib/location';
import { ShareCard } from '@/components/gully/share-card';
import { PickList } from '@/components/gully/pickers';
import { PlayerAvatar } from '@/components/gully/avatar';

const TABS = ['Summary', 'Scorecard', 'Wagon wheel', 'Partnerships'];

function innLabel(names: (s: 'A' | 'B') => string, st: InningsState) {
  return `${st.isSuper ? 'Super over' : `Inn ${st.inn}`} · ${names(st.battingSide)}`;
}

export function MatchPage({ id }: { id: string }) {
  const rec = useRecord(id);
  const view = useMatchView(rec);
  const store = useAppStore();
  const [tab, setTab] = useState('Summary');
  const [potmOpen, setPotmOpen] = useState(false);
  const [wagonInn, setWagonInn] = useState(1);
  const [wagonRuns, setWagonRuns] = useState(0);
  const [wagonBat, setWagonBat] = useState('');
  const [wagon3d, setWagon3d] = useState(false);
  const [busy, setBusy] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  const ranking = useMemo(() => (view ? rankMvp(view.rec.cfg, view.ms) : []), [view]);
  if (!rec || !view) return <Empty title="Match not found" text="It may have been deleted." />;
  const { cfg } = rec;
  const { ms, result } = view;
  const name = (s: 'A' | 'B') => sideName(cfg, s);
  const solo = isSolo(cfg);
  const lab = (st: InningsState) => (solo ? `Turn ${st.inn} · ${st.batters[0]?.name ?? ''}` : innLabel(name, st));
  const potm = playerOfMatch(cfg, ms);
  const tournament = store.tournaments.find((t) => t.id === cfg.tournamentId);
  const main = ms.innings.filter((i) => !i.isSuper);

  const series: WormSeries[] = main.map((st, i) => ({
    name: isTest(cfg) ? `${name(st.battingSide)} (inn ${st.inn})` : name(st.battingSide),
    cls: st.battingSide === main[0]?.battingSide ? 'l1' : 'l2',
    points: [0, ...st.runsByOver, ...(st.balls % 6 ? [st.runs] : [])],
    wickets: st.fow.map((f) => Math.floor(Number(f.over)) + 1),
  }));

  const sharePng = async () => {
    if (!shareRef.current) return;
    setBusy(true);
    try {
      const r = await shareNode(shareRef.current, matchTitle(cfg).replace(/\s+/g, '-'), matchTitle(cfg));
      if (r === 'downloaded') toast.success('Scorecard image saved');
    } catch {
      toast.error('Could not create the image');
    }
    setBusy(false);
  };
  const pdf = () => {
    try {
      downloadMatchPdf(rec, tournament, store.matches);
      toast.success('PDF report downloaded');
    } catch (e) {
      console.error(e);
      toast.error('Could not create the PDF');
    }
  };

  const wagonSt = ms.byInn[wagonInn] ?? ms.innings[0];

  return (
    <>
      <PageBar title="Match" back="/matches" />
      <div className="flat-card">
        <div className="flex justify-between text-[10px] text-muted-foreground mb-3">
          <span>
            {fmtDateTime(cfg.createdAt)} · {isTest(cfg) ? `Test · ${cfg.overs} ov` : solo ? `Solo · ${cfg.overs} ov each` : `${cfg.overs} ov`}
            {cfg.venue && (
              <>
                {' · '}
                {cfg.venueGeo ? (
                  <a href={mapLink(cfg.venueGeo)} target="_blank" rel="noreferrer" className="text-primary underline">
                    {cfg.venue}
                  </a>
                ) : (
                  cfg.venue
                )}
              </>
            )}
          </span>
          {cfg.edited && <span>Edited</span>}
        </div>
        {solo && <SoloBoard cfg={cfg} ms={ms} live={view.live} />}
        {(solo ? [] : (['A', 'B'] as const)).map((s) => (
          <div key={s} className="flex items-center justify-between py-2">
            <span className="flex items-center gap-2 font-bold text-sm min-w-0">
              <TeamAvatar name={name(s)} tone={s === 'B' ? 'blue' : ''} />
              <span className="truncate">{name(s)}</span>
            </span>
            <strong className="text-lg">
              {view.score[s].text}
              <span className="text-[10px] font-normal text-muted-foreground"> {view.score[s].overs && `(${view.score[s].overs})`}</span>
            </strong>
          </div>
        ))}
        <p className="text-xs font-bold text-emerald mt-3 flex items-center gap-1.5">
          <Trophy size={13} /> {view.live ? view.summary : result.text}
        </p>
        {!solo && (
          <p className="text-[10px] text-muted-foreground mt-1">
            {name(cfg.tossWinner)} won the toss and chose to {cfg.tossChoice}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 mt-3">
        {view.live ? (
          <Button asChild variant="brand">
            <Link to="/live/$id" params={{ id }}>
              <Play /> Resume scoring
            </Link>
          </Button>
        ) : (
          <Button asChild variant="secondary">
            <Link to="/matches/$id/edit" params={{ id }}>
              <Pencil /> Edit score
            </Link>
          </Button>
        )}
        <Button variant="secondary" onClick={pdf}>
          <Download /> PDF report
        </Button>
        <Button variant="secondary" className="col-span-2" onClick={sharePng} disabled={busy}>
          <ImageIcon /> {busy ? 'Making image…' : 'Share scorecard image'}
        </Button>
      </div>

      <Segment items={TABS} value={tab} onChange={setTab} />

      {tab === 'Summary' && (
        <>
          {potm && (
            <div className="flat-card" style={{ borderColor: 'color-mix(in oklab, var(--amber) 40%, var(--border))' }}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="eyebrow">Player of the match</p>
                  <p className="flex items-center gap-3 text-xl font-extrabold mt-2">
                    <PlayerAvatar name={potm.name} size={48} />
                    {potm.name}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {potm.mode === 'manual' ? 'Picked manually' : 'Auto pick by MVP points'}
                    {potm.entry ? ` · ${potm.entry.points.total} pts` : ''}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setPotmOpen(true)}>
                  Change
                </Button>
              </div>
              {potm.entry && (
                <p className="text-xs mt-3 text-muted-foreground">
                  {potm.entry.stats.runs} runs ({potm.entry.stats.balls}) · {potm.entry.stats.wickets} wkts ·{' '}
                  {potm.entry.stats.catches + potm.entry.stats.runouts + potm.entry.stats.stumpings} dismissals
                </p>
              )}
            </div>
          )}
          {!solo && <p className="eyebrow mt-6 mb-2">Run progression</p>}
          <div className="flat-card" hidden={solo}>
            <Worm series={series} />
            <div className="flex gap-4 text-[10px] mt-2">
              {series.map((s) => (
                <span key={s.name} className={s.cls === 'l1' ? 'text-emerald' : 'text-blue'}>
                  ● {s.name}
                </span>
              ))}
              <span className="text-destructive">● wicket</span>
            </div>
          </div>
          <p className="eyebrow mt-6 mb-3">MVP ranking</p>
          <div className="flat-card">
            {ranking.slice(0, 6).map((r, i) => (
              <BarRow key={r.name} lead={<PlayerAvatar name={r.name} size={18} />} label={`${i + 1}. ${r.name}`} value={r.points.total} max={ranking[0]?.points.total ?? 1} right={`${r.points.total} pts`} tone={r.stats.side === 'B' ? 'blue' : ''} />
            ))}
            {!ranking.length && <p className="text-xs text-muted-foreground">No data yet.</p>}
          </div>
        </>
      )}

      {tab === 'Scorecard' &&
        ms.innings.map((st) => (
          <div key={st.inn} className="flat-card mb-4">
            <div className="flex justify-between items-baseline mb-2">
              <strong className="text-sm">{lab(st)}</strong>
              <strong>
                {st.runs}/{st.wickets} <span className="text-[10px] font-normal text-muted-foreground">({oversLabel(st.balls)})</span>
              </strong>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Batter</th>
                  <th>R</th>
                  <th>B</th>
                  <th>4s</th>
                  <th>6s</th>
                  <th>SR</th>
                </tr>
              </thead>
              <tbody>
                {st.batters.map((b) => (
                  <tr key={b.name}>
                    <td>
                      <span className="flex items-center gap-2">
                        <PlayerAvatar name={b.name} size={26} />
                        <span>
                          <span className="font-bold text-[11px]">{b.name}</span>
                          <br />
                          <span className="text-muted-foreground">{b.how || (b.out ? 'out' : 'not out')}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <strong>{b.runs}</strong>
                    </td>
                    <td>{b.balls}</td>
                    <td>{b.fours}</td>
                    <td>{b.sixes}</td>
                    <td>{sr(b.runs, b.balls)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[10px] text-muted-foreground my-2">
              Extras {extrasTotal(st)} (wd {st.extras.wd}, nb {st.extras.nb}, b {st.extras.b}, lb {st.extras.lb}, pen {st.extras.pen})
            </p>
            <table className="data-table mt-3">
              <thead>
                <tr>
                  <th>Bowler</th>
                  <th>O</th>
                  <th>M</th>
                  <th>R</th>
                  <th>W</th>
                  <th>Econ</th>
                </tr>
              </thead>
              <tbody>
                {st.bowlers.map((b) => (
                  <tr key={b.name}>
                    <td className="font-bold text-[11px]">
                      <span className="flex items-center gap-2">
                        <PlayerAvatar name={b.name} size={22} />
                        {b.name}
                      </span>
                    </td>
                    <td>{oversLabel(b.balls)}</td>
                    <td>{b.maidens}</td>
                    <td>{b.runs}</td>
                    <td>
                      <strong>{b.wickets}</strong>
                    </td>
                    <td>{econ(b.runs, b.balls)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {st.fow.length > 0 && (
              <p className="text-[10px] text-muted-foreground mt-3 leading-relaxed">
                <strong className="text-foreground">Fall of wickets:</strong> {st.fow.map((f) => `${f.score}-${f.wicket} (${f.player}, ${f.over} ov)`).join(', ')}
              </p>
            )}
          </div>
        ))}

      {tab === 'Wagon wheel' && (
        <>
          <div className="chip-row">
            {ms.innings.map((st) => (
              <Button key={st.inn} variant="chip" data-active={!wagon3d && wagonSt?.inn === st.inn} onClick={() => { setWagon3d(false); setWagonInn(st.inn); }}>
                {lab(st)}
              </Button>
            ))}
            <Button variant="chip" data-active={wagon3d} onClick={() => setWagon3d(true)}>
              3D view
            </Button>
          </div>
          {(() => {
            const all = wagon3d ? ms.innings.flatMap((x) => x.wagon) : wagonSt?.wagon ?? [];
            const batters = [...new Set(all.map((x) => x.batter))];
            const shown = all.filter((x) => (wagon3d || !wagonRuns || x.runs === wagonRuns) && (!wagonBat || x.batter === wagonBat));
            return (
              <>
                {all.length > 0 && (
                  <>
                    <div className="chip-row mt-2" hidden={wagon3d}>
                      {[0, 1, 2, 3, 4, 6].map((r) => (
                        <Button key={r} variant="chip" data-active={wagonRuns === r} onClick={() => setWagonRuns(r)}>
                          {r === 0 ? 'All shots' : r === 4 ? 'Fours' : r === 6 ? 'Sixes' : `${r} run${r > 1 ? 's' : ''}`}
                        </Button>
                      ))}
                    </div>
                    {batters.length > 1 && (
                      <div className="chip-row mt-1">
                        <Button variant="chip" data-active={!wagonBat} onClick={() => setWagonBat('')}>
                          Everyone
                        </Button>
                        {batters.map((b) => (
                          <Button key={b} variant="chip" data-active={wagonBat === b} onClick={() => setWagonBat(b)}>
                            {b}
                          </Button>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {wagon3d ? <Wagon3D shots={shown} /> : <Ground shots={shown} />}
                <p className="text-[10px] text-muted-foreground text-center mt-2">
                  {all.length ? `${shown.length} of ${all.length} shots shown` : 'No shots placed. Tap the ground after a boundary while scoring.'}
                </p>
              </>
            );
          })()}
        </>
      )}

      {tab === 'Partnerships' &&
        ms.innings.map((st) => {
          const parts = allPartnerships(st);
          const max = Math.max(1, ...parts.map((p) => p.runs));
          return (
            <div key={st.inn} className="flat-card mb-4">
              <strong className="text-sm block mb-4">{lab(st)}</strong>
              {parts.map((p, i) => (
                <BarRow key={i} label={`${p.a} & ${p.b}`} value={p.runs} max={max} right={`${p.runs} (${p.balls})`} />
              ))}
              {!parts.length && <p className="text-xs text-muted-foreground">No partnerships yet.</p>}
            </div>
          );
        })}

      <GullySheet open={potmOpen} onClose={() => setPotmOpen(false)} title="Player of the match">
        <Segment
          items={['Auto (MVP)', 'Manual']}
          value={cfg.potmMode === 'manual' ? 'Manual' : 'Auto (MVP)'}
          onChange={(v) => store.patchCfg(id, { potmMode: v === 'Manual' ? 'manual' : 'auto', potmManual: v === 'Manual' ? (cfg.potmManual ?? ranking[0]?.name) : cfg.potmManual })}
        />
        {cfg.potmMode === 'manual' ? (
          <PickList options={[...cfg.squads.A, ...cfg.squads.B]} value={cfg.potmManual} onChange={(n) => store.patchCfg(id, { potmManual: n })} />
        ) : (
          <p className="text-xs text-muted-foreground leading-relaxed">
            Best total of batting (runs, boundaries, strike rate), bowling (wickets, dots, maidens, economy) and fielding (catches, run-outs, stumpings) points.
          </p>
        )}
      </GullySheet>

      <div style={{ position: 'fixed', left: -9999, top: 0 }} aria-hidden>
        <ShareCard ref={shareRef} view={view} />
      </div>
    </>
  );
}
