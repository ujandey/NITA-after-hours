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

This project's code is under the MIT License ([LICENSE](LICENSE)). The campus world data and bundled libraries keep their own
licenses and attribution requirements ([THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).
