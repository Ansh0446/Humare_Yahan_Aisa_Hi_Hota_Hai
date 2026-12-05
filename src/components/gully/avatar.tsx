import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '@/lib/store';
import { fileToAvatar } from '@/lib/photo';
import { initials } from './shared';

/** Round player picture: the saved photo, or initials when there is none. */
export function PlayerAvatar({ name, size = 28, photo, bare = false, className = '' }: { name: string; size?: number; photo?: string | undefined; bare?: boolean; className?: string }) {
  const saved = useAppStore((s) => s.photos[name]);
  const src = photo ?? saved;
  if (!src && bare) return null;
  return (
    <span className={`pavatar ${className}`} style={{ width: size, height: size, fontSize: Math.max(8, size * 0.38) }} aria-hidden>
      {src ? <img src={src} alt="" width={size} height={size} /> : initials(name)}
    </span>
  );
}

/** Tap to choose or take a photo. Works controlled (value/onChange) for forms, or against the saved photo for a named player. */
export function PhotoButton({
  name,
  size = 44,
  value,
  onChange,
}: {
  name: string;
  size?: number;
  value?: string | undefined;
  onChange?: (url: string | null) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const setPhoto = useAppStore((s) => s.setPhoto);
  const saved = useAppStore((s) => s.photos[name]);
  const [busy, setBusy] = useState(false);
  const current = onChange ? value : saved;

  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const url = await fileToAvatar(f);
      if (onChange) onChange(url);
      else setPhoto(name, url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not use that photo');
    }
    setBusy(false);
  };

  return (
    <span className="photo-btn" style={{ width: size, height: size }}>
      <button type="button" aria-label={`${current ? 'Change' : 'Add'} photo${name ? ` for ${name}` : ''}`} className="block rounded-full" disabled={busy} onClick={() => ref.current?.click()}>
        <PlayerAvatar name={name || '?'} size={size} photo={current} />
        <span className="badge">
          <Camera size={Math.max(8, size * 0.24)} />
        </span>
      </button>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      {current && (
        <button
          type="button"
          aria-label="Remove photo"
          className="photo-x"
          onClick={() => (onChange ? onChange(null) : setPhoto(name, null))}
        >
          ×
        </button>
      )}
    </span>
  );
}
