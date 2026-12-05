import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { Button } from '@/components/ui/button';
import { coordsLabel, type Geo } from '@/lib/location';
import { GullySheet } from './shared';

const DEFAULT_CENTER: Geo = { lat: 22.9734, lng: 78.6569 }; // India, shown when nothing is pinned yet

/** Bottom sheet with an OpenStreetMap map: drag the pin or tap the map to move it. Needs internet for the map tiles. */
export function MapPicker({ open, onClose, initial, onDone }: { open: boolean; onClose: () => void; initial: Geo | null; onDone: (g: Geo) => void }) {
  return (
    <GullySheet open={open} onClose={onClose} title="Pin the venue" description="Drag the pin or tap the map to move it.">
      {open && <MapBody initial={initial} onCancel={onClose} onDone={onDone} />}
    </GullySheet>
  );
}

function MapBody({ initial, onCancel, onDone }: { initial: Geo | null; onCancel: () => void; onDone: (g: Geo) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Geo>(initial ?? DEFAULT_CENTER);
  const [offline, setOffline] = useState(false);
  const moveRef = useRef<(g: Geo) => void>(() => {});

  useEffect(() => {
    let dead = false;
    let cleanup = () => {};
    void import('leaflet').then((mod) => {
      const L = mod.default ?? mod;
      if (dead || !box.current) return;
      const start = initial ?? DEFAULT_CENTER;
      const map = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([start.lat, start.lng], initial ? 17 : 5);
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      tiles.on('tileerror', () => setOffline(true));
      tiles.on('tileload', () => setOffline(false));

      const icon = L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [30, 40], iconAnchor: [15, 38] });
      const marker = L.marker([start.lat, start.lng], { draggable: true, icon, keyboard: true, title: 'Venue pin' }).addTo(map);
      const set = (g: Geo) => {
        marker.setLatLng([g.lat, g.lng]);
        setPos(g);
      };
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        setPos({ lat: p.lat, lng: p.lng });
      });
      map.on('click', (e: { latlng: { lat: number; lng: number } }) => set({ lat: e.latlng.lat, lng: e.latlng.lng }));
      moveRef.current = set;
      // the sheet animates in, so measure the map once it has settled
      const t = setTimeout(() => map.invalidateSize(), 300);
      cleanup = () => {
        clearTimeout(t);
        map.remove();
      };
    });
    return () => {
      dead = true;
      cleanup();
    };
    // the map is created once per opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div ref={box} className="map-box" role="application" aria-label="Map" />
      {offline && <p className="text-xs text-destructive mt-2">The map needs internet. You can still use the pin position shown below.</p>}
      <p className="text-xs text-muted-foreground mt-3 text-center tabular-nums">Pin at {coordsLabel(pos)}</p>
      <div className="grid grid-cols-2 gap-3 mt-4">
        <Button variant="secondary" size="touch" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="brand" size="touch" onClick={() => onDone(pos)}>
          Use this pin
        </Button>
      </div>
    </>
  );
}
