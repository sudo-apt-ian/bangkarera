import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import type { RaceResult } from "./hudTypes";
import { Icon } from "./Icon";
import { formatTime } from "../game/track";

export function Results({
  result,
  onAgain,
  onMenu,
}: {
  result: RaceResult;
  onAgain: () => void;
  onMenu: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const rows = rowsRef.current;
    if (!card) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(card, { y: 28, autoAlpha: 0, duration: 0.45, ease: "power3.out" });
      if (rows) {
        gsap.from(rows.children, {
          y: 10,
          autoAlpha: 0,
          duration: 0.35,
          stagger: 0.05,
          delay: 0.12,
          ease: "power2.out",
        });
      }
    }, card);
    return () => ctx.revert();
  }, []);

  return (
    <div className="results-overlay">
      <div className="panel modal-card result-card" ref={cardRef}>
        <div className="result-flag" aria-hidden="true" />
        <div className="result-stamp">FINISH</div>
        <div className="result-kicker">
          <Icon name="trophy" size={18} />
          <span>RACE COMPLETE · {result.mode === "time" ? "TIME TRIAL" : "QUICK RACE"}</span>
        </div>
        <h2 className="display-font result-position">
          P{result.position} <span>/{result.total}</span>
        </h2>

        <div className="result-stats">
          <div className="result-stat">
            <div className="mini-label">Finish time</div>
            <div className="result-time">{formatTime(result.time)}</div>
            <div className="small muted">
              Best {result.best ? formatTime(result.best) : "—"}
              {result.newBest && <span className="gold"> · New record!</span>}
            </div>
          </div>
          <div className="result-stat">
            <div className="mini-label">Best lap</div>
            <div className="result-time">{result.bestLap ? formatTime(result.bestLap) : "—"}</div>
            <div className="small muted">
              {result.lapTimes.length} lap{result.lapTimes.length === 1 ? "" : "s"} logged
            </div>
          </div>
          <div className="result-stat result-rewards">
            <div className="mini-label">Rewards</div>
            <div className="result-reward">+{result.rewards} ₱</div>
          </div>
        </div>

        <div className="divider" />
        <div className="small result-heading">FINISHING ORDER</div>
        <div className="result-standings" ref={rowsRef}>
          {result.standings.map((s) => (
            <div
              className="result-row"
              key={s.id}
              style={{
                background: s.position === result.position ? "rgba(244,199,114,0.12)" : "transparent",
              }}
            >
              <span className="gold">{s.position}</span>
              <span>
                {s.name} {s.isAI && <span className="tiny muted">AI</span>}
              </span>
              <span>{s.finished ? formatTime(s.time ?? 0) : "—"}</span>
              <span className="muted">{s.isAI ? "AI" : "YOU"}</span>
            </div>
          ))}
        </div>

        <div className="btn-row" style={{ marginTop: 20 }}>
          <button className="btn btn-primary" onClick={onAgain}>
            Race Again
          </button>
          <button className="btn btn-ghost" onClick={onMenu}>
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}