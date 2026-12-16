# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems. Report them privately through GitHub:
**Security** tab → **Report a vulnerability** (GitHub's private vulnerability reporting).

Include what you found, how to reproduce it, and what an attacker could do with it. You should get a reply within a few
days. Fixes go to the `main` branch; there are no separately supported release lines.

## Security model: what to know before hosting

This is a beta built for groups of trusted friends. When you run a server, keep the following in mind.

**What the server protects:**
- **Static files come from an allowlist.** Only `index.html`, `three.js`, `world.json`, `map.jpg` and the 64 terrain
  tiles can be fetched. Every other path returns 404, including `../` traversal attempts.
- **WebSocket upgrades** on `/live`, `/tree` and `/campus` are refused unless the `Origin` header matches the `Host`.
  Messages are capped at 64 KB.
- **The server binds to `127.0.0.1` by default.** It is reachable from other machines only if you set `HOST`, or open
  a tunnel with `launch.py --share` / `Host-Friends.cmd`.
- **Campus chat** is rate-limited (1 line per second, 5 per 15 seconds) and blocks links. **Tree notes** block links and
  long character repeats. **Lockdown messages** are rate-limited per player and message type.
- **Score results** are range-checked for each sport.

**What it does not protect** (known limitations, listed in [HANDOVER.md](HANDOVER.md)):
- **No accounts.** Names, departments and halls are unverified guest data. Rejoining creates a new guest.
- **Results are client-reported.** Match scores and personal bests can be forged, so don't use them for anything with
  stakes.
- **Lockdown's host browser knows every role.** A technical host can cheat.
- **Moderation is thin.** Chat has no mute, kick or block. The Tree has reports plus the `python tree.py` moderation
  commands.
- **Tunnels are public.** Anyone who has a Cloudflare quick-tunnel URL can join.
- **Tree of NITA data is pseudonymous, not anonymous.** A hash of a random browser key links a person's notes,
  reactions and reports. Keep the database (`tree.sqlite3`, or the file at `NITA_TREE_DB`) private, back it up, and
  never commit it. The repository's `.gitignore` excludes it.

**Hosting checklist:**
- Serve over HTTPS, with WebSocket upgrades on `/live`, `/tree` and `/campus`.
- Set `NITA_TREE_DB` to a persistent path outside the web root, and back it up.
- Run one server process. Room state lives in memory.

## Secrets

The project needs no API keys, tokens or passwords. Configuration is limited to `HOST`, `PORT` and `NITA_TREE_DB`.
If you add a feature that needs a secret, read it from an environment variable and never commit it.
