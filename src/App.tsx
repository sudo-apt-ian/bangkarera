import { useState } from "react";
import { Garage } from "./ui/Garage";
import { Menu } from "./ui/Menu";
import { Profile } from "./ui/Profile";
import { Settings } from "./ui/Settings";
import { MenuScene } from "./game/MenuScene";
import { Race, type RaceResult } from "./game/Race";
import { loadSave, persistSave } from "./game/save";
import type { RaceMode, SaveData } from "./game/types";

type Screen = "menu" | "race" | "garage" | "profile" | "settings";

export default function App() {
  const [save, setSave] = useState<SaveData>(loadSave);
  const [screen, setScreen] = useState<Screen>("menu");
  const [raceMode, setRaceMode] = useState<RaceMode>("quick");
  const [raceId, setRaceId] = useState(0);
  const queryQuality = new URLSearchParams(window.location.search).get("quality");
  const quality = queryQuality === "normal" ? "normal" : save.settings.quality;

  const updateSave = (fn: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = fn(prev);
      persistSave(next);
      return next;
    });
  };

  const startRace = (mode: RaceMode) => {
    setRaceMode(mode);
    setRaceId((k) => k + 1);
    setScreen("race");
  };

  const completeRace = (result: RaceResult) => {
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        currency: prev.currency + result.rewards,
        races: prev.races + 1,
        wins: prev.wins + (result.position === 1 ? 1 : 0),
        bestQuick:
          result.mode === "quick" && result.newBest ? result.time : prev.bestQuick,
        bestTime: result.mode === "time" && result.newBest ? result.time : prev.bestTime,
      };
      persistSave(next);
      return next;
    });
  };

  return (
    <div className="h-full w-full overflow-hidden bg-[#04141f]">
      {screen === "menu" && (
        <>
          <MenuScene config={save.config} quality={quality} />
          <Menu
            save={save}
            onQuick={() => startRace("quick")}
            onTime={() => startRace("time")}
            onGarage={() => setScreen("garage")}
            onProfile={() => setScreen("profile")}
            onSettings={() => setScreen("settings")}
          />
        </>
      )}

      {screen === "race" && (
        <Race
          key={raceId}
          config={save.config}
          mode={raceMode}
          laps={raceMode === "quick" ? 2 : 1}
          quality={quality}
          best={raceMode === "time" ? save.bestTime : save.bestQuick}
          sound={{ enabled: save.settings.engine, volume: save.settings.volume }}
          onExit={() => setScreen("menu")}
          onComplete={completeRace}
        />
      )}

      {screen === "garage" && (
        <Garage save={save} updateSave={updateSave} onBack={() => setScreen("menu")} />
      )}

      {screen === "profile" && (
        <Profile save={save} onBack={() => setScreen("menu")} onGarage={() => setScreen("garage")} />
      )}

      {screen === "settings" && (
        <Settings save={save} updateSave={updateSave} onBack={() => setScreen("menu")} />
      )}
    </div>
  );
}
