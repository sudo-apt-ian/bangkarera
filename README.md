# BANGKARERA

A browser-based 3D race game built around a traditional Filipino bangka with katig, racing through tropical coastal waters. React + Three.js (React Three Fiber / drei), procedural canvas textures, and WebAudio — no external image or audio assets.

## Run it

```bash
npm install
npm run dev                 # http://localhost:5181
npm run build               # typecheck + production build
npm run preview -- --port 4174 --strictPort   # http://localhost:4174
```

`npm run dev` uses Vite port 5181. The audit harnesses expect that dev server plus a preview on 4174.

## Verify

```bash
npm run typecheck
npm run build

# terminal 1: npm run dev
# terminal 2: npm run build && npm run preview -- --port 4174 --strictPort

node ui-audit.mjs       # UI/responsive/HUD checks against 4174 (145 checks)
node results-audit.mjs  # full quick/TT races, results, restart/menu (20 checks)
node lap-probe.mjs      # autopilot lap/best logging against 5181
node sea-check.mjs      # menu + quick race screenshots and console check (5181)
QUALITY=high node sea-check.mjs   # high water path
```

Last verified on this branch:

- `npm run build` — exit 0 (pre-existing chunk-size warning only).
- `ui-audit.mjs` — 145/145.
- `results-audit.mjs` — 20/20 (quick and time-trial results, restart/menu, no console errors).
- `lap-probe.mjs` — autopilot completes, logs real laps/best lap.
- `sea-check.mjs` — normal and high water paths: no console/page errors.

## Controls

- **W / S** — throttle / reverse.
- **A / D** or **← / →** — steer.
- **C** — cycle camera.
- **Esc** — pause.
- Mobile: on-screen touch controls in the racing HUD; responsive layouts are covered by the UI audits down to 320×568 and 390×844.

## What is in the game

- **Racing:** Quick Race (2 laps, 3 AI rivals) and Time Trial (1 lap); 8 gates; lap times, best lap, positions, finish rewards, race persistence.
- **Boat:** traditional bangka with katig, hull/sheer/sail/canopy details, flag/plaque, bobbing and wave-driven rocking; upgrade levels for hull, katig, propulsion, handling.
- **Garage:** hull/accent/paint/flag choices, upgrade purchases, save persistence.
- **HUD:** race bar, position/timer/lap/checkpoint/progress, lap toast, minimap, speedometer, boat controls, pause/results.
- **Audio:** procedural engine/sfx through WebAudio; toggle/volume in settings.

## Ocean and water

The sea is a custom `ShaderMaterial`, not a flat mesh:

- Five overlapping Gerstner swells in the vertex shader, with the same wave set mirrored in `src/game/sea.ts` so boat bobbing/rocking and wake foam sit on the visible surface.
- Three-octave procedural chop normals in the fragment shader; **high = 3 octaves, normal = 2**, so lower-end devices get a cheaper water fragment while keeping the shader.
- Fresnel sky reflection with horizon/zenith gradient, sun glitter/specular, shallow-water and foam rings around islands/rocks, and distance fog matched to the background.
- Boat wake: a shared `WaterWake` state feeds the water shader (wake foam/ripples) and the particle system; wake particles sit on the wave height, scale emissions by speed, and add side foam when the boat heels in a turn.
- Geometry/shadows scale with quality: 240/150 plane segments and 2048/1024 shadow maps for high/normal.

The water is intentionally semi-realistic, not photoreal: stylized tropical color, procedural motion, no external HDR/reflection maps.

## Boat / garage / save

- Default config: hull `#b97a4b`, accent `#f2efe6`, pattern `stripes`, flag on. The Garage exposes the palettes and patterns; the default is used for new games.
- Save key: `bangkarera.save.v1` in `localStorage`. Existing saves keep their own colors/levels; pick a swatch in the Garage to change the current boat.

### Boat reference

The default boat palette was matched to the reference image’s warm orange-brown hull / off-white sail read. The assistant could not visually inspect the reference PNG (vision model credit error), so the **silhouette and any detail beyond color are still pending**. Re-share the image or describe the intended shape and that item can be closed.

## Project map

- `src/game/World.tsx` — sea shader, islands, fishing village, rocks, buoys, clouds; `CoastalWorld`.
- `src/game/sea.ts` — shared `SEA_WAVES`, `seaHeightAt`, `seaSlopeAt`, `WaterWake`.
- `src/game/Race.tsx` — race simulation, gates, wake particles, HUD/results, pause.
- `src/game/Bangka.tsx` — bangka model and wave bob/rock.
- `src/game/physics.ts` — boat physics/AI/stats.
- `src/game/textures.ts` — procedural canvas textures (hull, sail, flag, plaque, particles).
- `src/game/worldData.ts` — islands/rocks/colliders.
- `src/game/save.ts` — defaults, save load/save, config sanitizing.
- `src/ui/` — HUD, results, minimap, speedometer, controls, menu, garage, profile, settings, icons.
- Root audit scripts: `ui-audit.mjs`, `results-audit.mjs`, `lap-probe.mjs`, `sea-check.mjs`.

## Roadmap / ideas / backlog

**Open / blocked**

- Boat reference silhouette and detail (blocked on a viewable reference image or a written description).
- Real-GPU water/performance profile: current checks run headless with SwiftShader, so FPS is not representative of a real GPU.
- Physical mobile device/touch tuning (layout audits pass, but no device testing here).

**Ideas**

- More paint patterns / traditional boat detail variations.
- Additional race modes or upgrade lines, if the scope grows beyond the existing quick/TT loop.
- Water: optional high-quality reflection/foam pass or a low-end fallback tier, if profiling justifies it.
- README/screenshot/demo assets for the repo, once the visual direction is settled.

**Done for this pass**

- Realistic tropical ocean shader, wake/boat interaction, quality-scaled water detail, README/plan hub, default reference palette.

## Verification limits

- Headless Chromium uses SwiftShader; there is no real GPU FPS measurement.
- The vision model used for the reference image was unavailable (insufficient credits), so the image’s silhouette could not be visually inspected.
- The game has no configured production deploy in this workspace; `npm run build` and local preview are the verified paths.