# Hermes Dashboard Plugin

A neubrutalism‑styled dashboard plugin for [Hermes Agent](https://hermes-agent.nousresearch.com) that adds a unified view over **sessions**, **skills**, **token usage**, **profiles**, and **memory** — without leaving the Hermes web UI.

![Dashboard landing](docs/screenshots/01-sessions-tab.png)

- 🧾 **Sessions** — paginated list with FTS5 full‑text search, model/date filters, and a drill‑in transcript viewer (tool calls expandable, reasoning toggleable). Delete with confirmation.
- 🧠 **Skills** — toggle skills on/off directly; click through to the full `SKILL.md` + file listing.
- 💸 **Token Usage** — totals + today / 7‑day / 30‑day windows, plus by‑model breakdown. Hits `/api/analytics/usage`.
- 👥 **Profiles** — read‑only list of all Hermes profiles with the active one highlighted. Counts for channels, Discord threads, skills, sessions.
- 📝 **Memory** — edit `MEMORY.md` and `USER.md` inline, with `.bak` backup‑on‑write and `.lock` conflict handling (409).

Built against the [official dashboard‑plugin SDK](https://hermes-agent.nousresearch.com/docs/user-guide/features/dashboard-plugins).

---

## Install

### Recommended: `hermes plugins install`

```bash
hermes plugins install tmdgusya/hermes-dashboard-plugin
```

Then open the Hermes dashboard and click the **DASHBOARD** tab (last tab on the right):

```bash
hermes dashboard
```

If the tab doesn't appear, force a plugin rescan:

```bash
curl http://127.0.0.1:9119/api/dashboard/plugins/rescan
```

### Manual install

```bash
git clone https://github.com/tmdgusya/hermes-dashboard-plugin.git \
  ~/.hermes/plugins/hermes-dashboard-plugin
hermes dashboard   # or curl the rescan endpoint above
```

The repository ships with a pre‑built `dashboard/dist/` bundle, so no `npm install` is required for end users.

---

## What it looks like

| Sessions list | Session detail | Tokens |
|---|---|---|
| ![sessions](docs/screenshots/01-sessions-tab.png) | ![detail](docs/screenshots/06-session-detail.png) | ![tokens](docs/screenshots/03-tokens-tab-b.png) |

| Skills | Profiles | Memory |
|---|---|---|
| ![skills](docs/screenshots/02-skills-tab.png) | ![profiles](docs/screenshots/04-profiles-tab-b.png) | ![memory](docs/screenshots/05-memory-tab-b.png) |

---

## Architecture

```
<repo>/
├── dashboard/               ← what Hermes scans (plugins/<name>/dashboard/…)
│   ├── manifest.json        ← plugin name, tab position, entry, css, api
│   ├── plugin_api.py        ← FastAPI router — /profiles, /memory, /skill/<name>
│   └── dist/                ← pre-built IIFE + CSS (committed so install needs no npm)
│       ├── index.js
│       └── style.css
├── src/                     ← TypeScript source (Vite + React)
│   ├── App.tsx              ← section registry + internal state nav
│   ├── index.tsx            ← IIFE entry, registers with window.__HERMES_PLUGINS__
│   ├── sdk.ts               ← typed access to window.__HERMES_PLUGIN_SDK__
│   ├── primitives.tsx       ← NeuList, ConfirmDialog, NumberCard, DetailView, Markdown
│   ├── style.css            ← neubrutalism tokens + layout
│   └── sections/            ← one file per tab
├── plugin.yaml              ← optional CLI-plugin metadata
├── package.json
├── tsconfig.json
└── vite.config.ts           ← IIFE output with React externalized via SDK shim
```

### How React is bundled

The Hermes host already exposes a single React instance via `window.__HERMES_PLUGIN_SDK__.React`. Shipping another copy would break hooks, so `vite.config.ts` rewrites every `import ... from "react"` to a tiny virtual module that re‑exports the host's React. The output is a ~25 KB IIFE (8 KB gzip) with **no bundled React**.

### What the backend does

Hermes' SDK API covers sessions/messages/analytics/skills, but **does not expose profiles or memory files**. `plugin_api.py` adds:

| Route | Purpose |
|---|---|
| `GET /api/plugins/hermes-dashboard/profiles` | list profiles + active flag (via `hermes_cli.profiles.get_active_profile_name`) |
| `GET /api/plugins/hermes-dashboard/memory` | read `MEMORY.md` + `USER.md` + `.lock` status |
| `PUT /api/plugins/hermes-dashboard/memory/{name}` | write with `.bak` backup; `409` on lockfile |
| `DELETE /api/plugins/hermes-dashboard/memory/{name}` | delete with `.bak`; `409` on lockfile |
| `GET /api/plugins/hermes-dashboard/skill/{name}` | `SKILL.md` body + file listing |
| `GET /api/plugins/hermes-dashboard/ping` | sanity check |

## Companion X/Twitter Context

For Hermes profiles that manage social monitoring sessions, pair this dashboard
with [Hermes Tweet](https://github.com/Xquik-dev/hermes-tweet). Hermes Tweet can
collect X/Twitter account, post, or trend context inside Hermes, while this
dashboard helps inspect the resulting sessions, memory files, skills, and token
usage without leaving the Hermes web UI. Hermes Tweet is a third-party project
maintained by Xquik-dev, not by this repository.

---

## Development

```bash
git clone https://github.com/tmdgusya/hermes-dashboard-plugin.git
cd hermes-dashboard-plugin
npm install
npm run build      # one-shot build → dashboard/dist/
npm run dev        # rebuild on change (Vite watch)
```

To test your local changes against a running Hermes dashboard:

```bash
# Symlink the repo into Hermes' plugins dir:
ln -s "$(pwd)" ~/.hermes/plugins/hermes-dashboard-plugin

# Rescan so Hermes picks it up:
curl http://127.0.0.1:9119/api/dashboard/plugins/rescan

# ⚠️ Backend (plugin_api.py) is loaded once at web-server boot.
# If you edit plugin_api.py, restart:  hermes dashboard
```

Frontend changes (`src/**`) only need a browser refresh after `npm run build` — the dashboard serves `dashboard/dist/*` fresh every request.

---

## Compatibility

- Hermes Agent `≥ 0.10.0` with `state.db` **schema v6** (sessions/messages/messages_fts tables).
- Requires the dashboard‑plugin loader introduced in the same release.
- Tested on Chromium‑based browsers via `agent-browser` smoke runs.

---

## Design notes

- **Read the [Hermes plugin SDK](https://hermes-agent.nousresearch.com/docs/user-guide/features/dashboard-plugins)** before forking — it's small but constrains the UI (e.g. `Dialog` / `Table` are not in the SDK, which is why this plugin ships its own `ConfirmDialog` and list primitives).
- **No sub‑routing.** Plugins get exactly one mount point; this plugin handles list↔detail transitions via a local `useState` / reducer.
- **Destructive actions require a confirm dialog**, and memory writes always create a `.bak` before overwriting — recovery is a `cp` away.
- **Styling is scoped under `.hermes-dashboard-root *`** so it doesn't leak into Hermes chrome.

---

## Contributing

Issues and PRs welcome. If you're adding a new section, follow the `src/sections/<Name>.tsx` pattern and register it in `src/App.tsx`. Reuse the primitives in `src/primitives.tsx` — don't reinvent modals.

---

## License

MIT — see [LICENSE](LICENSE).
