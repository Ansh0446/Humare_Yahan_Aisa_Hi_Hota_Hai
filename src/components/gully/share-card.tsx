import { forwardRef } from 'react';
import type { MatchView } from '@/lib/hooks';
import { oversLabel } from '@/lib/engine/innings';
import { playerOfMatch } from '@/lib/engine/stats';
import { sideName } from '@/lib/engine/types';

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
        <span>{new Date(cfg.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {cfg.overs} overs</span>
      </div>
      <div style={{ margin: '26px 0 8px', fontSize: 15, color: lime, fontWeight: 700 }}>{view.live ? view.summary : result.text}</div>
      {(['A', 'B'] as const).map((s) => {
        const inn = ms.innings.find((i) => !i.isSuper && i.battingSide === s && i.started);
        return (
          <div key={s} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,.12)' }}>
            <span style={{ fontSize: 22, fontWeight: 800 }}>{sideName(cfg, s)}</span>
            <span style={{ fontSize: 30, fontWeight: 800 }}>
              {inn ? `${inn.runs}/${inn.wickets}` : '—'}
              {inn && <span style={{ fontSize: 14, fontWeight: 500, opacity: 0.7 }}> ({oversLabel(inn.balls)})</span>}
            </span>
          </div>
        );
      })}
      {ms.innings
        .filter((i) => !i.isSuper && i.started)
        .map((i) => {
          const bat = [...i.batters].sort((a, b) => b.runs - a.runs)[0];
          const bowl = [...i.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
          return (
            <div key={i.inn} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginTop: 14, opacity: 0.9 }}>
              <span>{bat ? `${bat.name} ${bat.runs}(${bat.balls})` : ''}</span>
              <span>{bowl ? `${bowl.name} ${bowl.wickets}/${bowl.runs}` : ''}</span>
            </div>
          );
        })}
      {potm && (
        <div style={{ marginTop: 24, padding: 14, borderRadius: 16, background: 'rgba(179,246,91,.12)', fontSize: 14 }}>
          Player of the match · <b>{potm.name}</b>
          {potm.entry ? ` · ${potm.entry.points.total} pts` : ''}
        </div>
      )}
    </div>
  );
});
ShareCard.displayName = 'ShareCard';
