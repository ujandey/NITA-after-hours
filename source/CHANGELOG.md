# Changelog

Notable changes, newest first. The project has no version numbers yet; entries are grouped by date and match the git
history.

## Unreleased

### Added
- **Survival feel.** A first-person hand with swing, equip and use animations; ten crack stages while mining; textured
  block-break and mining particles; dropped items as small 3D models; an attack cooldown with an indicator; richer
  per-material dig, place and step sounds; redrawn grass, logs, leaves, stone, cobblestone, gravel, sand and bricks; a
  HUD on a pixel grid. See [docs/SURVIVAL.md](docs/SURVIVAL.md).
- **Developer performance overlay.** Press F7, or add `#perf` to the URL.
- **Performance harness.** `dev/tests/perf.mjs`, plus GPU timer and interleaved A/B tools (`gpulab.mjs`, `abtest.mjs`)
  and a mesher equivalence test (`mesheq.mjs`).
- `LICENSE` (MIT, Ujan Dey, Srijan Samanta and Piyush Raj), `THIRD-PARTY-NOTICES.md`, `SECURITY.md` and this changelog.
- In-game credits name the authors and credit Pragyaan Gaur for the Minecraft world.

### Changed
- **Chunk mesher about 4–6× faster**, with output bit-identical to before. Terrain streaming no longer stalls, so the
  full view fills in about 40 s instead of never.
- **Chunk geometry uploads to the GPU as it streams in**, not on first view. This removes the multi-hundred-millisecond
  hitches when turning.
- **Shaders compile up front** when the world is ready and when Survival starts, not on first use mid-play.
- **The release package (`build/package.py`)** now includes `LICENSE` and `THIRD-PARTY-NOTICES.md`, and ships only the
  player section of the README.

Measurements are in [docs/PERFORMANCE_REPORT.md](docs/PERFORMANCE_REPORT.md).

### Fixed
- **Browser-test screenshots** now create `dev/tests/out/` if it is missing, so screenshot tests work on a fresh clone.

## 2026-12-16
- Added campus chat for everyone on the server, with room channels inside it.
- Added Survival and Creative modes on the campus map.
- Removed Lights Out (hide and seek).
- Rewrote the handover and added the roadmap to 1.0.

## 2026-12-15
- Winter update: snowballs, Knowledge Park decor, Tree of NITA fixes.
- Added Lockdown, a social deduction mode in campus buildings.
- Redesigned the title screen in a block style.
- Baseline: NITA After Hours with the Tree of NITA, as received.
