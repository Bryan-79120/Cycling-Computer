import type { CSSProperties } from "react";

export function Dial({ value, unit }: { value: string; unit: string }) {
  const max = unit === "mph" ? 40 : 60;
  const speed = Number(value) || 0;
  const fraction = Math.min(1, speed / max);
  return (
    <div
      className="dial"
      style={{ "--sweep": fraction * 270 + "deg" } as CSSProperties}
    >
      <div className="dial-track" />
      <div className="dial-ticks" />
      <div className="dial-marker" />
      <div className="dial-number">
        <strong>{value}</strong>
        <small>{unit}</small>
      </div>
      <span className="min">0</span>
      <span className="max">{max}</span>
    </div>
  );
}
