#!/bin/zsh
# Rebuilds showdown.js (+ showdown-version.json) and copies showdown-runner.html.
# SHOWDOWN_SRC: a download of github.com/smogon/pokemon-showdown (master)
# NODE_MODULES: a folder with esbuild and ts-chacha20 (npm install --ignore-scripts esbuild ts-chacha20)
# OUT: output folder (default: the app's PokemonChampions/Data)
set -e
cd "$(dirname "$0")"
OUT="${OUT:-../../PokemonChampions/Data}"
# The AI's move tables come from the app engine's source (only in the app project; the data repo keeps tables.ts)
if [ -f ../../PokemonChampions/Engine/BattleSim.swift ]; then python3 gen_tables.py; fi
node build.mjs entry.ts "$OUT/showdown.js" --minify
cp showdown-runner.html "$OUT/"
