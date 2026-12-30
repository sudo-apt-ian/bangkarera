import { useEffect, useMemo, useState } from "react";
import { GarageScene } from "../game/MenuScene";
import { computeStats, MAX_LEVEL, PART_META, upgradeCost, type UpgradePart } from "../game/upgrades";
import type { BoatConfig, Pattern, SaveData } from "../game/types";

const HULLS = ["#b97a4b", "#8e5a3c", "#c9c1a8", "#2f5d73", "#b83a32", "#3c5a45", "#6b4a75", "#d8cfae"];
const ACCENTS = ["#b83a32", "#e0b24a", "#2f6f9f", "#f2efe6", "#e6ddd0", "#3c5a45", "#c98334"];
const PATTERNS: Array<{ value: Pattern; label: string }> = [
  { value: "none", label: "Clean" },
  { value: "stripes", label: "Stripes" },
  { value: "diamonds", label: "Diamonds" },
  { value: "waves", label: "Waves" },
];

const PART_ORDER: UpgradePart[] = ["hull", "katig", "propulsion", "handling"];

interface GarageProps {
  save: SaveData;
  updateSave: (fn: (prev: SaveData) => SaveData) => void;
  onBack: () => void;
}

export function Garage({ save, updateSave, onBack }: GarageProps) {
  const [draft, setDraft] = useState<BoatConfig>(save.config);
  const [pending, setPending] = useState<UpgradePart | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  const applyConfig = (fn: (config: BoatConfig) => BoatConfig) => {
    const next = fn(draft);
    setDraft(next);
    updateSave((prev) => ({ ...prev, config: next }));
  };

  const stats = computeStats(draft);
  const totalLevels = PART_ORDER.reduce((sum, p) => sum + draft.levels[p], 0);
  const maxed = PART_ORDER.every((p) => draft.levels[p] >= MAX_LEVEL);

  const previewStats = useMemo(() => computeStats(draft), [draft]);

  const confirmPurchase = () => {
    if (!pending) return;
    const cost = upgradeCost(pending, draft.levels[pending]);
    if (cost === null) return;
    const levels = { ...draft.levels, [pending]: draft.levels[pending] + 1 };
    const next: BoatConfig = { ...draft, levels };
    setDraft(next);
    updateSave((prev) => ({
      ...prev,
      currency: Math.max(0, prev.currency - cost),
      config: next,
    }));
    setToast(`${PART_META[pending].name} upgraded to level ${levels[pending]}.`);
    setPending(null);
  };

  const pendingCost = pending ? upgradeCost(pending, draft.levels[pending]) : null;
  const pendingConfig: BoatConfig | null = pending
    ? { ...draft, levels: { ...draft.levels, [pending]: draft.levels[pending] + 1 } }
    : null;
  const before = pendingConfig ? computeStats(draft) : null;
  const after = pendingConfig ? computeStats(pendingConfig) : null;

  return (
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_0%,#0c3342_0%,#04141f_45%,#030d13_100%)]">
      <div className="garage-layout">
        <div className="preview-shell">
          <GarageScene config={draft} />
          <div className="preview-hint">Drag to orbit · Scroll to zoom</div>
          <div className="absolute left-4 top-4 panel p-3">
            <div className="tiny muted">Garage preview</div>
            <div className="text-lg font-bold leading-tight">{draft.name}</div>
            <div className="small muted">
              No. {draft.number} · {totalLevels} levels · ₱{save.currency.toLocaleString()}
            </div>
          </div>
          <div className="absolute right-4 top-4 panel px-3 py-2 text-xs garage-swatch-panel">
            <span className="muted">Hull</span>{" "}
            <span className="inline-block h-3 w-6 align-middle rounded border border-white/20" style={{ background: draft.hullColor }} />{" "}
            <span className="muted">Accent</span>{" "}
            <span className="inline-block h-3 w-6 align-middle rounded border border-white/20" style={{ background: draft.accentColor }} />
          </div>
        </div>

        <div className="garage-right">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <button onClick={onBack} className="btn btn-ghost small mb-2">
                ← Menu
              </button>
              <div className="tiny gold">Boat garage</div>
              <h2 className="display-font text-3xl md:text-4xl leading-none">Bangka workshop</h2>
            </div>
            <div className="text-right">
              <div className="tiny muted">Peso on hand</div>
              <div className="text-2xl font-bold text-[#f4c772]">₱{save.currency.toLocaleString()}</div>
            </div>
          </div>

          <div className="divider my-4" />

          <section className="mb-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-lg font-bold">Customize</div>
                <div className="tiny muted">Hull paint, patterns, flag and identity</div>
              </div>
              <span className="tiny gold">LIVE PREVIEW</span>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="tiny muted">Boat name</span>
                <input
                  value={draft.name}
                  maxLength={24}
                  onChange={(e) => applyConfig((c) => ({ ...c, name: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm outline-none focus:border-[#f4c772]/70"
                />
              </label>
              <label className="block">
                <span className="tiny muted">Racing number</span>
                <input
                  value={draft.number}
                  maxLength={4}
                  onChange={(e) => applyConfig((c) => ({ ...c, number: e.target.value.replace(/[^0-9]/g, "") }))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm outline-none focus:border-[#f4c772]/70"
                />
              </label>
            </div>

            <div className="mt-4">
              <div className="tiny muted">Hull color</div>
              <div className="swatch-row mt-2">
                {HULLS.map((color) => (
                  <button
                    key={color}
                    className={`swatch ${draft.hullColor.toLowerCase() === color ? "selected" : ""}`}
                    style={{ background: color }}
                    onClick={() => applyConfig((c) => ({ ...c, hullColor: color }))}
                    aria-label={`Hull color ${color}`}
                  />
                ))}
              </div>
            </div>

            <div className="mt-4">
              <div className="tiny muted">Accent / paint</div>
              <div className="swatch-row mt-2">
                {ACCENTS.map((color) => (
                  <button
                    key={color}
                    className={`swatch ${draft.accentColor.toLowerCase() === color ? "selected" : ""}`}
                    style={{ background: color }}
                    onClick={() => applyConfig((c) => ({ ...c, accentColor: color }))}
                    aria-label={`Accent color ${color}`}
                  />
                ))}
              </div>
            </div>

            <div className="mt-4">
              <div className="tiny muted">Paint pattern</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {PATTERNS.map((p) => (
                  <button
                    key={p.value}
                    className={`pattern-btn ${draft.pattern === p.value ? "selected" : ""}`}
                    onClick={() => applyConfig((c) => ({ ...c, pattern: p.value }))}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  className={`pattern-btn ${draft.flag ? "selected" : ""}`}
                  onClick={() => applyConfig((c) => ({ ...c, flag: !c.flag }))}
                >
                  Flag {draft.flag ? "on" : "off"}
                </button>
              </div>
            </div>
          </section>

          <section className="mb-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-lg font-bold">Upgrades</div>
                <div className="tiny muted">Traditional parts, better performance · max level 4</div>
              </div>
              <span className="tiny gold">{totalLevels} / {MAX_LEVEL * 4} LEVELS</span>
            </div>

            <div className="mt-3 grid gap-2">
              {PART_ORDER.map((part) => {
                const meta = PART_META[part];
                const level = draft.levels[part];
                const cost = upgradeCost(part, level);
                const canAfford = cost !== null && save.currency >= cost;
                return (
                  <div key={part} className="upgrade-card">
                    <div className="upgrade-head">
                      <div>
                        <div className="text-sm font-bold">{meta.name}</div>
                        <div className="tiny muted">{meta.blurb}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="pips">
                          {Array.from({ length: MAX_LEVEL }).map((_, i) => (
                            <span key={i} className={`pip ${i < level ? "on" : ""}`} />
                          ))}
                        </div>
                        <span className="tiny w-6 text-right text-[#f4c772]">{level}</span>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="small muted">
                        {cost === null ? (
                          "Fully upgraded"
                        ) : (
                          <>
                            Cost <span className="font-bold text-[#f4c772]">₱{cost}</span> · effect on
                            speed / grip / response
                          </>
                        )}
                      </div>
                      <button
                        className="btn small !px-3 !py-1.5"
                        disabled={cost === null || !canAfford}
                        onClick={() => setPending(part)}
                      >
                        {cost === null ? "Maxed" : `Upgrade · ₱${cost}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {maxed && <div className="mt-3 small text-[#f4c772]">This bangka is fully upgraded. Race it and enjoy.</div>}
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-lg font-bold">Performance</div>
                <div className="tiny muted">Live from your equipped upgrades</div>
              </div>
              <span className="tiny muted">{previewStats.maxSpeed.toFixed(1)} m/s top</span>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Stat label="Speed" value={previewStats.maxSpeed.toFixed(1)} max={20} unit="m/s" />
              <Stat label="Acceleration" value={previewStats.accel.toFixed(1)} max={14} />
              <Stat label="Turning" value={previewStats.turn.toFixed(2)} max={2.2} />
              <Stat label="Stability" value={previewStats.stability.toFixed(2)} max={2.4} />
            </div>

            <div className="btn-row mt-4">
              <button
                className="btn btn-primary"
                onClick={() => {
                  updateSave((prev) => ({ ...prev, config: draft }));
                  setToast("Configuration saved and synced.");
                }}
              >
                Save configuration
              </button>
              <button className="btn btn-ghost" onClick={onBack}>
                Back to menu
              </button>
            </div>
          </section>
        </div>
      </div>

      {pending && pendingCost !== null && pendingConfig && before && after && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/65 p-4">
          <div className="panel modal-card w-full max-w-md">
            <div className="tiny gold">Purchase confirmation</div>
            <h3 className="display-font text-3xl mt-1">{PART_META[pending].name} upgrade</h3>
            <p className="small muted mt-2">
              Upgrade {PART_META[pending].name} from level {draft.levels[pending]} to{" "}
              {draft.levels[pending] + 1} for ₱{pendingCost}. This keeps the bangka traditional;
              it only strengthens the traditional construction.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <Delta label="Speed" before={before.maxSpeed} after={after.maxSpeed} />
              <Delta label="Acceleration" before={before.accel} after={after.accel} />
              <Delta label="Turning" before={before.turn} after={after.turn} />
              <Delta label="Stability" before={before.stability} after={after.stability} />
            </div>
            <div className="btn-row mt-5">
              <button
                className="btn btn-primary"
                onClick={confirmPurchase}
                disabled={save.currency < pendingCost}
              >
                Confirm · ₱{pendingCost}
              </button>
              <button className="btn btn-ghost" onClick={() => setPending(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Stat({ label, value, max, unit }: { label: string; value: string; max: number; unit?: string }) {
  const num = parseFloat(value);
  const width = Math.max(4, Math.min(100, (num / max) * 100));
  return (
    <div className="stat-row">
      <span className="muted">{label}</span>
      <span className="stat-bar">
        <i style={{ width: `${width}%` }} />
      </span>
      <span className="stat-val">
        {value}
        {unit}
      </span>
    </div>
  );
}

function Delta({ label, before, after }: { label: string; before: number; after: number }) {
  const diff = after - before;
  return (
    <div className="rounded-xl bg-black/20 px-3 py-2">
      <div className="tiny muted">{label}</div>
      <div className="text-sm font-bold">
        {diff >= 0 ? "+" : ""}
        {diff.toFixed(diff % 1 === 0 ? 0 : 2)}
      </div>
    </div>
  );
}
