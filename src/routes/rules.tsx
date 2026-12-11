import { createFileRoute } from '@tanstack/react-router';
import { useAppStore } from '@/lib/store';
import { PageBar, Stepper, Toggle } from '@/components/gully/shared';
import type { Rules } from '@/lib/engine/types';

export const Route = createFileRoute('/rules')({ component: RulesPage });

function RulesPage() {
  const st = useAppStore();
  const r = st.settings.defaultRules;
  const set = (patch: Partial<Rules>) => st.setSettings({ defaultRules: { ...r, ...patch } });

  return (
    <>
      <PageBar title="Gully rules" back="/more" />
      <p className="text-xs text-muted-foreground mb-2">These are the defaults for every new match. You can still change them per match.</p>
      <div className="rule-row flex justify-between gap-4">
        <div>
          <p>Last man stands</p>
          <small>The last batsman bats alone; the innings ends only when he is out.</small>
        </div>
        <Toggle label="Last man stands" checked={r.lastManStands} onChange={(v) => set({ lastManStands: v })} />
      </div>
      <div className="rule-row flex justify-between gap-4">
        <div>
          <p>One tip, one hand</p>
          <small>A one-handed catch after one bounce is out.</small>
        </div>
        <Toggle label="One tip one hand" checked={r.oneTipOneHand} onChange={(v) => set({ oneTipOneHand: v })} />
      </div>
      <div className="rule-row flex justify-between gap-4 items-center">
        <div>
          <p>Bowler limit</p>
          <small>{r.bowlerLimit === 0 ? 'No limit — everyone can bowl.' : `Max ${r.bowlerLimit} over(s) each.`}</small>
        </div>
        <Stepper value={r.bowlerLimit} onChange={(v) => set({ bowlerLimit: v })} min={0} max={10} />
      </div>
    </>
  );
}
