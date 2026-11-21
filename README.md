# GullyScore

Offline gully-cricket scorer for your phone. Live ball-by-ball scoring, your own house rules, stats, tournaments, PDF reports.
Everything is stored on the device (localStorage). Use **More → Backup → Export** regularly.

## Run it

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:5173
npm run build      # production build in .output/
npx vitest run     # 37 engine tests
```

To use it on your phone, deploy the build (`.output/public` is a static client bundle plus a small SSR worker)
or open the dev server on your LAN (`npm run dev -- --host`) and "Add to Home Screen".

## Layout

- `src/lib/engine/*`  event-sourced scoring engine: a match is `{cfg, events[]}`; scorecards, undo, stats, results all derive from replay.
- `src/lib/store.ts`  zustand store, persisted to localStorage (`gullyscore-v2`).
- `src/lib/pdf.ts`, `share.ts`, `backup.ts`  PDF report, share-as-image, versioned JSON backup.
- `src/routes/*`, `src/features/*`  screens.
- `public/sw.js`, `manifest.webmanifest`  offline + installable PWA.
