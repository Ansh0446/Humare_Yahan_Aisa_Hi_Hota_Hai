import { jsPDF } from 'jspdf';
import * as AT from 'jspdf-autotable';
import { allPartnerships, extrasTotal, oversLabel } from './engine/innings';
import { playerOfMatch, rankMvp } from './engine/stats';
import { pointsTable, type Tournament } from './engine/tournament';
import { formatLabel, isSolo, matchTitle, sideName, type MatchRecord } from './engine/types';
import { matchView, fmtDateTime, sr, econ } from './hooks';
import { useAppStore } from './store';
import { mapLink } from './location';

const INK: [number, number, number] = [15, 21, 36];
const GREEN: [number, number, number] = [32, 140, 80];
const GREY: [number, number, number] = [110, 120, 140];

type Doc = jsPDF & { lastAutoTable?: { finalY: number } };
type AutoTableFn = (doc: jsPDF, opts: Record<string, unknown>) => void;
const mod = AT as unknown as { default?: AutoTableFn | { default?: AutoTableFn }; autoTable?: AutoTableFn };
const autoTable: AutoTableFn =
  mod.autoTable ?? (typeof mod.default === 'function' ? mod.default : (mod.default as { default?: AutoTableFn } | undefined)?.default) ?? ((() => {
    throw new Error('jspdf-autotable failed to load');
  }) as AutoTableFn);

