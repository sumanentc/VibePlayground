# Elsewhere — Living Valley

A standalone browser experience for the VibePlayground collection. Serve this folder over HTTP (ES modules do not run from `file://`):

```sh
cd elsewhere
python3 -m http.server 8000
```

Open `http://localhost:8000`. Three.js is loaded from esm.sh; the editorial font is served by Google Fonts. The valley combines procedural terrain and wildlife with a dense instanced meadow whose blades bend with the configured wind and react when the child reaches down to feel the grass. Locally bundled, textured Poly Haven tree and rock models shape the forest, riverbanks and folded mountain ridges. Flowers use layered petals, leaves and centers instead of single sphere blooms. Stream and breeze ambience starts on entry, with a separate birdsong layer that follows the Songbirds option in Nature Studio.

## Deploy to Vercel

Deploy `elsewhere/` as the Vercel project root. The included `vercel.json` serves the folder directly with no build step. From this folder, run `npx vercel` and follow the CLI prompts, or import the repository in Vercel and set the Root Directory to `elsewhere`, Framework Preset to `Other`, and Output Directory to `.`. All Three.js source, styles and bundled assets are static files; the runtime imports Three.js from esm.sh.

## Controls

- Enter at the start of the trail and see the little explorer walk into the scene. Use WASD or the arrow keys to move, drag to look, hold Shift to run, and press Space to jump. Choose Reset Walk to return to the trailhead. The mouse pointer is not captured.
- On touch screens, drag the scene to look, use the on-screen pad to move, and tap Run to toggle sprinting.
- Open Nature Studio to adjust the time, weather (including snowfall on trees and distant ridges), vegetation and wind. These controls update the same world configuration used by the renderer and saved worlds.
- Choose Lie on ground, Feel the grass, Touch the flower, Sit on rock, Feel the snow, or Smell flowers. The child walks to a nearby spot and performs that activity automatically. Feel the snow starts snowfall if needed. Run, Jump and Stand remain movement controls.
- Toggle wildflowers, butterflies and songbirds in Nature Studio. Bird calls are a separate sound layer and follow the Songbirds toggle.
- Save a configuration in the studio; saved worlds persist in local storage on this browser.

## Current milestone and assumptions

This is the first, compact Living Valley milestone. The world is deliberately bounded and uses seeded placement. High-detail tree scans are intentionally not bundled because available 1K tree models exceed 70 MB; tree forms are lightweight scene geometry, with detailed environment models grounding the meadow and stream banks.

The current save flow keeps multiple local configurations and restores the selected one. Naming, screenshots, spatial audio, a full wildlife behaviour system, and asset streaming are not yet implemented.

## Asset sources

- `assets/grass_medium_02/` and `assets/rock_moss_set_01/`: Poly Haven, CC0. Original 1K glTF model files and texture dependencies are included. Source pages: [Grass Medium 02](https://polyhaven.com/a/grass_medium_02), [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01). Poly Haven's API and attribution information: https://polyhaven.com/our-api.
- `assets/pine_sapling_small/` and `assets/forest_ground_01/`: Poly Haven, CC0 1K glTF and PBR ground maps. `assets/lakeside_sunrise_1k.hdr` supplies image-based reflections. Source pages: [Pine Sapling Small](https://polyhaven.com/a/pine_sapling_small), [Forest Ground 01](https://polyhaven.com/a/forrest_ground_01), [Lakeside Sunrise](https://polyhaven.com/a/lakeside_sunrise).
- `assets/child_character/`: textured, rigged child model plus idle, walk and run clips from CodeLove's [Male Child 01](https://models.codelove.in/models/male-child-01/) and [animation library](https://models.codelove.in/animations/). The included asset license is MIT.
- `assets/audio/valley-ambience.wav` and `assets/audio/songbirds.wav`: original generated loops for stream and breeze ambience, and separate bird calls.
