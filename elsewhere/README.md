# Elsewhere — Living Valley

A standalone browser experience for the VibePlayground collection. Serve this folder over HTTP (ES modules do not run from `file://`):

```sh
cd elsewhere
python3 -m http.server 8000
```

Open `http://localhost:8000`. Three.js is loaded from esm.sh; the editorial font is served by Google Fonts. The valley combines lightweight procedural terrain, tree placement, water and wildlife with locally bundled 1K Poly Haven grass and mossy rock models. A generated stream, bird and breeze ambience loop starts when the user enters the valley, and can be muted from the sound button.

## Deploy to Vercel

Deploy `elsewhere/` as the Vercel project root. The included `vercel.json` serves the folder directly with no build step. From this folder, run `npx vercel` and follow the CLI prompts, or import the repository in Vercel and set the Root Directory to `elsewhere`, Framework Preset to `Other`, and Output Directory to `.`. All Three.js source, styles and bundled assets are static files; the runtime imports Three.js from esm.sh.

## Controls

- Enter at the start of the trail and see the little explorer walk into the scene. Use WASD or the arrow keys to move, drag to look, and hold Shift to walk faster. Choose Reset Walk to return to the trailhead. The mouse pointer is not captured.
- On touch screens, drag the scene to look and use the on-screen pad to move.
- Open Nature Studio to adjust the time, weather, vegetation and wind. These controls update the same world configuration used by the renderer and saved worlds.
- Save a configuration in the studio; saved worlds persist in local storage on this browser.

## Current milestone and assumptions

This is the first, compact Living Valley milestone. The world is deliberately bounded and uses seeded placement. High-detail tree scans are intentionally not bundled because available 1K tree models exceed 70 MB; tree forms are lightweight scene geometry, with detailed environment models grounding the meadow and stream banks.

The current save flow keeps multiple local configurations and restores the selected one. Naming, screenshots, spatial audio, a full wildlife behaviour system, and asset streaming are not yet implemented.

## Asset sources

- `assets/grass_medium_02/` and `assets/rock_moss_set_01/`: Poly Haven, CC0. Original 1K glTF model files and texture dependencies are included. Source pages: [Grass Medium 02](https://polyhaven.com/a/grass_medium_02), [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01). Poly Haven's API and attribution information: https://polyhaven.com/our-api.
- `assets/audio/valley-ambience.wav`: original generated ambience loop with stream water, birds and soft breeze.