export function buildMatchPdf(rec: MatchRecord, tournament?: Tournament, all: MatchRecord[] = [], photosIn?: Record<string, string>): jsPDF {
  const view = matchView(rec);
  const { ms, result } = view;
  const cfg = rec.cfg;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' }) as Doc;
  const photos = photosIn ?? useAppStore.getState().photos;
  /** draws a photo clipped to a circle */
  const roundPhoto = (photo: string, x: number, y: number, size: number) => {
    const d = doc as unknown as { saveGraphicsState: () => void; restoreGraphicsState: () => void; clip: () => void; discardPath: () => void };
    d.saveGraphicsState();
    try {
      doc.circle(x + size / 2, y + size / 2, size / 2, null);
      d.clip();
      d.discardPath();
      doc.addImage(photo, 'JPEG', x, y, size, size);
    } finally {
      d.restoreGraphicsState();
    }
  };
  const W = doc.internal.pageSize.getWidth();
  const M = 36;
  let y = 0;
  const after = () => (doc.lastAutoTable?.finalY ?? y) + 14;
  const need = (h: number) => {
    if (y + h > doc.internal.pageSize.getHeight() - 50) {
      doc.addPage();
      y = M;
    }
  };
  const heading = (text: string) => {
    need(40);
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...INK).text(text, M, y);
    y += 8;
  };
  /** photoCol: the first column holds player names; draw each player's photo before the name */
  const table = (head: string[], body: (string | number)[][], opts: { widths?: number[]; fill?: [number, number, number]; photoCol?: boolean } = {}) => {
    autoTable(doc, {
      startY: y,
      head: [head],
      body: body.map((r) => r.map(String)),
      margin: { left: M, right: M },
      styles: { fontSize: 8.5, cellPadding: 4, textColor: INK },
      headStyles: { fillColor: opts.fill ?? INK, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [244, 247, 251] },
      columnStyles: Object.fromEntries(
        (opts.widths ?? []).map((w, i) => [i, i === 0 && opts.photoCol ? { cellWidth: w + 18, cellPadding: { top: 4, bottom: 4, right: 4, left: 24 } } : { cellWidth: w }]),
      ),
      didDrawCell: (d: { section: string; column: { index: number }; cell: { raw: unknown; x: number; y: number; height: number } }) => {
        if (!opts.photoCol || d.section !== 'body' || d.column.index !== 0) return;
        const photo = photos[String(d.cell.raw)];
        if (photo) {
          try {
            roundPhoto(photo, d.cell.x + 4, d.cell.y + (d.cell.height - 16) / 2, 16);
          } catch {
            /* a damaged photo should never break the report */
          }
        }
      },
    });
    y = after();
  };

  // header
  doc.setFillColor(...INK).rect(0, 0, W, 78, 'F');
  doc.setTextColor(179, 246, 91).setFont('helvetica', 'bold').setFontSize(11).text('GULLYSCORE · MATCH REPORT', M, 28);
  doc.setTextColor(255).setFontSize(18).text(matchTitle(cfg), M, 52);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(200, 208, 222);
  const when = `${fmtDateTime(cfg.createdAt)}${cfg.venue ? ' · ' : ''}`;
  doc.text(when, M, 68);
  if (cfg.venue) {
    const x = M + doc.getTextWidth(when);
    if (cfg.venueGeo) {
      doc.setTextColor(179, 246, 91).textWithLink(cfg.venue, x, 68, { url: mapLink(cfg.venueGeo) });
    } else {
      doc.text(cfg.venue, x, 68);
    }
  }
  y = 100;

  doc.setTextColor(...GREEN).setFont('helvetica', 'bold').setFontSize(14).text(view.live ? view.summary : result.text, M, y);
  y += 18;
  const tossWon = sideName(cfg, cfg.tossWinner);
  const rules = [cfg.rules.lastManStands && 'Last man stands', cfg.rules.oneTipOneHand && 'One tip one hand', cfg.rules.bowlerLimit > 0 ? `Bowler limit ${cfg.rules.bowlerLimit} ov` : 'No bowler limit'].filter(Boolean).join(' · ');
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GREY);
  doc.text(`${formatLabel(cfg)}${isSolo(cfg) ? '' : ` · Toss: ${tossWon} chose to ${cfg.tossChoice}`} · Wide ${cfg.wideRuns}, no-ball ${cfg.noBallRuns}`, M, y);
  y += 12;
  doc.text(`Rules: ${rules}${tournament ? ' · ' + tournament.name : ''}${cfg.edited ? ' · edited' : ''}`, M, y);
  y += 18;

  const potm = playerOfMatch(cfg, ms);
  if (potm) {
    doc.setFillColor(238, 248, 226).roundedRect(M, y - 4, W - 2 * M, 46, 8, 8, 'F');
    const pPhoto = photos[potm.name];
    let tx = M + 12;
    if (pPhoto) {
      try {
        roundPhoto(pPhoto, M + 8, y, 34);
        tx = M + 50;
      } catch {
        /* ignore a damaged photo */
      }
    }
    doc.setTextColor(...INK).setFont('helvetica', 'bold').setFontSize(11).text(`Player of the match: ${potm.name}`, tx, y + 12);
    const e = potm.entry;
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GREY).text(
      `${potm.mode === 'manual' ? 'Picked manually' : 'Auto pick by MVP points'}${e ? ` · ${e.points.total} pts (bat ${e.points.batting}, bowl ${e.points.bowling}, field ${e.points.fielding})` : ''}`,
      tx,
      y + 26,
    );
    y += 62;
  }

  for (const st of ms.innings) {
    need(120);
    const team = isSolo(cfg) ? (st.batters[0]?.name ?? '') : sideName(cfg, st.battingSide);
    heading(`${st.isSuper ? 'Super over' : `Innings ${st.inn}`} · ${team}  ${st.runs}/${st.wickets} (${oversLabel(st.balls)} ov)${st.finishReason === 'declared' ? ' declared' : ''}`);
    const pool = st.isSuper || isSolo(cfg) ? st.batters.map((b) => b.name) : ms.squads[st.battingSide];
    table(
      ['Batter', 'Dismissal', 'R', 'B', '4s', '6s', 'SR'],
      st.batters.map((b) => [b.name, b.how || (b.out ? 'out' : 'not out'), b.runs, b.balls, b.fours, b.sixes, sr(b.runs, b.balls)]),
      { widths: [92, 190, 30, 30, 30, 30, 45], photoCol: true },
    );
    const x = st.extras;
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...INK);
    doc.text(`Extras ${extrasTotal(st)} (wd ${x.wd}, nb ${x.nb}, b ${x.b}, lb ${x.lb}, pen ${x.pen})`, M, y);
    y += 12;
    const dnb = pool.filter((n) => !st.batters.some((b) => b.name === n));
    if (dnb.length) {
      doc.setTextColor(...GREY).text(`Did not bat: ${dnb.join(', ')}`, M, y, { maxWidth: W - 2 * M });
      y += 14;
    }
    y += 4;
    table(
      ['Bowler', 'O', 'M', 'R', 'W', 'Econ', 'Dots', 'Wd', 'Nb'],
      st.bowlers.map((b) => [b.name, oversLabel(b.balls), b.maidens, b.runs, b.wickets, econ(b.runs, b.balls), b.dots, b.wides, b.noballs]),
      { widths: [132, 40, 30, 35, 30, 45, 40, 30, 30], fill: GREEN, photoCol: true },
    );
    if (st.fow.length) {
      need(30);
      doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...INK).text('Fall of wickets', M, y);
      y += 11;
      doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GREY);
      const lines = doc.splitTextToSize(st.fow.map((f) => `${f.score}-${f.wicket} (${f.player}, ${f.over})`).join(',  '), W - 2 * M);
      doc.text(lines, M, y);
      y += lines.length * 11 + 8;
    }
    const parts = allPartnerships(st);
    if (parts.length) {
      need(60);
      table(['Partnership', 'Runs', 'Balls'], parts.map((p) => [`${p.a} & ${p.b}`, p.runs, p.balls]), { widths: [300, 60, 60], fill: GREY });
    }
    y += 6;
  }

  const rank = rankMvp(cfg, ms).slice(0, 8);
  if (rank.length) {
    need(120);
    heading('Top performers (MVP points)');
    table(
      ['Player', 'Batting', 'Bowling', 'Fielding', 'Total'],
      rank.map((r) => [r.name, r.points.batting, r.points.bowling, r.points.fielding, r.points.total]),
      { widths: [162, 70, 70, 70, 70], photoCol: true },
    );
  }

  if (tournament) {
    need(120);
    heading(`${tournament.name} · points table`);
    table(
      ['Team', 'P', 'W', 'L', 'T', 'Pts', 'NRR'],
      pointsTable(tournament, all.length ? all : [rec]).map((r) => [r.team, r.p, r.w, r.l, r.t, r.pts, (r.nrr >= 0 ? '+' : '') + r.nrr.toFixed(3)]),
      { widths: [170, 30, 30, 30, 30, 40, 60] },
    );
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GREY);
    doc.text(`GullyScore · ${i}/${pages}`, W - M, doc.internal.pageSize.getHeight() - 20, { align: 'right' });
  }
  return doc;
}

export function downloadMatchPdf(rec: MatchRecord, tournament?: Tournament, all?: MatchRecord[]) {
  const doc = buildMatchPdf(rec, tournament, all);
  const safe = matchTitle(rec.cfg).replace(/[^a-z0-9]+/gi, '-');
  doc.save(`${safe}-${new Date(rec.cfg.createdAt).toISOString().slice(0, 10)}.pdf`);
}
