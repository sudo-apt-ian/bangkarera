import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { computeStats, PART_META } from "../game/upgrades";
import type { SaveData } from "../game/types";

interface MenuProps {
  save: SaveData;
  onQuick: () => void;
  onTime: () => void;
  onGarage: () => void;
  onProfile: () => void;
  onSettings: () => void;
}

export function Menu({ save, onQuick, onTime, onGarage, onProfile, onSettings }: MenuProps) {
  const stats = computeStats(save.config);
  const totalLevels = (Object.keys(save.config.levels) as (keyof typeof save.config.levels)[]).reduce(
    (sum, key) => sum + save.config.levels[key],
    0,
  );
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-menu-intro]", {
        y: 18,
        autoAlpha: 0,
        duration: 0.6,
        ease: "power3.out",
        stagger: 0.08,
        delay: 0.06,
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="absolute inset-0 z-10 menu-shade flex flex-col">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
        <div className="max-w-2xl" data-menu-intro>
          <h1 className="menu-title display-font mt-1">BANGKARERA</h1>
          <div className="mt-1 text-lg md:text-2xl font-semibold text-[#ffe2b0]">Karera ng Bangka</div>
          <p className="mt-3 max-w-lg text-sm md:text-base text-[#d8e9eb]/85 leading-relaxed">
            Phase 1 · Filipino coastal racing. Take the helm of a traditional outrigger bangka. Read
            the water, work the lateen rig, and race the coastal course around the islands. Keep the
            boat traditional — the upgrades make it faster, never modern.
          </p>
        </div>

        <div className="hidden md:block panel w-72 shrink-0 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="tiny muted">Your boat</div>
              <div className="text-lg font-bold leading-tight">{save.config.name}</div>
              <div className="tiny muted">No. {save.config.number} · {totalLevels} upgrade levels</div>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#f4c772]/60 bg-[#f4c772]/10 text-lg font-bold text-[#f4c772]">
              {save.config.number}
            </div>
          </div>
          <div className="divider my-3" />
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="muted">Speed</span>
              <span className="font-semibold">{stats.maxSpeed.toFixed(1)} m/s</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="muted">Turn</span>
              <span className="font-semibold">{stats.turn.toFixed(2)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="muted">Accel</span>
              <span className="font-semibold">{stats.accel.toFixed(1)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="muted">Stability</span>
              <span className="font-semibold">{stats.stability.toFixed(2)}</span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-black/20 px-3 py-2">
            <span className="small">Peso on hand</span>
            <span className="font-bold text-[#f4c772]">₱{save.currency.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-6 mt-auto">
        <div className="flex flex-col gap-2 w-full lg:w-[420px]">
          <button className="btn btn-primary menu-button flex items-center justify-between" data-menu-intro onClick={onQuick}>
            <span>
              Quick Race
              <span className="block text-[11px] font-normal opacity-80">2 laps · 3 rivals · coastal circuit</span>
            </span>
            <span aria-hidden>→</span>
          </button>
          <button className="btn menu-button flex items-center justify-between" data-menu-intro onClick={onTime}>
            <span>
              Time Trial
              <span className="block text-[11px] font-normal opacity-80">1 lap · beat your personal record</span>
            </span>
            <span aria-hidden>→</span>
          </button>
          <button className="btn menu-button flex items-center justify-between" data-menu-intro onClick={onGarage}>
            <span>
              Boat Garage
              <span className="block text-[11px] font-normal opacity-80">Customize paint, sail & upgrades</span>
            </span>
            <span aria-hidden>→</span>
          </button>
          <div className="flex gap-2 w-full" data-menu-intro>
            <button className="btn btn-ghost flex-1" onClick={onProfile}>
              Player Profile
            </button>
            <button className="btn btn-ghost flex-1" onClick={onSettings}>
              Settings
            </button>
          </div>
        </div>

        <div className="panel w-full xl:w-80 p-4" data-menu-intro>
          <div className="flex items-center justify-between">
            <div className="mini-label">Boat loadout</div>
            <div className="tiny gold">{PART_META.hull.short} · {PART_META.katig.short} · {PART_META.propulsion.short} · {PART_META.handling.short}</div>
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <div>
              <div className="text-2xl font-bold">{save.config.name}</div>
              <div className="small muted">
                Levels: hull {save.config.levels.hull} · katig {save.config.levels.katig} · propulsion{" "}
                {save.config.levels.propulsion} · handling {save.config.levels.handling}
              </div>
            </div>
            <div className="text-right">
              <div className="mini-label">Currency</div>
              <div className="text-xl font-bold text-[#f4c772]">₱{save.currency.toLocaleString()}</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#cfe6ea]">
            <div className="rounded-lg bg-black/20 px-2 py-2">
              <div className="muted">Races</div>
              <div className="text-base font-bold">{save.races}</div>
            </div>
            <div className="rounded-lg bg-black/20 px-2 py-2">
              <div className="muted">Wins</div>
              <div className="text-base font-bold">{save.wins}</div>
            </div>
            <div className="rounded-lg bg-black/20 px-2 py-2">
              <div className="muted">Best quick</div>
              <div className="text-base font-bold">{save.bestQuick ? save.bestQuick.toFixed(1) + "s" : "—"}</div>
            </div>
            <div className="rounded-lg bg-black/20 px-2 py-2">
              <div className="muted">Best time trial</div>
              <div className="text-base font-bold">{save.bestTime ? save.bestTime.toFixed(1) + "s" : "—"}</div>
            </div>
          </div>
          <div className="mt-3 border-t border-white/10 pt-3 text-xs leading-relaxed text-[#b9d3d8]">
            <span className="font-bold text-[#f4c772]">Controls:</span> W / S throttle &amp; brake ·
            A / D steer · C camera · ESC pause. Mobile: on-screen controls.
          </div>
        </div>
      </div>
    </div>
  );
}
