import { distance, type Location, type Point, type Route } from "./model";
export function parseGPX(xml: string, file: string): Route {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const root = doc.documentElement;
  if (root.localName !== "gpx" || doc.querySelector("parsererror"))
    throw Error("Invalid GPX file");
  const nodes = Array.from(root.getElementsByTagNameNS("*", "trkpt"));
  const line = (
    nodes.length ? nodes : Array.from(root.getElementsByTagNameNS("*", "rtept"))
  ).map((p) => {
    const lat = Number(p.getAttribute("lat")),
      lon = Number(p.getAttribute("lon"));
    if (
      !p.getAttribute("lat")?.trim() ||
      !p.getAttribute("lon")?.trim() ||
      !(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)
    )
      throw Error("Invalid coordinates");
    return { lat, lon };
  });
  if (line.length < 2) throw Error("A route needs at least two points");
  return {
    id: crypto.randomUUID(),
    name: (
      root.querySelector("trk > name, rte > name")?.textContent?.trim() ||
      file.replace(/\.gpx$/i, "") ||
      "Route"
    ).slice(0, 100),
    line,
  };
}
export function download(name: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([text], {
      type: name.endsWith(".gpx") ? "application/gpx+xml" : "application/json",
    }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
export function gpx(name: string, line: (Location | Point)[]) {
  const title = name
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  let segment = 0;
  const body = line
    .map((p) => {
      const split = "segment" in p && p.segment !== segment;
      if ("segment" in p) segment = p.segment;
      return (
        (split ? "</trkseg><trkseg>" : "") +
        '<trkpt lat="' +
        p.lat +
        '" lon="' +
        p.lon +
        '">' +
        ("t" in p
          ? (p.alt != null ? "<ele>" + p.alt + "</ele>" : "") +
            "<time>" +
            new Date(p.t).toISOString() +
            "</time>"
          : "") +
        "</trkpt>"
      );
    })
    .join("");
  download(
    name + ".gpx",
    '<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1" creator="Pace"><trk><name>' +
      title +
      "</name><trkseg>" +
      body +
      "</trkseg></trk></gpx>",
  );
}
export const length = (line: Location[]) =>
  line.reduce((sum, p, i) => sum + (i ? distance(p, line[i - 1]) : 0), 0);
export function remaining(line: Location[], p: Location) {
  let best = Infinity,
    remaining = 0,
    total = 0;
  const scale = Math.cos((p.lat * Math.PI) / 180);
  for (let i = line.length - 1; i > 0; i--) {
    const a = line[i - 1],
      b = line[i];
    const x = (a.lon - p.lon) * scale,
      y = a.lat - p.lat,
      dx = (b.lon - a.lon) * scale,
      dy = b.lat - a.lat;
    const fraction = Math.min(
      1,
      Math.max(0, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)),
    );
    const gap = distance(p, {
      lat: a.lat + fraction * dy,
      lon: a.lon + fraction * (b.lon - a.lon),
    });
    const size = distance(a, b);
    if (gap < best) {
      best = gap;
      remaining = total + (1 - fraction) * size;
    }
    total += size;
  }
  return { gap: best, remaining };
}
