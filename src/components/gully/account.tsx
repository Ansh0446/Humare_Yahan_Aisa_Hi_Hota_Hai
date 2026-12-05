import { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogOut, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { cloudAdapter, cloudConfigured, deleteCloudData, signInGoogle, signOut, supabase } from '@/lib/cloud';
import { storeIO, syncOnce, useSyncUi, type SyncMode } from '@/lib/sync';
import { ConfirmSheet, GullySheet } from './shared';
import { PhotoButton } from './avatar';

let trigger: ((mode: SyncMode | 'auto') => void) | null = null;
export const requestSync = (mode: SyncMode | 'auto' = 'auto') => trigger?.(mode);

/** Mounted once in the shell. Does nothing unless the Supabase keys exist AND the person signed in. */
export function useCloudSync(ready: boolean) {
  useEffect(() => {
    if (!ready || !cloudConfigured) return;
    const sb = supabase();
    if (!sb) return;
    let userId: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let again = false;
    let startSaved = 0;

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void run('auto'), 2500);
    };
    const run = async (mode: SyncMode | 'auto') => {
      if (!userId) return;
      if (!navigator.onLine) return void useSyncUi.setState({ status: 'offline' });
      if (running) {
        again = true;
        return;
      }
      running = true;
      startSaved = useAppStore.getState().lastSaved;
      useSyncUi.setState({ status: 'syncing', error: '' });
      try {
        const r = await syncOnce(storeIO(cloudAdapter(userId)), mode);
        useSyncUi.setState(r === 'needs-choice' ? { needsChoice: true, status: 'idle' } : { needsChoice: false, status: 'idle', lastAt: Date.now() });
      } catch (e) {
        useSyncUi.setState({ status: navigator.onLine ? 'error' : 'offline', error: e instanceof Error ? e.message : 'Sync failed' });
      } finally {
        running = false;
        if (again || useAppStore.getState().lastSaved !== startSaved) {
          again = false;
          if (!useSyncUi.getState().needsChoice) schedule();
        }
      }
    };
    trigger = (m) => void run(m);

    const setUser = (session: { user: { id: string; email?: string | undefined } } | null) => {
      userId = session?.user.id ?? null;
      useSyncUi.setState({ email: session?.user.email ?? '', status: session ? 'idle' : 'off', needsChoice: false });
      if (session) setTimeout(() => void run('auto'), 0);
    };
    void sb.auth.getSession().then(({ data }) => setUser(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      if ((session?.user.id ?? null) !== userId) setUser(session);
    });
    const unsub = useAppStore.subscribe((s, p) => {
      if (userId && s.lastSaved !== p.lastSaved && !useSyncUi.getState().needsChoice) schedule();
    });
    const wake = () => {
      if (userId && document.visibilityState !== 'hidden' && !useSyncUi.getState().needsChoice) void run('auto');
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearTimeout(timer);
      sub.subscription.unsubscribe();
      unsub();
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
      trigger = null;
    };
  }, [ready]);
}

const googleSignIn = async () => {
  try {
    await signInGoogle();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'Could not start Google sign-in');
  }
};

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

/** Shown once, on first launch. Both paths are equal: guest (local only) or Google (also saves to the cloud). */
export function ProfileSheet({ open }: { open: boolean }) {
  const welcome = useAppStore((s) => s.welcome);
  const setSettings = useAppStore((s) => s.setSettings);
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const save = () => {
    setSettings({ userName: name.trim(), userPhoto: photo ?? '' });
    welcome(); // asked once only, set before any redirect
  };
  return (
    <GullySheet open={open} onClose={save} title="Welcome to GullyScore">
      <p className="text-sm text-muted-foreground mb-5 leading-relaxed">
        Score gully matches ball by ball, with your own rules. Everything is saved on this phone and works offline. No account needed.
      </p>
      <div className="flex items-center gap-4 mb-5">
        <PhotoButton name={name || 'Me'} size={64} value={photo} onChange={(u) => setPhoto(u ?? undefined)} />
        <input className="field flex-1" placeholder="Your name (optional)" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
      </div>
      <Button variant="brand" size="touch" className="w-full" onClick={save}>
        Continue
      </Button>
      {cloudConfigured && (
        <>
          <p className="text-xs text-muted-foreground text-center my-3">or, if you want your data safe if you lose the phone</p>
          <Button
            variant="secondary"
            size="touch"
            className="w-full"
            onClick={() => {
              save();
              void googleSignIn();
            }}
          >
            <GoogleG /> Save my data with Google
          </Button>
        </>
      )}
    </GullySheet>
  );
}

