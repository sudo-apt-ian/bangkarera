import { useState } from "react";
import { resetSave } from "../game/save";
import type { SaveData, Settings } from "../game/types";

interface SettingsProps {
  save: SaveData;
  updateSave: (fn: (prev: SaveData) => SaveData) => void;
  onBack: () => void;
}

export function Settings({ save, updateSave, onBack }: SettingsProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const settings = save.settings;

  const patch = (next: Partial<Settings>) =>
    updateSave((prev) => ({ ...prev, settings: { ...prev.settings, ...next } }));

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_0%,#0d3444_0%,#04141f_55%,#030d13_100%)] p-4 md:p-10">
      <div className="panel w-full max-w-2xl p-5 md:p-8" style={{ maxHeight: "92vh", overflowY: "auto" }}>
        <button onClick={onBack} className="btn btn-ghost small mb-4">
          ← Back
        </button>
        <div className="tiny gold">Settings</div>
        <h2 className="display-font text-4xl md:text-5xl mt-1">Settings</h2>

        <section className="mt-6">
          <div className="mini-label">Audio</div>
          <div className="mt-3 grid gap-4">
            <label className="block">
              <div className="flex items-center justify-between text-sm">
                <span>Master volume</span>
                <span className="font-semibold">{Math.round(settings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.volume * 100)}
                onChange={(e) => patch({ volume: Number(e.target.value) / 100 })}
                className="range mt-2"
              />
            </label>
            <label className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.035] border border-white/10 px-4 py-3">
              <span>
                <span className="block text-sm font-bold">Engine sound</span>
                <span className="tiny muted">Low hum while racing</span>
              </span>
              <input
                type="checkbox"
                checked={settings.engine}
                onChange={(e) => patch({ engine: e.target.checked })}
                className="h-5 w-5 accent-[#f4c772]"
              />
            </label>
          </div>
        </section>

        <section className="mt-6">
          <div className="mini-label">Graphics</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["high", "normal"] as const).map((q) => (
              <button
                key={q}
                onClick={() => patch({ quality: q })}
                className={`btn ${settings.quality === q ? "btn-primary" : "btn-ghost"}`}
              >
                {q === "high" ? "High" : "Normal"}
              </button>
            ))}
          </div>
          <div className="tiny muted mt-2">
            High: 2048 shadows and denser water. Normal: lighter for integrated graphics.
          </div>
        </section>

        <section className="mt-6">
          <div className="mini-label">Data</div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3">
            <div>
              <div className="text-sm font-bold">Progress &amp; boat file</div>
              <div className="tiny muted">Stored locally in this browser. Clearing site data resets it.</div>
            </div>
            <button className="btn btn-ghost" onClick={() => setConfirmReset(true)}>
              Reset progress
            </button>
          </div>
        </section>

        <div className="btn-row mt-6">
          <button className="btn btn-primary" onClick={onBack}>
            Done
          </button>
        </div>
      </div>

      {confirmReset && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/60 p-4">
          <div className="panel modal-card w-full max-w-sm">
            <h3 className="display-font text-3xl">Reset progress?</h3>
            <p className="small muted mt-2">
              This clears your currency, upgrades, best times and statistics in this browser.
            </p>
            <div className="btn-row mt-5">
              <button
                className="btn btn-primary"
                onClick={() => {
                  updateSave(() => resetSave());
                  setConfirmReset(false);
                }}
              >
                Reset everything
              </button>
              <button className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
