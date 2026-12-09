import { useRef, useState } from 'react';
import { Pencil, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { fileToLogo } from '@/lib/photo';
import { CREST_COLORS, Crest, CRESTS, LogoImage, makeCrest, parseCrest } from './crests';
import { GullySheet, initials } from './shared';

/** Choose one of the 20 crests (in any colour) or upload an image from the device. */
export function LogoPickerSheet({ open, onClose, value, onChange }: { open: boolean; onClose: () => void; value: string | undefined; onChange: (v: string | null) => void }) {
  const cur = parseCrest(value);
  const [color, setColor] = useState(cur?.color ?? CREST_COLORS[7]!);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pickColor = (c: string) => {
    setColor(c);
    if (cur) onChange(makeCrest(cur.id, c)); // recolour the chosen crest straight away
  };
  const upload = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      onChange(await fileToLogo(f));
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not use that image');
    }
    setBusy(false);
  };
  return (
    <GullySheet open={open} onClose={onClose} title="Team logo" description="Pick a crest and a colour, or upload your own picture.">
      <div className="grid grid-cols-5 gap-2">
        {CRESTS.map((c) => (
          <button key={c.id} type="button" aria-label={`${c.name} crest`} aria-pressed={cur?.id === c.id} className="rounded-2xl p-1.5 grid place-items-center border" style={{ borderColor: cur?.id === c.id ? 'var(--primary)' : 'var(--border)', background: cur?.id === c.id ? 'var(--secondary)' : 'transparent' }} onClick={() => { onChange(makeCrest(c.id, color)); }}>
            <Crest id={c.id} color={color} size={40} />
          </button>
        ))}
      </div>
      <p className="eyebrow mt-4 mb-2">Colour</p>
      <div className="flex flex-wrap gap-2 items-center">
        {CREST_COLORS.map((c) => (
          <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => pickColor(c)} style={{ width: 28, height: 28, borderRadius: 999, background: c, outline: color === c ? '2px solid var(--foreground)' : 'none', outlineOffset: 2 }} />
        ))}
        <label className="text-[11px] text-muted-foreground flex items-center gap-1.5">
          Custom
          <input type="color" value={color} onChange={(e) => pickColor(e.target.value)} aria-label="Custom colour" style={{ width: 30, height: 30, border: 0, padding: 0, background: 'none' }} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 mt-5">
        <Button variant="secondary" disabled={busy} onClick={() => file.current?.click()}>
          <Upload /> Upload from device
        </Button>
        <Button variant="secondary" disabled={!value} onClick={() => { onChange(null); onClose(); }}>
          Remove logo
        </Button>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
      <Button variant="brand" size="touch" className="w-full mt-4" onClick={onClose}>
        Done
      </Button>
    </GullySheet>
  );
}

/** Round logo button that opens the picker. */
export function LogoButton({ name, value, onChange, size = 44 }: { name: string; value: string | undefined; onChange: (v: string | null) => void; size?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={`Choose logo${name ? ` for ${name}` : ''}`} onClick={() => setOpen(true)} className="relative shrink-0 grid place-items-center rounded-2xl border border-border" style={{ width: size, height: size, background: 'var(--secondary)' }}>
        {value ? <LogoImage value={value} size={size - 8} /> : <span className="text-xs font-extrabold text-muted-foreground">{initials(name || '?')}</span>}
        <span className="absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-primary text-primary-foreground" style={{ width: 18, height: 18 }}>
          <Pencil size={10} />
        </span>
      </button>
      <LogoPickerSheet open={open} onClose={() => setOpen(false)} value={value} onChange={onChange} />
    </>
  );
}
