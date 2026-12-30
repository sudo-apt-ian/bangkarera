import { useEffect, useRef, useState } from "react";
import type { Track } from "../game/track";
import type { HudSnapshot } from "./hudTypes";
import { BoatControls } from "./BoatControls";
import { Icon } from "./Icon";
import { Minimap } from "./Minimap";
import { Speedometer } from "./Speedometer";
import { formatTime } from "../game/track";

export function HUD({
  hud,
  laps,
  best,
  camMode,
  onCycleCamera,
  onPause,
  inputRef,
  track,
}: {
  hud: HudSnapshot | null;
  laps: number;
  best: number | null;
  camMode: number;
  onCycleCamera: () => void;
  onPause: () => void;
  inputRef: React.MutableRefObject<{ throttle: number; steer: number }>;
  track: Track;
}) {
  const p = hud?.player;
  const playerPos = hud?.standings.find((s) => s.id === "player");
  const position = playerPos?.position ?? 1;
  const total = hud?.standings.length ?? 4;
  const lap = p ? Math.min(p.lap, laps) : 1;
  const progress = p ? (p.finished ? 1 : p.progress) : 0;
  const raceProgress = p ? (p.finished ? 1 : (p.lap - 1 + p.progress) / laps) : 0;
  const gateIndex = p ? p.nextGate : 0;
  const gate = p && !p.finished ? track.gates[Math.min(gateIndex, track.gates.length - 1)] : null;
  const dx = p && gate ? gate.position.x - p.x : 0;
  const dz = p && gate ? gate.position.z - p.z : 0;
  const bearing = Math.atan2(dx, dz);
  const relative = p ? Math.atan2(Math.sin(bearing - p.heading), Math.cos(bearing - p.heading)) : 0;
  const angle = (relative * 180) / Math.PI;
  const distance = gate ? Math.hypot(dx, dz) : 0;
  const gateLabel = p?.finished ? "FINISHED" : gateIndex === 0 ? "LAP LINE" : `GATE ${gateIndex + 1}/8`;

  const accelRef = useRef({ speed: 0, time: 0, value: 0 });
  useEffect(() => {
    const prev = accelRef.current;
    if (hud && hud.time > prev.time && prev.time > 0) {
      const raw = ((p?.speed ?? 0) - prev.speed) / (hud.time - prev.time);
      accelRef.current.value = accelRef.current.value * 0.68 + raw * 0.32;
    }
    accelRef.current.speed = p?.speed ?? 0;
    accelRef.current.time = hud?.time ?? 0;
  }, [hud?.time, p?.speed]);

  const [toast, setToast] = useState<{ kind: "lap" | "gate"; text: string; sub: string } | null>(null);
  const lastLapCount = useRef(0);
  const lastGate = useRef<number | null>(null);

  useEffect(() => {
    if (!hud) return;
    const lapCount = hud.lapTimes.length;
    if (lapCount > lastLapCount.current && hud.lastLap != null) {
      lastLapCount.current = lapCount;
      const isNewBest = lapCount > 1 && hud.lastLap === hud.bestLap;
      setToast({
        kind: "lap",
        text: `LAP ${lapCount} CLEAR`,
        sub: `${formatTime(hud.lastLap)}${isNewBest ? " · NEW LAP BEST" : ""}`,
      });
    }
    const gate = hud.player?.nextGate ?? 0;
    const prev = lastGate.current;
    if (prev !== null && gate !== prev && lapCount === lastLapCount.current) {
      setToast({ kind: "gate", text: `GATE ${prev + 1} CLEAR`, sub: "Checkpoint passed" });
    }
    lastGate.current = gate;
  }, [hud]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="hud-root">
      <div className="hud-top">
        <div className="hud-racebar">
          <div className="hud-position">
            <Icon name="flag" size={24} />
            <div>
              <div className="mini-label">POSITION</div>
              <div className="position-big">
                P{position} <span>/{total}</span>
              </div>
              <div className="hud-lap">
                LAP {lap}/{laps}
              </div>
            </div>
          </div>

          <div className="hud-center">
            <div className="hud-timer-row">
              <Icon name="clock" size={24} />
              <div className="hud-timer">{hud ? formatTime(hud.time) : "0:00.0"}</div>
              <div className="hud-best">
                BEST {best ? formatTime(best) : "—"}
              </div>
            </div>
            <div className="hud-subrow">
              <span className="mini-label">
                <Icon name="checkpoint" size={13} /> {gateLabel}
              </span>
              <span className="hud-race-pct">RACE {Math.round(raceProgress * 100)}%</span>
            </div>
            <div className="checkpoint-track">
              <div className="track-line">
                <div className="fill" style={{ width: `${progress * 100}%` }} />
              </div>
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="tick" style={{ left: `${(i / 8) * 100}%` }} />
              ))}
              <div className="checkpoint-flags">
                <span>START</span>
                <span>CHECKPOINTS</span>
                <span>FINISH</span>
              </div>
            </div>
            <div className="race-track">
              <div className="race-line">
                <div className="race-fill" style={{ width: `${raceProgress * 100}%` }} />
              </div>
              <div className="race-labels">
                <span>RACE PROGRESS</span>
                <span>{Math.round(raceProgress * 100)}%</span>
              </div>
            </div>
          </div>

          <div className="hud-minimap">
            <Minimap
              track={track}
              positions={hud?.positions ?? []}
              nextGate={p?.nextGate ?? 0}
            />
            <div className="mini-label">COASTAL COURSE</div>
          </div>
        </div>
      </div>

      {p && !p.finished && (
        <div className="checkpoint-arrow" style={{ transform: "translateX(-50%)" }}>
          <span className="arrow-icon" style={{ transform: `rotate(${angle}deg)` }}>
            <Icon name="steering" size={26} />
          </span>
          <span className="arrow-copy">
            <strong>{gateLabel}</strong>
            <span>{distance.toFixed(0)} m</span>
          </span>
        </div>
      )}

      <div className="hud-speedometer">
        <Speedometer
          speed={p?.speed ?? 0}
          maxSpeed={p?.maxSpeed ?? 13}
          acceleration={accelRef.current.value}
        />
      </div>

      <BoatControls
        inputRef={inputRef}
        camMode={camMode}
        onCycleCamera={onCycleCamera}
        onPause={onPause}
      />

      {toast && (
        <div className={`hud-toast ${toast.kind}`} role="status">
          <div>{toast.text}</div>
          <div>{toast.sub}</div>
        </div>
      )}
    </div>
  );
}