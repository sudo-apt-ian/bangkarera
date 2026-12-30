import { computeStats, PART_META, upgradeCost, MAX_LEVEL } from "../game/upgrades";
import type { SaveData, UpgradePart } from "../game/types";
import { formatTime } from "../game/track";

interface ProfileProps {
  save: SaveData;
  onBack: () => void;
  onGarage: () => void;
}

export function Profile({ save, onBack, onGarage }: ProfileProps) {
  const stats = computeStats(save.config);
  const levels = save.config.levels;

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_0%,#0d3444_0%,#04141f_55%,#030d13_100%)] p-4 md:p-10">
      <div className="panel w-full max-w-4xl p-5 md:p-8" style={{ maxHeight: "92vh", overflowY: "auto" }}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button onClick={onBack} className="btn btn-ghost small mb-3">
              ← Back
            </button>
            <div className="tiny gold">Player profile</div>
            <h2 className="display-font text-4xl md:text-5xl mt-1">{save.config.name}</h2>
            <div className="small muted mt-1">
              Bangka no. {save.config.number} · {save.config.pattern.toUpperCase()} paint · flag{" "}
              {save.config.flag ? "set" : "down"}
            </div>
          </div>
          <button className="btn btn-primary" onClick={onGarage}>
            Open Garage
          </button>
        </div>

        <div className="divider my-5" />

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <div className="mini-label">Boat stats</div>
            <div className="mt-3 space-y-2 text-sm">
              <Row label="Max speed" value={`${stats.maxSpeed.toFixed(1)} m/s`} />
              <Row label="Acceleration" value={stats.accel.toFixed(1)} />
              <Row label="Turn rate" value={stats.turn.toFixed(2)} />
              <Row label="Stability" value={stats.stability.toFixed(2)} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div>
                <span className="muted">Hull level</span> <span className="font-bold">{levels.hull} / {MAX_LEVEL}</span>
              </div>
              <div>
                <span className="muted">Katig level</span> <span className="font-bold">{levels.katig} / {MAX_LEVEL}</span>
              </div>
              <div>
                <span className="muted">Propulsion</span> <span className="font-bold">{levels.propulsion} / {MAX_LEVEL}</span>
              </div>
              <div>
                <span className="muted">Handling</span> <span className="font-bold">{levels.handling} / {MAX_LEVEL}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <div className="mini-label">Career</div>
            <div className="mt-3 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="muted">Races</span>
                <span className="text-lg font-bold">{save.races}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="muted">Wins</span>
                <span className="text-lg font-bold text-[#f4c772]">{save.wins}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="muted">Peso on hand</span>
                <span className="text-lg font-bold text-[#f4c772]">₱{save.currency.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="muted">Best quick race</span>
                <span className="text-lg font-bold">{save.bestQuick ? formatTime(save.bestQuick) : "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="muted">Best time trial</span>
                <span className="text-lg font-bold">{save.bestTime ? formatTime(save.bestTime) : "—"}</span>
              </div>
            </div>
            <div className="mt-4 border-t border-white/10 pt-3 text-xs leading-relaxed text-[#b9d3d8]">
              <span className="font-bold text-[#f4c772]">Progression:</span> every upgrade is earned through
              racing and time trials. No purchase required for competitive parts.
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <div className="mini-label">Upgrade ledger</div>
            <div className="mt-3 grid gap-2">
              {(Object.keys(PART_META) as UpgradePart[]).map((part) => {
                const cost = upgradeCost(part, levels[part]);
                return (
                  <div key={part} className="flex items-center justify-between gap-2 border-b border-white/10 py-2">
                    <div>
                      <div className="text-sm font-bold">{PART_META[part].name}</div>
                      <div className="tiny muted">Level {levels[part]} / {MAX_LEVEL}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs muted">{cost === null ? "MAXED" : `${cost} ₱ next`}</div>
                      {cost !== null && <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10 mt-1">
                        <div className="h-full bg-gradient-to-r from-[#7fd6df] to-[#f4c772]" style={{ width: `${(levels[part] / MAX_LEVEL) * 100}%` }} />
                      </div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="btn-row mt-6">
          <button className="btn btn-primary" onClick={onGarage}>
            Customize &amp; upgrade
          </button>
          <button className="btn btn-ghost" onClick={onBack}>
            Back to menu
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="muted">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
