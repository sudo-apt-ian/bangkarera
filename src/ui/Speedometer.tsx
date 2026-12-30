import { useMemo } from "react";

export function Speedometer({
  speed,
  maxSpeed,
  acceleration,
}: {
  speed: number;
  maxSpeed: number;
  acceleration: number;
}) {
  const kmh = Math.round(Math.max(0, speed) * 3.6);
  const maxKmh = Math.round(Math.max(1, maxSpeed) * 3.6);
  const ratio = Math.min(1, Math.max(0, speed / Math.max(1, maxSpeed)));
  const length = useMemo(() => Math.PI * 88, []);
  const dash = `${length} ${length}`;
  const offset = length * (1 - ratio);
  const ticks = useMemo(() => {
    const rows: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI - (Math.PI * i) / 8;
      const r1 = 79;
      const r2 = 88;
      rows.push({
        x1: 110 + Math.cos(a) * r1,
        y1: 118 + Math.sin(a) * r1,
        x2: 110 + Math.cos(a) * r2,
        y2: 118 + Math.sin(a) * r2,
        major: i % 2 === 0,
      });
    }
    return rows;
  }, []);

  const accelerating = acceleration > 0.18;
  const braking = acceleration < -0.18;
  const accelLabel = accelerating
    ? `ACCEL +${acceleration.toFixed(1)}`
    : braking
      ? `BRAKE ${acceleration.toFixed(1)}`
      : "COAST";

  return (
    <div className="speedo">
      <div className="speedo-gauge">
        <svg viewBox="0 0 220 140" role="img" aria-label={`Speed ${kmh} kilometers per hour`}>
          <defs>
            <linearGradient id="speedo-fill" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7fd6df" />
              <stop offset="100%" stopColor="#f4c772" />
            </linearGradient>
          </defs>
          <path
            d="M 22 118 A 88 88 0 0 1 198 118"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 22 118 A 88 88 0 0 1 198 118"
            fill="none"
            stroke="url(#speedo-fill)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={dash}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 180ms linear" }}
          />
          {ticks.map((t) => (
            <line
              key={`${t.x1}-${t.y1}`}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? "rgba(232,244,246,0.65)" : "rgba(232,244,246,0.3)"}
              strokeWidth={t.major ? 2 : 1}
              strokeLinecap="round"
            />
          ))}
        </svg>
        <div className="speedo-readout">
          <div className="speedo-value">{kmh}</div>
          <div className="speedo-unit">km/h</div>
          <div className="speedo-max">MAX {maxKmh}</div>
        </div>
      </div>
      <div className="speedo-foot">
        <div className="speedo-prop">
          <div className="speedo-prop-head">
            <span>PROP</span>
            <span>{Math.round(ratio * 100)}%</span>
          </div>
          <div className="speedo-bar">
            <i style={{ width: `${ratio * 100}%` }} />
          </div>
        </div>
        <div className={`speedo-acc ${accelerating ? "on" : braking ? "brake" : ""}`}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              d={accelerating ? "M8 13V3M8 3L3 8M8 3l5 5" : braking ? "M8 3v10M8 13l-5-5M8 13l5-5" : "M8 3v10M8 3l-5 5M8 3l5 5"}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{accelLabel}</span>
        </div>
      </div>
    </div>
  );
}