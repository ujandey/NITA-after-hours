# Performance report (December 2026)

Every number in this report comes from the scripted harness in `dev/tests/`. Nothing is estimated.

## How it was measured

- **Machine.** Windows 11 with an Intel UHD Graphics iGPU (ANGLE Direct3D 11), using Chrome with a real GPU (`dev/cdp.mjs --gpu`), at a 1920×1080 window and with the frame-rate cap turned off. Frame times are therefore the real cost of a frame, not 16.7 ms vsync steps.
- **Harness.** `dev/tests/perf.mjs` runs these scripted scenes:
  - `viewer_stand` and `viewer_rotate`
  - survival `sv_stand` and `sv_rotate`
  - `sv_run`: sprinting across campus
  - `sv_edits`: 16 block edits per second across chunk boundaries
  - `sv_mobs`: 40 mobs around the player
  - `sv_particles`: 12 block bursts per second
  - an exploration memory loop with GC between steps
  - time to fill the view, for both the viewer and the survival start
- **What it records.**
  - rAF frame times: mean, p95, p99 and max
  - DevTools CPU task time per frame
  - three.js draw calls and triangles, summed over every render call in a frame
  - heap after GC, geometries and textures
  - chunk and tile counts
  - a sampling profile
- **Baseline.** `dev/perf/baseline_index.html` is a frozen copy of the build before this work. It is served with `python dev/serve.py --debug --port 8791 --index dev/perf/baseline_index.html` and measured with the same harness. Results: `dev/perf/baseline2.json` (before) and `dev/perf/after.json` (after).
- **GPU time.** `dev/tests/gpulab.mjs` and `dev/tests/abtest.mjs` wrap every render call in an `EXT_disjoint_timer_query_webgl2` query. A/B experiments are **interleaved** (ABABAB in one page) and reported as medians.

Interleaving was necessary. The iGPU's clock drifts with temperature, and another browser was using the GPU during the runs. A sequential before/after run once showed a "−25 % GPU time" win that reversed sign when interleaved (see "Tried and rejected").

## Initial measurements and the bottlenecks they exposed

**Baseline, 1920×1080, Intel UHD**

| Scene | FPS | mean ms | p99 ms | max ms | draw calls | triangles | chunks drawn |
|---|---|---|---|---|---|---|---|
| viewer_stand | 17.2 | 58.2 | 1001 | 3573 | 75 | 1.30 M | 89 |
| viewer_rotate | 43.7 | 22.9 | 174 | 1000 | 76 | 1.18 M | 112 |
| sv_stand | 51.5 | 19.4 | 143 | 188 | 43 | 0.50 M | **5** |
| sv_rotate | 56.8 | 17.6 | 100 | 129 | 59 | 0.53 M | 19 |
| sv_run | 39.0 | 25.6 | 211 | 473 | 68 | 0.64 M | 39 |
| sv_edits | 48.4 | 20.7 | 110 | 211 | 70 | 0.65 M | 44 |
| sv_mobs | 29.3 | 34.1 | 169 | 352 | 147 | 0.65 M | 44 |
| sv_particles | 59.4 | 16.8 | 85 | 189 | 66 | 0.65 M | 44 |

Time to fill the view:
- **Viewer:** not reached after 94 s (66 chunks).
- **Survival:** not reached after 120 s (still 0–44 chunks; the full view is about 239).

### Bottlenecks found, in order of impact

1. **Chunk meshing took 60–90 ms of CPU per chunk, and 0.4–0.7 s per chunk inside the worker under load.**
   - Every voxel read in the mesher (`get()`) built a string key, `(lx>>8)+','+(lz>>8)`, and looked it up in a Map.
   - An exposed face does about 13 such reads (6 neighbours plus the AO corners) and allocates several small arrays.
   - A 32×32×80 chunk therefore cost millions of string builds and allocations.
   - With at most 3–4 meshes in flight, chunk streaming effectively stalled.
   - Survival start re-meshes every loaded chunk with block light and teleports the player to spawn, so it emptied the view and took minutes to refill it.

   **The higher baseline survival FPS in the table is an artefact of this.** The baseline was drawing 2–20 % of the world.

