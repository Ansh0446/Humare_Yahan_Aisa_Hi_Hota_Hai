import { useEffect, useState, type ReactNode } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { Toaster } from 'sonner';
import { BarChart3, Home, MoreHorizontal, Plus, Swords } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { GullySheet, Logo, Skeletons } from './shared';

function useTheme() {
  const theme = useAppStore((s) => s.theme);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f1524' : '#f3f6fb');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

const NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/matches', label: 'Matches', icon: Swords },
  { to: '/new-match', label: 'New', icon: Plus, center: true },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
  { to: '/more', label: 'More', icon: MoreHorizontal },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const welcomed = useAppStore((s) => s.welcomed);
  const welcome = useAppStore((s) => s.welcome);
  const path = useRouterState({ select: (s) => s.location.pathname });
  useTheme();

  useEffect(() => {
    void Promise.resolve(useAppStore.persist.rehydrate()).then(() => setReady(true));
    void navigator.storage?.persist?.().catch(() => undefined);
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  const hideNav = path.startsWith('/live/') || path === '/new-match';

  return (
    <div className="app-shell">
      <main className="app-main">
        {path === '/' && (
          <header className="app-header" style={{ margin: '0 -22px' }}>
            <Logo />
          </header>
        )}
        {ready ? children : <Skeletons n={3} />}
      </main>
      {ready && !hideNav && (
        <nav className="bottom-nav glass" aria-label="Main">
          {NAV.map((n) => {
            const active = n.to === '/' ? path === '/' : path.startsWith(n.to);
            const Icon = n.icon;
            return (
              <Link key={n.to} to={n.to} className={`nav-item ${'center' in n ? 'new-nav' : ''}`} data-status={active ? 'active' : undefined}>
                {'center' in n ? (
                  <span className="new-circle">
                    <Icon />
                  </span>
                ) : (
                  <Icon />
                )}
                <span>{n.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
      <GullySheet open={ready && !welcomed} onClose={welcome} title="Welcome to GullyScore">
        <p className="text-sm text-muted-foreground mb-5 leading-relaxed">
          Score gully matches ball by ball, with your own rules. Everything is saved on this phone and works offline. Back it up from More → Backup now and then.
        </p>
        <Button variant="brand" size="touch" className="w-full" onClick={welcome}>
          Let's play
        </Button>
      </GullySheet>
      <Toaster position="top-center" theme="system" />
    </div>
  );
}
