# NITA After Hours

A browser game set on a block-for-block voxel recreation of the NIT Agartala campus. Explore the campus with friends,
play nine sports at their real venues, run social-deduction rounds of Lockdown inside campus buildings, or mine and build
in single-player Survival and Creative.

The client is one WebGL page (three.js, plain JavaScript, no framework or bundler at runtime). A single Python process with
no third-party dependencies serves it and runs the multiplayer rooms.

**Made by Ujan Dey, with Srijan Samanta and Piyush Raj.** The campus world was built in Minecraft by
**[Pragyaan Gaur](https://github.com/pragyaangaur)**. This game converts that
[NIT Agartala Minecraft world](https://github.com/pragyaangaur/NIT-Agartala-Minecraft).

![Top-down map of the campus, as shown by the in-game Map panel](site/map.jpg)

*The in-game campus map (`site/map.jpg`), generated from the world data.*

## Features

| Mode | What it is | Multiplayer | Saved where |
|---|---|---|---|
| **Explore** | Walk or fly the whole campus: places list, map, a sunset tour, share links, photo mode, day, sunset and night | Guest avatars, emotes and visit requests in rooms | Nothing saved |
| **Nine sports** | Badminton, table tennis, basketball, penalties, swimming, bench press, treadmill, cricket and volleyball at their real venues, on Easy, Normal or Hard | Live 1v1 and 2v2 (badminton, volleyball, table tennis), simultaneous score attempts for the rest, a 4-player knockout cup | Personal bests in the browser (localStorage) |
| **Lockdown** | Social deduction in four real buildings (CSE, Library, Admin, Civil): tasks, ducts, sabotage, meetings and votes | 4 to 10 players, with bots filling empty seats; also playable solo with bots | Nothing |
| **Survival / Creative** | Mining, crafting, smelting, farming, enchanting, brewing, redstone and mobs, with day and night on the real campus | Single-player only | IndexedDB in the browser |
| **Tree of NITA** | Hang notes (wishes, gifts, confessions and more) on the Knowledge Park tree; reactions, reports and a yearly archive | Shared by everyone on the server | SQLite (`tree.sqlite3`) |
| **Campus chat** | A server-wide channel in any mode, plus Room, Nearby and Party channels once you join a room | Everyone on the server | Server memory (last 40 lines) |
| **Snow Park** | Throw snowballs (T) at players, students and snowmen; toggle a Christmas layer (X) | Yes, in rooms | Nothing |

Profiles (name, department, hall, jersey and hair) are local and unverified. This beta is meant for trusted friends: room
state is temporary, and guest identities and challenge scores are not verified.

## Playing

You need Python 3.11 or newer on the machine that runs the server. Players need a current browser with WebGL, Web Workers
and `DecompressionStream`. Development and testing used Chrome and Edge on desktop. The game has touch controls, but it has
not been measured on low-end phones.

```sh
python server.py
```

Open <http://127.0.0.1:8765>. On Windows you can double-click **Play.cmd** instead: it starts the same server and opens your
browser.

- **Solo:** choose Explore, a sport, Lockdown with bots, Survival or Creative from the title screen.
- **Multiplayer on one machine:** open two browser windows, choose **Play with friends**, and join the room **CAMPUS** with
  different names.
- **Over the internet:** see [START-HERE.md](START-HERE.md) for temporary tunnels (`Host-Friends.cmd`) and for hosting
  requirements. A permanent host must run `server.py` as one process behind HTTPS, with WebSocket upgrades on `/live`,
  `/tree` and `/campus`.

Opening `site/index.html` directly from disk does not work; it must be served over HTTP. Any static host can serve the
`site/` folder for the solo modes, but multiplayer, campus chat and the shared Tree need `server.py`.

Controls are listed in the in-game controls panel and in [START-HERE.md](START-HERE.md).
Survival and Creative details are in [docs/SURVIVAL.md](docs/SURVIVAL.md).

This project's code is under the MIT License ([LICENSE](LICENSE)). The campus world data and bundled libraries keep their own
licenses and attribution requirements ([THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).

<!-- end of player guide -->

## Technology

| Part | Technology |
|---|---|
| Client | One generated HTML page with inline JavaScript and CSS; [three.js](https://threejs.org/) r150 (bundled as `site/three.js`); WebGL2 with a texture array atlas; terrain meshed in a Web Worker |
| World | 64 tiles of 256 × 256 × 80 voxels, gzip then base64 (`site/tiles/*.txt`, about 10 MB), loaded lazily |
| Server | Python 3.11+ `asyncio`, with [websockets](https://websockets.readthedocs.io/) 15.0.1 vendored in `websockets/` |
| Storage | SQLite for the Tree of NITA; IndexedDB and localStorage in the browser |
| Tooling | Python build scripts (no bundler); Node.js for syntax checks and a dependency-free headless-Chrome test runner |

The client is assembled from sources by `build/build.py`. There is no npm install step and no `package.json`; the
repository has no external dependencies to install.

### Network requests the page makes

All game assets are served by your own server, with two exceptions:
- the page loads the Archivo and Silkscreen fonts from Google Fonts;
- the optional bloom effect (festive mode on desktop) loads three.js example scripts from `cdn.jsdelivr.net`.

The page includes no analytics.

## Architecture

```
browser                                   server.py (one Python process)
┌──────────────────────────────┐          ┌───────────────────────────────────────────┐
│ site/index.html              │  HTTP    │ static files (allowlist): index.html,     │
│  viewer, sports, Lockdown,   │ ───────► │   three.js, world.json, map.jpg, tiles    │
│  Survival, chat, tree UI     │          │                                           │
│ Web Worker: chunk mesher     │  WS      │ /live    rooms, matches, party, cup       │
│ tiles streamed on demand     │ ◄──────► │ /tree    Tree of NITA (tree.py, SQLite)   │
└──────────────────────────────┘          │ /campus  campus chat (campus.py)          │
                                          │ Lockdown matchmaking (lockdown.py)        │
                                          └───────────────────────────────────────────┘
```

`site/index.html` is **generated**:

```
src/base/base.html          core viewer: mesher, player, sky, UI
  + src/modules/sp_*.js     sports, venues, Christmas layer, polish        (build/build.py)
  + src/club.*, home.*, tree.*, lockdown/, snow.js, campus.*               (build/club.py)
  + src/survival/sv_*.js    Survival and Creative                          (build/survival.py)
  = site/index.html
```

Each build step applies exact-match string hooks that must occur exactly once. If a hook stops matching, the build stops
with `count 0 for: ...`. The rules that keep the build working are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Development setup

**Prerequisites:**
- Python 3.11 or newer (tested with 3.11.7).
- Node.js 22 or newer, for `build/check.py` and the browser tests (tested with v24.18.0).
- Google Chrome or Microsoft Edge, for the browser tests only. `dev/cdp.mjs` looks in the standard install locations on
  Windows, Linux and macOS.

```sh
git clone https://github.com/srijan-0-7/NIT-A-Simulator.git
cd NIT-A-Simulator
python server.py                 # serves the committed build at http://127.0.0.1:8765
```

Nothing needs installing: `websockets` and three.js are vendored, and the generated `site/index.html` is committed so a
fresh clone runs as-is.

### Configuration

The server reads plain environment variables; there is no `.env` file.

| Variable | Default | Used by | Purpose |
|---|---|---|---|
| `HOST` | `127.0.0.1` | `server.py` | Interface to bind. Set `0.0.0.0` to accept connections from other machines. |
| `PORT` | `8765` | `server.py`, `launch.py` | HTTP and WebSocket port. |
| `NITA_TREE_DB` | `tree.sqlite3` next to `server.py` | `tree.py` | Path of the Tree of NITA database. Use a persistent, backed-up path when hosting. |

Example: `HOST=0.0.0.0 PORT=8080 NITA_TREE_DB=/var/lib/nita/tree.sqlite3 python server.py`.

Command-line options:
- `python launch.py`: start the server and open the browser (what `Play.cmd` does).
- `python launch.py --share`: also open a temporary public Cloudflare quick tunnel, if `cloudflared` is installed. This is
  what `Host-Friends.cmd` does. Anyone with the URL can join.
- `python tree.py reports | hide <id> | restore <id>`: moderate the Tree of NITA.
- `python dev/serve.py --debug [--port N]`: development server that exposes debug hooks (`window.nitaDbg`) for testing.

In-game settings (quality preset, render distance, Survival options) live in the browser.

### Build

Edit files under `src/`, never `site/index.html`. Then run:

```sh
python build/build.py            # rebuilds site/index.html, prints "ok <size>"
python build/check.py            # syntax-checks the inline script with Node, must report "0 failed"
```

Commit the regenerated `site/index.html` together with your source change.

To produce a player-facing release folder:

```sh
python build/package.py          # writes dist/NITA-After-Hours (no sources, tests or dev tools)
```

The packager refuses to run if the page contains development hooks.

### Tests

```sh
# server: rooms, matches, tiles, tree, campus chat, Lockdown matchmaking (24 tests)
python -B -m unittest test_campus test_online test_tree test_lockdown

# Lockdown: 100 bot-only matches
node dev/lockdown_sim.js 100

# browser suites (headless Chrome/Edge against the debug server)
python dev/serve.py --debug --port 8781
node dev/cdp.mjs dev/tests/viewer.mjs  --url http://127.0.0.1:8781/
node dev/cdp.mjs dev/tests/sv_core.mjs --url http://127.0.0.1:8781/
#   also: sv_systems, sv_creative, sv_persist, sv_advanced, sv_feel, sv_look, sv_smoke, sv_stress

# release check against the real server (Tree of NITA client, share links, credits)
PORT=8799 python server.py
node dev/cdp.mjs dev/tests/release_check.mjs --url http://127.0.0.1:8799/
```

Each browser test prints `all checks passed` or lists failures and exits non-zero. Screenshots go to `dev/tests/out/`
(git-ignored). Headless Chrome uses software WebGL by default, which runs at a few frames per second; that is expected.
Add `--gpu` to use the real GPU.

Performance measurements (`dev/tests/perf.mjs`, `gpulab.mjs`, `abtest.mjs`) are described in
[docs/PERFORMANCE_REPORT.md](docs/PERFORMANCE_REPORT.md). A developer overlay (FPS, frame times, draw calls, chunks,
memory) opens with **F7**, or with `#perf` in the URL.

## Project structure

```
server.py, campus.py, tree.py, lockdown.py   Python server: HTTP, /live rooms, /campus chat, /tree store, Lockdown matchmaking
launch.py, Play.cmd, Host-Friends.cmd        Local launcher and Windows shortcuts (optional public tunnel)
test_*.py                                    Server tests (unittest)
site/                                        The deployable client. index.html is GENERATED
  index.html, three.js, world.json, map.jpg, tiles/
src/                                         Client sources
  base/base.html                             Core viewer
  modules/sp_*.js                            Sports, venues, Christmas layer, polish
  club.*, lobby.html, home.*, campus.*,      Online client, title screen, campus chat,
  tree.*, snow.js, winter.css                Tree of NITA, Snow Park
  lockdown/                                  Lockdown client, bots, maps, tasks
  survival/                                  Survival and Creative (sv_*.js, sv.html, sv.css)
  fonts/                                     Pixelify Sans (OFL)
build/                                       build.py, club.py, survival.py, check.py, package.py
  history/                                   Older patch scripts already baked into base.html (reference only)
dev/                                         Debug server, headless-Chrome runner, browser tests, simulations, perf data
pipeline/, data/                             Minecraft world -> tiles conversion tools and the data they produced
docs/                                        Design and status documents (Survival, Lockdown, winter update, roadmap, performance)
websockets/                                  Vendored websockets 15.0.1 (BSD-3-Clause)
```

## Documentation

- [START-HERE.md](START-HERE.md): hosting, controls, Tree of NITA privacy and moderation.
- [HANDOVER.md](HANDOVER.md): current status, server endpoints, what was verified, known issues.
- [docs/ROADMAP.md](docs/ROADMAP.md): the plan to 1.0.
- [docs/SURVIVAL.md](docs/SURVIVAL.md), [docs/LOCKDOWN-PLAN.md](docs/LOCKDOWN-PLAN.md),
  [docs/WINTER-UPDATE-PLAN.md](docs/WINTER-UPDATE-PLAN.md): mode design and status.
- [docs/PERFORMANCE_REPORT.md](docs/PERFORMANCE_REPORT.md): measured performance work.
- [PLAYTEST.md](PLAYTEST.md): manual release checklist.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): build rules and conventions.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for where things live, the build loop and the pull-request checklist. To report a
security problem, see [SECURITY.md](SECURITY.md).

## License

This project's own code is released under the [MIT License](LICENSE).

Bundled third-party components keep their own licenses: three.js (MIT), websockets (BSD-3-Clause) and Pixelify Sans
(SIL OFL 1.1). The campus world data comes from
[pragyaangaur/NIT-Agartala-Minecraft](https://github.com/pragyaangaur/NIT-Agartala-Minecraft) and includes map data
© OpenStreetMap contributors and Microsoft Global ML Building Footprints (ODbL). See
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) for the full notices and attribution requirements.

## Authors

- **Ujan Dey**: author
- **Srijan Samanta**: collaborator
- **Piyush Raj**: collaborator

## Acknowledgements

- **[Pragyaan Gaur](https://github.com/pragyaangaur)** built the NIT Agartala campus in Minecraft
  ([NIT-Agartala-Minecraft](https://github.com/pragyaangaur/NIT-Agartala-Minecraft)). Every building, road and tree in this
  game comes from that world.
- OpenStreetMap contributors and Microsoft Global ML Building Footprints, for the map data behind it.
- The three.js authors, Aymeric Augustin and the websockets contributors, and the Pixelify Sans authors.

Minecraft is a trademark of Mojang Studios. This project is not affiliated with Mojang, Microsoft or NIT Agartala.
