import { useState } from "react";
import { fields, type Settings, type Layout } from "./model";
import { services, type Device } from "./sensors";
export function Preferences({
  s,
  update,
  pair,
  connected,
  backup,
  restore,
}: {
  s: Settings;
  update: (v: Partial<Settings>) => void;
  pair: (k: Device) => void;
  connected: Device[];
  backup: () => void;
  restore: (file: File) => void;
}) {
  const [index, setIndex] = useState(0);
  const page = s.pages[index] ?? s.pages[0];
  function layout(v: Partial<Layout>) {
    update({
      pages: s.pages.map((p, i) => (i === index ? { ...p, ...v } : p)),
    });
  }
  function select(
    label: string,
    key: "theme" | "dashboard" | "tiles",
    options: string[],
  ) {
    return (
      <label>
        {label}
        <select
          value={s[key]}
          onChange={(e) => update({ [key]: e.target.value })}
        >
          {options.map((x) => (
            <option key={x} value={x}>
              {x[0].toUpperCase() + x.slice(1)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function toggle(label: string, key: "wake" | "auto" | "high" | "map") {
    return (
      <label>
        {label}
        <input
          type="checkbox"
          checked={key === "map" ? page.map : s[key]}
          onChange={(e) =>
            key === "map"
              ? layout({ map: e.target.checked })
              : update({ [key]: e.target.checked })
          }
        />
      </label>
    );
  }
  function scale(
    label: string,
    key: "threshold" | "delay" | "accuracy" | "wheel" | "size",
    min: number,
    max: number,
    step = 1,
  ) {
    const v = key === "size" ? page.size : s[key];
    return (
      <label>
        {label}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={v}
          onChange={(e) =>
            key === "size"
              ? layout({ size: +e.target.value })
              : update({ [key]: +e.target.value })
          }
        />
        <b>{v}</b>
      </label>
    );
  }
  const themes = ["system", "light", "dark"];
  return (
    <>
      <h1>Settings</h1>
      <section>
        <h2>General</h2>
        <label>
          Name
          <input
            placeholder="Your name"
            maxLength={30}
            value={s.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label>
          Units
          <select
            value={String(s.imperial)}
            onChange={(e) => update({ imperial: e.target.value === "true" })}
          >
            <option value="false">Metric</option>
            <option value="true">Imperial</option>
          </select>
        </label>
        {select("Appearance", "theme", themes)}
        {select("Ride theme", "dashboard", themes)}
        {select("Map style", "tiles", ["Street", "Contrast"])}
        {toggle("Keep screen awake", "wake")}
        {!navigator.wakeLock && (
          <small>Wake lock unavailable in this browser.</small>
        )}
      </section>
      <section>
        <h2>Recording</h2>
        {toggle("Automatic pause", "auto")}
        {s.auto && (
          <>
            {scale("Below (km/h)", "threshold", 1, 10)}
            {scale("Delay (s)", "delay", 1, 60)}
          </>
        )}
        {toggle("High accuracy GPS", "high")}
        {scale("Max GPS error (m)", "accuracy", 5, 100, 5)}
        <p>
          Keep Pace visible with the screen unlocked. Hiding the app pauses
          recording. A suspended browser may miss GPS samples.
        </p>
      </section>
      <section>
        <h2>Dashboard</h2>
        <p>
          Energy in kJ uses meter power. Enter average watts in a saved ride if
          your meter records separately.
        </p>
        <div className="pills">
          {s.pages.map((_, i) => (
            <button
              key={i}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              Page {i + 1}
            </button>
          ))}
          {s.pages.length < 4 && (
            <button
              onClick={() => {
                setIndex(s.pages.length);
                update({ pages: [...s.pages, page] });
              }}
            >
              Add
            </button>
          )}
        </div>
        <label>
          Columns
          <select
            value={page.columns}
            onChange={(e) => layout({ columns: +e.target.value })}
          >
            {[1, 2, 3].map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </label>
        {scale("Field size", "size", 0.8, 1.3, 0.1)}
        {toggle("Show map", "map")}
        <small>
          Choose fields in display order. The first field spans the screen.
        </small>
        <div className="choices">
          {fields.map((f) => (
            <button
              key={f}
              aria-pressed={page.fields.includes(f)}
              disabled={page.fields.length === 1 && page.fields.includes(f)}
              onClick={() =>
                layout({
                  fields: page.fields.includes(f)
                    ? page.fields.filter((v) => v !== f)
                    : [...page.fields, f],
                })
              }
            >
              {f}
            </button>
          ))}
        </div>
        {s.pages.length > 1 && (
          <button
            className="danger"
            onClick={() => {
              setIndex(0);
              update({ pages: s.pages.filter((_, i) => i !== index) });
            }}
          >
            Remove page
          </button>
        )}
      </section>
      <section>
        <h2>Bluetooth sensors</h2>
        {navigator.bluetooth ? (
          <>
            {scale("Wheel (mm)", "wheel", 1000, 3000, 5)}
            {(Object.keys(services) as Device[]).map((k) => (
              <label key={k}>
                {k}
                <button onClick={() => pair(k)}>
                  {connected.includes(k) ? "Disconnect" : "Connect"}
                </button>
              </label>
            ))}
          </>
        ) : (
          <p>
            Web Bluetooth is unavailable here, including on iPhone Safari. GPS
            tracking works independently.
          </p>
        )}
      </section>
      <section>
        <h2>Data & privacy</h2>
        <p>
          Rides and routes stay in this browser. Maps request nearby tiles from
          OpenStreetMap. Back up before clearing website data.
        </p>
        <div className="actions">
          <button onClick={backup}>Export backup</button>
          <label className="button">
            Restore backup
            <input
              type="file"
              accept=".json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) restore(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </section>
      <section>
        <h2>Install Pace</h2>
        <p>iPhone · Open in Safari, tap Share → Add to Home Screen → Add.</p>
        <p>
          Android · Open in Chrome, tap ⋮ → Install app or Add to Home screen.
        </p>
        <small>Pace 1.0 · Cycling computer</small>
      </section>
    </>
  );
}
