import { useRef, useState } from "react";
import type { InputState } from "../game/physics";
import { Icon } from "./Icon";

type Held = {
  steerL: boolean;
  steerR: boolean;
  brake: boolean;
  throttle: boolean;
};

export function BoatControls({
  inputRef,
  camMode,
  onCycleCamera,
  onPause,
}: {
  inputRef: React.MutableRefObject<InputState>;
  camMode: number;
  onCycleCamera: () => void;
  onPause: () => void;
}) {
  const [held, setHeld] = useState<Held>({ steerL: false, steerR: false, brake: false, throttle: false });
  const counts = useRef({ steer: 0, throttle: 0 });
  const throttle = inputRef.current.throttle;
  const steer = inputRef.current.steer;
  const camera = ["CHASE", "SIDE", "HIGH"][camMode] ?? "CHASE";

  const press =
    (axis: "steer" | "throttle", value: number, key: keyof Held) =>
    (e: React.PointerEvent) => {
      e.preventDefault();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      } catch {
        // Synthetic/test events have no active pointer; the input still applies.
      }
      counts.current[axis] += 1;
      inputRef.current[axis] = value;
      setHeld((h) => ({ ...h, [key]: true }));
    };

  const release =
    (axis: "steer" | "throttle", key: keyof Held) =>
    () => {
      counts.current[axis] = Math.max(0, counts.current[axis] - 1);
      if (counts.current[axis] === 0) inputRef.current[axis] = 0;
      setHeld((h) => ({ ...h, [key]: false }));
    };

  return (
    <div className="boat-controls">
      <div className="controls-head">
        <span className="mini-label">BOAT CONTROLS</span>
        <div className="controls-buttons">
          <button type="button" className="btn small control-btn" onClick={onCycleCamera}>
            <Icon name="camera" size={14} />
            <span>
              CAM
              <small>{camera}</small>
            </span>
          </button>
          <button type="button" className="btn small btn-ghost control-btn" onClick={onPause}>
            <Icon name="pause" size={14} />
            <span>
              PAUSE
              <small>ESC</small>
            </span>
          </button>
        </div>
      </div>

      <div className="control-readout">
        <div className="control-row">
          <span className="mini-label">STEER</span>
          <div className="steer-gauge">
            <span className={steer <= -0.1 ? "active" : ""}>◀</span>
            <div className="steer-bar">
              <i style={{ left: `${50 + steer * 40}%` }} />
            </div>
            <span className={steer >= 0.1 ? "active" : ""}>▶</span>
          </div>
        </div>
        <div className="control-row">
          <span className="mini-label">ACCEL</span>
          <div className="input-bar accel">
            <i style={{ width: `${Math.max(0, throttle) * 100}%` }} />
          </div>
          <span className="mini-label">BRAKE</span>
          <div className="input-bar brake">
            <i style={{ width: `${Math.max(0, -throttle) * 100}%` }} />
          </div>
        </div>
      </div>

      <div className="control-pad touch-controls">
        <div className="touch-group">
          <button
            type="button"
            className={`touch-btn ${held.steerL ? "active" : ""}`}
            onPointerDown={press("steer", -1, "steerL")}
            onPointerUp={release("steer", "steerL")}
            onPointerLeave={release("steer", "steerL")}
            onPointerCancel={release("steer", "steerL")}
          >
            ◀
          </button>
          <button
            type="button"
            className={`touch-btn ${held.steerR ? "active" : ""}`}
            onPointerDown={press("steer", 1, "steerR")}
            onPointerUp={release("steer", "steerR")}
            onPointerLeave={release("steer", "steerR")}
            onPointerCancel={release("steer", "steerR")}
          >
            ▶
          </button>
        </div>
        <div className="touch-group">
          <button
            type="button"
            className={`touch-btn brake ${held.brake ? "active" : ""}`}
            onPointerDown={press("throttle", -1, "brake")}
            onPointerUp={release("throttle", "brake")}
            onPointerLeave={release("throttle", "brake")}
            onPointerCancel={release("throttle", "brake")}
          >
            S
          </button>
          <button
            type="button"
            className={`touch-btn throttle ${held.throttle ? "active" : ""}`}
            onPointerDown={press("throttle", 1, "throttle")}
            onPointerUp={release("throttle", "throttle")}
            onPointerLeave={release("throttle", "throttle")}
            onPointerCancel={release("throttle", "throttle")}
          >
            W
          </button>
        </div>
      </div>

      <div className="control-keys">W/S throttle · A/D steer · C camera</div>
    </div>
  );
}