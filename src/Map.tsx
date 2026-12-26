import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Maximize, Minimize } from "lucide-react";
import type { Location, Point, Settings } from "./model";
const coords = (p: Location): L.LatLngTuple => [p.lat, p.lon];
export function MapView({
  line = [],
  track = [],
  fix,
  tiles,
}: {
  line?: Location[];
  track?: Point[];
  fix?: Location;
  tiles: Settings["tiles"];
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>(null);
  const marker = useRef<L.CircleMarker>(null);
  const follow = useRef(true);
  const path = useRef<L.Polyline>(null);
  const rendered = useRef(0);
  const [full, expand] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const m = (map.current = L.map(node.current!, {
      zoomControl: false,
      attributionControl: true,
    }).setView([0, 0], 2));
    L.control.zoom({ position: "bottomleft" }).addTo(m);
    const layer = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    ).addTo(m);
    layer.on("tileerror", () => setOffline(true));
    layer.on("tileload", () => setOffline(false));
    m.on("dragstart", () => {
      follow.current = false;
    });
    if (line.length)
      L.polyline(line.map(coords), { color: "#5a49bc", weight: 5 }).addTo(m);
    path.current = L.polyline([], { color: "#f35012", weight: 5 }).addTo(m);
    rendered.current = 0;
    const bounds = L.latLngBounds([...line, ...track].map(coords));
    if (bounds.isValid())
      m.fitBounds(bounds, { padding: [24, 24], maxZoom: 16 });
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(node.current!);
    return () => {
      observer.disconnect();
      m.remove();
      marker.current = null;
    };
  }, [line.length]);
  useEffect(() => {
    const m = map.current!;
    if (!fix) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current)
      marker.current = L.circleMarker(coords(fix), {
        radius: 8,
        color: "white",
        fillColor: "#1769e9",
        fillOpacity: 1,
        weight: 3,
      }).addTo(m);
    marker.current.setLatLng(coords(fix));
    if (follow.current)
      m.setView(coords(fix), Math.max(15, m.getZoom()), { animate: false });
  }, [fix]);
  useEffect(() => {
    const poly = path.current!;
    const segments = poly.getLatLngs() as L.LatLng[][];
    for (let i = rendered.current; i < track.length; i++) {
      if (!i || track[i - 1].segment !== track[i].segment) segments.push([]);
      segments.at(-1)!.push(L.latLng(coords(track[i])));
    }
    rendered.current = track.length;
    poly.redraw();
  }, [track, track.length]);
  return (
    <div className={"map " + (full ? "full" : "")}>
      <div ref={node} className={tiles === "Contrast" ? "contrast" : ""} />
      <div className="tools">
        <button
          aria-label={full ? "Close full map" : "Full map"}
          onClick={() => expand(!full)}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
        {fix && (
          <button
            aria-label="Recenter"
            onClick={() => {
              follow.current = true;
              map.current?.setView(coords(fix), 16);
            }}
          >
            <LocateFixed />
          </button>
        )}
      </div>
      {offline && <small>Map tiles unavailable</small>}
    </div>
  );
}