/** Asked only the very first time a signed-in phone finds data on both sides. */
export function SyncChoiceSheet() {
  const needs = useSyncUi((s) => s.needsChoice);
  const go = (m: SyncMode) => requestSync(m);
  return (
    <GullySheet open={needs} onClose={() => undefined} title="Data found in the cloud">
      <p className="text-sm text-muted-foreground mb-4 leading-relaxed">This account already has saved data, and this phone has data too. What should we do?</p>
      <div className="grid gap-3">
        <Button variant="brand" size="touch" onClick={() => go('merge')}>
          Merge both (recommended)
        </Button>
        <Button variant="secondary" size="touch" onClick={() => go('cloud')}>
          Use cloud data only (replaces this phone)
        </Button>
        <Button variant="secondary" size="touch" onClick={() => go('local')}>
          Keep this phone only (overwrites cloud)
        </Button>
      </div>
    </GullySheet>
  );
}

/** Top of the More page. */
export function AccountCard() {
  const name = useAppStore((s) => s.settings.userName);
  const photo = useAppStore((s) => s.settings.userPhoto);
  const setSettings = useAppStore((s) => s.setSettings);
  const { status, email, error, lastAt } = useSyncUi();
  const [confirm, setConfirm] = useState<'cloud' | null>(null);
  const signedIn = Boolean(email);

  const statusText =
    status === 'syncing' ? 'Syncing…' : status === 'offline' ? 'Offline, will sync later' : status === 'error' ? `Sync problem: ${error}` : lastAt ? `Saved to cloud · ${format(lastAt, 'h:mm a')}` : 'Connected';

  return (
    <div className="flat-card mb-2">
      <div className="flex items-center gap-4">
        <PhotoButton name={name || 'Me'} size={56} value={photo || undefined} onChange={(u) => setSettings({ userPhoto: u ?? '' })} />
        <div className="flex-1 min-w-0">
          <input className="field w-full" placeholder="Your name (optional)" value={name} maxLength={24} onChange={(e) => setSettings({ userName: e.target.value })} />
          <small className="text-muted-foreground block mt-1 truncate">{signedIn ? email : 'Guest · data stays on this phone'}</small>
        </div>
      </div>
      {signedIn ? (
        <>
          <p className="text-xs mt-3 flex items-center gap-1.5 text-muted-foreground">
            {status === 'offline' || status === 'error' ? <CloudOff size={14} /> : <Cloud size={14} />} {statusText}
          </p>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <Button variant="secondary" onClick={() => requestSync('auto')} disabled={status === 'syncing'}>
              <RefreshCw /> Sync now
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                void signOut();
                toast('Signed out. Your data is still on this phone.');
              }}
            >
              <LogOut /> Sign out
            </Button>
          </div>
          <button type="button" className="text-xs text-muted-foreground underline mt-3" onClick={() => setConfirm('cloud')}>
            Delete my cloud copy
          </button>
        </>
      ) : cloudConfigured ? (
        <Button variant="secondary" className="w-full mt-3" onClick={() => void googleSignIn()}>
          <GoogleG /> Save my data with Google
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground mt-3">Cloud backup isn't set up in this install. Use More → Backup to keep a file copy.</p>
      )}
      <ConfirmSheet
        open={confirm === 'cloud'}
        onClose={() => setConfirm(null)}
        title="Delete cloud copy?"
        text="Removes your saved data from the cloud. Data on this phone stays, and the next sync will upload it again unless you sign out."
        confirmLabel="Delete"
        onConfirm={() => {
          setConfirm(null);
          void (async () => {
            try {
              const { data } = await supabase()!.auth.getUser();
              if (data.user) await deleteCloudData(data.user.id);
              useAppStore.getState().setCloudVersion(null);
              toast.success('Cloud copy deleted');
            } catch (e) {
              toast.error(e instanceof Error ? e.message : 'Could not delete');
            }
          })();
        }}
      />
    </div>
  );
}
