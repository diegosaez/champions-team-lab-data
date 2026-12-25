#!/usr/bin/env python3
"""Writes tables.ts (the AI's move tables) from SimMoves in PokemonChampions/Engine/BattleSim.swift,
so the Showdown AI uses exactly the same tables as the app engine. Run after editing SimMoves."""
import os, re
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, '../../PokemonChampions/Engine/BattleSim.swift')).read()
block = src[src.index('enum SimMoves {'):src.index('// MARK: - State')]
out = ['// Generated from PokemonChampions/Engine/BattleSim.swift (SimMoves) by gen_tables.py: same move tables as the app engine.',
       'export const T: any = {};']
status = {'.burn': "'brn'", '.paralysis': "'par'", '.sleep': "'slp'", '.poison': "'psn'", '.toxic': "'tox'"}
for m in re.finditer(r'static let (\w+): ([^=]+)= (\[.*?\])\n(?=\s*(?:///|static|\}))', block, re.S):
    name, typ, js = m.group(1), m.group(2).strip(), m.group(3)
    for k, v in status.items():
        js = js.replace(k, v)
    js = re.sub(r'\(([^()]*)\)', r'[\1]', js)
    if typ.startswith('Set'):
        out.append(f'T.{name} = new Set({js});')
    elif typ.startswith('[String:'):
        out.append(f'T.{name} = {{{js.strip()[1:-1]}}};')
    else:
        out.append(f'T.{name} = {js};')
open(os.path.join(here, 'tables.ts'), 'w').write('\n'.join(out) + '\n')
print('wrote tables.ts')
