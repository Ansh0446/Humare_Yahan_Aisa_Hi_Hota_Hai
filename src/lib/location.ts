export type Geo = { lat: number; lng: number };

export class LocationError extends Error {}

/** Current GPS position. Needs HTTPS (or localhost) and the user's permission. */
export function getPosition(timeoutMs = 12000): Promise<Geo> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return reject(new LocationError('This browser cannot share location.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) =>
        reject(
          new LocationError(
            e.code === e.PERMISSION_DENIED
              ? 'Location permission was denied. Allow it in the browser site settings and try again.'
              : e.code === e.TIMEOUT
                ? 'Getting the location took too long. Try again outdoors or with GPS on.'
                : 'Could not get your location.',
          ),
        ),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 },
    );
  });
}

export const coordsLabel = (g: Geo) => `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}`;

export const mapLink = (g: Geo) => `https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lng}#map=17/${g.lat}/${g.lng}`;

/** Short place name from OpenStreetMap (needs internet). Returns null when offline or unknown. */
export async function placeName(g: Geo): Promise<string | null> {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 7000);
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${g.lat}&lon=${g.lng}`, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(timer);
    if (!res.ok) return null;
    const j = (await res.json()) as { name?: string; display_name?: string; address?: Record<string, string | undefined> };
    const a: Record<string, string | undefined> = j.address ?? {};
    const local = j.name || a['leisure'] || a['road'] || a['neighbourhood'] || a['suburb'];
    const town = a['suburb'] || a['city_district'] || a['city'] || a['town'] || a['village'] || a['county'];
    const parts = [local, town && town !== local ? town : undefined].filter(Boolean);
    return parts.length ? parts.join(', ') : (j.display_name?.split(',').slice(0, 2).join(',').trim() ?? null);
  } catch {
    return null;
  }
}
