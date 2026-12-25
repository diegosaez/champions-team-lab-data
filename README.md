# Champions Team Lab data

Game data for the Team Lab iPhone app (Pokémon Champions team builder).

A GitHub Action (`.github/workflows/update-data.yml`) runs every Monday. It rebuilds
`data/gamedata.json` from public sources and commits it only when the stats changed.
The app checks `data/version.json` and downloads the new file when it is newer.

Sources: Smogon ladder statistics, Pikalytics, Pokémon Showdown data (Champions mod), Champdex.

Run it by hand: Actions → Update data → Run workflow.

## Showdown engine

`data/showdown.js` is Pokémon Showdown's battle engine (MIT, github.com/smogon/pokemon-showdown) with only the newest
Champions regulation's data, plus the app's battle AI. The weekly action rebuilds it from Showdown's latest code with
`scripts/showdown/build.mjs` (the regulation and its formats are read from Showdown's `config/formats.ts`) and publishes
it only when it changed. `data/showdown-version.json` describes it (`api`, `built`, `regulation`, `bytes`, `sha256`). The
app downloads it, plays a test game with it, and only then switches to it; the copy built into the app stays as a fallback.