2. **Lazy GPU uploads on first view.** Chunk geometry was uploaded only the first time a chunk entered the frustum, so turning around uploaded tens of megabytes in one frame. `bufferData` was 23–25 % of the frame while rotating, with 100–900 ms hitches.

3. **Synchronous shader compiles mid-play.** `getProgramInfoLog` was 47.7 % of the baseline `viewer_stand` profile, and caused the 1.0 s and 3.6 s frames.
   - In survival, the sprite, the block outline (`LineBasicMaterial`) and the crack overlay (`MeshBasicMaterial`) compiled on first use. One of those caused a 675 ms frame, and runs showed stalls of up to 4 s.

4. **GPU raster cost at full view, identified but not removable without lowering quality.** At pixel ratio 1 and 1898×982, a full view is about 1.8 M triangles with 4× MSAA, taking about 40 ms of GPU time.

   Interleaved decomposition:

   | Change | GPU ms | Reading |
   |---|---|---|
   | Trivial fragment shader | 41.2 (from 42.2) | Shading cost is not the limit |
   | Bloom bypass | no change | Bloom was not loaded |
   | Chunks hidden | about 10 | Chunks are about 30 ms |
   | Near-zero viewport | 12.4 | Cost is per-pixel raster and MSAA over many small triangles |

## Optimizations implemented

| # | Change | Where | Measured effect |
|---|---|---|---|
| 1 | **Mesher rewrite with no visual change.** The chunk and its one-block border are copied once into a flat 34×34×(H+2) array, so each voxel read is one array index. Output goes to reusable, growing typed buffers instead of JS arrays. Opaque cubes take an allocation-free path. | `src/base/base.html`, `mesherSrc` | 91 → 17 ms per chunk unlit and 78 → 13 ms lit (5.4× and 6.0×). Output is **bit-identical** to the old mesher on 30 real chunks (244 k faces), with and without block light (`dev/tests/mesheq.mjs`). |
| 2 | **Streaming unblocked** as a consequence of #1. | — | Viewer fills its full 238 chunks in 41–43 s; before, only 66 chunks after 94 s. Survival refills 239 chunks 35 s after it reports ready; before, 0 chunks after 120 s. |
| 3 | **GPU upload at creation.** A new chunk mesh is drawn once with frustum culling off, then culling turns back on (`onAfterRender`). Uploads now happen while chunks stream in, under the existing 2.5 ms mesh budget per frame, not when the player turns. | `mkMesh` | viewer_rotate went from 9.2 fps with p99 912 ms to **30.1 fps with p99 119 ms**, measured with the full view loaded in both runs. |
| 4 | **Shader warm-up.** `renderer.compile(scene, camera)` runs once when the viewer is ready, and again when survival adds its objects (behind its loading screen). three r150's `compile` traverses hidden objects too. | `base.html`, `sv_ui.js` | Slow renders over 200 ms during survival rotate and run went from [675 ms, 208 ms] to **none**. sv_rotate max frame went from 4025 ms to 132 ms. sv_mobs max went from 352 ms (baseline) to 97 ms. |
| 5 | **Developer performance overlay**, toggled with F7 or `#perf` in the URL. It reports: FPS; average, min and max frame time; a 240-frame rolling graph with 16.7 and 33.3 ms guides; draw calls, triangles and points summed over every render call; loaded and meshing chunks; tiles and render distance; geometries, textures and programs; JS heap; pixel ratio; and, in survival, entities and live/pooled particles. It reads only and is hidden by default. | `base.html` `perfHud`, `SV.stats()` | Overhead is effectively zero when off: one rAF check. |
| 6 | **Measurement tooling.** `perf.mjs`; `gpulab.mjs` and `abtest.mjs` for GPU timer queries and interleaved A/B; `mesheq.mjs` for equivalence; `perfhud.mjs` for the overlay; `serve.py --index`; `cdp.mjs --gpu`. One-off diagnostic probes used during the investigation were removed before release. | `dev/` | — |

