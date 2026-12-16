# Performance implementation status

**Legend:**
- **Implemented:** shipped and measured.
- **Already present:** existed before this work; verified, not changed.
- **Partial:** some of it done.
- **Pending:** not done, with the reason.
- **Rejected:** measured, no gain, reverted.

Numbers are in [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

## World rendering
| Item | Status | Notes |
|---|---|---|
| Hidden-face culling against opaque neighbours | Already present | Mesher skips faces next to opaque blocks. |
| Fast mesher: flat padded voxel cache, typed output buffers, allocation-free cube path | **Implemented** | 4–6× faster per chunk; output bit-identical (`dev/tests/mesheq.mjs`). |
| Greedy meshing | Pending (by design) | Would flatten per-block tint, per-vertex AO and light, which is a visual regression. |
| Incremental chunk updates | Already present | Survival `DIRTYC` and `flushRemesh` rebuild only the edited chunk. |
| Frustum culling per chunk | Already present | three.js bounding spheres. |
| Upload at creation, not on first view | **Implemented** | Removed 100–900 ms rotation hitches. |
| Solid/cutout split to restore early-Z | Rejected | Slower when measured interleaved on this GPU. |
| Occlusion culling of hidden chunks | Pending | Best remaining quality-preserving GPU lever. |
| Multi-draw batching | Pending | Needs a renderer path outside three r150. |

## Chunk streaming
| Item | Status | Notes |
|---|---|---|
| Lifecycle (unloaded, tile requested and loading, meshing/pending, mesh queued, ready and visible, unloaded) | Already present | Implemented by `tiles`, `tileLoading`, `pending`, `meshQueue`, `chunks`, and the unload beyond R+80 / R+200. Unchanged, now actually flowing. |
| Priority (near, in view, direction of travel) | Already present | `manage()`. |
| Time-sliced mesh application (2.5 ms per frame) | Already present | `meshQueue`. |
| Streaming stall fixed | **Implemented** | Consequence of the mesher fix. The full view now fills in about 40 s; before, it never filled. |
| Tile decode in the worker with transferables | Pending | Decode still runs on the main thread; tiles are copied to the worker. |

## Memory
| Item | Status | Notes |
|---|---|---|
| Dispose chunk geometry on unload | Already present | `drop()`. |
| Reusable mesher buffers | **Implemented** | No per-chunk JS-array garbage in the worker. |
| No growth while exploring | Verified | Exploration loop with GC: heap 60 → 28 → 38 MB, geometries 218 → 200 → 203. |
| Particle pooling | Already present | Fixed pool of 2400 slots, one draw. |
| IndexedDB for saves | Already present | Survival uses IndexedDB (`dbGet`); localStorage only holds small preferences. |
| Halve tile memory (no worker copy) | Pending | Needs the worker-side decode above. |

## Shaders and GPU
| Item | Status | Notes |
|---|---|---|
| Shader warm-up (`renderer.compile`) | **Implemented** | No mid-play shader links; the 4 s stall is gone. |
| Texture atlas | Already present | A single `DataTexture2DArray` with mipmaps; one texture bind for all chunks. |
| Compressed textures | Pending | The atlas is 16×16 pixel art; compression would blur it and saves little. |
| Adaptive resolution | Already present | `auto` quality, 0.6–1.0 scale; can now stay higher because frames are cheaper. |

## CPU, entities and game loop
| Item | Status | Notes |
|---|---|---|
| Meshing in a Web Worker | Already present | Results are already returned as transferables. |
| Single rAF loop, game time for gameplay | Already present | Survival 20 TPS tick on game time. |
| Distance-based mob AI throttling | Pending | Changes gameplay timing; needs dedicated tests. |
| HUD updates only on change | Partial | Survival HUD already diffs; viewer HUD updates every 6 frames. |

## Settings and tools
| Item | Status | Notes |
|---|---|---|
| Render distance setting | Already present | 160 / 256 / 384 (`dist`). |
| Quality preset (auto / high / eco) | Already present | Real effect: resolution budget, adaptive scaling, bloom. |
| FOV and attack indicator settings | Already present | Survival settings. |
| VSync toggle | Pending | Browsers do not let a page disable vsync. |
| Developer performance overlay (F7 or `#perf`) | **Implemented** | FPS, frame avg/min/max, 240-frame graph, draws, triangles, chunks, tiles, geometries, textures, programs, heap, pixel ratio, entities, particles. |
| Measurement harness | **Implemented** | `dev/tests/perf.mjs`, `gpulab.mjs`, `abtest.mjs`, `mesheq.mjs`, plus probes. |
