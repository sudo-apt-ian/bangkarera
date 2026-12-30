import { useEffect, useRef } from "react";
import type { Track } from "../game/track";
import type { MapPoi } from "./hudTypes";

export function Minimap({
  track,
  positions,
  nextGate,
}: {
  track: Track;
  positions: MapPoi[];
  nextGate: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "rgba(5,26,36,0.94)");
    bg.addColorStop(1, "rgba(3,16,24,0.94)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of track.samples) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    const pad = 14;
    const s = Math.min((w - pad * 2) / Math.max(1, maxX - minX), (h - pad * 2) / Math.max(1, maxZ - minZ));
    const ox = w / 2 - ((minX + maxX) / 2) * s;
    const oz = h / 2 - ((minZ + maxZ) / 2) * s;
    const X = (x: number) => x * s + ox;
    const Y = (z: number) => z * s + oz;

    // Course corridor, with a dark underlay so the track reads over bright water.
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(2,14,22,0.85)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    track.samples.forEach((p, i) => {
      const x = X(p.x);
      const y = Y(p.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.strokeStyle = "rgba(127,214,223,0.72)";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Start/finish (gate 0) is a checkered marker; other gates are checkpoints.
    const gateMark = (gate: (typeof track.gates)[number], isNext: boolean) => {
      const x = X(gate.position.x);
      const y = Y(gate.position.z);
      if (gate.id === 0) {
        ctx.fillStyle = "#e9f4f2";
        ctx.fillRect(x - 4, y - 4, 8, 8);
        ctx.fillStyle = "#1d6b52";
        ctx.fillRect(x - 2, y - 2, 4, 4);
        if (isNext) {
          ctx.strokeStyle = "#f4c772";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, 9, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = isNext ? "#f4c772" : "#8fd6df";
        ctx.beginPath();
        ctx.arc(x, y, isNext ? 4.5 : 2.6, 0, Math.PI * 2);
        ctx.fill();
        if (isNext) {
          ctx.strokeStyle = "rgba(244,199,114,0.55)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };

    // Dashed route to the next gate.
    if (positions.length > 0 && nextGate >= 0 && nextGate < track.gates.length) {
      const player = positions.find((p) => p.id === "player");
      const gate = track.gates[nextGate];
      if (player) {
        ctx.strokeStyle = "rgba(244,199,114,0.4)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(X(player.x), Y(player.z));
        ctx.lineTo(X(gate.position.x), Y(gate.position.z));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (const gate of track.gates) gateMark(gate, gate.id === nextGate);

    for (const p of positions) {
      const x = X(p.x);
      const y = Y(p.z);
      if (p.id === "player") {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.heading);
        ctx.fillStyle = "rgba(4,20,28,0.9)";
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(5.5, 6);
        ctx.lineTo(0, 3.5);
        ctx.lineTo(-5.5, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#f4c772";
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(4, 4.5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = p.finished ? "rgba(159,188,196,0.45)" : p.isAI ? "#8fd6df" : "#ffffff";
        ctx.beginPath();
        ctx.arc(x, y, p.finished ? 2.4 : 3.4, 0, Math.PI * 2);
        ctx.fill();
        if (!p.finished && p.isAI) {
          ctx.strokeStyle = "rgba(143,214,223,0.4)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }, [track, positions, nextGate]);

  return (
    <canvas
      ref={ref}
      className="hud-mini"
      width={240}
      height={160}
      role="img"
      aria-label="Minimap of the coastal course with your boat, AI boats, checkpoints and the next gate"
    />
  );
}