## Before and after

Same harness, same machine and window. "Before" is `baseline2.json`, "after" is `after.json`.

**Like-for-like (both with the full view loaded)**

| Scene | Before | After |
|---|---|---|
| viewer_rotate | 9.2 fps, p99 912 ms (`after_mesher.json`, mesher fix only) | 30.1 fps, p99 119 ms |
| Mesher cost per chunk (same chunks, same page) | 62–91 ms | 15–17 ms |

**Full scene table**

The before survival column draws a fraction of the world, so its FPS is not comparable. The triangle and chunk columns show what was actually rendered.

| Scene | Before: FPS / p99 / max ms, tris, chunks | After: FPS / p99 / max ms, tris, chunks |
|---|---|---|
| viewer_stand | 17.2 / 1001 / 3573, 1.30 M, 89 | **43.8 / 104 / 133**, 1.80 M, 238 |
| viewer_rotate | 43.7 / 174 / 1000, 1.18 M, 112 | 30.1 / **119 / 199**, 2.07 M, 238 |
| sv_stand | 51.5 / 143 / 188, 0.50 M, 5 | 43.7 / 129 / 477, 1.45 M, 239 |
| sv_rotate | 56.8 / 100 / 129, 0.53 M, 19 | 34.6 / 96 / 132, 1.44 M, 239 |
| sv_run | 39.0 / 211 / 473, 0.64 M, 39 | 23.4 / 393 / 567, 1.39 M, 271 |
| sv_edits | 48.4 / 110 / 211, 0.65 M, 44 | 34.9 / **96** / 699, 1.36 M, 275 |
| sv_mobs (40 mobs) | 29.3 / 169 / 352, 0.65 M, 44 | 27.7 / **82 / 97**, 1.35 M, 275 |
| sv_particles | 59.4 / 85 / 189, 0.65 M, 44 | 34.8 / 136 / 283, 1.34 M, 275 |

### Draw calls

Calls went up from 43–147 to 160–250 per frame. That is the full set of chunks being drawn, at 1–3 calls per visible chunk; the cost per chunk did not change.

### Memory

| Measure | Before | After |
|---|---|---|
| Heap with the full survival view loaded | 71–97 MB (5–44 chunks) | 220–266 MB (239–275 chunks) |
| Heap after GC on the exploration loop | 80 → 22 → 42 MB (the view never filled) | 243 → 60 → 28 → 38 MB |
| Geometries on the exploration loop | 266 → 189 → 189 | 707 → 218 → 200 → 203 |
| Textures | 43 | 43 |
| Programs | 26 | 29 (warm-up compiles them up front) |

The full view holds about 100 MB of chunk mesh data and 5 MB per loaded tile, which is the expected resident set. Across repeated exploration loops, heap and geometry counts return to the same range after GC, so there is **no growth while exploring**.

## Tried and rejected (measured, no gain)

1. **Splitting opaque geometry into solid and alpha-cutout passes.** The idea was to drop `discard` from about 99.3 % of opaque faces and regain early depth rejection.
   - The cutout layers were computed exactly from the atlas (any texel with alpha below 128).
   - The output was verified face-for-face against the old mesher.
   - A sequential A/B suggested 40 → 30 ms of GPU time. Interleaved over 5 rounds, the split was **slower** (median 54.5 ms against 46.6 ms).
   - Reverted.
2. **Fragment shader simplification.** A trivial shader saves only about 1 ms, so it isn't worth any visual compromise.
3. **Greedy meshing (not implemented, deliberately).** Each block has its own hashed colour tint and per-vertex ambient occlusion, and its light is baked per vertex. Merging faces would flatten that variation, which would be a visible regression. Hidden-face removal against opaque neighbours was already in place.

