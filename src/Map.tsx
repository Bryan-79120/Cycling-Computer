import { useEffect, useRef, useState, type ReactNode } from "react";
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
  overlay,
  fullscreen,
  onFullscreen,
}: {
  line?: Location[];
  track?: Point[];
  fix?: Location;
  tiles: Settings["tiles"];
  overlay?: ReactNode;
  fullscreen?: boolean;
  onFullscreen?: (full: boolean) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>(null);
  const marker = useRef<L.CircleMarker>(null);
  const follow = useRef(true);
  const path = useRef<L.Polyline>(null);
  const rendered = useRef(0);
  const segments = useRef<L.LatLng[][]>([]);
  const [expanded, expand] = useState(false);
  const full = fullscreen ?? expanded;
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
      L.polyline(line.map(coords), {
        color: "#7153ff",
        weight: 6,
        opacity: 0.9,
      }).addTo(m);
    const trace = line.length ? line : track;
    if (trace.length) {
      L.circleMarker(coords(trace[0]), {
        radius: 6,
        weight: 2,
        color: "white",
        fillColor: "#039675",
        fillOpacity: 1,
      }).addTo(m);
      if (trace.length > 1 && !fix)
        L.circleMarker(coords(trace.at(-1)!), {
          radius: 6,
          weight: 2,
          color: "white",
          fillColor: "#6135ad",
          fillOpacity: 1,
        }).addTo(m);
    }
    path.current = L.polyline([], { color: "#007ea6", weight: 5 }).addTo(m);
    segments.current = [];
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
    const lines = segments.current;
    for (let i = rendered.current; i < track.length; i++) {
      if (!i || track[i - 1].segment !== track[i].segment) lines.push([]);
      lines.at(-1)!.push(L.latLng(coords(track[i])));
    }
    rendered.current = track.length;
    poly.setLatLngs(lines);
  }, [track, track.length]);
  return (
    <div className={"map " + (full ? "full" : "")}>
      <div ref={node} className={tiles === "Contrast" ? "contrast" : ""} />
      {full && overlay && <div className="map-overlay">{overlay}</div>}
      <div className="tools">
        <button
          aria-label={full ? "Close full map" : "Full map"}
          onClick={() => (onFullscreen ?? expand)(!full)}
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
      {offline && <small className="offline">Map tiles unavailable</small>}
    </div>
  );
}
