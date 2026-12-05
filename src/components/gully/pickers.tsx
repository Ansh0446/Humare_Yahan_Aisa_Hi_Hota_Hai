import { Button } from '@/components/ui/button';
import { PlayerAvatar } from './avatar';

export function PickList({
  options,
  value,
  onChange,
  disabled,
  empty = 'No players available',
}: {
  options: string[];
  value: string | null | undefined;
  onChange: (v: string) => void;
  /** return a reason string to disable an option */
  disabled?: (name: string) => string | null | undefined;
  empty?: string;
}) {
  if (!options.length) return <p className="text-xs text-muted-foreground py-3">{empty}</p>;
  return (
    <div className="chip-row">
      {options.map((n) => {
        const why = disabled?.(n);
        return (
          <Button key={n} variant="chip" data-active={value === n} disabled={!!why} title={why ?? undefined} onClick={() => onChange(n)}>
            <PlayerAvatar name={n} size={18} bare />
            {n}
            {why ? <span className="text-[8px] opacity-70">· {why}</span> : null}
          </Button>
        );
      })}
    </div>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow mb-2 mt-5">{children}</p>;
}
