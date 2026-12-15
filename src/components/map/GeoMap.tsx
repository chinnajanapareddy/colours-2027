import { useEffect, useRef } from "react";
import { CATEGORY_COLOURS, type Stall } from "@/data";

export interface GeoPoint {
  stall: Stall;
  slotNumber: string;
  lat: number;
  lng: number;
}

export interface GeoFacility {
  id: string;
  name: string;
  type: string;
  lat: number;
  lng: number;
}

interface Props {
  center: { lat: number; lng: number; zoom?: number };
  points: GeoPoint[];
  facilities?: GeoFacility[];
  selectedStallId: string | null;
  matchIds: Set<string> | null;
  onSelectStall: (id: string | null) => void;
  className?: string;
}

export const mapboxToken = (import.meta.env.VITE_MAPBOX_TOKEN ?? "").trim();
export const googleMapsKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "").trim();
export const geoMapConfigured = Boolean(mapboxToken || googleMapsKey);

function loadScript(src: string, id: string): Promise<void> {
  if (document.getElementById(id)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.id = id;
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

function loadCss(href: string, id: string): void {
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

/**
 * Real-world GeoMap component supporting Mapbox GL JS or Google Maps Platform
 * when a public map key and verified stall coordinates are available.
 */
export function GeoMap({ center, points, facilities = [], selectedStallId, matchIds, onSelectStall, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !geoMapConfigured) return;

    let cleanup = () => {};
    let cancelled = false;

    async function initMapbox() {
      loadCss("https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.css", "mapbox-gl-css");
      await loadScript("https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.js", "mapbox-gl-js");
      if (cancelled || !el) return;
      const mapboxgl = (window as any).mapboxgl;
      if (!mapboxgl) return;

      mapboxgl.accessToken = mapboxToken;
      const map = new mapboxgl.Map({
        container: el,
        style: "mapbox://styles/mapbox/streets-v12",
        center: [center.lng, center.lat],
        zoom: center.zoom ?? 17,
      });

      const markers: any[] = [];
      for (const p of points) {
        const dimmed = matchIds && !matchIds.has(p.stall.id);
        const selected = selectedStallId === p.stall.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rounded-xl border border-[#241A16]/20 px-2.5 py-1 text-xs font-bold shadow-md transition-transform";
        btn.style.background = selected ? "#D94332" : CATEGORY_COLOURS[p.stall.categoryIds[0]]?.hex ?? "#F28C28";
        btn.style.color = selected ? "#fff" : "#241A16";
        btn.style.opacity = dimmed ? "0.35" : "1";
        btn.textContent = `${p.slotNumber} · ${p.stall.name}`;
        btn.onclick = () => onSelectStall(p.stall.id);
        markers.push(new mapboxgl.Marker({ element: btn }).setLngLat([p.lng, p.lat]).addTo(map));
      }

      for (const f of facilities) {
        const tag = document.createElement("div");
        tag.className = "rounded-full border border-[#241A16]/20 bg-[#FFF6DE] px-2.5 py-0.5 text-[10px] font-bold text-[#241A16]";
        tag.textContent = f.name;
        markers.push(new mapboxgl.Marker({ element: tag }).setLngLat([f.lng, f.lat]).addTo(map));
      }

      cleanup = () => {
        markers.forEach((m) => m.remove());
        map.remove();
      };
    }

    async function initGoogleMaps() {
      await loadScript(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsKey)}`, "google-maps-js");
      if (cancelled || !el) return;
      const gmaps = (window as any).google?.maps;
      if (!gmaps) return;

      const map = new gmaps.Map(el, {
        center: { lat: center.lat, lng: center.lng },
        zoom: center.zoom ?? 17,
        mapTypeControl: false,
      });

      const markers: any[] = [];
      for (const p of points) {
        const selected = selectedStallId === p.stall.id;
        const m = new gmaps.Marker({
          position: { lat: p.lat, lng: p.lng },
          map,
          title: `${p.slotNumber} · ${p.stall.name}`,
          label: p.slotNumber,
          opacity: matchIds && !matchIds.has(p.stall.id) ? 0.35 : 1,
          zIndex: selected ? 999 : 1,
        });
        m.addListener("click", () => onSelectStall(p.stall.id));
        markers.push(m);
      }

      for (const f of facilities) {
        markers.push(
          new gmaps.Marker({
            position: { lat: f.lat, lng: f.lng },
            map,
            title: f.name,
          }),
        );
      }

      cleanup = () => markers.forEach((m) => m.setMap(null));
    }

    if (mapboxToken) void initMapbox();
    else if (googleMapsKey) void initGoogleMaps();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [center.lat, center.lng, center.zoom, points, facilities, selectedStallId, matchIds, onSelectStall]);

  return <div ref={containerRef} className={className} aria-label="Interactive geo festival map" />;
}
