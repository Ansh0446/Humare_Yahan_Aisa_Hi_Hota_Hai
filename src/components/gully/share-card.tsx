import { forwardRef } from 'react';
import type { MatchView } from '@/lib/hooks';
import { oversLabel } from '@/lib/engine/innings';
import { playerOfMatch } from '@/lib/engine/stats';
import { formatLabel, isSolo, sideName } from '@/lib/engine/types';
import { rankSolo, soloRows } from '@/lib/engine/result';
import { PlayerAvatar } from './avatar';

/** A self-contained, fixed-size card that is rendered off screen and turned into a PNG. */
export const ShareCard = forwardRef<HTMLDivElement, { view: MatchView }>(({ view }, ref) => {
  const { rec, ms, result } = view;
  const cfg = rec.cfg;
  const potm = playerOfMatch(cfg, ms);
  const dark = '#0f1524';
  const lime = '#b3f65b';
  return (
    <div
      ref={ref}
      style={{ width: 540, padding: 32, background: `linear-gradient(160deg, ${dark}, #17314a)`, color: '#f3f6fb', fontFamily: 'system-ui, sans-serif', borderRadius: 28 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, opacity: 0.75 }}>
        <span style={{ fontWeight: 800, color: lime }}>GullyScore</span>
        <span>{new Date(cfg.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {formatLabel(cfg)}</span>
      </div>
      <div style={{ margin: '26px 0 8px', fontSize: 15, color: lime, fontWeight: 700 }}>{view.live ? view.summary : result.text}</div>
      {isSolo(cfg) &&
        rankSolo(soloRows(cfg, ms))
          .slice(0, 5)
          .map((r, i) => (
            <div key={r.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,.12)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, fontWeight: 800 }}>
                <span style={{ opacity: 0.6, width: 20 }}>{i + 1}</span>
                <PlayerAvatar name={r.name} size={30} />
                {r.name}
              </span>
              <span style={{ fontSize: 26, fontWeight: 800 }}>
                {r.state === 'waiting' ? '—' : r.runs}
                {r.state !== 'waiting' && <span style={{ fontSize: 14, fontWeight: 500, opacity: 0.7 }}> ({r.balls})</span>}
              </span>
            </div>
          ))}
      {(isSolo(cfg) ? [] : (['A', 'B'] as const)).map((s) => {
        return (
          <div key={s} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,.12)' }}>
            <span style={{ fontSize: 22, fontWeight: 800 }}>{sideName(cfg, s)}</span>
            <span style={{ fontSize: 30, fontWeight: 800 }}>
              {view.score[s].inn ? view.score[s].text : '—'}
              {view.score[s].inn && <span style={{ fontSize: 14, fontWeight: 500, opacity: 0.7 }}> ({view.score[s].overs})</span>}
            </span>
          </div>
        );
      })}
      {(isSolo(cfg) ? [] : ms.innings)
        .filter((i) => !i.isSuper && i.started)
        .map((i) => {
          const bat = [...i.batters].sort((a, b) => b.runs - a.runs)[0];
          const bowl = [...i.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
          return (
            <div key={i.inn} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginTop: 14, opacity: 0.9 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {bat && <PlayerAvatar name={bat.name} size={22} />}
                {bat ? `${bat.name} ${bat.runs}(${bat.balls})` : ''}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {bowl ? `${bowl.name} ${bowl.wickets}/${bowl.runs}` : ''}
                {bowl && <PlayerAvatar name={bowl.name} size={22} />}
              </span>
            </div>
          );
        })}
      {potm && (
        <div style={{ marginTop: 24, padding: 14, borderRadius: 16, background: 'rgba(179,246,91,.12)', fontSize: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
          <PlayerAvatar name={potm.name} size={46} />
          <span>
            Player of the match
            <br />
            <b style={{ fontSize: 17 }}>{potm.name}</b>
            {potm.entry ? ` · ${potm.entry.points.total} pts` : ''}
          </span>
        </div>
      )}
    </div>
  );
});
ShareCard.displayName = 'ShareCard';
