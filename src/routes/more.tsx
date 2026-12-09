import { createFileRoute, Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ChevronRight, Download, Moon, Shield, Trash2, Trophy, Upload, User, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exportData, useAppStore, type BackupData } from '@/lib/store';
import { buildBackup, downloadFile, parseBackup, previewImport, type ImportPreview } from '@/lib/backup';
import { preloadSounds, unlockSound } from '@/lib/sound';
import { PlayerAvatar } from '@/components/gully/avatar';
import { ConfirmSheet, GullySheet, PageBar, Segment, Stepper, Toggle } from '@/components/gully/shared';

export const Route = createFileRoute('/more')({ component: More });

function Row({ to, icon: Icon, title, text }: { to: '/teams' | '/rules' | '/tournaments' | '/players'; icon: typeof Users; title: string; text: string }) {
  return (
    <Link to={to} className="list-row">
      <span className="tournament-icon" style={{ height: 38 }}>
        <Icon size={18} />
      </span>
      <span>
        <p>{title}</p>
        <small>{text}</small>
      </span>
      <ChevronRight size={16} />
    </Link>
  );
}

function More() {
  const st = useAppStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: BackupData; preview: ImportPreview; at: number } | null>(null);
  const [confirm, setConfirm] = useState<'clear' | 'replace' | null>(null);
  const s = st.settings;

  const doExport = () => {
    downloadFile(`gullyscore-backup-${format(Date.now(), 'yyyy-MM-dd-HHmm')}.json`, buildBackup(exportData()));
    toast.success('Backup saved to your downloads');
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const res = parseBackup(await f.text());
    if (!res.ok) return void toast.error(res.error);
    setPending({ data: res.data, preview: previewImport(res.data, exportData()), at: res.exportedAt });
  };
  const lastSaved = st.lastSaved ? format(st.lastSaved, 'd MMM, h:mm a') : 'nothing yet';

  return (
    <>
      <PageBar title="More" back="/" />
      <Link to="/profile" className="flat-card mb-2 flex items-center gap-4">
        <PlayerAvatar name={st.settings.userName || 'Me'} size={48} photo={st.settings.userPhoto || undefined} />
        <span className="flex-1 min-w-0">
          <p className="font-extrabold truncate">{st.settings.userName || 'Your profile'}</p>
          <small className="text-muted-foreground">My stats, name, photo and Google backup</small>
        </span>
        <ChevronRight size={16} />
      </Link>
      <div className="flat-card">
        <Row to="/tournaments" icon={Trophy} title="Tournaments" text="League and knockout with points table" />
        <Row to="/players" icon={User} title="Players" text={`${st.players.length} saved · search, add, records`} />
        <Row to="/teams" icon={Users} title="Teams" text={`${st.teams.length} saved teams`} />
        <Row to="/rules" icon={Shield} title="Gully rules" text="Presets and defaults for new matches" />
      </div>

      <p className="eyebrow mt-7 mb-2">Appearance</p>
      <Segment items={['system', 'light', 'dark']} value={st.theme} onChange={(v) => st.setTheme(v as 'system' | 'light' | 'dark')} />

      <p className="eyebrow mt-4 mb-2">Scoring</p>
      <div className="rule-row flex justify-between items-center gap-3">
        <div>
          <p>Sound effects</p>
          <small>Plays a sound on a six, a wicket, a bowled and a run out. Undo never plays one.</small>
        </div>
        <Toggle label="Sound effects" checked={s.sound !== false} onChange={(v) => { st.setSettings({ sound: v }); if (v) { unlockSound(); preloadSounds(); } }} />
      </div>
      <div className="rule-row flex justify-between items-center gap-3">
        <div>
          <p>Ask shot direction</p>
          <small>After a four or six, tap where it went (wagon wheel).</small>
        </div>
        <Toggle label="Ask shot direction" checked={s.askShot} onChange={(v) => st.setSettings({ askShot: v })} />
      </div>
      <div className="rule-row">
        <p>Player of the match</p>
        <small>Default for new matches. You can still change it on any result.</small>
        <Segment items={['Auto (MVP)', 'Manual']} value={s.potmMode === 'manual' ? 'Manual' : 'Auto (MVP)'} onChange={(v) => st.setSettings({ potmMode: v === 'Manual' ? 'manual' : 'auto' })} />
      </div>
      <div className="rule-row flex justify-between items-center">
        <p>Wide penalty</p>
        <Stepper value={s.wideRuns} onChange={(v) => st.setSettings({ wideRuns: v })} min={0} max={5} />
      </div>
      <div className="rule-row flex justify-between items-center">
        <p>No-ball penalty</p>
        <Stepper value={s.noBallRuns} onChange={(v) => st.setSettings({ noBallRuns: v })} min={0} max={5} />
      </div>
      <div className="rule-row flex justify-between items-center">
        <p>Tournament win points</p>
        <Stepper value={s.ptsWin} onChange={(v) => st.setSettings({ ptsWin: v })} min={1} max={5} />
      </div>
      <div className="rule-row flex justify-between items-center">
        <p>Tournament tie points</p>
        <Stepper value={s.ptsTie} onChange={(v) => st.setSettings({ ptsTie: v })} min={0} max={3} />
      </div>

      <p className="eyebrow mt-7 mb-2">Backup</p>
      <div className="flat-card">
        <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
          Everything lives on this phone. Export a file now and then, and keep it somewhere safe. Last change saved: <strong>{lastSaved}</strong>.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="brand" onClick={doExport}>
            <Download /> Export
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload /> Import
          </Button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </div>

      <p className="eyebrow mt-7 mb-2">Data</p>
      <Button variant="secondary" className="w-full text-destructive" onClick={() => setConfirm('clear')}>
        <Trash2 /> Clear all data
      </Button>
      <p className="text-[10px] text-muted-foreground text-center mt-8 flex items-center justify-center gap-1">
        <Moon size={10} /> GullyScore · works offline
      </p>

      <GullySheet open={!!pending} onClose={() => setPending(null)} title="Import backup" description={pending ? `Made ${format(pending.at, 'd MMM yyyy, h:mm a')}` : undefined}>
        {pending && (
          <>
            <div className="flat-card text-xs leading-loose">
              <p><strong>{pending.preview.matchesNew}</strong> new matches ({pending.preview.matchesDup} already here)</p>
              <p><strong>{pending.preview.teamsNew}</strong> new teams · <strong>{pending.preview.playersNew}</strong> new players</p>
              <p><strong>{pending.preview.tournamentsNew}</strong> new tournaments · <strong>{pending.preview.presetsNew}</strong> new presets</p>
            </div>
            <div className="grid gap-3 mt-5">
              <Button variant="brand" size="touch" onClick={() => { st.mergeIn(pending.data); setPending(null); toast.success('Backup merged'); }}>
                Merge into my data
              </Button>
              <Button variant="secondary" size="touch" className="text-destructive" onClick={() => setConfirm('replace')}>
                Replace everything
              </Button>
            </div>
          </>
        )}
      </GullySheet>

      <ConfirmSheet open={confirm === 'replace'} onClose={() => setConfirm(null)} title="Replace all data?" text="Everything currently on this phone is overwritten by the backup." confirmLabel="Replace" onConfirm={() => { if (pending) st.replaceAll(pending.data); setPending(null); setConfirm(null); toast.success('Backup restored'); }} />
      <ConfirmSheet open={confirm === 'clear'} onClose={() => setConfirm(null)} title="Delete everything?" text="All matches, teams, players and tournaments are removed. Export a backup first if you might want them." confirmLabel="Delete all" onConfirm={() => { st.clearAll(); setConfirm(null); toast('All data cleared'); }} />
    </>
  );
}