## Remaining bottlenecks

1. **GPU raster on integrated graphics.** A full view at native resolution is about 30 ms of GPU time for chunks on Intel UHD.
   - The existing `auto` quality mode handles this by scaling resolution down to as low as 0.6. It was already in the game; it was not added here.
   - Every remaining lever lowers quality: resolution, MSAA, render distance or geometry detail.
   - A possible future lever that keeps quality is occlusion culling of whole chunks hidden behind terrain or buildings, using GPU occlusion queries.
2. **Draw-call CPU cost.** Each draw costs about 100 µs through three.js and ANGLE (VAO and uniform state). `WEBGL_multi_draw` is available but needs a custom renderer path outside three r150.
3. **Mob AI.** In sv_mobs, `stepMob` and `getB` are about 12 % of the profile. Distance-based AI tick reduction was not done, because it changes gameplay timing and needs its own tests.
4. **Tile decode** (base64, then gunzip) still runs on the main thread when a tile arrives, and tiles are copied, not transferred, to the worker. That doubles their memory (5 MB each, on both sides). Moving decode into the worker with transferables is the next step.
5. **sv_run p99.** New chunks streaming in at sprint speed still produce 100–400 ms frames. These come from mesh creation and upload under load.

## Known limitations of these measurements

- One machine and GPU class (Intel UHD). No discrete GPU, mobile device or Mac was measured.
- Another browser was using the GPU during the runs. Absolute numbers vary by ±10–20 % between runs; interleaved A/B was used wherever a decision depended on a small difference.
- Headless Chrome with real GPU flags behaves like a desktop window, but window compositing differs.
- The survival "before" numbers were taken while the old build was still trying to fill the view; see bottleneck 1.

## Visual regression checks

- **Mesher.** Bit-identical vertex, colour, texture and light data on 30 real chunks, unlit and with survival block light (`dev/tests/mesheq.mjs`, run in the regression pass).
- **No shader, texture, effect or particle changes were shipped.** Render distance, quality presets, MSAA and bloom are unchanged.
- **Upload pre-warm** changes only when a mesh is first drawn, not how it looks.
- **Screenshot suites** `sv_look` and `sv_feel` were re-run and pass.
- **Last change after the suites.** The only change after the regression run was letting F7 through survival's key handler (one condition). Build, `check.py` and the overlay test pass on the final build.

## Stress-test results

| Scenario | Result |
|---|---|
| Stand, viewer | 43.8 fps, max 133 ms, no compile stalls |
| Rapid 360° rotation, viewer | 30.1 fps, p99 119 ms (was 912 ms) |
| Stand, survival, full view | 43.7 fps |
| Rapid rotation, survival | 34.6 fps, max 132 ms (was 4025 ms before the warm-up) |
| Sprint across campus, streaming chunks | 23.4 fps, p99 393 ms (remaining bottleneck 5) |
| 16 block edits per second across chunk borders | 34.9 fps, p99 96 ms |
| 40 mobs | 27.7 fps, p99 82 ms, max 97 ms |
| 12 block bursts per second (particles) | 34.8 fps; the pool is fixed at 2400 particles |
| Exploration memory loop, 3 loops with GC | Heap and geometries bounded, no growth |
| Viewer cold load to full view | 43 s |
| Survival start to full view | 48 s from click (35 s after ready) |
| Mesher equivalence | **pass**: 0 mismatches on 30 chunks (244 k faces), unlit and lit |
| Regression suites (viewer, sv_core, sv_systems, sv_creative, sv_persist, sv_advanced, sv_feel, sv_look) | **all passed** (`dev/perf/regress-results.txt`) |
| Performance overlay (`dev/tests/perfhud.mjs`) | **pass**: F7 shows live stats in survival and hides again; no page errors |
